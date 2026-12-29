<script lang="ts">
	import Segmented from './Segmented.svelte';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { low = false }: { low?: boolean } = $props();
</script>

<Segmented
	{low}
	label={t.periodLabel}
	options={[
		{ value: 'month', label: t.period.month },
		{ value: 'year', label: t.period.year }
	]}
	bind:value={prefs.period}
/>
