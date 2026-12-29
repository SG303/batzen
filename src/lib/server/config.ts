import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { env } from 'node:process';

/**
 * The settings from the environment, read and checked once at startup (see instrumentation.server.ts).
 * Every setting is listed in .env.example. An empty value counts as not set.
 */
export interface Config {
	databasePath: string;
	migrationsPath: string;
	/** File with the one-time code for the first account, next to the database */
	setupCodePath: string;
	/** Folder of the nightly backups; null turns them off */
	backupDir: string | null;
	/** Folder of the copies taken before an update changes the database; never off */
	preUpdateDir: string;
	backupHour: number;
	backupKeep: number;
}

/** Lists every invalid setting with its name and what is allowed, never with its value. */
export class SettingsError extends Error {
	constructor(readonly problems: string[]) {
		super(`Invalid settings: ${problems.join('; ')}`);
	}
}

const DEFAULT_DATABASE = 'data/batzen.db';

type Env = Record<string, string | undefined>;

/**
 * @param zone the time zone Node actually uses; it has none when TZ is unknown (and then runs in UTC)
 */
export function readConfig(env: Env, zone: string | undefined): Config {
	const problems: string[] = [];
	const value = (name: string) => env[name]?.trim() || undefined;

	function integer(name: string, fallback: number, min: number, max = Number.MAX_SAFE_INTEGER): number {
		const raw = value(name);
		if (raw === undefined) return fallback;
		const number = /^\d+$/.test(raw) ? Number(raw) : NaN;
		if (number >= min && number <= max) return number;
		problems.push(`${name} must be a whole number ${max === Number.MAX_SAFE_INTEGER ? `of ${min} or more` : `from ${min} to ${max}`}`);
		return fallback;
	}

	const databasePath = value('DATABASE_PATH') ?? DEFAULT_DATABASE;
	const migrationsPath = value('MIGRATIONS_PATH') ?? 'drizzle';
	if (!existsSync(join(migrationsPath, 'meta/_journal.json'))) {
		problems.push('MIGRATIONS_PATH must be the folder with the database migrations (drizzle)');
	}
	const backupDir = value('BACKUP_DIR') ?? null;
	const backupHour = integer('BACKUP_HOUR', 3, 0, 23);
	const backupKeep = integer('BACKUP_KEEP', 30, 1);

	// The web server reads these two itself, also when they are empty; here they are only checked
	if (env.PORT !== undefined) {
		integer('PORT', 3000, 1, 65535);
		if (!env.PORT.trim()) problems.push('PORT must be a whole number from 1 to 65535');
	}
	if (env.BODY_SIZE_LIMIT !== undefined && !/^(\d+(\.\d+)?[KMG]?|Infinity)$/i.test(env.BODY_SIZE_LIMIT)) {
		problems.push('BODY_SIZE_LIMIT must be a number of bytes, optionally with K, M or G (e.g. 10M), or Infinity');
	}
	if (value('TZ') && (!zone || zone === 'Etc/Unknown')) {
		problems.push('TZ must be a time zone name such as Europe/Zurich');
	}

	if (problems.length) throw new SettingsError(problems);
	return {
		databasePath,
		migrationsPath,
		setupCodePath: join(dirname(databasePath === ':memory:' ? DEFAULT_DATABASE : databasePath), 'setup-code'),
		backupDir,
		preUpdateDir: backupDir ?? join(dirname(databasePath), 'backups'),
		backupHour,
		backupKeep
	};
}

export const config = readConfig(env, Intl.DateTimeFormat().resolvedOptions().timeZone);
