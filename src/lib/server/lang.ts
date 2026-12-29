import type { Lang } from '#lib/i18n/index.ts';
import { DEFAULT_LANG, languages } from '#lib/i18n/index.ts';

const isLang = (value: string | undefined): value is Lang => value !== undefined && Object.hasOwn(languages, value);

/** Last month in which only German existed. A budget taken into use until then stays German. */
const GERMAN_ONLY_UNTIL = '2026-12';

/** The first language of the browser that the app speaks, by the weights of `Accept-Language`. */
function browserLang(header: string | null): Lang | undefined {
	return (header ?? '')
		.split(',')
		.map((part) => {
			const [tag, ...rest] = part.trim().toLowerCase().split(';');
			const q = rest.map((p) => /^\s*q=([\d.]+)\s*$/.exec(p)?.[1]).find(Boolean);
			return { lang: tag.split('-')[0], q: q === undefined ? 1 : Number(q) };
		})
		.filter(({ q }) => q > 0)
		.sort((a, b) => b.q - a.q)
		.map(({ lang }) => lang)
		.find(isLang);
}

/**
 * The language of a request: the choice in the cookie, otherwise the browser's, otherwise German. Budgets
 * from before there was a choice (`firstMonth`: month of the first account) do not follow the browser.
 */
export function requestLang(cookie: string | undefined, acceptLanguage: string | null, firstMonth: () => string | null): Lang {
	if (isLang(cookie)) return cookie;
	const lang = browserLang(acceptLanguage) ?? DEFAULT_LANG;
	if (lang === DEFAULT_LANG) return lang;
	const first = firstMonth();
	return first !== null && first <= GERMAN_ONLY_UNTIL ? DEFAULT_LANG : lang;
}
