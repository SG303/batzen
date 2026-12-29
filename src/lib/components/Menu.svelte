<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	/** A word that opens a few choices below it. Closes with Esc or a click elsewhere. */
	let { label, children }: { label: string; children: Snippet } = $props();
	let open = $state(false);
	let menu: HTMLDetailsElement;
</script>

<svelte:window
	onclick={(e) => {
		if (open && !menu.contains(e.target as Node)) open = false;
	}}
/>

<details
	class="menu"
	bind:open
	bind:this={menu}
	onkeydown={(e) => {
		if (e.key !== 'Escape' || !open) return;
		e.preventDefault();
		open = false;
		menu.querySelector('summary')?.focus();
	}}
>
	<summary>{label}<ChevronDown size={16} strokeWidth={1.75} class="chev" /></summary>
	<div>{@render children()}</div>
</details>
