import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	addUser,
	attemptKeys,
	changePassword,
	clearFailures,
	createFirstUser,
	deleteOtherSessions,
	deleteUser,
	hashPassword,
	listUsers,
	login,
	otherSessions,
	SESSION_DAYS,
	takeAttempt,
	validateSession,
	type SignedIn
} from './auth';
import { db, schema } from './db';

const PASSWORD = 'correct-horse-1';
let client = 0;
/** A new address per call, so the attempts of one test do not slow down another */
const address = () => `10.9.0.${++client}`;
const signIn = async (username = 'admin', password = PASSWORD) => validateSession((await login(username, password))!)!;
const sessionCount = () => db.select().from(schema.sessions).all().length;
let admin: SignedIn;

beforeEach(async () => {
	db.delete(schema.users).run();
	clearFailures(['user:admin']);
	admin = validateSession((await createFirstUser('admin', PASSWORD))!.token)!;
});

describe('takeAttempt', () => {
	it('allows five attempts, then locks for a minute', () => {
		const keys = attemptKeys('10.0.0.1', 'five');
		const now = 1_000_000;
		for (let i = 0; i < 5; i++) expect(takeAttempt(keys, now)).toBe(0);
		expect(takeAttempt(keys, now)).toBe(60);
		expect(takeAttempt(keys, now + 30_000)).toBe(30);
		expect(takeAttempt(keys, now + 60_000)).toBe(0);
	});

	it('counts before the password is checked, so parallel requests cannot pass the limit', async () => {
		await addUser(admin, address(), PASSWORD, 'parallel', PASSWORD);
		const attempt = async (password: string) => {
			const keys = attemptKeys('10.0.0.2', 'parallel');
			if (takeAttempt(keys)) return 'locked';
			const token = await login('parallel', password);
			if (token) clearFailures(keys);
			return token ? 'ok' : 'wrong';
		};
		const results = await Promise.all(Array.from({ length: 20 }, (_, i) => attempt(`wrong-${i}-password`)));
		expect(results.filter((r) => r === 'wrong')).toHaveLength(5);
		expect(results.filter((r) => r === 'locked')).toHaveLength(15);
		expect(await attempt('correct-horse-1')).toBe('locked');
	});

	it('locks a username for every address', () => {
		const now = 2_000_000;
		for (let i = 0; i < 5; i++) expect(takeAttempt(attemptKeys(`10.1.0.${i}`, 'target'), now)).toBe(0);
		expect(takeAttempt(attemptKeys('10.1.0.99', 'target'), now)).toBe(60);
		expect(takeAttempt(attemptKeys('10.1.0.99', 'someone-else'), now)).toBe(0);
	});

	it('forgets failures after a correct password and after 15 minutes', () => {
		const keys = attemptKeys('10.0.0.3', 'forget');
		const now = 3_000_000;
		for (let i = 0; i < 4; i++) takeAttempt(keys, now);
		clearFailures(keys);
		for (let i = 0; i < 4; i++) expect(takeAttempt(keys, now)).toBe(0);
		expect(takeAttempt(keys, now + 16 * 60_000)).toBe(0);
		for (let i = 0; i < 4; i++) expect(takeAttempt(keys, now + 16 * 60_000)).toBe(0);
		expect(takeAttempt(keys, now + 16 * 60_000)).toBe(60);
	});
});

describe('the first account', () => {
	it('is created only once, also with two attempts at the same time', async () => {
		db.delete(schema.users).run();
		const results = await Promise.all([createFirstUser('anna', PASSWORD), createFirstUser('beat', PASSWORD)]);
		expect(results.filter(Boolean)).toHaveLength(1);
		expect(listUsers()).toHaveLength(1);
		expect(sessionCount()).toBe(1);
		expect(await createFirstUser('carl', PASSWORD)).toBeNull();
	});
});

describe('sessions', () => {
	const DAY = 24 * 60 * 60 * 1000;
	const expiry = (id: string) => db.select().from(schema.sessions).where(eq(schema.sessions.id, id)).get()?.expiresAt;
	const setExpiry = (id: string, at: number) => db.update(schema.sessions).set({ expiresAt: at }).where(eq(schema.sessions.id, id)).run();

	it('last 90 days from the last use and are extended at most once a day', async () => {
		expect(SESSION_DAYS).toBe(90);
		const token = (await login('admin', PASSWORD))!;
		const { sessionId } = validateSession(token)!;
		const first = expiry(sessionId)!;
		expect(Math.round((first - Date.now()) / DAY)).toBe(90);
		validateSession(token);
		expect(expiry(sessionId)).toBe(first);

		setExpiry(sessionId, Date.now() + DAY);
		expect(validateSession(token)).not.toBeNull();
		expect(expiry(sessionId)).toBeGreaterThan(Date.now() + 89 * DAY);
		setExpiry(sessionId, Date.now() - 1);
		expect(validateSession(token)).toBeNull();
	});

	it('of other devices can be counted and ended, those of other users stay', async () => {
		await addUser(admin, address(), PASSWORD, 'other', PASSWORD);
		const [phone, other] = [await signIn(), await signIn('other')];
		expect([otherSessions(admin), otherSessions(phone), otherSessions(other)]).toEqual([1, 1, 0]);
		deleteOtherSessions(admin);
		expect(otherSessions(admin)).toBe(0);
		expect(sessionCount()).toBe(2);
	});
});

describe('changes that need the own password', () => {
	it('happen with it and are throttled like the login', async () => {
		const from = address();
		expect(await addUser(admin, from, PASSWORD, 'neu', PASSWORD)).toEqual({ done: true });
		expect(await addUser(admin, from, PASSWORD, 'neu', PASSWORD)).toEqual({ done: false });
		for (let i = 0; i < 5; i++) expect(await addUser(admin, from, 'wrong-password', 'x', PASSWORD)).toBe('wrong');
		expect(await addUser(admin, from, PASSWORD, 'x', PASSWORD)).toEqual({ wait: 60 });
		expect(listUsers().map((u) => u.username)).toEqual(['admin', 'neu']);
	});

	it('never delete the last account', async () => {
		expect(await deleteUser(admin, address(), PASSWORD, admin.id)).toEqual({ done: false });
		expect(listUsers()).toHaveLength(1);
	});

	it('sign out the other devices after changing the password', async () => {
		await signIn();
		expect(await changePassword(admin, address(), PASSWORD, 'another-horse-2')).toEqual({ done: undefined });
		expect(otherSessions(admin)).toBe(0);
		expect(await login('admin', PASSWORD)).toBeNull();
		expect(await login('admin', 'another-horse-2')).not.toBeNull();
	});
});

describe('a password changed or reset while the old one is being checked', () => {
	/** Like scripts/reset-password.js: a new password, and every session ends */
	const reset = (hash: string) => {
		db.update(schema.users).set({ passwordHash: hash }).where(eq(schema.users.id, admin.id)).run();
		db.delete(schema.sessions).where(eq(schema.sessions.userId, admin.id)).run();
	};

	/** Starts an action, which reads the hash at once, and resets the password while it is being checked */
	async function during<T>(action: () => Promise<T>): Promise<T> {
		const fresh = await hashPassword('fresh-password-9');
		const running = action();
		reset(fresh);
		return running;
	}

	it('gives no session for the old password', async () => {
		expect(await during(() => login('admin', PASSWORD))).toBeNull();
		expect(sessionCount()).toBe(0);
	});

	it('stops a sensitive change', async () => {
		await addUser(admin, address(), PASSWORD, 'neu', PASSWORD);
		const { id } = listUsers().find((u) => u.username === 'neu')!;
		expect(await during(() => deleteUser(admin, address(), PASSWORD, id))).toBe('wrong');
		expect(listUsers()).toHaveLength(2);
	});

	it('lets only one of two changes at the same time win, from one device or two', async () => {
		let current = PASSWORD;
		for (const devices of [1, 2]) {
			const second = devices === 1 ? admin : await signIn('admin', current);
			const next = [`${current}-a`, `${current}-b`];
			const results = await Promise.all([
				changePassword(admin, address(), current, next[0]),
				changePassword(second, address(), current, next[1])
			]);
			expect(results.filter((r) => r === 'wrong')).toHaveLength(1);
			// The winner stays signed in, and its password is the one that counts
			expect(sessionCount()).toBe(1);
			const tokens = [await login('admin', next[0]), await login('admin', next[1])];
			expect(tokens.map(Boolean)).toEqual(results.map((r) => r !== 'wrong'));
			current = next[tokens.findIndex(Boolean)];
			clearFailures(['user:admin']);
			admin = await signIn('admin', current);
			deleteOtherSessions(admin);
		}
	});

	it('does nothing for a session that ended meanwhile', async () => {
		const running = addUser(admin, address(), PASSWORD, 'neu', PASSWORD);
		db.delete(schema.sessions).where(eq(schema.sessions.id, admin.sessionId)).run();
		expect(await running).toBe('wrong');
		expect(listUsers()).toHaveLength(1);
	});
});
