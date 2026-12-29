<script lang="ts">
	import type { Snippet } from 'svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import Logo from '#lib/components/Logo.svelte';

	/** Frame for the pages shown before logging in: no navigation, one narrow column. */
	let { title, intro, children }: { title: string; intro: string; children: Snippet } = $props();
</script>

<div class="app bare">
	<main class="inset">
		<header class="hd">
			<p class="brand"><Logo />Batzen</p>
			<div class="acts"><ThemeToggle /></div>
		</header>
		<div class="mx-auto w-full max-w-[25rem] px-5 pt-[7vh] pb-16 md:pt-[14vh]">
			<h1 class="text-[1.5rem]! md:text-[1.25rem]!">{title}</h1>
			<p class="mt-2 soft">{intro}</p>
			<div class="mt-8">{@render children()}</div>
		</div>
	</main>
</div>
