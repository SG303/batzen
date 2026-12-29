/** Copies text; false when the browser refuses. The modern way needs HTTPS, the older command covers plain HTTP. */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const focused = document.activeElement as HTMLElement | null;
		const field = document.createElement('textarea');
		field.value = text;
		field.readOnly = true;
		field.className = 'sr-only';
		document.body.append(field);
		field.select();
		try {
			return document.execCommand('copy');
		} finally {
			field.remove();
			focused?.focus({ preventScroll: true });
		}
	}
}
