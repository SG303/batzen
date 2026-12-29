<script lang="ts">
	import Segmented from './Segmented.svelte';
	import { setTheme, theme } from '#lib/theme.svelte.ts';
</script>

<Segmented
	label="Darstellung"
	options={[
		{ value: 'system', label: 'System' },
		{ value: 'light', label: 'Hell' },
		{ value: 'dark', label: 'Dunkel' }
	]}
	bind:value={() => theme.value, setTheme}
/>
