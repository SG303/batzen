import { beforeEach, describe, expect, it } from 'vitest';
import { deleteCategory, ensureCategories, loadData, resetAll } from './repo';
import { requestLang } from './lang';

const NEW = () => null; // no account yet
const LATER = () => '2027-03';
const EARLIER = () => '2026-12';

describe('requestLang', () => {
	it('uses the choice before anything else', () => {
		expect(requestLang('en', 'de-CH', EARLIER)).toBe('en');
		expect(requestLang('de', 'en-GB', LATER)).toBe('de');
	});

	it('follows the browser without a choice', () => {
		for (const first of [NEW, LATER]) {
			expect(requestLang(undefined, 'en-GB,en;q=0.9', first)).toBe('en');
			expect(requestLang(undefined, 'de-CH,en;q=0.8', first)).toBe('de');
			expect(requestLang(undefined, 'fr-CH, de;q=0.5, en;q=0.7', first)).toBe('en');
		}
	});

	it('falls back to German', () => {
		for (const header of [null, '', '*', 'fr-CH', 'fr, en;q=0', ';;,=']) expect(requestLang(undefined, header, NEW)).toBe('de');
		for (const cookie of ['fr', '', 'toString', '__proto__']) expect(requestLang(cookie, null, NEW)).toBe('de');
	});

	it('keeps budgets from before the choice existed German, whatever the browser speaks', () => {
		expect(requestLang(undefined, 'en-US', EARLIER)).toBe('de');
		expect(requestLang(undefined, 'en-US', () => '2026-10')).toBe('de');
	});
});

describe('the first categories', () => {
	const names = () => loadData().categories.map((c) => c.name);
	beforeEach(() => resetAll());

	it('are named in the language the budget is started in', () => {
		ensureCategories('en');
		expect(names().slice(0, 2)).toEqual(['Housing', 'Taxes']);
		resetAll();
		ensureCategories();
		expect(names().slice(0, 2)).toEqual(['Wohnen', 'Steuern']);
	});

	it('are not renamed or added again when the language changes', () => {
		ensureCategories('de');
		deleteCategory(loadData().categories[0].id);
		const before = names();
		ensureCategories('en');
		expect(names()).toEqual(before);
	});
});
