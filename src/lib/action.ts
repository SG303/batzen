import { page } from '$app/state';

/** Form action on the current URL that keeps its parameters, so saving does not close the open entry. */
export const here = (name: string): string =>
	`?${[page.url.searchParams.toString(), `/${name}`].filter(Boolean).join('&')}`;
