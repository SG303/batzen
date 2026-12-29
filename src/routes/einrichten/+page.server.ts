import { fail, redirect } from '@sveltejs/kit';
import {
	attemptKeys,
	checkPassword,
	checkUsername,
	clearFailures,
	createFirstUser,
	hasUsers,
	normalizeUsername,
	setSessionCookie,
	takeAttempt
} from '#lib/server/auth.ts';
import { LANG_COOKIE, type Message } from '#lib/i18n/index.ts';
import { log } from '#lib/server/log.ts';
import { isSetupCode, removeSetupCode } from '#lib/server/setup-code.ts';
import type { Actions, PageServerLoad } from './$types';

/** First run only: creates the first account. Afterwards accounts are managed in the settings. */
export const load: PageServerLoad = ({ locals }) => {
	if (hasUsers()) redirect(303, '/anmelden');
	return { theme: locals.theme };
};

export const actions: Actions = {
	default: async ({ request, cookies, locals, getClientAddress }) => {
		if (hasUsers()) redirect(303, '/anmelden');
		const form = await request.formData();
		const username = normalizeUsername(String(form.get('username') ?? ''));
		const password = String(form.get('password') ?? '');

		const error =
			checkUsername(username) ?? checkPassword(password, String(form.get('repeat') ?? ''));
		if (error) return fail(400, { username, error });

		const keys = [...attemptKeys(getClientAddress(), username), 'setup'];
		const wait = takeAttempt(keys);
		if (wait) return fail(429, { username, error: { code: 'tooManyAttempts', seconds: wait } satisfies Message });
		if (!isSetupCode(String(form.get('code') ?? ''))) {
			return fail(400, { username, error: { code: 'setupCodeWrong' } satisfies Message });
		}
		clearFailures(keys);

		const created = await createFirstUser(username, password);
		if (!created) redirect(303, '/anmelden');
		try {
			removeSetupCode();
		} catch (e) {
			// Already useless: with an account no code is accepted, and the next start tries again
			log.error('The setup code file could not be deleted', e);
		}

		setSessionCookie(cookies, request, created.token);
		// The budget stays in the language it was set up in. Readable by the switch, like the theme
		cookies.set(LANG_COOKIE, locals.lang, { path: '/', maxAge: 365 * 24 * 60 * 60, sameSite: 'lax', httpOnly: false, secure: false });
		redirect(303, '/');
	}
};
