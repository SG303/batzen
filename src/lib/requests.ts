import { deserialize } from '$app/forms';
import type { Message } from './i18n/index.ts';
import { sheet, USER_HEADER, type SignedOut } from './session.svelte.ts';
import { reloadAnyway } from './unsaved.ts';

/**
 * Keeps what is on the page when the login has expired. Every request that changes something names the
 * user the page belongs to. If the server does not find that user logged in, it does nothing and says
 * so; then a sheet asks to log in (SessionSheet.svelte), and the same request is sent again.
 *
 * Page changes still lead to the login page and from there on: typed text is protected by the question
 * about unsaved changes, and links load ahead, so a sheet would open by itself.
 */

type User = { id: number; username: string };

const isChange = (method = 'GET') => !/^(GET|HEAD|OPTIONS)$/i.test(method);

/** The original function, without the one below around it */
let send: typeof fetch;
/** The user the page shows */
let pageUser: () => User;
/** All requests that wait for the same login */
let waiting: Promise<boolean> | null = null;
let answer: ((loggedIn: boolean) => void) | null = null;

/** Who is logged in in this browser right now; null when nobody is or the server does not answer */
async function whoIsThere(): Promise<User | null> {
	try {
		return (await (await send('/sitzung', { cache: 'no-store' })).json()).user;
	} catch {
		return null;
	}
}

/** Waits until the user of the page is logged in again: false when that is put off. */
function login(other: string | null): Promise<boolean> {
	waiting ??= (async () => {
		// Another tab may have done it already
		if ((await whoIsThere())?.id === pageUser().id) return true;
		sheet.other = other;
		sheet.open = true;
		return new Promise<boolean>((resolve) => (answer = resolve));
	})().finally(() => {
		waiting = null;
	});
	return waiting;
}

function close(loggedIn: boolean) {
	sheet.open = false;
	answer?.(loggedIn);
	answer = null;
}

export const later = () => close(false);

/** Closes the sheet when the user logged in in another tab in the meantime. */
export async function lookAgain() {
	if (sheet.open && (await whoIsThere())?.id === pageUser().id) close(true);
}

/** Logs in from the sheet. Returns what is wrong, or null; `unreachable` when there is no answer. */
export async function logIn(form: FormData): Promise<Message | 'unreachable' | null> {
	let user: User | null;
	try {
		const response = await send('/anmelden', {
			method: 'POST',
			headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
			body: new URLSearchParams(form as unknown as Record<string, string>)
		});
		const result = deserialize(await response.text());
		if (result.type === 'failure') return result.data!.error as Message;
		user = result.type === 'redirect' ? await whoIsThere() : null;
	} catch {
		return 'unreachable';
	}
	if (!user) return 'unreachable';
	if (user.id === pageUser().id) close(true);
	else {
		// Nothing of this page may be saved under another name; the sheet said so
		reloadAnyway();
	}
	return null;
}

/** Asks for the login if necessary, for links that leave the page's own requests aside (the export). */
export async function ensureLogin(): Promise<boolean> {
	const user = await whoIsThere();
	return user?.id === pageUser().id || login(user?.username ?? null);
}

/** The same content sent to the same address: a double click */
function fingerprint(url: URL, body: unknown): string {
	const fields = body instanceof FormData || body instanceof URLSearchParams ? [...body] : [String(body)];
	return JSON.stringify([url.href, fields], (_, v) => (v instanceof File ? [v.name, v.size, v.lastModified] : v));
}

/** What a form action or the undo gets when the login is put off: a failure, so everything stays as it is */
function putOff(headers: Headers): Response {
	const failure = { type: 'failure', status: 401, data: '[{"error":1},{"code":2},"signedOut"]' };
	return Response.json(headers.has('x-sveltekit-action') ? failure : { result: 'signedOut' }, { status: 401 });
}

/**
 * Puts itself around `fetch` for the requests of the app that change something: SvelteKit's forms and
 * the undo use it.
 */
export function guardRequests(user: () => User): () => void {
	const original = window.fetch;
	send = (...args) => original(...args);
	pageUser = user;
	/** Requests on the way, by content; gives the answer if it needed a login */
	const underway = new Map<string, Promise<Response | null>>();

	const guarded: typeof fetch = async (input, init = {}) => {
		if (input instanceof Request || !isChange(init.method)) return original(input, init);
		const url = new URL(input, location.href);
		if (url.origin !== location.origin) return original(input, init);

		const headers = new Headers(init.headers);
		headers.set(USER_HEADER, String(user().id));

		const key = fingerprint(url, init.body);
		const twin = underway.get(key);
		let done: (answer: Response | null) => void = () => {};
		const mine = new Promise<Response | null>((resolve) => (done = resolve));
		underway.set(key, mine);
		let shared: Response | null = null;
		try {
			// Of a double click only the first one is sent again after the login
			shared = (await twin) ?? null;
			if (shared) return shared.clone();

			let response = await original(url, { ...init, headers });
			let retried = false;
			for (;;) {
				const refused = response.status === 401 ? ((await response.clone().json().catch(() => null)) as SignedOut | null) : null;
				if (refused?.code !== 'signedOut') break;
				retried = true;
				if (!(await login(refused.other))) {
					response = putOff(headers);
					break;
				}
				response = await original(url, { ...init, headers });
			}
			if (retried) shared = response.clone();
			return response;
		} finally {
			done(shared);
			if (underway.get(key) === mine) underway.delete(key);
		}
	};
	window.fetch = guarded;
	return () => {
		if (window.fetch === guarded) window.fetch = original;
	};
}
