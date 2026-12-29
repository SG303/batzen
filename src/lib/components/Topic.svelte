<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	/** One subject with its short answer; everything else about it opens below. */
	let {
		title,
		answer = '',
		alert = false,
		group,
		level = 2,
		open = $bindable(false),
		children
	}: {
		title: string;
		answer?: string;
		/** The answer is a problem that must not stay hidden */
		alert?: boolean;
		/** Topics with the same group: opening one closes the others */
		group?: string;
		open?: boolean;
		/** Level of the heading */
		level?: 2 | 3;
		children: Snippet;
	} = $props();
</script>

<details class="topic" name={group} bind:open>
	<summary class="line tall">
		<span class="k">
			<svelte:element this={`h${level}`} class="text-[length:inherit]! font-medium!">{title}</svelte:element>
			{#if answer}<span class="block text-[length:var(--text-m)] font-normal {alert ? 'text-critical' : 'soft'}">{answer}</span>{/if}
		</span>
		<ChevronRight size={18} strokeWidth={1.75} class="chev soft" />
	</summary>
	<div>{@render children()}</div>
</details>
