import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from './config.ts';

/** Without characters that are easily confused (0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * One-time code that proves access to the server when the first account is created. It lives only in
 * memory and in a file next to the database that its owner alone can read; it is never logged.
 */
let current: string | null = null;

/** Writes a fresh code and returns the path of the file. */
export function createSetupCode(): string {
	removeSetupCode();
	const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
	mkdirSync(dirname(config.setupCodePath), { recursive: true });
	// `wx`: always a new file, so the mode applies and nothing existing is written through
	writeFileSync(config.setupCodePath, `${code.slice(0, 4)}-${code.slice(4)}\n`, { mode: 0o600, flag: 'wx' });
	current = code;
	return config.setupCodePath;
}

export function removeSetupCode() {
	current = null;
	rmSync(config.setupCodePath, { force: true });
}

const sha256 = (value: string) => createHash('sha256').update(value).digest();

/** Case, spaces and hyphens do not matter when typing the code. */
export function isSetupCode(input: string): boolean {
	return current !== null && timingSafeEqual(sha256(input.toUpperCase().replace(/[\s-]/g, '')), sha256(current));
}
