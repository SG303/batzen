<script lang="ts">
	import type { AssetSummary } from '#lib/domain.ts';
	import { chf } from '#lib/money.ts';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/**
	 * Total assets as one band: money on accounts (the emergency fund), other freely available
	 * assets, and on the right what is tied up in pillar 3a and the pension fund.
	 */
	let { summary }: { summary: AssetSummary } = $props();

	const segments = $derived(
		[
			{ key: 'cash', label: t.assets.cash, value: summary.cash },
			{ key: 'free', label: t.assets.otherFree, value: summary.free - summary.cash },
			{ key: 'tied', label: t.common.tied, value: summary.tied }
		].filter((s) => s.value > 0)
	);
</script>

<div
	class="flex h-9 gap-[2px]"
	role="img"
	aria-label={segments.map((s) => `${s.label} CHF ${chf(s.value)}`).join(', ')}
>
	{#each segments as s (s.key)}
		<div
			class="band-{s.key} h-full min-w-[3px] rounded-[2px] first:rounded-l-[8px] last:rounded-r-[8px]"
			style="width: {(s.value / Math.max(summary.total, 1)) * 100}%"
		></div>
	{/each}
</div>

<ul class="figs mt-7" aria-hidden="true">
	{#each segments as s (s.key)}
		<li>
			<span class="meta flex items-center gap-2"><span class="band-{s.key} size-2.5 flex-none rounded-[2px]"></span>{s.label}</span>
			<span class="mt-0.5 block text-[length:var(--text-l)] font-medium">{chf(s.value)}</span>
		</li>
	{/each}
</ul>

<style>
	.band-cash {
		background: var(--accent);
	}
	.band-free {
		background: color-mix(in oklab, var(--accent) 45%, var(--ground));
	}
	/* Tied money is still there, just out of reach: drawn as a hatch instead of a solid fill. */
	.band-tied {
		background: repeating-linear-gradient(-45deg, var(--soft) 0 1.5px, transparent 1.5px 6px);
	}
</style>
