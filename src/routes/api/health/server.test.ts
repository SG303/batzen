import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { handle } from '../../../hooks.server';
import { sqlite } from '#lib/server/db/index.ts';
import { GET } from './+server';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));

/** A request through the server hook; the session cookie makes the hook look up the session */
function request(path: string, session?: string): Promise<Response> {
	const url = new URL(`http://batzen.example.com${path}`);
	const event = {
		url,
		route: { id: path === '/api/health' ? path : null },
		request: new Request(url),
		cookies: { get: (name: string) => (name === 'batzen_session' ? session : undefined) },
		locals: {}
	} as any;
	return Promise.resolve(handle({ event, resolve: () => GET(event) } as any));
}

afterAll(() => vi.restoreAllMocks());

describe('/api/health', () => {
	it('answers without a login', async () => {
		const response = await request('/api/health');
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ status: 'ok', version });
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
	});

	it('leaves the other paths behind the login', async () => {
		await expect(request('/export')).rejects.toMatchObject({ status: 303 });
		await expect(request('/api/health/other')).rejects.toMatchObject({ status: 303 });
	});

	it('answers 503 without details when the database fails, also with a session cookie', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		sqlite.close();
		for (const session of [undefined, 'some-token']) {
			const response = await request('/api/health', session);
			expect(response.status).toBe(503);
			expect(await response.json()).toEqual({ status: 'error', version });
		}
		expect(log).toHaveBeenCalledTimes(2);
	});
});
