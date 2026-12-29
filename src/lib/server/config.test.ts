import { describe, expect, it } from 'vitest';
import { readConfig, SettingsError } from './config';

function problems(env: Record<string, string>, zone: string | undefined = 'Europe/Zurich'): string[] {
	try {
		readConfig(env, zone);
	} catch (e) {
		if (e instanceof SettingsError) return e.problems;
		throw e;
	}
	return [];
}

describe('readConfig', () => {
	it('has a default for every setting', () => {
		expect(readConfig({}, 'Europe/Zurich')).toEqual({
			databasePath: 'data/batzen.db',
			migrationsPath: 'drizzle',
			setupCodePath: 'data/setup-code',
			backupDir: null,
			preUpdateDir: 'data/backups',
			backupHour: 3,
			backupKeep: 30
		});
	});

	it('puts the setup code next to the database', () => {
		expect(readConfig({ DATABASE_PATH: '/data/batzen.db' }, 'Europe/Zurich').setupCodePath).toBe('/data/setup-code');
		expect(readConfig({ DATABASE_PATH: ':memory:' }, 'Europe/Zurich').setupCodePath).toBe('data/setup-code');
	});

	it('accepts the settings of the Docker image', () => {
		const env = { DATABASE_PATH: '/data/batzen.db', BACKUP_DIR: '/backups', PORT: '3000', TZ: 'Europe/Zurich', BODY_SIZE_LIMIT: '10M' };
		expect(readConfig(env, 'Europe/Zurich')).toMatchObject({ databasePath: '/data/batzen.db', backupDir: '/backups', preUpdateDir: '/backups' });
	});

	it('treats empty values as not set', () => {
		const env = { DATABASE_PATH: '', MIGRATIONS_PATH: '', BACKUP_DIR: '', BACKUP_HOUR: '', BACKUP_KEEP: ' ', TZ: '' };
		expect(readConfig(env, 'Etc/Unknown')).toEqual(readConfig({}, 'Europe/Zurich'));
	});

	it('accepts the limits of a range', () => {
		expect(readConfig({ BACKUP_HOUR: '0', BACKUP_KEEP: '1', PORT: '65535' }, 'UTC')).toMatchObject({ backupHour: 0, backupKeep: 1 });
		expect(readConfig({ BACKUP_HOUR: '23' }, 'UTC').backupHour).toBe(23);
		for (const BODY_SIZE_LIMIT of ['0', '524288', '512K', '1.5m', '1G', 'Infinity']) expect(problems({ BODY_SIZE_LIMIT })).toEqual([]);
	});

	it.each([
		['BACKUP_HOUR', ['24', '-1', '3.5', '03:00', 'abc']],
		['BACKUP_KEEP', ['0', '-5', 'all', '1e3']],
		['PORT', ['0', '65536', 'abc', '']],
		['BODY_SIZE_LIMIT', ['', '10 MB', 'M', '-1', 'abc']],
		['MIGRATIONS_PATH', ['/does/not/exist']]
	])('rejects an invalid %s and names only the setting', (name, values) => {
		for (const value of values) {
			const found = problems({ [name]: value });
			expect(found, `${name}=${value}`).toHaveLength(1);
			expect(found[0]).toMatch(new RegExp(`^${name} must be `));
			if (value.length > 2) expect(found[0]).not.toContain(value);
		}
	});

	it('rejects a time zone Node does not know', () => {
		expect(() => readConfig({ TZ: 'Mars/Olympus' }, undefined)).toThrow('TZ must be');
		expect(problems({ TZ: 'Mars/Olympus' }, 'Etc/Unknown')).toEqual(['TZ must be a time zone name such as Europe/Zurich']);
	});

	it('reports all invalid settings at once', () => {
		expect(problems({ BACKUP_HOUR: 'x', BACKUP_KEEP: 'y', PORT: 'z' })).toHaveLength(3);
	});
});
