import type Database from 'better-sqlite3';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const FILE = /^batzen-before-update-[\dT-]+\.db$/;

/** How many copies from before updates are kept */
export const PRE_UPDATE_KEEP = 5;

const VERSION_FILE = /^batzen-before-update-[\dT-]+-to-[\d.]+\.db$/;

/** How many copies from before the first start of a version without migrations are kept */
export const VERSION_KEEP = 3;

/** Writes the copy under a temporary name first, so a file with the final name is always complete. */
function writeCopy(sqlite: Database.Database, dir: string, name: string) {
	mkdirSync(dir, { recursive: true });
	const tmp = join(dir, `.${name}.tmp`);
	rmSync(tmp, { force: true });
	try {
		sqlite.prepare('VACUUM INTO ?').run(tmp);
		renameSync(tmp, join(dir, name));
	} catch (e) {
		rmSync(tmp, { force: true });
		throw e;
	}
}

/** Deletes all but the newest `keep` files that match; the names sort by time. */
function prune(dir: string, file: RegExp, keep: number) {
	const old = readdirSync(dir).filter((n) => file.test(n)).sort().reverse().slice(keep);
	for (const n of old) rmSync(join(dir, n));
}

/** Local time as YYYY-MM-DDTHHMMSS */
function timestamp(now: Date): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/** True if the migrations folder has migrations the database has not applied yet. */
export function hasPendingMigrations(sqlite: Database.Database, migrationsFolder: string): boolean {
	const journal = JSON.parse(readFileSync(join(migrationsFolder, 'meta/_journal.json'), 'utf8'));
	const latest = Math.max(...journal.entries.map((e: { when: number }) => e.when));
	const table = sqlite
		.prepare("select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'")
		.get();
	// A new database has nothing worth keeping
	if (!table) return false;
	const row = sqlite.prepare('select max(created_at) as at from __drizzle_migrations').get() as {
		at: number | null;
	};
	return Number(row.at ?? 0) < latest;
}

/**
 * Copies the database to `<dir>/batzen-before-update-YYYY-MM-DDTHHMM.db` when an update brings
 * migrations, so a release that damages the data can be undone. Keeps the newest PRE_UPDATE_KEEP
 * copies; the nightly backups in the same folder are left alone. Returns the file name or null.
 */
export function backupBeforeMigrations(
	sqlite: Database.Database,
	migrationsFolder: string,
	dir: string,
	now = new Date()
): string | null {
	if (!hasPendingMigrations(sqlite, migrationsFolder)) return null;
	const name = `batzen-before-update-${timestamp(now).slice(0, -2)}.db`;
	writeCopy(sqlite, dir, name);
	prune(dir, FILE, PRE_UPDATE_KEEP);
	return name;
}

/** The version as one number for `PRAGMA user_version`: 1.2.3 is 1002003 */
function versionNumber(version: string): number {
	const [major, minor, patch] = version.split('.').map(Number);
	return major * 1_000_000 + minor * 1000 + patch;
}

/** True unless `version` was the last one to start on this database. */
function isOtherVersion(sqlite: Database.Database, version: string): boolean {
	return sqlite.pragma('user_version', { simple: true }) !== versionNumber(version);
}

/**
 * Copies the database to `<dir>/batzen-before-update-YYYY-MM-DDTHHMMSS-to-<version>.db` when another
 * version ran on it before. Keeps the newest VERSION_KEEP of these copies and touches no others.
 * Returns the file name or null.
 */
export function backupBeforeVersion(
	sqlite: Database.Database,
	version: string,
	dir: string,
	now = new Date()
): string | null {
	// A new database has nothing worth keeping
	if (!sqlite.prepare("select 1 from sqlite_master where type = 'table'").get()) return null;
	if (!isOtherVersion(sqlite, version)) return null;
	const name = `batzen-before-update-${timestamp(now)}-to-${version}.db`;
	writeCopy(sqlite, dir, name);
	prune(dir, VERSION_FILE, VERSION_KEEP);
	return name;
}

/**
 * Notes in the database that `version` started on it, so its next start needs no copy. It is in the
 * database and not in a file next to it, because it has to match after a backup is restored.
 */
export function rememberVersion(sqlite: Database.Database, version: string) {
	if (isOtherVersion(sqlite, version)) sqlite.pragma(`user_version = ${versionNumber(version)}`);
}
