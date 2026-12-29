import { firstUserMonth } from '#lib/server/auth.ts';
import { ensureCategories, loadData } from '#lib/server/repo.ts';
import { pendingUndo } from '#lib/server/undo.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, depends }) => {
	depends('app:data');
	ensureCategories(locals.lang);
	const { id, username, sessionId } = locals.user!;
	return { data: loadData(), user: { id, username }, startedMonth: firstUserMonth(), undo: pendingUndo(sessionId) };
};
