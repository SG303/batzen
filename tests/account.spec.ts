import { expect, test } from '@playwright/test';
import { createAccount, credentials, origin } from './setup';

test.beforeAll(({ request }) => createAccount(request));

test('other devices can be logged out, this one stays', async ({ page, browser }) => {
	const signIn = (context: typeof page.request) => context.post('/anmelden', { form: credentials, headers: { origin } });
	const phone = await browser.newContext({ baseURL: origin });
	await signIn(page.request);
	await signIn(phone.request);

	await page.goto('/einstellungen', { waitUntil: 'networkidle' });
	await page.locator('summary').filter({ hasText: 'Konto' }).click();
	const button = page.getByRole('button', { name: /ander.* abmelden$/ });
	await button.click();
	await expect(page.getByRole('status').filter({ hasText: 'Andere Geräte abgemeldet' })).toBeVisible();
	await expect(button).toHaveCount(0);

	const other = await phone.newPage();
	await other.goto('/posten');
	await expect(other).toHaveURL(/\/anmelden/);
	await phone.close();
	await page.goto('/posten');
	await expect(page.getByRole('heading', { level: 1, name: 'Posten' })).toBeVisible();
	expect((await page.context().cookies()).map((c) => c.name)).toContain('batzen_session');
});
