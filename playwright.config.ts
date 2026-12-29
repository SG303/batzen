import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/** Fresh for every run. A file, not :memory:, because the code for the first account is next to the database. */
const data = join(tmpdir(), 'batzen-e2e');

export default defineConfig({
	testDir: './tests',
	workers: 1,
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } },
		{ name: 'mobile', use: { ...devices['Pixel 7'] } }
	],
	use: {
		// Without a choice the app follows the language of the browser
		locale: 'de-CH',
		baseURL: 'http://127.0.0.1:4175',
		launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
	},
	webServer: {
		command: `rm -rf '${data}' && npm run build && node build`,
		url: 'http://127.0.0.1:4175/einrichten',
		env: { DATABASE_PATH: join(data, 'batzen.db'), BACKUP_DIR: '', HOST: '127.0.0.1', PORT: '4175' },
		timeout: 120_000,
		reuseExistingServer: false
	}
});
