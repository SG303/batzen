import type { Theme } from './theme.ts';

/** The chosen theme, shared by every switch; set from the cookie in the root layout like privacy mode. */
export const theme = $state({ value: 'system' as Theme });

export function setTheme(value: Theme) {
	theme.value = value;
	const root = document.documentElement;
	if (value === 'system') delete root.dataset.theme;
	else root.dataset.theme = value;
	document.cookie = `theme=${value}; path=/; max-age=31536000; samesite=lax`;
}
