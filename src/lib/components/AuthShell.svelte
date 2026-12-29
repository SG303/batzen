<script lang="ts">
	import type { Snippet } from 'svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import LanguageChoice from '#lib/components/LanguageChoice.svelte';
	import Logo from '#lib/components/Logo.svelte';

	/** Frame for the pages shown before logging in: no navigation, one narrow column. */
	let { title, intro, children }: { title: string; intro: string; children: Snippet } = $props();
</script>

<main class="mx-auto min-h-dvh w-full max-w-[26rem] px-(--gutter) pt-3 pb-16">
	<header class="top">
		<p class="brand"><Logo />Batzen</p>
		<ThemeToggle />
	</header>
	<h1 class="mt-[12vh]">{title}</h1>
	<p class="soft mt-2">{intro}</p>
	<div class="mt-8">{@render children()}</div>
	<div class="mt-14"><LanguageChoice low /></div>
</main>
