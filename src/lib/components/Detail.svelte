<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import PrivacyToggle from './PrivacyToggle.svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { onMount, tick, type Snippet } from 'svelte';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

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

<aside class="detail" aria-labelledby="detail-title">
	<div class="top mb-3">
		<button type="button" class="ib -ml-3 md:order-last md:ml-0 md:-mr-3" onclick={onclose} aria-label={t.common.close}>
			<span class="phone"><ArrowLeft size={20} strokeWidth={1.75} /></span>
			<span class="pc"><X size={18} strokeWidth={1.75} /></span>
		</button>
		<h2 id="detail-title" bind:this={heading} tabindex="-1" class="min-w-0 flex-1 text-[1.5rem]! outline-none md:text-[length:var(--text-h2)]!">{title}</h2>
		<!-- On the PC the page header with its eye stays visible -->
		<span class="phone"><PrivacyToggle /></span>
	</div>
	{@render children()}
</aside>
