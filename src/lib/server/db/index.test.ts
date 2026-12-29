import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let dir: string;
let path: string;

/** A database file as the previous release left it: with data, but without the newest migration */
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'batzen-db-'));
	path = join(dir, 'batzen.db');
	const previous = join(dir, 'previous');
	cpSync('drizzle', previous, { recursive: true });
	const journalPath = join(previous, 'meta/_journal.json');
	const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
	journal.entries.pop();
	writeFileSync(journalPath, JSON.stringify(journal));

	const old = new Database(path);
	migrate(drizzle(old), { migrationsFolder: previous });
	old.prepare("insert into categories (name, color, sort) values ('Wohnen', 1, 1)").run();
	old.close();
	vi.resetModules();
	vi.stubEnv('DATABASE_PATH', path);
	vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

const migrations = (db: Database.Database) =>
	(db.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number }).n;

describe('opening a database from the previous release', () => {
	it('copies it next to the database before migrating when BACKUP_DIR is not set', async () => {
		vi.stubEnv('BACKUP_DIR', '');
		const { sqlite } = await import('./index');

		const [name] = readdirSync(join(dir, 'backups'));
		expect(name).toMatch(/^batzen-before-update-.*\.db$/);
		const copy = new Database(join(dir, 'backups', name), { readonly: true });
		expect(copy.prepare('select name from categories').all()).toEqual([{ name: 'Wohnen' }]);
		expect(migrations(copy)).toBe(migrations(sqlite) - 1);
		copy.close();
		sqlite.close();
	});

	it('uses BACKUP_DIR when it is set', async () => {
		vi.stubEnv('BACKUP_DIR', join(dir, 'elsewhere'));
		const { sqlite } = await import('./index');
		expect(readdirSync(join(dir, 'elsewhere'))).toHaveLength(1);
		expect(existsSync(join(dir, 'backups'))).toBe(false);
		sqlite.close();
	});

	it('does not migrate when the copy fails', async () => {
		vi.stubEnv('BACKUP_DIR', '');
		writeFileSync(join(dir, 'backups'), 'a file instead of a folder');
		await expect(import('./index')).rejects.toThrow(/EEXIST|ENOTDIR/);
		const db = new Database(path, { readonly: true });
		const { entries } = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8'));
		expect(migrations(db)).toBe(entries.length - 1);
		db.close();
	});
});
