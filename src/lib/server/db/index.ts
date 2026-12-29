import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { config } from '../config';
import { log } from '../log';
import { backupBeforeMigrations } from './pre-update';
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
migrate(db, { migrationsFolder: config.migrationsPath });

export { schema };
