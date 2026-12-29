<script lang="ts">
	import Segmented from './Segmented.svelte';
	import { prefs } from '#lib/prefs.svelte.ts';

	let { low = false }: { low?: boolean } = $props();
</script>

<Segmented
	{low}
	label="Zeitraum"
	options={[
		{ value: 'month', label: 'im Monat' },
		{ value: 'year', label: 'im Jahr' }
	]}
	bind:value={prefs.period}
/>
