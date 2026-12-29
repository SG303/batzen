<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { year, years, href }: { year: number; years: number[]; href: (year: number) => string } =
		$props();

	const prev = $derived(years.includes(year - 1) ? year - 1 : null);
	const next = $derived(years.includes(year + 1) ? year + 1 : null);
</script>

<div class="-ml-3 inline-flex items-center md:-ml-2" aria-label="Jahr wählen" role="group">
	{#if prev}
		<a href={href(prev)} class="ib" aria-label="Jahr {prev}" data-sveltekit-reset="false">
			<ChevronLeft size={18} />
		</a>
	{:else}
		<span class="ib opacity-35" aria-hidden="true"><ChevronLeft size={18} /></span>
	{/if}
	<span class="font-semibold num" aria-live="polite">{year}</span>
	{#if next}
		<a href={href(next)} class="ib" aria-label="Jahr {next}" data-sveltekit-reset="false">
			<ChevronRight size={18} />
		</a>
	{:else}
		<span class="ib opacity-35" aria-hidden="true"><ChevronRight size={18} /></span>
	{/if}
</div>
