import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

		// One copy is enough, also after a restart
		vi.resetModules();
		(await import('./index')).sqlite.close();
		expect(readdirSync(join(dir, 'backups'))).toEqual([name]);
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

describe('opening a database that needs no migration', () => {
	beforeEach(() => {
		vi.stubEnv('BACKUP_DIR', '');
		const old = new Database(path);
		migrate(drizzle(old), { migrationsFolder: 'drizzle' });
		old.close();
	});

	/** Opens the database like a new start of the app */
	async function start() {
		vi.resetModules();
		const { sqlite } = await import('./index');
		sqlite.close();
	}

	it('copies it before the first start of a version, not on a restart', async () => {
		await start();
		const copies = readdirSync(join(dir, 'backups'));
		expect(copies).toEqual([expect.stringMatching(new RegExp(`-to-${__APP_VERSION__}\\.db$`))]);
		const copy = new Database(join(dir, 'backups', copies[0]), { readonly: true });
		expect(copy.prepare('select name from categories').all()).toEqual([{ name: 'Wohnen' }]);
		// The copy is from before anything was written
		expect(copy.pragma('user_version', { simple: true })).toBe(0);
		copy.close();

		await start();
		expect(readdirSync(join(dir, 'backups'))).toEqual(copies);
	});

	it('starts with an error in the log when the copy fails, and tries again on the next start', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		writeFileSync(join(dir, 'backups'), 'a file instead of a folder');
		await start();
		expect(error).toHaveBeenCalledWith(expect.stringMatching(/ERROR .*copy.*failed/i));

		rmSync(join(dir, 'backups'));
		await start();
		expect(readdirSync(join(dir, 'backups'))).toHaveLength(1);
		expect(error).toHaveBeenCalledTimes(1);
	});

	it('starts with an error in the log when the version cannot be noted, for example on a full disk', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.doMock('./pre-update', async (original) => ({
			...(await original<typeof import('./pre-update')>()),
			rememberVersion: () => {
				throw new Error('database or disk is full');
			}
		}));
		try {
			await start();
		} finally {
			vi.doUnmock('./pre-update');
		}
		expect(readdirSync(join(dir, 'backups'))).toHaveLength(1);
		expect(error).toHaveBeenCalledWith(expect.stringMatching(/ERROR .*disk is full/));
	});
});
