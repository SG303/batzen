import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, expect, it, vi } from 'vitest';
import { listUsers } from '#lib/server/auth.ts';
import { config } from '#lib/server/config.ts';
import { db, schema } from '#lib/server/db/index.ts';
import { createSetupCode } from '#lib/server/setup-code.ts';
import { actions } from './+page.server';

let code: string;
let client = 0;

beforeEach(() => {
	db.delete(schema.users).run();
	config.setupCodePath = join(mkdtempSync(join(tmpdir(), 'batzen-setup-')), 'setup-code');
	createSetupCode();
	code = readFileSync(config.setupCodePath, 'utf8').trim();
	client++;
});

function setup(fields: Record<string, string> = {}, address = `10.3.0.${client}`) {
	const body = new FormData();
	const all = { code, username: 'admin', password: 'long-enough-password', repeat: 'long-enough-password', ...fields };
	for (const [k, v] of Object.entries(all)) body.set(k, v);
	const set: Record<string, string> = {};
	const event = {
		request: new Request('http://localhost/einrichten', { method: 'POST', body }),
		cookies: { get: () => undefined, set: (name: string, value: string) => (set[name] = value) },
		locals: { lang: 'en' },
		getClientAddress: () => address
	};
	const result = (actions.default as (e: unknown) => Promise<unknown>)(event).catch((e) => e);
	return { result, set };
}

it('creates the first account with the code and keeps the language', async () => {
	const { result, set } = setup({ code: ` ${code.toLowerCase().replace('-', ' ')} ` });
	expect(await result).toMatchObject({ status: 303, location: '/' });
	expect(listUsers().map((u) => u.username)).toEqual(['admin']);
	expect(set.lang).toBe('en');
	expect(set.batzen_session).toBeTruthy();
	expect(existsSync(config.setupCodePath)).toBe(false);
});

it('keeps the code in a file that only the owner can read', () => {
	expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
	expect(statSync(config.setupCodePath).mode & 0o777).toBe(0o600);
});

it('refuses a wrong or missing code and pauses after five attempts', async () => {
	for (const wrong of ['', 'AAAA-AAAA', code.slice(0, 8), `${code}2`, 'setup-code']) {
		expect(await setup({ code: wrong }).result).toMatchObject({ status: 400, data: { error: { code: 'setupCodeWrong' } } });
	}
	// Also from another address and with another name
	expect(await setup({ username: 'other' }, '10.3.1.1').result).toMatchObject({ status: 429, data: { error: { code: 'tooManyAttempts' } } });
	expect(listUsers()).toEqual([]);
	vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
	expect(await setup().result).toMatchObject({ location: '/' });
	vi.useRealTimers();
});

it('creates only one account with two attempts at the same time', async () => {
	const results = await Promise.all([setup({ username: 'anna' }).result, setup({ username: 'beat' }).result]);
	expect(results.map((r) => (r as { location: string }).location).sort()).toEqual(['/', '/anmelden']);
	expect(listUsers()).toHaveLength(1);
	expect(await setup({ username: 'carl' }).result).toMatchObject({ location: '/anmelden' });
});
