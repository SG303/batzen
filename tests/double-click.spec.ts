import { expect, test, type Page } from '@playwright/test';
import { createAccount, credentials, origin } from './setup';

const headers = { origin };
const names = ['Wohnen', 'Freizeit', 'Essen', 'Auto'];
const budget = {
	categories: names.map((name, i) => ({ id: i + 1, name, color: i + 1, sort: i + 1 })),
	items: [{ id: 1, name: 'Miete', categoryId: 1, kind: 'fixed', assetId: null, reserve: true, versions: [{ id: 1, from: '2024-01', amount: 100_000, interval: 'monthly', share: 100, dueMonth: null, note: null, ended: false }] }],
	incomes: [], assets: [], checkIns: [], goals: [], scenarios: [{ id: 1, name: 'Umzug', note: null, changes: [] }]
};
const exported = async (page: Page) => (await page.request.get('/export')).json();
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'networkidle' });
const topic = (page: Page, title: string) => page.locator('summary').filter({ hasText: title }).first().click();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first();

/** Clicks twice, `gap` milliseconds apart, as long as the button is still there. */
const twice = (page: Page, name: string, gap: number) =>
	button(page, name).evaluate((e: HTMLButtonElement, ms) => {
		e.click();
		return new Promise<void>((done) => setTimeout(() => {
			if (e.isConnected) e.click();
			done();
		}, ms));
	}, gap);

test.beforeAll(({ request }) => createAccount(request));
test.beforeEach(async ({ page }) => {
	await page.request.post('/anmelden', { form: credentials, headers });
	const file = { name: 'export.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(budget)) };
	expect((await page.request.post('/einstellungen?/restore', { headers, multipart: { file } })).ok()).toBeTruthy();
});

type Data = Record<'categories' | 'items' | 'incomes' | 'assets' | 'goals' | 'scenarios' | 'checkIns', { versions: unknown[] }[]>;
const forms: [string, string, (page: Page) => Promise<unknown>, (data: Data) => number][] = [
	['an item', 'Posten erfassen', async (page) => {
		await open(page, '/posten?neu=1');
		await page.getByLabel('Name', { exact: true }).fill('Velo');
		await page.getByLabel('Betrag in CHF').fill('50');
	}, (d) => d.items.length - 1],
	['an income', 'Einkommen erfassen', async (page) => {
		await open(page, '/posten?tab=einkommen&neu=1');
		await page.getByLabel('Name', { exact: true }).fill('Lohn');
		await page.getByLabel('Betrag in CHF').fill('50');
	}, (d) => d.incomes.length],
	['an asset', 'Anlage erfassen', async (page) => {
		await open(page, '/vermoegen?neu=1');
		await page.getByLabel('Name', { exact: true }).fill('Konto');
		await page.getByLabel('Saldo in CHF').fill('50');
	}, (d) => d.assets.length],
	['a goal', 'Ziel erfassen', async (page) => {
		await open(page, '/planen?neu=1');
		await page.getByLabel('Wofür', { exact: true }).fill('Reise');
		await page.getByLabel('Zielbetrag in CHF').fill('500');
	}, (d) => d.goals.length],
	['a scenario', 'Anlegen', async (page) => {
		await open(page, '/planen');
		await topic(page, 'Neues Szenario');
		await page.locator('#scenario-new').fill('Pensum');
	}, (d) => d.scenarios.length - 1],
	['a copy of a scenario', 'Szenario kopieren', (page) => open(page, '/planen/1'), (d) => d.scenarios.length - 1],
	['a category', 'Hinzufügen', async (page) => {
		await open(page, '/einstellungen');
		await topic(page, 'Kategorien');
		await page.getByPlaceholder('Neue Kategorie').fill('Garten');
	}, (d) => d.categories.length - names.length],
	['a new amount', 'Speichern', async (page) => {
		await open(page, '/posten?posten=1');
		await button(page, 'Neuer Betrag').click();
		await page.getByLabel('Betrag in CHF').fill('60');
	}, (d) => d.items[0].versions.length - 1],
	['a check-in', 'Check-in abschliessen', async (page) => {
		await open(page, '/check-in');
		await button(page, '1 Einträge durchgehen').click();
		await page.getByRole('button', { name: /Stimmt so/ }).click();
	}, (d) => d.checkIns.length]
];

for (const [what, name, fill, count] of forms) {
	test(`a double click creates ${what} once`, async ({ page }) => {
		// At once, and like a hand does it; with a server that takes its time and one that does not
		for (const [gap, delay] of [[0, 0], [60, 0], [200, 0], [0, 120], [200, 120]]) {
			const before = count(await exported(page));
			await fill(page);
			await page.route((url) => url.search.includes('/') || url.pathname.includes('__data'), async (route) => {
				await new Promise((resolve) => setTimeout(resolve, delay));
				await route.continue();
			});
			await twice(page, name, gap);
			await page.waitForTimeout(150);
			await page.waitForLoadState('networkidle');
			await page.unrouteAll({ behavior: 'wait' });
			// The amount of a month replaces the one before, so it stays at one
			expect(count(await exported(page)), `gap ${gap}, delay ${delay}`).toBe(what === 'a new amount' ? 1 : before + 1);
		}
	});
}

test('a form can be sent again at once after an error', async ({ page }) => {
	await forms[0][2](page);
	await page.getByLabel('Betrag in CHF').fill('viel');
	const sent: string[] = [];
	page.on('request', (r) => r.url().includes('createItem') && sent.push(r.url()));
	for (let i = 1; i <= 2; i++) {
		const answer = page.waitForResponse(/createItem/);
		await button(page, 'Posten erfassen').click();
		await answer;
		await expect(page.getByRole('alert')).toBeVisible();
		await page.waitForTimeout(50);
	}
	expect(sent).toHaveLength(2);
	await page.getByLabel('Betrag in CHF').fill('50');
	await button(page, 'Posten erfassen').click();
	await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
});

test('the same content can be entered again once the first is saved', async ({ page }) => {
	for (let i = 0; i < 2; i++) {
		await forms[0][2](page);
		await button(page, 'Posten erfassen').click();
		await expect(page.getByRole('status').filter({ hasText: 'Posten erfasst' })).toBeVisible();
	}
	// Also in a form that stays open
	await open(page, '/einstellungen');
	await topic(page, 'Kategorien');
	for (const n of [5, 6]) {
		await page.waitForTimeout(600); // longer than a double click
		await page.getByPlaceholder('Neue Kategorie').fill('Garten');
		await button(page, 'Hinzufügen').click();
		await expect(page.getByLabel('Name der Kategorie')).toHaveCount(n);
	}
	expect((await exported(page)).items).toHaveLength(3);
});

test('moving a category twice in a row moves it two places', async ({ page }) => {
	for (const [gap, delay] of [[0, 0], [60, 120]]) {
		await page.request.post('/einstellungen?/restore', { headers, multipart: { file: { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(budget)) } } });
		await open(page, '/einstellungen');
		await topic(page, 'Kategorien');
		await page.route(/moveCategory/, async (route) => {
			await new Promise((resolve) => setTimeout(resolve, delay));
			await route.continue();
		});
		await twice(page, 'Nach unten', gap);
		await page.waitForTimeout(150);
		await page.waitForLoadState('networkidle');
		await page.unrouteAll({ behavior: 'wait' });
		const { categories } = await exported(page);
		expect(categories.map((c: { name: string }) => c.name), `gap ${gap}`).toEqual(['Freizeit', 'Essen', 'Wohnen', 'Auto']);
	}
});
