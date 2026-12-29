/** The short message after saving, shown by Messages.svelte. A new one replaces the last. */
export const messages = $state({ text: '', count: 0 });

export function notify(text: string) {
	messages.text = text;
	messages.count++;
}
