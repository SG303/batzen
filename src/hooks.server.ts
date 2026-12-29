import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { USER_HEADER, type SignedOut } from '#lib/session.svelte.ts';
import type { Theme } from '#lib/theme.ts';
import { DEFAULT_LANG, LANG_COOKIE, languages } from '#lib/i18n/index.ts';
import { PRIVACY_COOKIE } from '#lib/privacy.svelte.ts';
import { firstUserMonth, hasUsers, SESSION_COOKIE, validateSession } from '#lib/server/auth.ts';
import { startBackups } from '#lib/server/backup.ts';
import { requestLang } from '#lib/server/lang.ts';
import { log } from '#lib/server/log.ts';
import { createSetupCode, removeSetupCode } from '#lib/server/setup-code.ts';

export const init: ServerInit = () => {
	// Only the path: the code is a secret and the log must not contain any
	if (hasUsers()) removeSetupCode();
	else log.info(`No account yet, the one-time code for the first one is in ${createSetupCode()}`);
	startBackups();
};

/** Logs unexpected errors in the format of the other log lines; the browser only gets "Internal Error". */
export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind === 'unknown') log.error(`${event.request.method} ${event.route.id ?? 'unknown route'} failed`, error);
};

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Must answer even when the database does not, so its requests skip the session lookup. */
const HEALTH = '/api/health';

/** Paths reachable without a session. Static files are served before this hook runs. */
const PUBLIC = new Set(['/anmelden', '/einrichten', '/sitzung', HEALTH]);

/**
 * Sent with every response from the app (the Content-Security-Policy is configured in vite.config.ts).
 * No other site may embed the app in a frame, so nobody can trick a click on a hidden button.
 */
const SECURITY_HEADERS = {
	'x-content-type-options': 'nosniff',
	'x-frame-options': 'DENY',
	'referrer-policy': 'same-origin',
	'cross-origin-opener-policy': 'same-origin'
};

/** Rejects form posts from other sites: the Origin host must match the requested host. */
function isCrossSite(request: Request, url: URL): boolean {
	if (!MUTATING.has(request.method)) return false;
	const origin = request.headers.get('origin');
	if (!origin) return true;
	try {
		return new URL(origin).host !== url.host;
	} catch {
		return true;
	}
}

/** Path to return to after logging in; data requests map back to their page. */
function returnTo(url: URL): string {
	const path = url.pathname.replace(/\/?__data\.json$/, '') || '/';
	return path === '/' ? '' : `?ziel=${encodeURIComponent(path + url.search)}`;
}

export const handle: Handle = async ({ event, resolve }) => {
	if (isCrossSite(event.request, event.url)) {
		return new Response('Cross-site form submissions are forbidden', { status: 403 });
	}

	const cookie = event.cookies.get('theme');
	const theme: Theme = cookie === 'light' || cookie === 'dark' ? cookie : 'system';
	event.locals.theme = theme;
	event.locals.privacy = event.cookies.get(PRIVACY_COOKIE) === '1';

	const path = event.url.pathname.replace(/\/?__data\.json$/, '') || '/';
	event.locals.lang =
		path === HEALTH
			? DEFAULT_LANG
			: requestLang(event.cookies.get(LANG_COOKIE), event.request.headers.get('accept-language'), firstUserMonth);
	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.user = token && path !== HEALTH ? validateSession(token) : null;

	// The page names the user it belongs to: answer instead of redirecting, so nothing typed is lost, and
	// never save under another name (requests.ts). Without the header the login page follows.
	const pageUser = event.request.headers.get(USER_HEADER);
	if (pageUser !== null && MUTATING.has(event.request.method) && String(event.locals.user?.id) !== pageUser) {
		return Response.json({ code: 'signedOut', other: event.locals.user?.username ?? null } satisfies SignedOut, { status: 401 });
	}
	if (!event.locals.user && !PUBLIC.has(path)) {
		redirect(303, hasUsers() ? `/anmelden${returnTo(event.url)}` : '/einrichten');
	}

	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html
				.replace('%lang%', languages[event.locals.lang].locale)
				.replace('%theme.attr%', theme === 'system' ? '' : `data-theme="${theme}"`)
				.replace('%privacy.attr%', event.locals.privacy ? 'data-privacy' : '')
	});
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	return response;
};
