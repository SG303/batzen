import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Who is logged in in this browser, for the sheet that asks to log in again. Reachable without a login. */
export const GET: RequestHandler = ({ locals }) =>
	json({ user: locals.user && { id: locals.user.id, username: locals.user.username } }, { headers: { 'cache-control': 'no-store' } });
