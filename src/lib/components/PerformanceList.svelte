<script lang="ts">
	import type { AssetPerformance } from '#lib/domain.ts';
	import { chf, chfDelta } from '#lib/money.ts';

	/** Balance changes split into own contributions and the market, one row per asset. */
	let { rows }: { rows: AssetPerformance[] } = $props();

	const total = $derived(
		rows.reduce(
			(a, r) => ({ change: a.change + r.after - r.before, paidIn: a.paidIn + r.paidIn, market: a.market + r.market }),
			{ change: 0, paidIn: 0, market: 0 }
		)
	);
</script>

{#snippet row(name: string, change: number, paidIn: number, market: number, strong = false)}
	<li class="line {strong ? 'font-semibold' : ''}">
		<span class="k">{name}<small>Saldo {chfDelta(change)}, eingezahlt {chf(paidIn)}</small></span>
		<span class="v num">{chfDelta(market)}</span>
	</li>
{/snippet}

<ul>
	{#each rows as r (r.id)}
		{@render row(r.name, r.after - r.before, r.paidIn, r.market)}
	{/each}
	{#if rows.length > 1}
		{@render row('Zusammen', total.change, total.paidIn, total.market, true)}
	{/if}
</ul>
<p class="meta mt-2 max-w-[65ch]">
	Der Betrag rechts ist der Markt: die Veränderung des Saldos ohne deine Einzahlungen, also Zinsen, Dividenden,
	Kursgewinne und -verluste, abzüglich Gebühren.
</p>
