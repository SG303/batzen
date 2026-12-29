import { fail, redirect } from '@sveltejs/kit';
import {
	deleteCategory,
	deletedLabel,
	ensureCategories,
	moveCategory,
	resetAll,
	saveCategory
} from '#lib/server/repo.ts';
import { loadSample } from '#lib/server/sample.ts';
import { parseExport, restoreData, RestoreError } from '#lib/server/restore.ts';
import { dropUndo, undoable } from '#lib/server/undo.ts';
import { backupStatus, runBackup } from '#lib/server/backup.ts';
import {
	checkPassword,
	checkUsername,
	clearSessionCookie,
	confirmPassword,
	createUser,
	deleteOtherSessions,
	deleteSession,
	deleteUser,
	listUsers,
	normalizeUsername,
	setPassword
} from '#lib/server/auth.ts';
import { languages, type Message } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ users: listUsers(), backup: backupStatus() });

export const actions: Actions = {
	logout: ({ locals, cookies, request }) => {
		if (locals.user) {
			dropUndo(locals.user.sessionId);
			deleteSession(locals.user.sessionId);
		}
		clearSessionCookie(cookies, request);
		redirect(303, '/anmelden');
	},
	changePassword: async ({ request, locals, getClientAddress }) => {
		const user = locals.user!;
		const form = await request.formData();
		const password = String(form.get('password') ?? '');
		const confirmed = await confirmPassword(user, getClientAddress(), String(form.get('current') ?? ''));
		if (confirmed !== 'ok') {
			return fail(400, { account: confirmError(confirmed, 'currentPasswordWrong') });
		}
		const error = checkPassword(password, String(form.get('repeat') ?? ''));
		if (error) return fail(400, { account: error });
		await setPassword(user.id, password);
		deleteOtherSessions(user.id, user.sessionId);
		return { accountDone: message({ code: 'passwordChanged' }) };
	},
	addUser: async ({ request, locals, getClientAddress }) => {
		const form = await request.formData();
		const username = normalizeUsername(String(form.get('username') ?? ''));
		const password = String(form.get('password') ?? '');
		const error = checkUsername(username) ?? checkPassword(password, password);
		if (error) return fail(400, { users: error, username });
		const confirmed = await confirmPassword(locals.user!, getClientAddress(), String(form.get('current') ?? ''));
		if (confirmed !== 'ok') return fail(400, { users: confirmError(confirmed), username });
		if (!(await createUser(username, password))) {
			return fail(400, { users: message({ code: 'userExists', username }), username });
		}
		return { usersDone: message({ code: 'userAdded', username }) };
	},
	deleteUser: async ({ request, locals, getClientAddress }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (id === locals.user!.id) return fail(400, { users: message({ code: 'ownAccount' }) });
		const confirmed = await confirmPassword(locals.user!, getClientAddress(), String(form.get('current') ?? ''));
		if (confirmed !== 'ok') return fail(400, { users: confirmError(confirmed), deleting: id });
		if (!deleteUser(id)) return fail(400, { users: message({ code: 'lastAccount' }) });
	},
	sample: () => {
		loadSample();
		redirect(303, '/');
	},
	backup: () => {
		if (!backupStatus().enabled) return fail(400);
		try {
			return { backupDone: message({ code: 'backedUp', file: runBackup() }) };
		} catch (e) {
			return fail(500, { backupError: e instanceof Error ? e.message : String(e) });
		}
	},
	restore: async ({ request }) => {
		const file = (await request.formData()).get('file');
		if (!(file instanceof File) || !file.size) return fail(400, { restore: message({ code: 'fileMissing' }) });
		let raw: unknown;
		try {
			raw = JSON.parse(await file.text());
		} catch {
			return fail(400, { restore: message({ code: 'notAnExport' }) });
		}
		try {
			const data = parseExport(raw);
			restoreData(data);
			const exportedAt = (raw as { exportedAt?: unknown }).exportedAt;
			// The day in the time zone of the server; sv-SE writes it as YYYY-MM-DD
			const day = typeof exportedAt === 'string' && !isNaN(Date.parse(exportedAt)) ? new Date(exportedAt).toLocaleDateString('sv-SE') : null;
			return {
				restoreDone: message({
					code: 'dataRestored',
					day,
					items: data.items.length,
					incomes: data.incomes.length,
					checkIns: data.checkIns.length
				})
			};
		} catch (e) {
			if (e instanceof RestoreError) return fail(400, { restore: e.reason });
			throw e;
		}
	},
	reset: async ({ request, locals }) => {
		const form = await request.formData();
		// In any language: the page may be older than the choice made in another tab
		if (!Object.values(languages).some((t) => form.get('confirm') === t.settings.confirmWord)) {
			return fail(400, { reset: message({ code: 'confirmWordMissing' }) });
		}
		resetAll();
		ensureCategories(locals.lang);
		redirect(303, '/');
	},
	saveCategory: async ({ request }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const color = Number(form.get('color'));
		const id = Number(form.get('id')) || undefined;
		if (!name) return fail(400, { category: message({ code: 'categoryNameMissing' }) });
		saveCategory({ id, name, color: color >= 1 && color <= 8 ? color : 1 });
	},
	deleteCategory: async ({ request, locals }) => {
		const id = Number((await request.formData()).get('id'));
		if (!undoable(locals.user!.sessionId, deletedLabel('categories', id), () => deleteCategory(id))) {
			return fail(400, { category: message({ code: 'categoryInUse' }) });
		}
	},
	moveCategory: async ({ request }) => {
		const form = await request.formData();
		moveCategory(Number(form.get('id')), form.get('direction') === 'up' ? -1 : 1);
	}
};

/** Message for a password confirmation that did not pass. */
const confirmError = (result: 'wrong' | { wait: number }, wrong: 'currentPasswordWrong' | 'ownPasswordWrong' = 'ownPasswordWrong'): Message =>
	result === 'wrong' ? { code: wrong } : { code: 'tooManyAttempts', seconds: result.wait };

/** Gives every message the same type, so the page can tell them apart by the field alone. */
const message = (m: Message): Message => m;
