import { beforeNavigate } from '$app/navigation';

/** Asks whether unsaved changes may be lost. */
export const confirmDiscard = () => confirm('Ungespeicherte Änderungen verwerfen?');

/**
 * Asks before leaving an open entry with unsaved changes. `discard` resets the flag once confirmed.
 * Saving and deleting have to reset it before `update()`, which can already navigate.
 */
export function guardUnsaved(dirty: () => boolean, discard: () => void) {
	beforeNavigate(({ cancel, type }) => {
		if (!dirty()) return;
		// Closing the tab: the browser asks with its own dialog
		if (type !== 'leave' && confirmDiscard()) discard();
		else cancel();
	});
}
