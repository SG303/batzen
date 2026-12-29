import { afterEach, describe, expect, it } from 'vitest';
import { chf, chfDelta, chfExact, HIDDEN, parseChf, percent } from './money';
import { privacy } from './privacy.svelte.ts';

afterEach(() => {
	privacy.on = false;
});

describe('formatting amounts', () => {
	it('formats Rappen in Swiss notation', () => {
		// The thousands separator depends on the ICU data (' or ’)
		expect(chf(124_049)).toMatch(/^1['’]240$/);
		expect(chfExact(1_395)).toBe('13.95');
		expect(chfExact(1_300)).toBe('13.–');
		expect([chfDelta(12_000), chfDelta(-4_500), chfDelta(20)]).toEqual(['+120', '−45', '±0']);
	});

	it('would look the same with the English locale', () => {
		for (const options of [{ maximumFractionDigits: 0 }, { maximumFractionDigits: 1 }, { minimumFractionDigits: 2, maximumFractionDigits: 2 }]) {
			const [de, en] = ['de-CH', 'en-CH'].map((locale) => new Intl.NumberFormat(locale, options));
			for (const n of [0, 0.5, 12.34, 999.99, 1240, 1_234_567.891, -4500]) expect(en.format(n)).toBe(de.format(n));
		}
	});

	it('reads amounts as people write them in German and English', () => {
		const inputs = ["1'234.50", '1,234.50', '1,234', '1,234,567', '12,50', '1234,5', '0,125', ' 49.90 ', '13.–'];
		expect(inputs.map(parseChf)).toEqual([123_450, 123_450, 123_400, 123_456_700, 1_250, 123_450, 13, 4_990, 1_300]);
		expect(['1,23,456', 'viel', '', '-5'].map(parseChf)).toEqual([null, null, null, null]);
	});

	it('hides every amount in privacy mode, but not percentages', () => {
		privacy.on = true;
		expect([chf(124_049), chfExact(1_395), chfDelta(-4_500)]).toEqual([HIDDEN, HIDDEN, HIDDEN]);
		expect(percent(1, 4)).toBe('25 %');
		// Parsing input is not affected
		expect(parseChf("1'234.50")).toBe(123_450);
	});
});
