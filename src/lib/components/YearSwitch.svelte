<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { year, years, href }: { year: number; years: number[]; href: (year: number) => string } =
		$props();

	const prev = $derived(years.includes(year - 1) ? year - 1 : null);
	const next = $derived(years.includes(year + 1) ? year + 1 : null);
</script>

<div class="-ml-3 inline-flex items-center" aria-label={t.yearSwitch.label} role="group">
	{#if prev}
		<a href={href(prev)} class="ib" aria-label={t.yearSwitch.year(prev)} data-sveltekit-reset="false">
			<ChevronLeft size={18} />
		</a>
	{:else}
		<span class="ib opacity-35" aria-hidden="true"><ChevronLeft size={18} /></span>
	{/if}
	<span class="font-semibold num" aria-live="polite">{year}</span>
	{#if next}
		<a href={href(next)} class="ib" aria-label={t.yearSwitch.year(next)} data-sveltekit-reset="false">
			<ChevronRight size={18} />
		</a>
	{:else}
		<span class="ib opacity-35" aria-hidden="true"><ChevronRight size={18} /></span>
	{/if}
</div>
