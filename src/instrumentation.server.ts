import { exit } from 'node:process';
import { log } from '#lib/server/log.ts';

/**
 * SvelteKit runs this file before the web server and the app are loaded, so invalid settings stop the
 * start before anything opens the database or listens.
 */
try {
	await import('#lib/server/config.ts');
} catch (e) {
	// Not checked with instanceof: the class belongs to the module that failed to load
	const problems = (e as { problems?: string[] }).problems;
	if (!problems) throw e;
	for (const problem of problems) log.error(`Invalid setting: ${problem}`);
	log.error('Batzen does not start until the settings are corrected, see .env.example');
	exit(1);
}
