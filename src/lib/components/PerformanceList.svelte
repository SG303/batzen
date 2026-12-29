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
	<li class="row">
		<span class="n {strong ? 'font-semibold!' : ''}">{name}</span>
		<span class="m">Saldo {chfDelta(change)}, eingezahlt {chf(paidIn)}</span>
		<span class="a num {strong ? 'font-semibold' : ''}">{chfDelta(market)}</span>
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
<p class="meta px-(--gutter) py-3">
	Markt ist die Veränderung des Saldos ohne deine Einzahlungen: Zinsen, Dividenden, Kursgewinne und
	-verluste, abzüglich Gebühren.
</p>
