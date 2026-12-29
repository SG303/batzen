import { beforeNavigate } from '$app/navigation';

/** Asks before leaving an open entry with unsaved changes. `discard` resets the flag once confirmed. */
export function guardUnsaved(dirty: () => boolean, discard: () => void) {
	beforeNavigate(({ cancel, type }) => {
		if (!dirty()) return;
		// Closing the tab: the browser asks with its own dialog
		if (type !== 'leave' && confirm('Ungespeicherte Änderungen verwerfen?')) discard();
		else cancel();
	});
}
