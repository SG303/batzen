<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	/** An aside that opens below its label, quieter than a Topic. */
	let { label, children }: { label: string; children: Snippet } = $props();
</script>

<details class="more">
	<summary><ChevronRight size={16} strokeWidth={1.75} class="chev" />{label}</summary>
	<div class="pb-3">{@render children()}</div>
</details>
