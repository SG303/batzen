import type { YearSummary } from './domain.ts';
import type { Texts } from './i18n/index.ts';
import { chf } from './money.ts';

/** One honest sentence about how income and spending moved against each other, monthly amounts. */
export function incomeVerdict(t: Texts, prev: YearSummary, s: YearSummary): string {
	const dIncome = s.income.counted - prev.income.counted;
	const dSpend = s.spending - prev.spending;
	const v = t.verdict;
	const spending =
		Math.abs(dSpend) < 1000 ? v.spendingSame : (dSpend > 0 ? v.spendingUp : v.spendingDown)(chf(Math.abs(dSpend)));
	if (dIncome >= 1000) {
		const ratio = dSpend / dIncome;
		const head = v.incomeUp(chf(dIncome), spending);
		if (ratio >= 1) return `${head} ${v.faster}`;
		if (ratio >= 0.75) return `${head} ${v.almostAll}`;
		if (ratio >= 0.25) return `${head} ${v.part(Math.round(ratio * 100))}`;
		return `${head} ${v.mostStays}`;
	}
	if (dIncome <= -1000) return v.incomeDown(chf(-dIncome), spending);
	return v.incomeSame(spending);
}
