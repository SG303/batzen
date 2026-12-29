<script lang="ts">
	import { savingsRate, summarizeYear, yearRange } from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfDelta, decimal } from '#lib/money.ts';
	import { forPeriod, prefs } from '#lib/prefs.svelte.ts';
	import Head from '#lib/components/Head.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Segmented from '#lib/components/Segmented.svelte';
	import YearChart from '#lib/components/YearChart.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const budget = $derived(data.data);

	const summaries = $derived(yearRange(budget).map((y) => summarizeYear(budget, y)));
	const withData = $derived(summaries.filter((s) => s.income.counted > 0 || s.spending > 0));
	const usedCategories = $derived(
		budget.categories.filter((c) => withData.some((s) => s.categories.some((x) => x.category.id === c.id)))
	);
	const catValue = (s: (typeof summaries)[number], id: number) =>
		s.categories.find((c) => c.category.id === id)?.monthly.mine ?? 0;

	const rows = $derived([
		{ label: 'Einkommen', get: (s: (typeof summaries)[number]) => s.income.counted, strong: true },
		{ label: 'Fixkosten', get: (s: (typeof summaries)[number]) => s.fixed },
		{ label: 'Variable Kosten', get: (s: (typeof summaries)[number]) => s.variable },
		{ label: 'Sparen', get: (s: (typeof summaries)[number]) => s.saving },
		{ label: 'Frei', get: (s: (typeof summaries)[number]) => s.free, strong: true }
	]);

	/** Saving rate, split into saving items ("gezielt") and what is left over */
	const rates = $derived([
		{ label: 'Sparquote', get: (s: (typeof summaries)[number]) => savingsRate(s)?.total, strong: true },
		{ label: 'davon gezielt gespart', get: (s: (typeof summaries)[number]) => savingsRate(s)?.planned },
		{ label: 'davon übrig geblieben', get: (s: (typeof summaries)[number]) => savingsRate(s)?.leftover }
	]);

	/** Growth of spending vs. income, as an index of the first year with data (= 100). */
	const creep = $derived.by(() => {
		const base = withData.find((s) => s.income.counted > 0 && s.spending > 0);
		if (!base) return [];
		return withData
			.filter((s) => s.year >= base.year)
			.map((s) => ({
				year: s.year,
				income: (s.income.counted / base.income.counted) * 100,
				spending: (s.spending / base.spending) * 100
			}));
	});
</script>

<svelte:head><title>Verlauf · Batzen</title></svelte:head>

<Head title="Verlauf" />
{#if withData.length === 0}
	<div class="spl"><div class="mainp"><div class="empty">
		<p class="read soft">Noch keine Zahlen erfasst. Sobald du Posten und Einkommen hast, siehst du hier, wie sie sich über die Jahre entwickeln.</p>
		<a href="/posten?neu=1" class="btn btn-primary">Ersten Posten erfassen</a>
	</div></div></div>
{:else}
	<div class="tb">
		<p class="meta min-w-0 flex-1">Durchschnitt je Jahr, dein Anteil</p>
		<Segmented
			label="Zeitraum"
			options={[
				{ value: 'month', label: 'Monat' },
				{ value: 'year', label: 'Jahr' }
			]}
			bind:value={prefs.period}
		/>
	</div>

	<div class="spl">
		<div class="mainp">
			<section class="sec border-t border-rule md:border-t-0" aria-label="Diagramm">
				<YearChart years={withData} />
				<ul class="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 meta" aria-label="Legende">
					<li class="flex items-center gap-1.5"><span class="h-[2px] w-3.5 bg-ink"></span>Einkommen</li>
					{#each usedCategories as c (c.id)}
						<li class="flex items-center gap-1.5"><span class="swatch" style="background: {catColor(c.color)}"></span>{c.name}</li>
					{/each}
				</ul>
			</section>

			<section aria-labelledby="table">
				<div class="gh"><h2 id="table">Zahlen pro Jahr</h2><span class="c">CHF {prefs.period === 'year' ? 'pro Jahr' : 'pro Monat'}</span></div>
				<table class="tbl dense num">
					<thead><tr><th><span class="sr-only">Zeile</span></th>{#each withData as s (s.year)}<th>{s.year}</th>{/each}</tr></thead>
					<tbody>
						{#each rows as r (r.label)}
							<tr class={r.strong ? 'strong' : ''}>
								<th scope="row">{r.label}</th>
								{#each withData as s, i (s.year)}
									<td>
										{chf(forPeriod(r.get(s)))}
										{#if i > 0}<span class="soft block text-[0.6875rem] font-normal">{chfDelta(forPeriod(r.get(s) - r.get(withData[i - 1])))}</span>{/if}
									</td>
								{/each}
							</tr>
						{/each}
						{#each rates as r (r.label)}
							<tr class={r.strong ? 'strong' : 'soft'}>
								<th scope="row">{r.label}</th>
								{#each withData as s (s.year)}
									{@const v = r.get(s)}
									<td>{v === undefined ? '–' : `${decimal(v)} %`}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
				<div class="gh"><h3>Nach Kategorie</h3><span class="c">dein Anteil</span></div>
				<table class="tbl dense num" aria-label="Nach Kategorie, dein Anteil">
					<thead class="sr-only"><tr><th>Kategorie</th>{#each withData as s (s.year)}<th>{s.year}</th>{/each}</tr></thead>
					<tbody>
						{#each usedCategories as c (c.id)}
							<tr>
								<th scope="row"><span class="mr-2 swatch" style="background: {catColor(c.color)}"></span>{c.name}</th>
								{#each withData as s (s.year)}<td>{chf(forPeriod(catValue(s, c.id)))}</td>{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		</div>

		<div class="pane">
			{#if creep.length > 1}
				{@const last = creep[creep.length - 1]}
				<section aria-labelledby="creep">
					<div class="gh"><h2 id="creep">Lifestyle-Check</h2><span class="c">seit {creep[0].year}</span></div>
					<dl class="kv pb-0!">
						<div><dt>Einkommen</dt><dd>{last.income >= 100 ? '+' : '−'}{decimal(Math.abs(last.income - 100))} %</dd></div>
						<div><dt>Ausgaben</dt><dd>{last.spending >= 100 ? '+' : '−'}{decimal(Math.abs(last.spending - 100))} %</dd></div>
					</dl>
					<p class="read soft px-(--gutter) pt-1 pb-4">
						{#if last.spending > last.income + 2}
							Die Ausgaben wachsen schneller. Ein Teil jeder Lohnerhöhung verschwindet so wieder.
						{:else if last.spending < last.income - 2}
							Du hältst die Ausgaben unter dem Einkommenswachstum. Das schafft Spielraum.
						{:else}
							Beides wächst etwa im gleichen Takt.
						{/if}
					</p>
				</section>
			{/if}
			<section aria-labelledby="reviews">
				<div class="gh"><h2 id="reviews">Jahresrückblick</h2></div>
				<p class="meta border-b border-rule px-(--gutter) py-3">Ein Jahr auf einer Seite, zum Drucken oder als PDF.</p>
				<ul>
					{#each [...withData].reverse() as s (s.year)}
						<li><a href="/verlauf/{s.year}" class="row"><span class="n">{s.year}</span><ChevronRight size={16} class="soft a" /></a></li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
{/if}
