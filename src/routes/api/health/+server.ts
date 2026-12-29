import { json } from '@sveltejs/kit';
import { sqlite } from '#lib/server/db/index.ts';
import { log } from '#lib/server/log.ts';
import type { RequestHandler } from './$types';

/** For the container health check and monitoring, reachable without a login. Never contains data or error details. */
export const GET: RequestHandler = () => {
	const headers = { 'cache-control': 'no-store' };
	try {
		sqlite.prepare('SELECT 1 FROM categories LIMIT 1').get();
		return json({ status: 'ok', version: __APP_VERSION__ }, { headers });
	} catch (e) {
		log.error('Health check failed', e);
		return json({ status: 'error', version: __APP_VERSION__ }, { status: 503, headers });
	}
};
