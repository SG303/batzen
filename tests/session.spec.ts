import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { createAccount, credentials, origin } from './setup';

const second = { username: 'second', password: 'second-password-123' };
const headers = { origin };
const budget = {
	categories: [{ id: 1, name: 'Wohnen', color: 1, sort: 1 }, { id: 2, name: 'Freizeit', color: 2, sort: 2 }],
	items: ['Miete', 'Strom', 'Internet'].map((name, i) => ({
		id: i + 1, name, categoryId: 1, kind: 'fixed', assetId: null, reserve: true,
		versions: [{ id: i + 1, from: '2024-01', amount: 100_000, interval: 'monthly', share: 100, dueMonth: null, note: null, ended: false }]
	})),
	incomes: [], assets: [], checkIns: [], goals: [], scenarios: []
};
const file = { name: 'export.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(budget)) };

const signIn = (request: APIRequestContext, who = credentials) => request.post('/anmelden', { form: who, headers });
const exported = async (page: Page) => (await page.request.get('/export')).json();
const names = async (page: Page) => (await exported(page)).items.map((i: { name: string }) => i.name);
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Kurz neu anmelden' });
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'networkidle' });

/** Ends the login of the page the way it happens in real life: from another device */
async function expire(page: Page) {
	const other = await page.context().browser()!.newContext({ baseURL: origin });
	await signIn(other.request);
	await other.request.post('/einstellungen?/signOutOthers', { headers, form: {} });
	await other.close();
}

async function logIn(page: Page, { username, password } = credentials) {
	await sheet(page).getByLabel('Benutzername').fill(username);
	await sheet(page).getByLabel('Passwort').fill(password);
	await sheet(page).getByRole('button', { name: 'Anmelden' }).click();
}

async function newItem(page: Page, name: string) {
	await open(page, '/posten?neu=1');
	await page.getByLabel('Name', { exact: true }).fill(name);
	await page.getByLabel('Betrag in CHF').fill('50');
}
const create = (page: Page) => page.getByRole('button', { name: 'Posten erfassen' });

test.beforeAll(({ request }) => createAccount(request));

test.beforeEach(async ({ page }) => {
	await signIn(page.request);
	await page.request.post('/einstellungen?/addUser', { headers, form: { ...second, current: credentials.password } });
	expect((await page.request.post('/einstellungen?/restore', { headers, multipart: { file } })).ok()).toBeTruthy();
});

test('a half finished check-in survives, a wrong password included, and is saved once', async ({ page }) => {
	await open(page, '/check-in');
	await page.getByRole('button', { name: /Einträge durchgehen/ }).click();
	await page.getByRole('button', { name: /Stimmt so/ }).click();
	await expire(page);
	await page.getByRole('button', { name: 'Anderer Betrag' }).click();
	await page.getByLabel('Betrag in CHF').fill('77');
	await page.getByRole('button', { name: 'Übernehmen' }).click();
	await page.getByRole('button', { name: /Stimmt so/ }).click();
	await page.getByLabel('Notiz zu diesem Check-in').fill('Halb fertig');
	await page.getByRole('button', { name: 'Check-in abschliessen' }).click();

	await expect(sheet(page).getByLabel('Benutzername')).toHaveValue(credentials.username);
	await expect(sheet(page).getByLabel('Passwort')).toBeFocused();
	await logIn(page, { ...credentials, password: 'wrong-password' });
	await expect(sheet(page).getByRole('alert')).toHaveText('Benutzername oder Passwort ist falsch.');
	await expect(sheet(page).getByLabel('Passwort')).toHaveValue('');
	await logIn(page);
	await expect(page).toHaveURL(/stand=\d+$/);
	await expect(sheet(page)).toBeHidden();

	const { checkIns, items } = await exported(page);
	expect(checkIns.map((c: { note: string }) => c.note)).toEqual(['Halb fertig']);
	expect(items.map((i: { versions: unknown[] }) => i.versions.length).sort()).toEqual([1, 1, 2]);
});

test('an open form is saved exactly once, also after a double click', async ({ page }) => {
	await newItem(page, 'Velo');
	await expire(page);
	await create(page).dblclick();
	await logIn(page);
	await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
	await page.waitForLoadState('networkidle');
	expect((await names(page)).filter((n: string) => n === 'Velo')).toHaveLength(1);
});

test('several waiting requests share one login and are all sent once', async ({ page }) => {
	await open(page, '/einstellungen');
	await page.locator('summary').filter({ hasText: 'Kategorien' }).click();
	await page.getByPlaceholder('Neue Kategorie').fill('Garten');
	await expire(page);
	await page.evaluate(() => {
		document.querySelector<HTMLButtonElement>('button[value=down]')!.click();
		document.querySelector<HTMLInputElement>('input[placeholder="Neue Kategorie"]')!.form!.requestSubmit();
	});
	await logIn(page);
	await expect(page.getByLabel('Name der Kategorie')).toHaveCount(3);
	await expect(sheet(page)).toBeHidden();
	await expire(page);
	await page.getByPlaceholder('Neue Kategorie').fill('Keller');
	await page.getByRole('button', { name: 'Hinzufügen' }).first().click();
	await page.getByRole('button', { name: 'Später' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Nicht gespeichert' })).toBeVisible();
	await expect(page.getByPlaceholder('Neue Kategorie')).toHaveValue('Keller');
	await signIn(page.request);
	const { categories } = await exported(page);
	expect(categories.map((c: { name: string }) => c.name).sort()).toEqual(['Freizeit', 'Garten', 'Wohnen']);
	expect(categories.find((c: { name: string }) => c.name === 'Freizeit').sort).toBe(1);
});

test('a login in another tab is enough, before and while the sheet is open', async ({ page }) => {
	await newItem(page, 'Velo');
	await expire(page);
	await signIn(page.request);
	await create(page).click();
	await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
	await expect(sheet(page)).toBeHidden();

	await newItem(page, 'Auto');
	await expire(page);
	await create(page).click();
	await expect(sheet(page)).toBeVisible();
	await signIn(page.request);
	await page.evaluate(() => window.dispatchEvent(new Event('focus')));
	await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
	await expect(sheet(page)).toBeHidden();
	expect((await names(page)).filter((n: string) => /Velo|Auto/.test(n)).sort()).toEqual(['Auto', 'Velo']);
});

test('another user loads the page again, and nothing is saved under the wrong name', async ({ page }) => {
	const questions: string[] = [];
	page.on('dialog', (d) => {
		questions.push(d.type());
		return d.accept();
	});
	await newItem(page, 'Velo');
	await expire(page);
	await create(page).click();
	await sheet(page).getByLabel('Benutzername').fill(second.username);
	await expect(sheet(page).getByText('wird die Seite neu geladen')).toBeVisible();
	const loaded = page.waitForEvent('load');
	await logIn(page, second);
	await loaded;
	await expect(sheet(page)).toBeHidden();
	await expect(page.getByLabel('Name', { exact: true })).toHaveValue('');
	expect(questions).toEqual([]);
	expect(await names(page)).not.toContain('Velo');

	// Somebody else logged in through another tab, without this page knowing
	await signIn(page.request);
	await newItem(page, 'Auto');
	await signIn(page.request, second);
	await create(page).click();
	await expect(sheet(page).getByText('jetzt «second» angemeldet')).toBeVisible();
	expect(await names(page)).not.toContain('Auto');
	await logIn(page);
	await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
	expect((await names(page)).filter((n: string) => n === 'Auto')).toHaveLength(1);
});

test('"Später" and Esc keep what was typed, and saving works afterwards', async ({ page }) => {
	await open(page, '/posten?posten=1');
	await page.getByRole('button', { name: 'Neuer Betrag' }).click();
	const amount = page.getByLabel('Betrag in CHF');
	await amount.fill('1234');
	await expire(page);
	const save = page.getByRole('button', { name: 'Speichern', exact: true });
	for (const leave of ['Später', 'Escape']) {
		await save.click();
		await expect(sheet(page)).toBeVisible();
		if (leave === 'Escape') await page.keyboard.press('Escape');
		else await page.getByRole('button', { name: leave }).click();
		await expect(sheet(page)).toBeHidden();
		await expect(page.getByRole('alert')).toContainText('Nicht gespeichert');
		await expect(amount).toHaveValue('1234');
	}
	// Deleting does not close the entry either
	await page.getByRole('button', { name: 'Posten löschen' }).click();
	await page.getByRole('button', { name: 'Später' }).click();
	await expect(page.getByRole('status')).toContainText('Nicht gespeichert');
	await expect(amount).toHaveValue('1234');

	await save.click();
	await logIn(page);
	await expect(page.getByRole('status')).toHaveText('Gespeichert');
	const { items } = await exported(page);
	expect(items.find((i: { id: number }) => i.id === 1).versions.map((v: { amount: number }) => v.amount)).toEqual([100_000, 123_400]);
});

test('too many attempts and a server that does not answer are explained in the sheet', async ({ page }) => {
	await newItem(page, 'Velo');
	await expire(page);
	await create(page).click();
	// Answered here: a real pause would also hold up the other tests
	const locked = { type: 'failure', status: 429, data: '[{"username":1,"error":2},"regression",{"code":3,"seconds":4},"tooManyAttempts",42]' };
	await page.route('**/anmelden', (route) => route.fulfill({ status: 429, json: locked }));
	await logIn(page);
	await expect(sheet(page).getByRole('alert')).toHaveText('Zu viele Fehlversuche. Versuche es in 42 Sekunden wieder.');
	await page.route('**/anmelden', (route) => route.abort());
	await logIn(page);
	await expect(sheet(page).getByRole('alert')).toHaveText('Der Server antwortet nicht. Versuche es nochmals.');
	await page.unrouteAll();
	await logIn(page);
	await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
	expect((await names(page)).filter((n: string) => n === 'Velo')).toHaveLength(1);
});

test('restoring a file, undo and the export work after logging in again', async ({ page }) => {
	page.on('dialog', (d) => d.accept());
	await open(page, '/posten?posten=1');
	await page.getByRole('button', { name: 'Posten löschen' }).click();
	await expire(page);
	const undo = page.getByRole('button', { name: 'Rückgängig' });
	await undo.click();
	await page.getByRole('button', { name: 'Später' }).click();
	await undo.click();
	await logIn(page);
	await expect(page.getByRole('status')).toHaveText('Wiederhergestellt');
	expect(await names(page)).toContain('Miete');

	await open(page, '/einstellungen');
	await page.locator('summary').filter({ hasText: 'Daten' }).click();
	await expire(page);
	const download = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Als JSON exportieren' }).click();
	await logIn(page);
	expect((await download).suggestedFilename()).toMatch(/^batzen-\d{4}-\d\d\.json$/);

	await expire(page);
	const one = { ...budget, items: budget.items.slice(0, 1) };
	await page.locator('input[type=file]').setInputFiles({ ...file, buffer: Buffer.from(JSON.stringify(one)) });
	await page.getByRole('button', { name: 'Wiederherstellen' }).click();
	await logIn(page);
	await expect(page.getByText('wiederhergestellt: 1 Posten')).toBeVisible();
	expect(await names(page)).toEqual(['Miete']);
});

test('a page change goes to the login page and on to its target', async ({ page }) => {
	await open(page, '/posten');
	await expire(page);
	await page.getByRole('navigation').filter({ visible: true }).getByRole('link', { name: 'Vermögen' }).hover();
	await expect(sheet(page)).toBeHidden();
	await page.goto('/verlauf/2024');
	await expect(page).toHaveURL(/\/anmelden\?ziel=/);
	await page.getByLabel('Benutzername').fill(credentials.username);
	await page.getByLabel('Passwort').fill(credentials.password);
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page).toHaveURL(/\/verlauf\/2024$/);
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });
	test('the login page is the way', async ({ page }) => {
		await page.goto('/planen');
		await expire(page);
		await page.locator('summary').filter({ hasText: 'Neues Szenario' }).click();
		await page.locator('#scenario-new').fill('Umzug');
		await page.getByRole('button', { name: 'Anlegen' }).click();
		await expect(page).toHaveURL(/\/anmelden\?ziel=/);
		await page.getByLabel('Benutzername').fill(credentials.username);
		await page.getByLabel('Passwort').fill(credentials.password);
		await page.getByRole('button', { name: 'Anmelden' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Planen' })).toBeVisible();
		expect((await exported(page)).scenarios).toEqual([]);
	});
});
