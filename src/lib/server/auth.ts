import type { Cookies } from '@sveltejs/kit';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { and, asc, count, eq, gte, lt, ne } from 'drizzle-orm';
import type { Message } from '#lib/i18n/index.ts';
import { db, schema } from './db';

const { users, sessions } = schema;

export type User = { id: number; username: string };
export type SignedIn = User & { sessionId: string };

/** Takes the write lock at once, so nothing changes between a check inside and the write that relies on it. */
export const exclusively = <T>(run: () => T): T => db.transaction(run, { behavior: 'immediate' });

/** Named after the app, because all ports of a host share their cookies. */
export const SESSION_COOKIE = 'batzen_session';
/** Name up to 0.4; another app on the same host may use it as well. */
const OLD_SESSION_COOKIE = 'session';
/** A session ends after this many days without use. */
export const SESSION_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;
/** Browsers cap cookie lifetime at 400 days; the server-side expiry is what counts. */
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

export const PASSWORD_MIN = 10;

// Passwords

const scryptAsync = promisify(scrypt) as (
	password: string,
	salt: Buffer,
	keylen: number,
	options: { N: number; r: number; p: number }
) => Promise<Buffer>;

const SCRYPT = { N: 16384, r: 8, p: 1 };
const KEYLEN = 64;

/** Format: scrypt$N$r$p$<salt base64>$<hash base64>. scripts/reset-password.js writes the same. */
export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const hash = await scryptAsync(password, salt, KEYLEN, SCRYPT);
	return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [algo, n, r, p, salt, hash] = stored.split('$');
	if (algo !== 'scrypt' || !salt || !hash) return false;
	const expected = Buffer.from(hash, 'base64');
	const actual = await scryptAsync(password, Buffer.from(salt, 'base64'), expected.length, {
		N: Number(n),
		r: Number(r),
		p: Number(p)
	});
	return timingSafeEqual(actual, expected);
}

/** Compared against when the user does not exist, so both cases take the same time. */
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

// Users

export function normalizeUsername(value: string): string {
	return value.trim().toLowerCase();
}

/** Returns an error message, or null when the username is acceptable. */
export function checkUsername(username: string): Message | null {
	if (!/^[a-z0-9._-]{2,32}$/.test(username)) {
		return { code: 'usernameInvalid' };
	}
	return null;
}

export function checkPassword(password: string, repeat: string): Message | null {
	if (password.length < PASSWORD_MIN) return { code: 'passwordTooShort', min: PASSWORD_MIN };
	if (password.length > 200) return { code: 'passwordTooLong' };
	if (password !== repeat) return { code: 'passwordsDiffer' };
	return null;
}

export function hasUsers(): boolean {
	return !!db.select({ id: users.id }).from(users).limit(1).get();
}

/** Month ('YYYY-MM') the first account was created, i.e. when the budget was taken into use; null without users. */
export function firstUserMonth(): string | null {
	const row = db.select({ createdAt: users.createdAt }).from(users).orderBy(asc(users.createdAt)).limit(1).get();
	return row ? row.createdAt.slice(0, 7) : null;
}

export function listUsers() {
	return db
		.select({ id: users.id, username: users.username, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt })
		.from(users)
		.orderBy(asc(users.username))
		.all();
}

/** Inserts a user and returns the id, or null when the name is taken. */
function insertUser(username: string, passwordHash: string): number | null {
	const row = db
		.insert(users)
		.values({ username, passwordHash, createdAt: new Date().toISOString() })
		.onConflictDoNothing()
		.returning({ id: users.id })
		.get();
	return row?.id ?? null;
}

/** Creates the first account and its session. Null when there already is one, also with two attempts at once. */
export async function createFirstUser(username: string, password: string): Promise<{ id: number; token: string } | null> {
	const passwordHash = await hashPassword(password);
	return exclusively(() => {
		const id = hasUsers() ? null : insertUser(username, passwordHash);
		return id === null ? null : { id, token: createSession(id) };
	});
}

/** Checks username and password and returns the token of a new session, or null. */
export async function login(username: string, password: string): Promise<string | null> {
	const row = db.select().from(users).where(eq(users.username, username)).get();
	const ok = await verifyPassword(password, row?.passwordHash ?? (await dummyHash));
	if (!row || !ok) return null;
	// The password may have been changed or reset during the check: only the checked hash counts
	return exclusively(() => {
		const { changes } = db
			.update(users)
			.set({ lastLoginAt: new Date().toISOString() })
			.where(and(eq(users.id, row.id), eq(users.passwordHash, row.passwordHash)))
			.run();
		return changes ? createSession(row.id) : null;
	});
}

export type Confirmed<T> = { done: T } | 'wrong' | { wait: number };

/**
 * Runs a sensitive change after checking the own password, throttled like the login. The change happens
 * only if the password and the session are still the same as when they were checked.
 */
async function confirmed<T>(user: SignedIn, client: string, password: string, run: () => T): Promise<Confirmed<T>> {
	const keys = attemptKeys(client, user.username);
	const wait = takeAttempt(keys);
	if (wait) return { wait };
	const row = db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id)).get();
	if (!row || !(await verifyPassword(password, row.hash))) return 'wrong';
	const result = exclusively((): Confirmed<T> => {
		const same = db
			.select({ id: users.id })
			.from(users)
			.innerJoin(sessions, and(eq(sessions.userId, users.id), eq(sessions.id, user.sessionId)))
			.where(and(eq(users.id, user.id), eq(users.passwordHash, row.hash)))
			.get();
		return same ? { done: run() } : 'wrong';
	});
	if (result !== 'wrong') clearFailures(keys);
	return result;
}

/** Whether the login of a request still exists; it may have ended since the request was read. */
export const isSignedIn = (user: SignedIn): boolean =>
	!!db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.id, user.sessionId), eq(sessions.userId, user.id))).get();

/** Changes the own password and signs out all other devices. */
export async function changePassword(user: SignedIn, client: string, current: string, password: string): Promise<Confirmed<void>> {
	const passwordHash = await hashPassword(password);
	return confirmed(user, client, current, () => {
		db.update(users).set({ passwordHash }).where(eq(users.id, user.id)).run();
		deleteOtherSessions(user);
	});
}

/** Adds an account; `done` is false when the name is taken. */
export async function addUser(user: SignedIn, client: string, current: string, username: string, password: string): Promise<Confirmed<boolean>> {
	const passwordHash = await hashPassword(password);
	return confirmed(user, client, current, () => insertUser(username, passwordHash) !== null);
}

/** Deletes an account with its sessions; `done` is false when it is the last one or unknown. */
export async function deleteUser(user: SignedIn, client: string, current: string, id: number): Promise<Confirmed<boolean>> {
	return confirmed(user, client, current, () => {
		const { n } = db.select({ n: count() }).from(users).get()!;
		return n > 1 && db.delete(users).where(eq(users.id, id)).run().changes > 0;
	});
}

// Sessions

const sessionId = (token: string) => createHash('sha256').update(token).digest('hex');

/** Creates a session and returns the token for the cookie. */
function createSession(userId: number): string {
	const token = randomBytes(32).toString('base64url');
	db.delete(sessions).where(lt(sessions.expiresAt, Date.now())).run();
	db.insert(sessions)
		.values({ id: sessionId(token), userId, expiresAt: Date.now() + SESSION_DAYS * DAY })
		.run();
	return token;
}

/** Returns the session's user and extends the session, or null when it is unknown or expired. */
export function validateSession(token: string): SignedIn | null {
	const id = sessionId(token);
	const row = db
		.select({ id: users.id, username: users.username, expiresAt: sessions.expiresAt })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(eq(sessions.id, id))
		.get();
	if (!row) return null;

	const now = Date.now();
	if (row.expiresAt < now) {
		db.delete(sessions).where(eq(sessions.id, id)).run();
		return null;
	}
	// Extend at most once a day to avoid a write on every request.
	if (row.expiresAt - now < (SESSION_DAYS - 1) * DAY) {
		db.update(sessions).set({ expiresAt: now + SESSION_DAYS * DAY }).where(eq(sessions.id, id)).run();
	}
	return { id: row.id, username: row.username, sessionId: id };
}

export function deleteSession(id: string) {
	db.delete(sessions).where(eq(sessions.id, id)).run();
}

/** Signs out every other device of the user. */
export function deleteOtherSessions(user: SignedIn) {
	db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, user.sessionId))).run();
}

/** On how many other devices the user is signed in */
export function otherSessions(user: SignedIn): number {
	const others = and(eq(sessions.userId, user.id), ne(sessions.id, user.sessionId), gte(sessions.expiresAt, Date.now()));
	return db.select({ n: count() }).from(sessions).where(others).get()!.n;
}

/**
 * adapter-node always reports https, but the app also runs over plain http in the home network,
 * where browsers drop Secure cookies. Session cookies are only set and cleared on form posts,
 * whose Origin header (required by hooks.server.ts) tells the real scheme.
 */
function cookieOptions(request: Request) {
	const secure = request.headers.get('origin')?.startsWith('https:') ?? false;
	return { path: '/', httpOnly: true, sameSite: 'lax', secure } as const;
}

export function setSessionCookie(cookies: Cookies, request: Request, token: string) {
	cookies.set(SESSION_COOKIE, token, { ...cookieOptions(request), maxAge: COOKIE_MAX_AGE });
	// Tidies up after an update from 0.4: ends the session of the old cookie, if it is one of this app
	const old = cookies.get(OLD_SESSION_COOKIE);
	if (old && db.delete(sessions).where(eq(sessions.id, sessionId(old))).run().changes) {
		cookies.delete(OLD_SESSION_COOKIE, cookieOptions(request));
	}
}

export function clearSessionCookie(cookies: Cookies, request: Request) {
	cookies.delete(SESSION_COOKIE, cookieOptions(request));
}

// Throttling password attempts (in memory, per client address and per username)

const MAX_FAILURES = 5;
const LOCK_MS = 60 * 1000;
/** Failed attempts older than this are forgotten. */
const FORGET_MS = 15 * 60 * 1000;
/** Upper bound for tracked keys, so a flood of addresses or names cannot fill the memory. */
const MAX_KEYS = 10_000;
/** In insertion order, oldest attempt first. */
const failures = new Map<string, { count: number; lockedUntil: number; last: number }>();

/**
 * Keys a password attempt counts under. The username key also limits attackers with many
 * addresses, and behind a reverse proxy, where every client has the proxy's address.
 */
export function attemptKeys(client: string, username: string): string[] {
	return [`ip:${client}`, `user:${username}`];
}

function lockedFor(key: string, now: number): number {
	const entry = failures.get(key);
	if (!entry) return 0;
	const left = entry.lockedUntil - now;
	if (left > 0) return Math.ceil(left / 1000);
	if (entry.lockedUntil || now - entry.last > FORGET_MS) failures.delete(key);
	return 0;
}

/**
 * Counts a password attempt under every key before the password is checked, so parallel requests
 * cannot slip past the limit. Returns the seconds until the next attempt is allowed (and counts
 * nothing), or 0. After a correct password, clearFailures takes the attempt back.
 */
export function takeAttempt(keys: string[], now = Date.now()): number {
	const wait = Math.max(0, ...keys.map((key) => lockedFor(key, now)));
	if (wait) return wait;
	for (const key of keys) {
		const entry = failures.get(key) ?? { count: 0, lockedUntil: 0, last: 0 };
		entry.count++;
		entry.last = now;
		if (entry.count >= MAX_FAILURES) {
			entry.count = 0;
			entry.lockedUntil = now + LOCK_MS;
		}
		failures.delete(key);
		failures.set(key, entry);
	}
	if (failures.size > MAX_KEYS) {
		for (const key of failures.keys()) lockedFor(key, now);
		for (const key of failures.keys()) {
			if (failures.size <= MAX_KEYS) break;
			failures.delete(key);
		}
	}
	return 0;
}

export function clearFailures(keys: string[]) {
	for (const key of keys) failures.delete(key);
}
