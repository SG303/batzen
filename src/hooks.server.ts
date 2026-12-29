import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { USER_HEADER, type SignedOut } from '#lib/session.svelte.ts';
import type { Theme } from '#lib/theme.ts';
import { DEFAULT_LANG, LANG_COOKIE, languages } from '#lib/i18n/index.ts';
import { PRIVACY_COOKIE } from '#lib/privacy.svelte.ts';
import { firstUserMonth, hasUsers, SESSION_COOKIE, validateSession } from '#lib/server/auth.ts';
import { accessTo, type Access } from '#lib/server/access.ts';
import { apiError } from '#lib/server/api/respond.ts';
import { bearerToken, useKey } from '#lib/server/api-keys.ts';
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

/** Programs get an answer here instead of the login page. */
const API = '/api/v1/';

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

/**
 * Rejects form posts from other sites: the Origin host must match the requested host. A program with a key
 * sends no Origin, and another site cannot make a browser send a key; a wrong one is refused all the same.
 */
function isCrossSite(request: Request, url: URL, withKey: boolean): boolean {
	if (!MUTATING.has(request.method)) return false;
	const origin = request.headers.get('origin');
	if (!origin) return !withKey;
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

/** Refuses what an API key may not do; null when it may. */
function refuseKey(key: string, access: Access, path: string, known: boolean): Response | null {
	if (!useKey(key)) return apiError(401, 'invalid_key', 'The API key is wrong or revoked');
	if (access === 'key') return null;
	if (!known && path.startsWith(API)) return apiError(404, 'not_found', 'There is no such address');
	return apiError(403, 'session_required', 'An API key cannot be used here');
}

function withSecurityHeaders(response: Response): Response {
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	return response;
}

export const handle: Handle = async ({ event, resolve }) => {
	const access = accessTo(event.route.id);
	const key = bearerToken(event.request.headers.get('authorization'));
	if (isCrossSite(event.request, event.url, key !== undefined)) {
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
	// When a key comes along only the key counts, not the cookie
	event.locals.user = token && key === undefined && path !== HEALTH ? validateSession(token) : null;

	if (key !== undefined && access !== 'open') {
		const refused = refuseKey(key, access, path, event.route.id !== null);
		if (refused) return withSecurityHeaders(refused);
	}

	// The page names the user it belongs to: answer instead of redirecting, so nothing typed is lost, and
	// never save under another name (requests.ts). Without the header the login page follows.
	const pageUser = event.request.headers.get(USER_HEADER);
	if (pageUser !== null && MUTATING.has(event.request.method) && String(event.locals.user?.id) !== pageUser) {
		return Response.json({ code: 'signedOut', other: event.locals.user?.username ?? null } satisfies SignedOut, { status: 401 });
	}
	if (!event.locals.user && key === undefined && access !== 'open') {
		if (path.startsWith(API)) return withSecurityHeaders(apiError(401, 'not_signed_in', 'An API key is required'));
		redirect(303, hasUsers() ? `/anmelden${returnTo(event.url)}` : '/einrichten');
	}

	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html
				.replace('%lang%', languages[event.locals.lang].locale)
				.replace('%theme.attr%', theme === 'system' ? '' : `data-theme="${theme}"`)
				.replace('%privacy.attr%', event.locals.privacy ? 'data-privacy' : '')
	});
	return withSecurityHeaders(response);
};
