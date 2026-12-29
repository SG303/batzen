import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const origin = 'http://127.0.0.1:4175';
const credentials = { username: 'regression', password: 'regression-password-123' };
const month = (from: string, amount: number, more = {}) => ({ from, amount, interval: 'monthly', share: 100, dueMonth: null, note: null, ended: false, ...more });
let id = 0;
const versions = (...list: object[]) => list.map((v) => ({ id: ++id, ...v }));

/** Made-up budget with every kind of entry, all amounts above 1000 so they are easy to find */
const budget = {
	categories: [
		{ id: 1, name: 'Wohnen', color: 1, sort: 1 },
		{ id: 2, name: 'Sparen', color: 8, sort: 2 },
		{ id: 3, name: 'Leer', color: 3, sort: 3 }
	],
	items: [
		{ id: 1, name: 'Miete', categoryId: 1, kind: 'fixed', assetId: null, reserve: true, versions: versions(month('2020-01', 150_000), month('2024-01', 180_000, { note: 'Neuer Vertrag' })) },
		{ id: 2, name: 'Versicherung', categoryId: 1, kind: 'fixed', assetId: null, reserve: true, versions: versions(month('2020-01', 240_000, { interval: 'yearly', dueMonth: 3 })) },
		{ id: 3, name: 'Vorsorge', categoryId: 2, kind: 'saving', assetId: 1, reserve: true, versions: versions(month('2020-01', 110_000)) },
		...Array.from({ length: 25 }, (_, i) => ({ id: 10 + i, name: `Posten ${i + 1}`, categoryId: 1, kind: 'fixed', assetId: null, reserve: true, versions: versions(month('2022-01', 1000 + i)) }))
	],
	incomes: [{ id: 1, name: 'Lohn', type: 'salary', counted: true, versions: versions({ from: '2020-01', amount: 700_000, interval: 'monthly', thirteenth: true, ended: false }) }],
	assets: [{ id: 1, name: 'Vorsorgekonto', type: 'pillar3a', provider: 'Stiftung', note: null, versions: versions({ from: '2024-01', balance: 1_500_000, ended: false }) }],
	checkIns: [
		{ id: 1, asOf: '2024-01', completedAt: '2024-01-15T12:00:00.000Z', note: 'Erster Check-in', snapshot: null },
		{ id: 2, asOf: '2024-06', completedAt: '2024-06-15T12:00:00.000Z', note: null, snapshot: null }
	],
	goals: [{ id: 1, name: 'Reise', target: 800_000, saved: 0, assetId: 1, due: '2030-06' }],
	scenarios: [{ id: 1, name: 'Umzug', note: 'Ausprobieren', changes: [
		{ type: 'change', target: 'item', id: 1, mode: 'amount', value: 210_000 },
		{ type: 'remove', target: 'item', id: 2 }
	] }]
};
const PAGES = ['/', '/?jahr=2024&stand=1', '/posten', '/posten?posten=1', '/posten?tab=einkommen', '/posten?einkommen=1', '/vermoegen', '/vermoegen?anlage=1', '/verlauf', '/verlauf/2024', '/planen', '/planen?ziel=1', '/planen/1', '/planen/1?aenderung=0', '/check-in'];

async function post(request: APIRequestContext, path: string, form: Record<string, string>) {
	const response = await request.post(path, { form, headers: { origin } });
	expect(response.ok()).toBeTruthy();
}
const exported = async (page: Page) => {
	const { exportedAt: _, ...data } = await (await page.request.get('/export')).json();
	return data;
};
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'networkidle' });
const phone = (page: Page) => page.viewportSize()!.width < 900;
const panel = (page: Page) => page.getByRole('complementary');
const undo = (page: Page) => page.getByRole('button', { name: 'Rückgängig' });

test.beforeAll(async ({ request }) => {
	await post(request, '/einrichten', { ...credentials, repeat: credentials.password });
});

test.beforeEach(async ({ page }) => {
	await post(page.request, '/anmelden', credentials);
	const response = await page.request.post('/einstellungen?/restore', {
		headers: { origin },
		multipart: { file: { name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(budget)) } }
	});
	expect(response.ok()).toBeTruthy();
});

test('an entry opens beside the list or as its own page and has a URL', async ({ page }) => {
	await open(page, '/posten');
	const last = page.getByRole('link', { name: /^Posten 1 / });
	await last.scrollIntoViewIfNeeded();
	const scrolled = await page.evaluate(() => window.scrollY);
	await last.click();
	await expect(page).toHaveURL(/\/posten\?posten=10$/);
	await expect(panel(page).getByRole('heading', { name: 'Posten 1', exact: true })).toBeInViewport();
	if (phone(page)) {
		expect(scrolled).toBeGreaterThan(500);
		await expect(last).toBeHidden();
		await expect(page.getByRole('navigation')).toBeHidden();
		expect(await page.evaluate(() => window.scrollY)).toBe(0);
	} else {
		await expect(last).toBeVisible();
	}

	await page.getByLabel('Name', { exact: true }).fill('Umbenannt');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByRole('status')).toHaveText('Gespeichert');
	await expect(page).toHaveURL(/posten=10$/);
	await expect(panel(page).getByRole('heading', { name: 'Umbenannt', exact: true })).toBeVisible();

	await page.goBack();
	await expect(page).toHaveURL(/\/posten$/);
	await expect(panel(page)).toHaveCount(0);
	const renamed = page.getByRole('link', { name: /^Umbenannt / });
	await expect(renamed).toBeInViewport();
	if (phone(page)) expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThan(60);
});

test('old links and bookmarks still open the right place', async ({ page }) => {
	await open(page, '/posten?neu=1');
	await expect(panel(page).getByRole('heading', { name: 'Neuer Posten' })).toBeVisible();
	await open(page, '/posten?tab=einkommen');
	await expect(page.getByRole('link', { name: /^Lohn / })).toBeVisible();
	await open(page, '/?jahr=2024&stand=1');
	await expect(page.getByRole('heading', { name: 'Stand beim Check-in Januar 2024' })).toBeVisible();
	await open(page, '/posten?posten=9999');
	await expect(page.getByRole('link', { name: /^Miete / })).toBeVisible();
	await expect(panel(page)).toHaveCount(0);
});

test('unsaved changes are only lost after confirming', async ({ page }) => {
	await open(page, '/posten');
	await page.getByRole('link', { name: /^Miete / }).click();
	const name = page.getByLabel('Name', { exact: true });
	await name.fill('Nicht gespeichert');

	const questions: string[] = [];
	let answer = false;
	page.on('dialog', (d) => {
		questions.push(d.message());
		return answer ? d.accept() : d.dismiss();
	});
	await page.keyboard.press('Escape');
	await page.goBack();
	await page.getByRole('button', { name: 'Schliessen', exact: true }).click();
	await expect.poll(() => questions.length).toBe(3);
	await expect(page).toHaveURL(/posten=1$/);
	await expect(name).toHaveValue('Nicht gespeichert');

	answer = true;
	await page.getByRole('button', { name: 'Schliessen', exact: true }).click();
	await expect(page).toHaveURL(/\/posten$/);
	expect(questions).toEqual(Array(4).fill('Ungespeicherte Änderungen verwerfen?'));
	expect((await exported(page)).items.some((i: { name: string }) => i.name === 'Miete')).toBe(true);
});

const QUESTION = 'Ungespeicherte Änderungen verwerfen?';

/** Collects the questions of the page; every one is answered with `answer.accept` */
function watchQuestions(page: Page) {
	const answer = { accept: false, asked: [] as string[] };
	page.on('dialog', (d) => {
		answer.asked.push(d.message());
		return answer.accept ? d.accept() : d.dismiss();
	});
	return answer;
}

test('deleting an entry with unsaved changes does not ask and offers to undo at once', async ({ page }) => {
	const before = await exported(page);
	const answer = watchQuestions(page);
	for (const [path, field, name] of [
		['/posten?posten=1', 'Name', 'Miete'],
		['/posten?einkommen=1', 'Name', 'Lohn'],
		['/vermoegen?anlage=1', 'Name', 'Vorsorgekonto'],
		['/planen?ziel=1', 'Wofür', 'Reise'],
		['/posten?posten=1', 'Betrag in CHF', 'Miete']
	]) {
		await open(page, path);
		// An unfinished amount in the history counts as well; its form hides "Löschen" until it is closed
		if (field === 'Betrag in CHF') {
			await page.getByLabel('Name', { exact: true }).fill('Geändert');
			await page.getByRole('button', { name: 'Neuer Betrag' }).click();
			await page.getByLabel(field).fill('777');
			await page.getByRole('button', { name: 'Abbrechen' }).click();
		} else await page.getByLabel(field, { exact: true }).fill('Geändert');
		await page.getByRole('button', { name: 'Löschen', exact: true }).click();
		await expect(page.getByRole('status'), path).toHaveText(`«${name}» gelöscht`);
		await expect(panel(page)).toHaveCount(0);
		await undo(page).click();
		await expect(page.getByRole('status')).toHaveText('Wiederhergestellt');
		expect(await exported(page), path).toEqual(before);
	}

	// Beside an unfinished change of the scenario, on the PC
	if (!phone(page)) {
		await open(page, '/planen/1?aenderung=0');
		await page.getByLabel(/^Neuer Betrag in CHF/).fill('2222');
		await page.getByRole('button', { name: 'Szenario löschen' }).click();
		await expect(page.getByRole('status')).toHaveText('«Umzug» gelöscht');
		await undo(page).click();
		await expect(page.getByRole('status')).toHaveText('Wiederhergestellt');
		expect(await exported(page)).toEqual(before);
	}

	await open(page, '/?jahr=2024&stand=1');
	await page.getByRole('button', { name: 'Notiz bearbeiten' }).click();
	await page.getByLabel('Notiz', { exact: true }).fill('Geändert');
	await page.getByRole('button', { name: 'Check-in löschen' }).click();
	await expect(page.getByRole('status')).toHaveText('Check-in Januar 2024 gelöscht');
	expect(answer.asked).toEqual([]);
});

for (const [kind, path, button, other] of [
	['item', '/posten?posten=1', 'Neuer Betrag', /^Versicherung /],
	['income', '/posten?einkommen=1', 'Neuer Betrag', null],
	['asset', '/vermoegen?anlage=1', 'Neuer Saldo', null]
] as const) {
	test(`an unfinished amount of an ${kind} is only lost after confirming`, async ({ page }) => {
		const before = await exported(page);
		const answer = watchQuestions(page);
		const list = path.split('?')[0];
		await open(page, list + (kind === 'income' ? '?tab=einkommen' : ''));
		const listUrl = page.url();
		await page.getByRole('link', { name: { item: /^Miete /, income: /^Lohn /, asset: /^Vorsorgekonto / }[kind] }).click();
		const close = page.getByRole('button', { name: 'Schliessen', exact: true });
		const amount = page.locator('#version-amount');

		// Opened but nothing changed: no question
		await page.getByRole('button', { name: button }).click();
		await expect(amount).toBeVisible();
		await close.click();
		await expect(page).toHaveURL(listUrl);
		expect(answer.asked).toEqual([]);

		await page.getByRole('link', { name: { item: /^Miete /, income: /^Lohn /, asset: /^Vorsorgekonto / }[kind] }).click();
		await page.getByRole('button', { name: button }).click();
		await amount.fill('777');
		const ways = [() => close.click(), () => page.keyboard.press('Escape'), () => page.goBack()];
		if (!phone(page)) {
			if (other) ways.push(() => page.getByRole('link', { name: other }).click());
			ways.push(() => page.getByRole('navigation').getByRole('link', { name: 'Verlauf' }).click());
		}
		for (const [i, leave] of ways.entries()) {
			await leave();
			await expect.poll(() => answer.asked.length, `way ${i}`).toBe(i + 1);
			await expect(amount).toHaveValue('777');
			await expect(page).toHaveURL(new RegExp(path.replace('?', '\\?') + '$'));
		}
		expect(new Set(answer.asked)).toEqual(new Set([QUESTION]));

		// Cancelled or saved: nothing left to ask
		const asked = answer.asked.length;
		await page.getByRole('button', { name: 'Abbrechen' }).click();
		await page.getByRole('button', { name: button }).click();
		await amount.fill('1777');
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await expect(page.getByRole('status')).toHaveText('Gespeichert');
		await close.click();
		await expect(page).toHaveURL(listUrl);
		expect(answer.asked).toHaveLength(asked);
		expect(await exported(page)).not.toEqual(before);
	});
}

test('renaming a scenario, notes and a running check-in ask before they are lost', async ({ page }) => {
	const answer = watchQuestions(page);
	const asked = async (n: number) => {
		await expect.poll(() => answer.asked.length).toBe(n);
		expect(new Set(answer.asked)).toEqual(new Set([QUESTION]));
	};
	await open(page, '/planen/1');
	const rename = page.getByRole('link', { name: 'Szenario umbenennen' });
	const close = page.getByRole('button', { name: 'Schliessen', exact: true });
	await rename.click();
	await close.click();
	await expect(page).toHaveURL(/\/planen\/1$/);
	expect(answer.asked).toEqual([]);
	await rename.click();
	await page.getByLabel('Name', { exact: true }).fill('Neuer Name');
	await close.click();
	await asked(1);
	await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Neuer Name');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Neuer Name' })).toBeVisible();
	await expect(page).toHaveURL(/\/planen\/1$/);
	await rename.click();
	await page.getByLabel('Name', { exact: true }).fill('Verworfen');
	await page.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page).toHaveURL(/\/planen\/1$/);
	await asked(1);

	await open(page, '/?jahr=2024&stand=1');
	await page.getByRole('button', { name: 'Notiz bearbeiten' }).click();
	const note = page.getByLabel('Notiz', { exact: true });
	await note.fill('Neue Notiz');
	const stand = page.getByLabel('Stand', { exact: true });
	await stand.selectOption('2');
	await asked(2);
	await expect(note).toHaveValue('Neue Notiz');
	await expect(stand).toHaveValue('1'); // still shows what is on the page
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByRole('status')).toHaveText('Gespeichert');
	await stand.selectOption('2');
	await expect(page.getByRole('heading', { name: 'Stand beim Check-in Juni 2024' })).toBeVisible();
	await asked(2);

	await page.getByRole('navigation').filter({ visible: true }).getByRole('link', { name: 'Check-in' }).click();
	await page.getByRole('button', { name: /Einträge durchgehen/ }).click();
	await page.getByRole('button', { name: /Stimmt so/ }).click();
	await page.goBack();
	await asked(3);
	await expect(page.getByText('2 von')).toBeVisible();
	answer.accept = true;
	await page.goBack();
	await asked(4);
	await expect(page.getByRole('heading', { name: 'Stand beim Check-in Juni 2024' })).toBeVisible();
});

test('every page can be reached from the navigation', async ({ page }) => {
	await open(page, '/');
	const nav = page.getByRole('navigation').filter({ visible: true });
	const go = async (link: ReturnType<Page['getByRole']>, name: string, path: string) => {
		await link.click();
		await expect(page).toHaveURL(new RegExp(`${path}$`));
		await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
	};
	const direct = phone(page) ? [['Posten', '/posten'], ['Vermögen', '/vermoegen'], ['Check-in', '/check-in'], ['Mehr', '/mehr']] : [['Posten', '/posten'], ['Vermögen', '/vermoegen'], ['Verlauf', '/verlauf'], ['Planen', '/planen'], ['Check-in', '/check-in'], ['Einstellungen', '/einstellungen']];
	for (const [name, path] of direct) await go(nav.getByRole('link', { name }), name, path);
	if (phone(page)) {
		for (const [name, path] of [['Verlauf', '/verlauf'], ['Planen', '/planen'], ['Einstellungen', '/einstellungen']]) {
			await nav.getByRole('link', { name: 'Mehr' }).click();
			await go(page.getByRole('main').getByRole('link', { name }), name, path);
			await expect(nav.getByRole('link', { name: 'Mehr' })).toHaveAttribute('aria-current', 'page');
		}
		await nav.getByRole('link', { name: 'Mehr' }).click();
	}
	// The theme is one setting, whichever switch is used
	if (phone(page)) await page.getByRole('radio', { name: 'Dunkel' }).click();
	else {
		await page.getByRole('button', { name: 'Dunkles Design verwenden' }).click();
	}
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await open(page, '/');
	await page.getByRole('navigation').filter({ visible: true }).getByRole('link', { name: phone(page) ? 'Mehr' : 'Einstellungen' }).click();
	await expect(page.getByRole('radio', { name: 'Dunkel' })).toBeChecked();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the eye hides the amounts on every page, and no page breaks the content policy or scrolls sideways', async ({ page }) => {
	const problems: string[] = [];
	page.on('console', (m) => {
		if (m.type() === 'error' || m.type() === 'warning') problems.push(`${page.url()}: ${m.text()}`);
	});
	page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message}`));
	const amount = /\d['’]\d{3}/;
	const text = () => page.locator('body').innerText();
	const sideways = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.mainp, .pane')].some((e) => e.scrollWidth > e.clientWidth + 1));

	for (const path of PAGES) {
		await open(page, path);
		expect(await sideways(), path).toBe(false);
		const eye = page.getByRole('button', { name: 'Beträge ausblenden' }).filter({ visible: true });
		const shown = await text();
		// The first page of the check-in has no amounts, and a goal shows them on the phone only in its fields
		if (path !== '/check-in' && !(phone(page) && path.includes('ziel='))) expect(shown, path).toMatch(amount);
		await eye.click();
		expect(await text(), path).not.toMatch(amount);
		await page.reload({ waitUntil: 'networkidle' });
		expect(await text(), `${path} after a reload`).not.toMatch(amount);
		await eye.click();
	}
	await open(page, '/check-in');
	await page.getByRole('button', { name: /Einträge durchgehen/ }).click();
	await expect(page.getByText("7'000")).toBeVisible();
	await page.getByRole('button', { name: 'Beträge ausblenden' }).click();
	await expect(page.getByText("7'000")).toBeHidden();
	expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('JetBrains Mono') && f.status === 'loaded'))).toBe(true);
	expect(problems).toEqual([]);
});

test('the own share takes any whole percentage', async ({ page }) => {
	await open(page, '/posten');
	await page.getByRole('link', { name: 'Neuer Posten' }).click();
	await page.getByLabel('Name', { exact: true }).fill('Ferienwohnung');
	await page.getByLabel('Betrag in CHF').fill('3000');
	await page.getByLabel('Geteilte Kosten').check();
	const share = page.getByLabel('Dein Anteil in %');
	const save = page.getByRole('button', { name: 'Posten erfassen' });
	for (const wrong of ['', '33.5', '101']) {
		await share.fill(wrong);
		await save.click();
		expect(await share.evaluate((e: HTMLInputElement) => e.checkValidity()), wrong).toBe(false);
	}
	await share.fill('33');
	await expect(page.getByText('Entspricht 990 Franken im Monat für dich.')).toBeVisible();
	await save.click();
	await expect(page.getByRole('link', { name: /^Ferienwohnung .*du 33 %.* 990$/ })).toBeVisible();
	const item = (await exported(page)).items.find((i: { name: string }) => i.name === 'Ferienwohnung');
	expect(item.versions[0]).toMatchObject({ amount: 300_000, share: 33 });
});

test('a deleted entry comes back exactly, also with the keyboard', async ({ page }) => {
	page.on('dialog', (d) => {
		throw new Error(`Unexpected question: ${d.message()}`);
	});
	const before = await exported(page);
	const cases: [string, string, string][] = [
		['/posten?posten=1', 'Löschen', '«Miete» gelöscht'],
		['/posten?posten=1', 'Eintrag ab Januar 2024 löschen', 'Eintrag ab Januar 2024 gelöscht'],
		['/posten?einkommen=1', 'Löschen', '«Lohn» gelöscht'],
		['/vermoegen?anlage=1', 'Löschen', '«Vorsorgekonto» gelöscht'],
		['/planen?ziel=1', 'Löschen', '«Reise» gelöscht'],
		['/planen/1', 'Szenario löschen', '«Umzug» gelöscht'],
		['/planen/1', 'Änderung an Miete entfernen', 'Änderung entfernt']
	];
	for (const [path, button, message] of cases) {
		await open(page, path);
		await page.getByRole('button', { name: button, exact: true }).focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status')).toHaveText(message);
		expect(await exported(page), message).not.toEqual(before);
		// The entry had the focus; it moves on to the offer
		if (button !== 'Eintrag ab Januar 2024 löschen') await expect(undo(page), message).toBeFocused();
		await undo(page).focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status')).toHaveText('Wiederhergestellt');
		expect(await exported(page), message).toEqual(before);
	}

	await open(page, '/?jahr=2024&stand=1');
	await page.getByRole('button', { name: 'Notiz bearbeiten' }).click();
	await page.getByRole('button', { name: 'Check-in löschen' }).click();
	await expect(page.getByRole('status')).toHaveText('Check-in Januar 2024 gelöscht');
	await undo(page).click();
	await expect(page.getByRole('status')).toHaveText('Wiederhergestellt');
	expect(await exported(page)).toEqual(before);

	await open(page, '/einstellungen');
	await page.getByRole('button', { name: 'Kategorie löschen' }).last().click();
	await expect(page.getByRole('status')).toHaveText('«Leer» gelöscht');
	await undo(page).click();
	await expect(page.getByRole('status')).toHaveText('Wiederhergestellt');
	expect(await exported(page)).toEqual(before);
});

test('the offer to undo waits, and leaves nothing behind once it is gone', async ({ page }) => {
	await open(page, '/planen?ziel=1');
	await page.getByRole('button', { name: 'Löschen', exact: true }).click();
	await expect(undo(page)).toBeVisible();
	await page.waitForTimeout(6000); // longer than the short messages stay
	await expect(undo(page)).toBeVisible();
	await page.reload({ waitUntil: 'networkidle' });
	await expect(undo(page)).toBeVisible();

	await page.getByRole('navigation').filter({ visible: true }).getByRole('link', { name: 'Posten' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Posten' })).toBeVisible();
	await expect(undo(page)).toHaveCount(0);
	await open(page, '/planen');
	await expect(undo(page)).toHaveCount(0);
	expect((await exported(page)).goals).toEqual([]);

	// The message does not cover the end of the list for good
	await open(page, '/posten?posten=1');
	await page.getByRole('button', { name: 'Eintrag ab Januar 2024 löschen' }).click();
	await expect(undo(page)).toBeVisible();
	await page.getByRole('button', { name: 'Schliessen', exact: true }).click();
	await page.getByRole('link', { name: /^Noch keine Posten/ }).click({ timeout: 3000 });
	await expect(panel(page).getByRole('heading', { name: 'Neuer Posten' })).toBeVisible();

	// Closed by hand
	await open(page, '/vermoegen?anlage=1');
	await page.getByRole('button', { name: 'Löschen', exact: true }).click();
	await page.getByRole('button', { name: 'Meldung schliessen' }).click();
	await expect(undo(page)).toHaveCount(0);
	await page.reload({ waitUntil: 'networkidle' });
	await expect(undo(page)).toHaveCount(0);
});

test('what cannot be undone still asks first', async ({ page }) => {
	const before = await exported(page);
	const questions: string[] = [];
	page.on('dialog', (d) => {
		questions.push(d.message());
		return d.dismiss();
	});
	await open(page, '/einstellungen');
	await page.getByRole('button', { name: 'Beispieldaten laden' }).click();
	await page.locator('input[type=file]').setInputFiles({ name: 'andere.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
	await page.getByRole('button', { name: 'Wiederherstellen' }).click();
	expect(questions).toEqual(['Alle Einträge durch Beispieldaten ersetzen?', 'Alle Einträge durch den Stand aus «andere.json» ersetzen?']);
	await expect(page.getByRole('button', { name: 'Alle Daten löschen' })).toBeDisabled();
	expect(await exported(page)).toEqual(before);
});
