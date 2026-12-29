import { beforeNavigate } from '$app/navigation';
import { useTexts, type Texts } from './i18n/index.ts';

/** Asks whether unsaved changes may be lost. */
export const confirmDiscard = (t: Texts) => confirm(t.unsaved);

let reloading = false;

/** Loads the page again without asking about unsaved changes. */
export function reloadAnyway() {
	reloading = true;
	location.reload();
}

/**
 * Asks before leaving an open entry with unsaved changes. `discard` resets the flag once confirmed.
 * Saving and deleting have to reset it before `update()`, which can already navigate.
 */
export function guardUnsaved(dirty: () => boolean, discard: () => void) {
	const t = useTexts();
	beforeNavigate(({ cancel, type }) => {
		if (!dirty() || reloading) return;
		// Closing the tab: the browser asks with its own dialog
		if (type !== 'leave' && confirmDiscard(t)) discard();
		else cancel();
	});
}
