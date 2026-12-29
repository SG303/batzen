import { currentMonth } from '#lib/domain.ts';
import { bills } from '#lib/server/api/answers.ts';
import { answer, apiError } from '#lib/server/api/respond.ts';
import { BILL_MONTHS, months } from '#lib/server/api/schemas.ts';
import { loadData } from '#lib/server/repo.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const wanted = months.safeParse(url.searchParams.get('months') ?? undefined);
	if (!wanted.success) return apiError(400, 'invalid_months', `months must be a whole number from 1 to ${BILL_MONTHS.max}`);
	return answer(bills(loadData(), currentMonth(), wanted.data));
};
