/** Shared between the server and the requests of a page (requests.ts), which explains how it works. */

/** Header with the id of the user the page belongs to; see hooks.server.ts */
export const USER_HEADER = 'x-batzen-user';

/** Answer to a changing request whose user is not (or no longer) logged in. Nothing was done. */
export interface SignedOut {
	code: 'signedOut';
	/** Somebody else is logged in in this browser, e.g. through another tab */
	other: string | null;
}

export const sheet = $state({ open: false, other: null as string | null });
