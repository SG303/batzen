import { fail, redirect } from '@sveltejs/kit';
import { applyCheckIn, deleteCheckIn, deletedLabel, updateCheckInNote, type CheckInChange } from '#lib/server/repo.ts';
import { parseChanges, parseContributions } from '#lib/server/check-in.ts';
import type { Message } from '#lib/i18n/index.ts';
import { undoable } from '#lib/server/undo.ts';
import type { Actions } from './$types';

const invalid = (error: Message) => fail(400, { error });

function note(form: FormData): string | null {
	const value = String(form.get('note') ?? '').trim().slice(0, 2000);
	return value || null;
}

export const actions: Actions = {
	apply: async ({ request }) => {
		const form = await request.formData();
		const asOf = String(form.get('asOf') ?? '');
		if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(asOf)) return invalid({ code: 'asOfInvalid' });
		let changes: CheckInChange[] | null;
		let contributions: Map<number, number> | null = null;
		try {
			changes = parseChanges(JSON.parse(String(form.get('changes') ?? '[]')));
			contributions = parseContributions(JSON.parse(String(form.get('contributions') ?? '[]')));
		} catch {
			changes = null;
		}
		if (!changes || !contributions) return invalid({ code: 'changesUnreadable' });
		const id = applyCheckIn(asOf, changes, note(form), contributions);
		redirect(303, `/?jahr=${asOf.slice(0, 4)}&stand=${id}`);
	},

	updateNote: async ({ request }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id) || id <= 0) return invalid({ code: 'checkInNotFound' });
		updateCheckInNote(id, note(form));
		return { saved: true };
	},

	delete: async ({ request, locals }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id) || id <= 0) return invalid({ code: 'checkInNotFound' });
		undoable(locals.user!.sessionId, deletedLabel('checkIns', id), () => deleteCheckIn(id));
		const back = String(form.get('back') ?? '/');
		redirect(303, back.startsWith('/') && !back.startsWith('//') ? back : '/');
	}
};
