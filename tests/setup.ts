import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { APIRequestContext } from '@playwright/test';

export const origin = 'http://127.0.0.1:4175';
export const credentials = { username: 'regression', password: 'regression-password-123' };

/** Creates the account of the test run with the code from the server, unless an earlier file already did. */
export async function createAccount(request: APIRequestContext) {
	const file = join(tmpdir(), 'batzen-e2e/setup-code');
	if (!existsSync(file)) return;
	const code = readFileSync(file, 'utf8').trim();
	const response = await request.post('/einrichten', {
		form: { code, ...credentials, repeat: credentials.password },
		headers: { origin }
	});
	if (!response.ok() || existsSync(file)) throw new Error('The account could not be created');
}
