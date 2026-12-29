import { readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, it } from 'vitest';
import { ACCESS, accessTo } from './access.ts';
import { DESCRIPTIONS } from './api/openapi.ts';

/** The ids of all routes that answer: pages and endpoints in src/routes */
const routes = [
	...new Set(
		readdirSync('src/routes', { recursive: true, encoding: 'utf8' })
			.filter((f) => /(^|\/)\+(page|server)(\.server)?\.(svelte|ts)$/.test(f))
			.map((f) => `/${dirname(f)}`.replace(/\/\.$/, '/'))
	)
].sort();

it('every route says who may use it, and nothing else is listed', () => {
	expect(routes.length).toBeGreaterThan(15);
	expect(Object.keys(ACCESS).sort()).toEqual(routes);
});

it('keys reach only what is meant for them', () => {
	expect(Object.keys(ACCESS).filter((id) => ACCESS[id] === 'key')).toEqual([
		'/api/v1/overview',
		'/api/v1/bills',
		'/api/v1/check-in',
		'/api/v1/openapi.json'
	]);
	expect(Object.keys(ACCESS).filter((id) => ACCESS[id] === 'open')).toEqual(['/anmelden', '/einrichten', '/sitzung', '/api/health']);
	for (const id of [null, '/unknown', 'toString', '__proto__']) expect(accessTo(id)).toBe('session');
});

it('every address for other programs is described', () => {
	expect(Object.keys(DESCRIPTIONS).sort()).toEqual(routes.filter((id) => id.startsWith('/api/')));
});
