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
import { createKey, KEY_NAME_MAX, listKeys, revokeKey } from '#lib/server/api-keys.ts';
import { backupStatus, runBackup } from '#lib/server/backup.ts';
import {
	addUser,
	changePassword,
	checkPassword,
	checkUsername,
	clearSessionCookie,
	deleteOtherSessions,
	deleteSession,
	deleteUser,
	listUsers,
	normalizeUsername,
	otherSessions,
	SESSION_DAYS,
	type Confirmed
} from '#lib/server/auth.ts';
import { languages, type Message } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	users: listUsers(),
	otherDevices: otherSessions(locals.user!),
	sessionDays: SESSION_DAYS,
	keys: listKeys(),
	backup: backupStatus()
});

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
		const form = await request.formData();
		const password = String(form.get('password') ?? '');
		const error = checkPassword(password, String(form.get('repeat') ?? ''));
		if (error) return fail(400, { account: error });
		const result = await changePassword(locals.user!, getClientAddress(), String(form.get('current') ?? ''), password);
		if (!isDone(result)) return fail(400, { account: confirmError(result, 'currentPasswordWrong') });
		return { accountDone: message({ code: 'passwordChanged' }) };
	},
	signOutOthers: ({ locals }) => {
		deleteOtherSessions(locals.user!);
	},
	addUser: async ({ request, locals, getClientAddress }) => {
		const form = await request.formData();
		const username = normalizeUsername(String(form.get('username') ?? ''));
		const password = String(form.get('password') ?? '');
		const error = checkUsername(username) ?? checkPassword(password, password);
		if (error) return fail(400, { users: error, username });
		const result = await addUser(locals.user!, getClientAddress(), String(form.get('current') ?? ''), username, password);
		if (!isDone(result)) return fail(400, { users: confirmError(result), username });
		if (!result.done) {
			return fail(400, { users: message({ code: 'userExists', username }), username });
		}
		return { usersDone: message({ code: 'userAdded', username }) };
	},
	deleteUser: async ({ request, locals, getClientAddress }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (id === locals.user!.id) return fail(400, { users: message({ code: 'ownAccount' }) });
		const result = await deleteUser(locals.user!, getClientAddress(), String(form.get('current') ?? ''), id);
		if (!isDone(result)) return fail(400, { users: confirmError(result), deleting: id });
		if (!result.done) return fail(400, { users: message({ code: 'lastAccount' }) });
	},
	createKey: async ({ request, locals }) => {
		const name = String((await request.formData()).get('name') ?? '').trim().slice(0, KEY_NAME_MAX);
		if (!name) return fail(400, { keys: message({ code: 'nameMissing' }) });
		const key = createKey(locals.user!, name);
		if (!key) return fail(400, { keys: message({ code: 'tooManyKeys' }) });
		return { keyCreated: { name, key } };
	},
	revokeKey: async ({ request }) => {
		if (revokeKey(Number((await request.formData()).get('id'))) === null) return fail(400, { keys: message({ code: 'keyGone' }) });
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

const isDone = <T>(result: Confirmed<T>): result is { done: T } => typeof result === 'object' && 'done' in result;

/** Message for a password confirmation that did not pass. */
const confirmError = (result: 'wrong' | { wait: number }, wrong: 'currentPasswordWrong' | 'ownPasswordWrong' = 'ownPasswordWrong'): Message =>
	result === 'wrong' ? { code: wrong } : { code: 'tooManyAttempts', seconds: result.wait };

/** Gives every message the same type, so the page can tell them apart by the field alone. */
const message = (m: Message): Message => m;
