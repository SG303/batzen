export type Theme = 'light' | 'dark' | 'system';

export function effectiveTheme(theme: Theme): 'light' | 'dark' {
	if (theme !== 'system') return theme;
	return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
