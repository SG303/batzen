import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { createAccount, credentials, origin, revokeKeys } from './setup';

const headers = { origin };
const signIn = (request: APIRequestContext, form = credentials) => request.post('/anmelden', { form, headers });
const open = async (page: Page) => {
	await page.goto('/einstellungen', { waitUntil: 'networkidle' });
	await page.locator('summary').filter({ hasText: 'API-Schlüssel' }).click();
};

/** Creates a key the way people do and returns it */
async function create(page: Page, name: string): Promise<string> {
	await open(page);
	await page.locator('summary').filter({ hasText: 'Neuer Schlüssel' }).click();
	await page.getByLabel('Für welches Programm?').fill(name);
	await page.getByRole('button', { name: 'Schlüssel erstellen' }).click();
	return page.locator('[data-key]').innerText();
}

test.beforeAll(({ request }) => createAccount(request));
test.afterAll(({ request }) => revokeKeys(request));

test.beforeEach(async ({ page }) => {
	await signIn(page.request);
	await page.request.post('/einstellungen?/sample', { headers, form: {} });
});

test('a key is shown once, reads, and stops at once when it is revoked', async ({ page, playwright, isMobile }) => {
	const name = `life-hub ${isMobile ? 'phone' : 'pc'}`;
	const key = await create(page, name);
	expect(key).toMatch(/^batzen_[\w-]{43}$/);
	await page.getByRole('button', { name: 'Kopieren' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Kopiert' })).toBeVisible();
	await page.getByRole('button', { name: 'Fertig' }).click();
	await expect(page.getByText(key)).toHaveCount(0);

	const program = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { authorization: `Bearer ${key}` } });
	const overview = await program.get('/api/v1/overview');
	expect(overview.headers()['cache-control']).toBe('no-store');
	expect(Object.keys(await overview.json())).toEqual(['month', 'currency', 'freePerMonth']);
	const { bills } = await (await program.get('/api/v1/bills?months=12')).json();
	expect(bills.length).toBeGreaterThan(5);
	expect(await (await program.get('/api/v1/check-in')).json()).toEqual({ due: expect.any(Boolean) });
	expect((await (await program.get('/api/v1/openapi.json')).json()).openapi).toBe('3.1.0');
	for (const months of ['0', '13', 'x', '1.5', '-1']) expect((await program.get(`/api/v1/bills?months=${months}`)).status(), months).toBe(400);

	await open(page);
	await expect(page.getByText(key)).toHaveCount(0);
	const row = page.getByRole('button', { name: new RegExp(`^${name} zuletzt benutzt am`) });
	await row.click();
	await page.getByRole('button', { name: 'Schlüssel widerrufen' }).click();
	await expect(page.getByRole('status').filter({ hasText: `«${name}» widerrufen` })).toBeVisible();
	await expect(row).toHaveCount(0);
	expect((await program.get('/api/v1/overview')).status()).toBe(401);
	await program.dispose();
});

test('a key opens nothing else, and with a key the cookie does not count', async ({ page, playwright }) => {
	const key = await create(page, 'Grenzen');
	const session = await page.context().storageState();
	const bearer = (value: string, storageState?: typeof session) =>
		playwright.request.newContext({ baseURL: origin, storageState, maxRedirects: 0, extraHTTPHeaders: { authorization: value } });
	const code = async (r: { json: () => Promise<{ error: { code: string } }> }) => (await r.json()).error.code;

	// Closed to keys: pages, their data, the export, every action; with the key alone and with a valid cookie
	for (const program of [await bearer(`Bearer ${key}`), await bearer(`Bearer ${key}`, session)]) {
		for (const path of ['/', '/posten', '/posten/__data.json', '/einstellungen', '/export', '/verlauf/2025', '/nothing']) {
			const response = await program.get(path);
			expect([response.status(), await code(response)], path).toEqual([403, 'session_required']);
		}
		for (const path of ['/einstellungen?/createKey', '/einstellungen?/revokeKey', '/einstellungen?/changePassword', '/posten?/createItem', '/rueckgaengig']) {
			for (const extra of [{}, headers]) expect((await program.post(path, { form: { name: 'x' }, headers: extra })).status(), path).toBe(403);
		}
		expect((await program.post('/api/v1/overview', { form: {} })).status()).toBe(405);
		expect((await program.get('/api/v1/items')).status()).toBe(404);
		await program.dispose();
	}

	// Wrong, revoked or empty: 401, even if a valid cookie comes along
	for (const value of ['Bearer', 'Bearer ', 'Bearer wrong', `Bearer ${key}x`, `Bearer ${key.slice(0, -1)}`]) {
		for (const state of [undefined, session]) {
			const program = await bearer(value, state);
			for (const path of ['/api/v1/overview', '/posten', '/export']) {
				const response = await program.get(path);
				expect([response.status(), await code(response)], `${value} ${path}`).toEqual([401, 'invalid_key']);
			}
			await program.dispose();
		}
	}

	// A wrong Origin is refused even with a key; without a key and login there is no detour to the login page
	const program = await bearer(`Bearer ${key}`);
	expect((await program.post('/posten?/createItem', { form: {}, headers: { origin: 'http://evil.example' } })).status()).toBe(403);
	await program.dispose();
	const nobody = await playwright.request.newContext({ baseURL: origin, maxRedirects: 0 });
	for (const path of ['/api/v1/overview', '/api/v1/items']) {
		const response = await nobody.get(path);
		expect([response.status(), await code(response)], path).toEqual([401, 'not_signed_in']);
	}
	expect((await nobody.get('/posten')).status()).toBe(303);
	expect((await nobody.get('/api/health')).ok()).toBeTruthy();
	await nobody.dispose();
	// The browser of a person may read the description
	expect((await page.request.get('/api/v1/openapi.json')).ok()).toBeTruthy();
});

test('keys of all users are listed with their name and end with the user', async ({ page, browser, playwright }) => {
	const partner = { username: 'keypartner', password: 'second-password-123' };
	await page.request.post('/einstellungen?/addUser', { headers, form: { ...partner, current: credentials.password } });
	const theirs = await browser.newContext({ baseURL: origin, locale: 'de-CH' });
	await signIn(theirs.request, partner);
	const key = await create(await theirs.newPage(), 'Partnerprogramm');

	await open(page);
	await page.getByRole('button', { name: /^Partnerprogramm/ }).click();
	await expect(page.getByText('von «keypartner»')).toBeVisible();
	const program = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { authorization: `Bearer ${key}` } });
	expect((await program.get('/api/v1/check-in')).ok()).toBeTruthy();

	await page.locator('summary').filter({ hasText: 'Benutzer' }).click();
	await page.getByRole('button', { name: 'Benutzer keypartner löschen' }).click();
	await page.locator('#delete-current').fill(credentials.password);
	await page.getByRole('button', { name: 'Löschen', exact: true }).click();
	await expect(page.locator('#delete-current')).toHaveCount(0);
	await expect(page.getByText('keypartner', { exact: true })).toHaveCount(0);
	expect((await program.get('/api/v1/check-in')).status()).toBe(401);
	await program.dispose();
	await theirs.close();
});
