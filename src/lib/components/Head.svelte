<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Logo from './Logo.svelte';
	import PrivacyToggle from './PrivacyToggle.svelte';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/** Top line of a page: title, the eye on every page with amounts, and the page's own actions. */
	let {
		title,
		home = false,
		back,
		backLabel,
		privacy = true,
		children
	}: {
		title: string;
		/** Start page: logo and name on the phone, the title only for screen readers */
		home?: boolean;
		back?: string;
		backLabel?: string;
		privacy?: boolean;
		children?: Snippet;
	} = $props();
</script>

<header class="top print:hidden">
	{#if home}
		<p class="brand phone"><Logo />Batzen</p>
		<h1 class="sr-only">{title}</h1>
	{:else}
		{#if back}<a class="ib -ml-3" href={back} aria-label={t.nav.backTo(backLabel ?? '')}><ArrowLeft size={20} strokeWidth={1.75} /></a>{/if}
		<h1 class={back ? 'max-md:text-[length:var(--text-h2)]!' : ''}>{title}</h1>
	{/if}
	{#if home}
		{@render children?.()}
		{#if privacy}<span class="md:ml-auto"><PrivacyToggle /></span>{/if}
	{:else}
		{#if privacy}<PrivacyToggle />{/if}
		{@render children?.()}
	{/if}
</header>
