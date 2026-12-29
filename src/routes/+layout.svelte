<script lang="ts">
	import '../app.css';
	import { untrack } from 'svelte';
	import { provideTexts } from '#lib/i18n/index.ts';
	import { privacy } from '#lib/privacy.svelte.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Set before anything renders an amount. Server rendering is synchronous, so a request never sees
	// the setting of another one; in the browser the toggle changes it from then on.
	provideTexts(untrack(() => data.lang));
	privacy.on = untrack(() => data.privacy);
	theme.value = untrack(() => data.theme);
</script>

<svelte:head>
	<title>Batzen</title>
</svelte:head>

{@render children()}
