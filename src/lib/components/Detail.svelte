<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import PrivacyToggle from './PrivacyToggle.svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { onMount, tick, type Snippet } from 'svelte';

	/**
	 * An open entry with its own URL: a panel beside the list on the PC, a page without tab bar on
	 * the phone. Esc closes it.
	 */
	let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
	let heading: HTMLHeadingElement;
	// Read while the list is still shown
	const listTop = typeof window === 'undefined' ? 0 : window.scrollY;

	onMount(() => {
		heading.focus({ preventScroll: true });
		if (!matchMedia('(max-width: 899px)').matches) return;
		// On the phone the entry replaces the list: start at the top, and return to the row afterwards
		const top = listTop;
		window.scrollTo(0, 0);
		return () => tick().then(() => window.scrollTo(0, top));
	});
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && !e.defaultPrevented) onclose();
	}}
/>

<aside class="pane detail pb-24 md:pb-0" aria-labelledby="detail-title">
	<div class="ptop">
		<button type="button" class="ib" onclick={onclose} aria-label="Schliessen">
			<span class="phone"><ArrowLeft size={18} strokeWidth={1.75} /></span>
			<span class="pc"><X size={16} strokeWidth={1.75} /></span>
		</button>
		<h2 id="detail-title" bind:this={heading} tabindex="-1" class="outline-none">{title}</h2>
		<!-- On the PC the page header with its eye stays visible -->
		<span class="phone"><PrivacyToggle /></span>
	</div>
	{@render children()}
</aside>
