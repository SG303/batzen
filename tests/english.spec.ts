import { expect, test, type Page } from '@playwright/test';
import { createAccount, credentials, origin, revokeKeys } from './setup';

const version = { id: 1, from: '2024-01', amount: 210_000, interval: 'yearly', share: 50, dueMonth: 3, note: null, ended: false };
/** Made-up budget with English names, so every German word on a page comes from the app */
const budget = {
	categories: [{ id: 1, name: 'Housing', color: 1, sort: 1 }, { id: 2, name: 'Unused', color: 2, sort: 2 }],
	items: [
		{ id: 1, name: 'Insurance', categoryId: 1, kind: 'fixed', assetId: null, reserve: true, versions: [version] },
		{ id: 2, name: 'Pillar', categoryId: 1, kind: 'saving', assetId: 1, reserve: true, versions: [{ ...version, id: 2, interval: 'monthly', dueMonth: null, amount: 60_000, share: 100 }] }
	],
	incomes: [{ id: 1, name: 'Job', type: 'salary', counted: true, versions: [{ id: 1, from: '2024-01', amount: 700_000, interval: 'monthly', thirteenth: true, ended: false }] }],
	assets: [{ id: 1, name: 'Fund', type: 'pillar3a', provider: null, note: null, versions: [{ id: 1, from: '2024-01', balance: 1_500_000, ended: false }] }],
	checkIns: [
		{ id: 1, asOf: '2024-01', completedAt: '2024-01-15T12:00:00.000Z', note: null, snapshot: null },
		{ id: 2, asOf: '2024-06', completedAt: '2024-06-15T12:00:00.000Z', note: null, snapshot: null }
	],
	goals: [{ id: 1, name: 'Trip', target: 800_000, saved: 0, assetId: 1, due: '2030-06' }],
	scenarios: [{ id: 1, name: 'Move', note: null, changes: [{ type: 'change', target: 'item', id: 1, mode: 'amount', value: 310_000 }] }]
};
const PAGES = ['/', '/?jahr=2024&stand=2', '/posten', '/posten?posten=1', '/posten?neu=1', '/posten?tab=einkommen', '/posten?einkommen=1', '/vermoegen', '/vermoegen?anlage=1', '/verlauf', '/verlauf/2024', '/planen', '/planen?ziel=1', '/planen/1', '/planen/1?aenderung=0', '/check-in', '/einstellungen', '/mehr'];
const GERMAN = /[äöüÄÖÜß«»]|\b(und|oder|nicht|der|die|das|ein|eine|kein|keine|mit|für|von|vom|im|ab|bis|du|dein|deine|Franken|Jahr|Monat|Posten|Anteil|Saldo|Betrag|Notiz|Verlauf|Angaben|frei|gebunden)\b/;

const phone = (page: Page) => page.viewportSize()!.width < 900;
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'networkidle' });
const lang = (page: Page) => page.evaluate(() => document.documentElement.lang);
const choose = (page: Page, name: 'Deutsch' | 'English') => page.getByRole('radio', { name }).click();
const useEnglish = (page: Page) => page.context().addCookies([{ name: 'lang', value: 'en', url: origin }]);

test.beforeAll(async ({ request }) => {
	await createAccount(request);
});

test.afterAll(({ request }) => revokeKeys(request));

test.beforeEach(async ({ page }) => {
	await page.request.post('/anmelden', { form: credentials, headers: { origin } });
	const response = await page.request.post('/einstellungen?/restore', {
		headers: { origin },
		multipart: { file: { name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(budget)) } }
	});
	expect(response.ok()).toBeTruthy();
});

test('the language is chosen under its own name, before and after logging in', async ({ page }) => {
	await page.context().clearCookies();
	await open(page, '/posten');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmelden');
	await choose(page, 'English');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Log in');
	expect(await lang(page)).toBe('en-CH');

	await page.getByLabel('Username').fill(credentials.username);
	await page.getByLabel('Password').fill('wrong');
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page.getByRole('alert')).toHaveText('Wrong username or password.');
	await page.getByLabel('Password').fill(credentials.password);
	await page.getByRole('button', { name: 'Log in' }).click();
	// Still on the way to the page that asked for the login
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Items');

	await open(page, phone(page) ? '/mehr' : '/einstellungen');
	if (!phone(page)) await page.locator('summary').filter({ hasText: 'Sprache' }).click();
	await expect(page.getByRole('radio', { name: 'English' })).toBeChecked();
	await choose(page, 'Deutsch');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(phone(page) ? 'Mehr' : 'Einstellungen');
	expect(await lang(page)).toBe('de-CH');
});

test('switching asks in both languages before something typed is lost', async ({ page }) => {
	const questions: string[] = [];
	let answer = false;
	page.on('dialog', (d) => {
		questions.push(d.message());
		return answer ? d.accept() : d.dismiss();
	});
	await open(page, '/einstellungen');
	await page.locator('summary').filter({ hasText: 'Kategorien' }).click();
	const name = page.getByPlaceholder('Neue Kategorie');
	await name.fill('Garten');
	await page.locator('summary').filter({ hasText: 'Language' }).click();
	await choose(page, 'English');
	expect(questions).toEqual(['Ungespeicherte Änderungen verwerfen?\n\nDiscard unsaved changes?']);
	expect(await lang(page)).toBe('de-CH');
	await expect(page.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
	await expect(name).toHaveValue('Garten');

	answer = true;
	await choose(page, 'English');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
	expect(questions).toHaveLength(2);

	// Nothing typed, or already saved: no question
	await page.locator('summary').filter({ hasText: 'Categories' }).click();
	await page.getByLabel('Category name').first().fill('Home');
	await page.getByLabel('Category name').first().press('Enter');
	await expect(page.getByRole('status')).toHaveText('Saved');
	await page.getByPlaceholder('New category').fill('Garden');
	await page.getByRole('button', { name: 'Add' }).first().click();
	await expect(page.getByLabel('Category name')).toHaveCount(3);
	await page.locator('summary').filter({ hasText: 'Sprache' }).click();
	await choose(page, 'Deutsch');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen');
	expect(questions).toHaveLength(2);
});

test('no page is partly German or scrolls sideways in English', async ({ page }) => {
	for (const name of ['Dashboard', 'Wall']) await page.request.post('/einstellungen?/createKey', { form: { name }, headers: { origin } });
	await useEnglish(page);
	for (const path of PAGES) {
		await open(page, path);
		await page.evaluate(() => document.querySelectorAll('main details:not(.menu)').forEach((e) => {
			e.removeAttribute('name');
			(e as HTMLDetailsElement).open = true;
		}));
		const read = () => page.evaluate(() => {
			const list = [document.title, ...document.body.innerText.split('\n')];
			for (const e of document.querySelectorAll('[aria-label], [title], [placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) list.push(e.getAttribute(a) ?? '');
			return list.map((s) => s.trim());
		});
		const texts = await read();
		// Each row once: of some lists only one stays open
		const rows = page.getByRole('main').locator('[aria-expanded]').filter({ visible: true });
		for (let i = 0; i < (await rows.count()); i++) {
			if ((await rows.nth(i).getAttribute('aria-expanded')) === 'false') await rows.nth(i).click();
			texts.push(...(await read()));
		}
		const german = texts.filter((s) => GERMAN.test(s) && s !== 'Language / Sprache');
		expect(german, path).toEqual([]);
		expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.mainp, .detail')].some((e) => e.scrollWidth > e.clientWidth)), path).toBe(false);
	}
});

test('saving, server messages and undo speak English', async ({ page }) => {
	page.on('dialog', (d) => {
		throw new Error(`Unexpected question: ${d.message()}`);
	});
	await useEnglish(page);
	await open(page, '/posten?posten=1');
	await page.getByRole('button', { name: 'New amount' }).click();
	await page.getByLabel('Amount in CHF').fill('lots');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText('Enter an amount, for example 49.90.');
	await page.getByLabel('Amount in CHF').fill('1,234.50');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByRole('status')).toHaveText('Saved');
	await page.getByRole('button', { name: 'Delete item' }).click();
	await expect(page.getByRole('status')).toHaveText('“Insurance” deleted');
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(page.getByRole('status')).toHaveText('Restored');
	const { items } = await (await page.request.get('/export')).json();
	expect(items.find((i: { id: number }) => i.id === 1).versions.at(-1).amount).toBe(123_450);

	await open(page, '/planen/99');
	await expect(page.getByText('This scenario does not exist.')).toBeVisible();
});
