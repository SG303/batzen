import { fail, redirect, type ActionFailure } from '@sveltejs/kit';
import type { Message } from '#lib/i18n/index.ts';
import * as repo from '#lib/server/repo.ts';
import * as f from '#lib/server/forms.ts';
import { undoable } from '#lib/server/undo.ts';
import type { Actions } from './$types';

/** Runs an action and turns validation errors into a form failure. */
async function handle<T>(
	request: Request,
	run: (form: FormData) => T
): Promise<T | ActionFailure<{ error: Message }>> {
	const form = await request.formData();
	try {
		return run(form);
	} catch (e) {
		if (e instanceof f.FormError) return fail(400, { error: e.reason });
		throw e;
	}
}

export const actions: Actions = {
	saveGoal: ({ request }) =>
		handle(request, (form) => {
			const assetId = f.optionalId(form, 'assetId') ?? null;
			if (assetId && !repo.assetExists(assetId)) throw new f.FormError({ code: 'assetGone' });
			const target = f.optionalAmount(form, 'target');
			if (!target) throw new f.FormError({ code: 'targetMissing' });
			repo.saveGoal({
				id: f.optionalId(form, 'id'),
				name: f.name(form),
				target,
				due: f.month(form, 'due'),
				assetId,
				saved: assetId ? 0 : (f.optionalAmount(form, 'saved') ?? 0)
			});
			return { saved: true };
		}),

	deleteGoal: ({ request, locals }) =>
		handle(request, (form) => {
			const id = f.id(form);
			undoable(locals.user!.sessionId, repo.deletedLabel('goals', id), () => repo.deleteGoal(id));
			return { deleted: true };
		}),

	createScenario: async ({ request }) => {
		const result = await handle(request, (form) =>
			repo.saveScenario({ name: f.name(form), note: null })
		);
		if (typeof result !== 'number') return result;
		redirect(303, `/planen/${result}`);
	}
};
