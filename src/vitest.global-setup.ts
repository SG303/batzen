import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Gives each test run its own temp folder and removes it at the end, after all test files and
 * their databases are done, also when tests fail. Tests just use `tmpdir()`.
 */
export default function setup() {
	const before = process.env.TMPDIR;
	const dir = mkdtempSync(join(tmpdir(), 'batzen-test-'));
	// The test workers start after this and inherit the variable
	process.env.TMPDIR = dir;

	return () => {
		if (before === undefined) delete process.env.TMPDIR;
		else process.env.TMPDIR = before;
		rmSync(dir, { recursive: true, force: true });
	};
}
