import { expect, it } from 'vitest';
import { hasUsers } from '#lib/server/auth.ts';
import { actions } from './+page.server';

it('keeps the language the first account was set up in', async () => {
	const body = new FormData();
	for (const [k, v] of Object.entries({ username: 'admin', password: 'long-enough-password', repeat: 'long-enough-password' })) body.set(k, v);
	const set: Record<string, string> = {};
	const event = {
		request: new Request('http://localhost/einrichten', { method: 'POST', body }),
		cookies: { set: (name: string, value: string) => (set[name] = value) },
		locals: { lang: 'en' }
	};
	await expect((actions.default as (e: unknown) => Promise<unknown>)(event)).rejects.toMatchObject({ status: 303, location: '/' });
	expect(hasUsers()).toBe(true);
	expect(set.lang).toBe('en');
});
