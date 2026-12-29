import { createHash, randomBytes } from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import { exclusively, isSignedIn, type SignedIn } from './auth.ts';
import { db, schema } from './db/index.ts';

const { apiKeys, users } = schema;

export const KEY_PREFIX = 'batzen_';
export const KEY_NAME_MAX = 60;
/** More than anybody needs; a limit so the list stays one */
export const KEYS_MAX = 30;
/** `lastUsedAt` is written at most this often. */
const USED_EVERY = 60_000;

/** What the settings show about a key. The key itself is returned only once, when it is created. */
export interface ApiKey {
	id: number;
	name: string;
	/** Who created it; the key ends with this user */
	username: string;
	createdAt: string;
	lastUsedAt: string | null;
}

// Keys are 256 random bits, so a plain hash is enough: there is nothing to guess
const hash = (key: string) => createHash('sha256').update(key).digest('hex');

export function listKeys(): ApiKey[] {
	const { id, name, createdAt, lastUsedAt } = apiKeys;
	return db
		.select({ id, name, username: users.username, createdAt, lastUsedAt })
		.from(apiKeys)
		.innerJoin(users, eq(users.id, apiKeys.userId))
		.orderBy(id)
		.all();
}

/** Creates a key and returns it, the only time it can be read; null when there are too many or the login ended. */
export function createKey(user: SignedIn, name: string): string | null {
	const key = KEY_PREFIX + randomBytes(32).toString('base64url');
	return exclusively(() => {
		if (!isSignedIn(user) || db.select({ n: count() }).from(apiKeys).get()!.n >= KEYS_MAX) return null;
		db.insert(apiKeys).values({ name, keyHash: hash(key), userId: user.id, createdAt: new Date().toISOString() }).run();
		return key;
	});
}

/** Revokes a key with immediate effect and returns its name; null when it is already gone. */
export function revokeKey(id: number): string | null {
	return db.delete(apiKeys).where(eq(apiKeys.id, id)).returning({ name: apiKeys.name }).get()?.name ?? null;
}

/** Whether a key sent with a request is valid. Notes the time of use. */
export function useKey(key: string, now = new Date()): boolean {
	const row = db
		.select({ id: apiKeys.id, lastUsedAt: apiKeys.lastUsedAt })
		.from(apiKeys)
		.where(eq(apiKeys.keyHash, hash(key)))
		.get();
	if (!row) return false;
	if (!row.lastUsedAt || now.getTime() - Date.parse(row.lastUsedAt) >= USED_EVERY) {
		db.update(apiKeys).set({ lastUsedAt: now.toISOString() }).where(eq(apiKeys.id, row.id)).run();
	}
	return true;
}

/**
 * The key of an `Authorization: Bearer` header: empty when there is none after the word, undefined when the
 * request has no such header. Without a regular expression, so a very long header costs nothing.
 */
export function bearerToken(header: string | null): string | undefined {
	if (header === null) return undefined;
	const trimmed = header.trim();
	const space = trimmed.indexOf(' ');
	const scheme = space < 0 ? trimmed : trimmed.slice(0, space);
	return scheme.toLowerCase() === 'bearer' ? trimmed.slice(scheme.length).trim() : undefined;
}
