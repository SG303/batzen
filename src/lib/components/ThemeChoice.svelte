<script lang="ts">
	import Segmented from './Segmented.svelte';
	import { setTheme, theme } from '#lib/theme.svelte.ts';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();
</script>

<Segmented
	label={t.theme.label}
	options={[
		{ value: 'system', label: t.theme.system },
		{ value: 'light', label: t.theme.light },
		{ value: 'dark', label: t.theme.dark }
	]}
	bind:value={() => theme.value, setTheme}
/>
