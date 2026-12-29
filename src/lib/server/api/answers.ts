import {
	addMonths,
	checkInReminder,
	reservePlan,
	summarizeYear,
	withoutThirteenth,
	type BudgetData,
	type Month
} from '#lib/domain.ts';
import type { Bills, CheckIn, Overview } from './schemas.ts';

/**
 * What a key may see, and nothing else: finance data ends up in the program that asks and in its backups.
 * No income, no sums of spending or saving (with what is left they would add up to the income), no assets,
 * notes or history.
 */

const yearOf = (month: Month) => Number(month.slice(0, 4));

/**
 * The large number of the overview, per month. Not per year as well: that one contains the 13th salary, so
 * the difference between the two would be a monthly salary.
 */
export function overview(data: BudgetData, today: Month): Overview {
	const year = summarizeYear(data, yearOf(today));
	// Without an income, what is "left" would be nothing but the sum of all spending
	const freePerMonth = year.income.counted > 0 ? Math.round(withoutThirteenth(year).free) : null;
	return { month: today, currency: 'CHF', freePerMonth };
}

/** Bills that are not monthly and have a due month, from this month on */
export function bills(data: BudgetData, today: Month, months: number): Bills {
	const end = addMonths(today, months);
	const plans = [reservePlan(data, yearOf(today)), reservePlan(data, yearOf(today) + 1)];
	return {
		currency: 'CHF',
		bills: plans
			.flatMap((plan) => plan.months)
			.filter(({ month }) => month >= today && month < end)
			.flatMap(({ month, due }) => due.map(({ item, mine }) => ({ name: item.name, month, amount: Math.round(mine) })))
	};
}

export function checkIn(data: BudgetData, today: Month, startedMonth: Month | null): CheckIn {
	return { due: checkInReminder(data.checkIns, today, startedMonth).due };
}
