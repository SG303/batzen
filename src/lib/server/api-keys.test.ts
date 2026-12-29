import { beforeEach, describe, expect, it } from 'vitest';
import { bearerToken, createKey, KEYS_MAX, listKeys, revokeKey, useKey } from './api-keys';
import { addUser, changePassword, clearFailures, createFirstUser, deleteOtherSessions, deleteUser, login, validateSession, type SignedIn } from './auth';
import { db, schema } from './db';

const PASSWORD = 'correct-horse-1';
let admin: SignedIn;
beforeEach(async () => {
	db.delete(schema.users).run();
	clearFailures(['ip:10.8.0.1', 'user:admin']);
	admin = validateSession((await createFirstUser('admin', PASSWORD))!.token)!;
});

describe('API keys', () => {
	it('work until they are revoked, and are stored only as a hash', () => {
		const [a, b] = [createKey(admin, 'life-hub')!, createKey(admin, 'other')!];
		expect(a).toMatch(/^batzen_[\w-]{43}$/);
		expect(JSON.stringify([db.select().from(schema.apiKeys).all(), listKeys()])).not.toContain(a.slice(7));
		expect([useKey(a), useKey(b), useKey(`${a}x`), useKey(''), useKey('batzen_')]).toEqual([true, true, false, false, false]);
		const { id } = listKeys()[0];
		expect(revokeKey(id)).toBe('life-hub');
		expect([useKey(a), useKey(b)]).toEqual([false, true]);
		expect(revokeKey(id)).toBeNull();
	});

	it('note when they were used, at most once a minute', () => {
		const key = createKey(admin, 'life-hub')!;
		expect(listKeys()[0]).toMatchObject({ name: 'life-hub', username: 'admin', lastUsedAt: null });
		const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 12, 0, s));
		for (const [s, seen] of [[0, 0], [59, 0], [60, 60]]) {
			useKey(key, at(s));
			expect(listKeys()[0].lastUsedAt).toBe(at(seen).toISOString());
		}
	});

	it('end with the user who created them, not with a new password', async () => {
		await addUser(admin, '10.8.0.1', PASSWORD, 'partner', PASSWORD);
		const partner = validateSession((await login('partner', PASSWORD))!)!;
		const [mine, theirs] = [createKey(admin, 'mine')!, createKey(partner, 'theirs')!];
		expect(listKeys().map((k) => k.username)).toEqual(['admin', 'partner']);
		await changePassword(partner, '10.8.0.2', PASSWORD, 'another-horse-2');
		expect(useKey(theirs)).toBe(true);
		await deleteUser(admin, '10.8.0.1', PASSWORD, partner.id);
		expect([useKey(mine), useKey(theirs)]).toEqual([true, false]);
		expect(listKeys()).toHaveLength(1);
	});

	it('are not created without a login or without end', async () => {
		const phone = validateSession((await login('admin', PASSWORD))!)!;
		deleteOtherSessions(admin);
		expect(createKey(phone, 'late')).toBeNull();
		for (let i = 0; i < KEYS_MAX; i++) expect(createKey(admin, `key ${i}`)).not.toBeNull();
		expect(createKey(admin, 'one more')).toBeNull();
		expect(listKeys()).toHaveLength(KEYS_MAX);
	});
});

describe('bearerToken', () => {
	it('reads the key from the header', () => {
		for (const header of ['Bearer abc', 'bearer abc', 'BEARER   abc  ', '  Bearer abc']) expect(bearerToken(header)).toBe('abc');
		for (const header of ['Bearer', 'Bearer ', 'bearer    ']) expect(bearerToken(header)).toBe('');
		for (const header of [null, '', 'Basic abc', 'Bearerabc', 'abc']) expect(bearerToken(header)).toBeUndefined();
	});

	it('is fast with a very long header', () => {
		const start = performance.now();
		bearerToken(`Bearer${' '.repeat(5_000_000)}x`);
		bearerToken(' '.repeat(5_000_000));
		expect(performance.now() - start).toBeLessThan(500);
	});
});
