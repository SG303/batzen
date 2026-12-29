<script lang="ts">
	import { LANG_COOKIE, languages, useTexts, type Lang } from '#lib/i18n/index.ts';
	import Segmented from './Segmented.svelte';

	/**
	 * Every language under its own name, so it can be found without understanding the current one.
	 * The texts are read when the page is built, so switching loads it again.
	 */
	let { low = false }: { low?: boolean } = $props();

	const t = useTexts();
	const all = Object.entries(languages) as [Lang, typeof t][];
	const current = all.find(([, texts]) => texts === t)![0];

	const FIELDS = 'input, textarea, select';
	type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
	/** What the fields on the page contained before someone used them */
	const before = new WeakMap<Field, string>();

	function remember(target: EventTarget | null, value?: string) {
		if (target instanceof HTMLElement && target.matches(FIELDS) && !before.has(target as Field)) {
			before.set(target as Field, value ?? (target as Field).value);
		}
	}

	/** Something was typed and not saved. Fields that save by themselves or were filled by the browser do not count. */
	const unsaved = () =>
		[...document.querySelectorAll<Field>(FIELDS)].some(
			(field) => before.has(field) && field.value !== before.get(field) && !field.matches('[data-autosave], :autofill')
		);

	function choose(lang: Lang) {
		if (lang === current) return;
		// In both languages, because the current one may be the wrong one
		if (unsaved() && !confirm(`${t.unsaved}\n\n${languages[lang].unsaved}`)) return;
		document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
		location.reload();
	}
</script>

<svelte:document onfocusin={(e) => remember(e.target)} oninput={(e) => remember(e.target, '')} />

<Segmented
	{low}
	label={t.language.label}
	options={all.map(([value, texts]) => ({ value, label: texts.language.name, lang: texts.locale }))}
	bind:value={() => current, choose}
/>
