import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { currentMonth, summarizeAssets, summarizeYear, withoutThirteenth, type BudgetData } from '#lib/domain.ts';
import { loadData } from '#lib/server/repo.ts';
import { loadSample } from '#lib/server/sample.ts';
import { bills, checkIn, overview } from './answers.ts';
import { describeApi, DESCRIPTIONS } from './openapi.ts';
import * as schemas from './schemas.ts';

loadSample();
const data = loadData();
const TODAY = '2026-11';
const all = (d: BudgetData = data, today = TODAY) => ({
	'/api/v1/overview': overview(d, today),
	'/api/v1/bills': bills(d, today, 12),
	'/api/v1/check-in': checkIn(d, today, '2023-01')
});

describe('what a key sees', () => {
	it('is the number of the overview, the next bills and whether a check-in is due', () => {
		const year = summarizeYear(data, 2026);
		expect(overview(data, TODAY)).toEqual({
			month: TODAY,
			currency: 'CHF',
			freePerMonth: Math.round(withoutThirteenth(year).free)
		});
		expect(bills(data, TODAY, 3).bills.map((b) => [b.month, b.name, b.amount])).toEqual([
			['2026-11', 'Zeitungsabo', 42_900],
			['2026-12', '3. Säule a', 725_800],
			['2026-12', 'Strom', 11_500],
			['2027-01', 'Hausrat, Haftpflicht, Rechtsschutz, Reise', 29_000]
		]);
		expect(bills(data, TODAY, 1).bills).toHaveLength(1);
		expect([checkIn(data, '2026-05', null), checkIn(data, TODAY, null)]).toEqual([{ due: false }, { due: true }]);
	});

	it('contains no income, sum, asset, note or anything else', () => {
		const answer = JSON.stringify(all());
		const year = summarizeYear(data, 2026);
		const assets = summarizeAssets(data.assets, TODAY);
		const sums = [year.income.counted, year.income.salary, year.fixed, year.variable, year.saving, year.spending, year.spending + year.saving, assets.total, assets.free, assets.tied, assets.cash]
			.flatMap((v) => [v, v * 12, withoutThirteenth(year).income.counted, withoutThirteenth(year).income.counted * 12])
			.map((v) => String(Math.round(v)));
		const amounts = [...data.incomes.flatMap((i) => i.versions.map((v) => v.amount)), ...data.assets.flatMap((a) => a.versions.map((v) => v.balance))].filter(Boolean).map(String);
		for (const number of [...sums, ...amounts].filter((v) => v !== '0')) expect(answer.match(new RegExp(`(?<!\\d)${number}(?!\\d)`)), number).toBeNull();

		const words = [
			...data.incomes.map((i) => i.name),
			...data.assets.flatMap((a) => [a.name, a.provider, a.note]),
			...data.checkIns.flatMap((c) => [c.note, c.asOf]),
			...data.items.flatMap((i) => i.versions.map((v) => v.note)),
			...data.goals.map((g) => g.name),
			...data.scenarios.flatMap((s) => [s.name, s.note]),
			...data.categories.map((c) => c.name)
		].filter((w): w is string => !!w);
		expect(words.length).toBeGreaterThan(30);
		for (const word of words) expect(answer).not.toContain(word);
	});

	it('gives only one number about what is left: with the one per year the 13th salary could be worked out', () => {
		const numbers = Object.values(overview(data, TODAY)).filter((v) => typeof v === 'number');
		expect(numbers).toHaveLength(1);
	});

	it('gives no number that is really the sum of all spending', () => {
		expect(overview({ ...data, incomes: [] }, TODAY).freePerMonth).toBeNull();
		const uncounted = data.incomes.map((i) => ({ ...i, counted: false }));
		expect(overview({ ...data, incomes: uncounted }, TODAY).freePerMonth).toBeNull();
	});

	it('is negative when more is spent than comes in', () => {
		const incomes = data.incomes.map((i) => ({ ...i, versions: i.versions.map((v) => ({ ...v, amount: Math.round(v.amount / 2) })) }));
		expect(overview({ ...data, incomes }, TODAY).freePerMonth).toBeLessThan(0);
	});
});

describe('the description of the API', () => {
	it('fits the real answers exactly', () => {
		const empty: BudgetData = { categories: [], items: [], incomes: [], assets: [], checkIns: [], goals: [], scenarios: [] };
		for (const answers of [all(), all(data, currentMonth()), all(empty)]) {
			for (const [path, answer] of Object.entries(answers)) (DESCRIPTIONS[path].response as z.ZodType).parse(answer);
		}
		expect(schemas.overview.safeParse({ ...overview(data, TODAY), income: 1 }).success).toBe(false);
	});

	it('is the file in docs', async () => {
		// After a change: npx vitest run -u
		await expect(`${JSON.stringify(describeApi(), null, '\t')}\n`).toMatchFileSnapshot('../../../../docs/openapi.json');
	});
});
