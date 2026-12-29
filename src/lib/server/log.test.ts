import { describe, expect, it } from 'vitest';
import { formatLine } from './log';

const now = new Date('2026-12-29T09:30:00+01:00');

describe('formatLine', () => {
	it('starts with the UTC time and the level', () => {
		expect(formatLine('INFO', 'Started', undefined, now)).toBe('2026-12-29T08:30:00.000Z INFO Started');
	});

	it('keeps an error with its stack on one line', () => {
		const line = formatLine('ERROR', 'Backup failed', new Error('disk\nfull'), now);
		expect(line).toMatch(/^2026-12-29T08:30:00\.000Z ERROR Backup failed: Error: disk \| full \| at /);
		expect(line).not.toContain('\n');
	});
});
