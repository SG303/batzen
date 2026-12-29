import { json } from '@sveltejs/kit';
import { dropUndo, undo } from '#lib/server/undo.ts';
import type { RequestHandler } from './$types';

/** Takes the last deletion of this session back, or forgets it when its message is closed (`drop`). */
export const POST: RequestHandler = async ({ request, locals }) => {
	const form = await request.formData();
	const token = String(form.get('token') ?? '');
	const { sessionId } = locals.user!;
	if (form.has('drop')) {
		dropUndo(sessionId, token);
		return json({ result: 'dropped' });
	}
	return json({ result: undo(sessionId, token) });
};
