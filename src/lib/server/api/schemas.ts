import { z } from 'zod';

/** The answers of the API as other programs see them. api.test.ts checks them strictly against real answers. */

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).describe('Month as YYYY-MM');
const amount = z.int().describe('Rappen (1/100 CHF)');
const currency = z.literal('CHF');

export const overview = z.strictObject({
	month: month.describe('The current month'),
	currency,
	freePerMonth: amount
		.nullable()
		.describe('Rappen left of the income, as in the overview of the app: average of the current year, without a 13th salary. Negative when more is spent. Null without an income')
});

export const bills = z.strictObject({
	currency,
	bills: z
		.array(z.strictObject({ name: z.string(), month: month.describe('Month in which it is due'), amount: amount.describe('Rappen, the own share') }))
		.describe('By month, within a month the largest first')
});

export const checkIn = z.strictObject({
	due: z.boolean().describe('The last check-in is long enough ago that the app asks for a new one')
});

export const health = z.strictObject({ status: z.literal('ok'), version: z.string() });

export const error = z.strictObject({
	error: z.strictObject({
		code: z.string().describe('Stable, for programs, e.g. `invalid_key`'),
		message: z.string().describe('For people; may change')
	})
});

/** How many months of bills */
export const BILL_MONTHS = { default: 3, max: 12 };
export const months = z.coerce.number().int().min(1).max(BILL_MONTHS.max).default(BILL_MONTHS.default);

export type Overview = z.infer<typeof overview>;
export type Bills = z.infer<typeof bills>;
export type CheckIn = z.infer<typeof checkIn>;
