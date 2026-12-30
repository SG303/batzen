import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	backupBeforeMigrations,
	backupBeforeVersion,
	hasPendingMigrations,
	PRE_UPDATE_KEEP,
	rememberVersion,
	VERSION_KEEP
} from './pre-update';

let dir: string;
let sqlite: Database.Database;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'batzen-pre-update-'));
	sqlite = new Database(':memory:');
});

/** A copy of the migrations folder without the newest migration, like the previous release. */
function previousRelease(): string {
	const folder = join(dir, 'previous');
	cpSync('drizzle', folder, { recursive: true });
	const path = join(folder, 'meta/_journal.json');
	const journal = JSON.parse(readFileSync(path, 'utf8'));
	journal.entries.pop();
	writeFileSync(path, JSON.stringify(journal));
	return folder;
}

const at = (d: number, minute = 0) => new Date(2026, 9, d, 4, minute);

describe('backupBeforeMigrations', () => {
	it('skips a new database', () => {
		expect(hasPendingMigrations(sqlite, 'drizzle')).toBe(false);
		expect(backupBeforeMigrations(sqlite, 'drizzle', join(dir, 'backups'), at(27))).toBeNull();
	});

	it('skips a database that is up to date', () => {
		migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' });
		expect(backupBeforeMigrations(sqlite, 'drizzle', join(dir, 'backups'), at(27))).toBeNull();
	});

	it('copies a database that an update will migrate', () => {
		migrate(drizzle(sqlite), { migrationsFolder: previousRelease() });
		sqlite.prepare("insert into categories (name, color, sort) values ('Wohnen', 1, 1)").run();

		const backups = join(dir, 'backups');
		const name = backupBeforeMigrations(sqlite, 'drizzle', backups, at(27));
		expect(name).toBe('batzen-before-update-2026-10-27T0400.db');

		const copy = new Database(join(backups, name!), { readonly: true });
		expect(copy.prepare('select name from categories').all()).toEqual([{ name: 'Wohnen' }]);
		copy.close();
	});

	it('keeps only the newest copies and leaves nightly backups alone', () => {
		migrate(drizzle(sqlite), { migrationsFolder: previousRelease() });
		const backups = join(dir, 'backups');
		backupBeforeMigrations(sqlite, 'drizzle', backups, at(1));
		writeFileSync(join(backups, 'batzen-2026-10-01.db'), '');
		for (let d = 2; d <= PRE_UPDATE_KEEP + 2; d++) backupBeforeMigrations(sqlite, 'drizzle', backups, at(d));

		const files = readdirSync(backups).sort();
		expect(files).toContain('batzen-2026-10-01.db');
		expect(files.filter((n) => n.includes('before-update'))).toHaveLength(PRE_UPDATE_KEEP);
		expect(files).not.toContain('batzen-before-update-2026-10-01T0400.db');
	});
});

describe('backupBeforeVersion', () => {
	/** Starts `version` on the database like the app does and returns the copy it made */
	function start(version: string, now: Date) {
		const name = backupBeforeVersion(sqlite, version, join(dir, 'backups'), now);
		rememberVersion(sqlite, version);
		return name;
	}

	it('skips a new database', () => {
		expect(start('0.6.2', at(1))).toBeNull();
	});

	it('copies before the first start of a version, not before the next ones', () => {
		migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' });
		expect(start('0.6.2', at(1))).toBe('batzen-before-update-2026-10-01T040000-to-0.6.2.db');
		expect(start('0.6.2', at(2))).toBeNull();
		expect(start('0.10.0', at(3))).toBe('batzen-before-update-2026-10-03T040000-to-0.10.0.db');
	});

	it('copies again when going back and forward', () => {
		migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' });
		start('0.6.2', at(1));
		start('0.6.3', at(2));
		expect(start('0.6.2', at(3))).toBe('batzen-before-update-2026-10-03T040000-to-0.6.2.db');
		expect(start('0.6.3', at(4))).toBe('batzen-before-update-2026-10-04T040000-to-0.6.3.db');
	});

	it('keeps the newest copies by date and never removes nightly ones or those before migrations', () => {
		migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' });
		const backups = join(dir, 'backups');
		start('0.9.0', at(1));
		const others = ['batzen-2026-09-01.db', 'batzen-before-update-2026-09-01T0400.db'];
		for (const name of others) writeFileSync(join(backups, name), '');
		for (let i = 0; i < VERSION_KEEP; i++) start(`0.10.${i}`, at(2 + i));

		const files = readdirSync(backups);
		expect(files).toEqual(expect.arrayContaining(others));
		const copies = files.filter((n) => !others.includes(n));
		expect(copies).toHaveLength(VERSION_KEEP);
		expect(copies.some((n) => n.includes('0.9.0'))).toBe(false);
	});

	it('leaves the copies of versions alone when a copy before migrations is made', () => {
		migrate(drizzle(sqlite), { migrationsFolder: previousRelease() });
		const name = start('0.6.2', at(1));
		for (let d = 2; d <= PRE_UPDATE_KEEP + 2; d++) {
			backupBeforeMigrations(sqlite, 'drizzle', join(dir, 'backups'), at(d));
		}
		expect(readdirSync(join(dir, 'backups'))).toContain(name);
	});

	it('leaves no unfinished file behind when the copy fails', () => {
		migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' });
		const backups = join(dir, 'backups');
		// A folder with the name of the copy: it is written, but cannot get its name
		mkdirSync(join(backups, 'batzen-before-update-2026-10-01T040000-to-0.6.2.db', 'x'), { recursive: true });
		expect(() => backupBeforeVersion(sqlite, '0.6.2', backups, at(1))).toThrow(/EISDIR|ENOTEMPTY|EEXIST/);
		expect(readdirSync(backups)).toEqual(['batzen-before-update-2026-10-01T040000-to-0.6.2.db']);
	});
});
