import { enhance as send, type SubmitFunction } from '$app/forms';

export type { SubmitFunction };

/** The second click of a double click comes within this time; a fast server is done before. */
const DOUBLE_CLICK = 500;

/** What a form sends, to recognise the same content again. Without the page: saving may have led to another one */
const content = (action: URL, data: FormData): string =>
	JSON.stringify([action.search, [...data]], (_, v) => (v instanceof File ? [v.name, v.size, v.lastModified] : v));

/**
 * SvelteKit's `enhance` for all forms of the app, but a double click saves only once: the same content is
 * not sent again until the first time is completely done, including what the form does afterwards, and
 * for a moment after it was saved. Different content is sent, and so is the same one later or after an error. A form where the same click twice means two
 * steps has `data-repeat`.
 */
export function enhance(form: HTMLFormElement, submit: SubmitFunction = () => {}) {
	const underway = new Set<string>();

	return send(form, async (input) => {
		const key = content(input.action, input.formData);
		if (underway.has(key) && !('repeat' in form.dataset)) return input.cancel();
		underway.add(key);

		let cancelled = false;
		const cancel = () => {
			cancelled = true;
			input.cancel();
		};
		const done = await submit({ ...input, cancel });
		if (cancelled) underway.delete(key);
		return async (output) => {
			const saved = output.result.type === 'success' || output.result.type === 'redirect';
			try {
				await (done ? done(output) : output.update());
			} finally {
				setTimeout(() => underway.delete(key), saved ? DOUBLE_CLICK : 0);
			}
		};
	});
}
