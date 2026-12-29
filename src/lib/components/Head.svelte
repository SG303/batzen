<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Logo from './Logo.svelte';
	import PrivacyToggle from './PrivacyToggle.svelte';

	/** Page header: title, the eye on every page, and the page's own actions. */
	let {
		title,
		home = false,
		back,
		backLabel,
		privacy = true,
		children
	}: { title: string; home?: boolean; back?: string; backLabel?: string; privacy?: boolean; children?: Snippet } = $props();
</script>

<header class="hd print:hidden {back ? 'back' : ''}">
	{#if home}<p class="brand phone"><Logo />Batzen</p>{/if}
	{#if back}<a class="ib" href={back} aria-label="Zurück zu {backLabel}"><ArrowLeft size={18} strokeWidth={1.75} /></a>{/if}
	<h1 class={home ? 'pc' : ''}>{title}</h1>
	<div class="acts">
		{#if privacy}<PrivacyToggle />{/if}
		{@render children?.()}
	</div>
</header>
