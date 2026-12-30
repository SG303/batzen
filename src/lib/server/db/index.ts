import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { config } from '../config';
import { log } from '../log';
import { backupBeforeMigrations, backupBeforeVersion, rememberVersion } from './pre-update';
import * as schema from './schema';

mkdirSync(dirname(config.databasePath), { recursive: true });

/** The raw connection, for things Drizzle does not cover (backups). */
export const sqlite = new Database(config.databasePath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });

// Throws if the copy fails, so an update never migrates without it
const copy = backupBeforeMigrations(sqlite, config.migrationsPath, config.preUpdateDir);
if (copy) log.info(`Database copied to ${join(config.preUpdateDir, copy)} before migrating`);
const copied = copy !== null || copyBeforeVersion();
migrate(db, { migrationsFolder: config.migrationsPath });
if (copied) {
	try {
		rememberVersion(sqlite, __APP_VERSION__);
	} catch (e) {
		// Only means one more copy on the next start
		log.error('The version could not be noted in the database', e);
	}
}

/**
 * The copy before the first start of a version that does not migrate. If it fails, the app starts all
 * the same: the database keeps its form, so the previous version can still be used, and a full disk
 * must not lock the user out. The next start tries again. Returns false if it failed.
 */
function copyBeforeVersion(): boolean {
	try {
		const name = backupBeforeVersion(sqlite, __APP_VERSION__, config.preUpdateDir);
		if (name) log.info(`Database copied to ${join(config.preUpdateDir, name)} before the first start of ${__APP_VERSION__}`);
		return true;
	} catch (e) {
		log.error(`The copy of the database before the first start of ${__APP_VERSION__} failed, starting without it`, e);
		return false;
	}
}

export { schema };
