<script lang="ts">
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import { effectiveTheme } from '#lib/theme.ts';
	import { setTheme, theme } from '#lib/theme.svelte.ts';
	import { onMount } from 'svelte';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	// The server only knows the cookie; "system" is resolved once mounted.
	let mounted = $state(false);
	const dark = $derived(mounted ? effectiveTheme(theme.value) === 'dark' : theme.value === 'dark');
	onMount(() => (mounted = true));
</script>

<button
	type="button"
	onclick={() => setTheme(dark ? 'light' : 'dark')}
	class="ib"
	aria-label={dark ? t.theme.useLight : t.theme.useDark}
	title={dark ? t.theme.light : t.theme.dark}
>
	{#if dark}<Sun size={19} strokeWidth={1.75} />{:else}<Moon size={19} strokeWidth={1.75} />{/if}
</button>
