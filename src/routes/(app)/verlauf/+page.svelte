<script lang="ts">
	import { savingsRate, summarizeYear, yearRange } from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfDelta, decimal } from '#lib/money.ts';
	import { forPeriod, prefs } from '#lib/prefs.svelte.ts';
	import Head from '#lib/components/Head.svelte';
	import PeriodSwitch from '#lib/components/PeriodSwitch.svelte';
	import Topic from '#lib/components/Topic.svelte';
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

	const signed = (v: number) => `${v >= 0 ? '+' : '−'}${decimal(Math.abs(v))} %`;
	const last = $derived(creep.at(-1));
	const headline = $derived.by(() => {
		if (creep.length < 2 || !last) return 'Deine Zahlen über die Jahre';
		if (last.spending > last.income + 2) return `Seit ${creep[0].year} wachsen deine Ausgaben schneller als dein Einkommen.`;
		if (last.spending < last.income - 2) return `Seit ${creep[0].year} wächst dein Einkommen schneller als deine Ausgaben.`;
		return `Seit ${creep[0].year} wachsen Einkommen und Ausgaben etwa im gleichen Takt.`;
	});
	const lastRate = $derived(withData.length ? savingsRate(withData[withData.length - 1]) : null);
</script>

<svelte:head><title>Verlauf · Batzen</title></svelte:head>

<div class="spl"><div class="mainp"><div class="page">
	<Head title="Verlauf" />
	{#if withData.length === 0}
		<section class="mt-[10vh] grid justify-items-start gap-5">
			<p class="lead">Noch keine Zahlen</p>
			<p class="read soft">Sobald du Posten und Einkommen hast, siehst du hier, wie sie sich über die Jahre entwickeln.</p>
			<a href="/posten?neu=1" class="btn btn-primary">Ersten Posten erfassen</a>
		</section>
	{:else}
		<section class="mt-8 md:mt-14" aria-labelledby="creep">
			<h2 id="creep" class="lead">{headline}</h2>
			{#if creep.length > 1 && last}
				<dl class="figs mt-6">
					<div><dt>Einkommen</dt><dd>{signed(last.income - 100)}</dd></div>
					<div><dt>Ausgaben</dt><dd>{signed(last.spending - 100)}</dd></div>
				</dl>
				{#if last.spending > last.income + 2}
					<p class="read soft mt-4">Ein Teil jeder Lohnerhöhung verschwindet so wieder.</p>
				{:else if last.spending < last.income - 2}
					<p class="read soft mt-4">Das schafft Spielraum.</p>
				{/if}
			{/if}
		</section>

		<section class="mt-10 md:mt-14" aria-label="Diagramm">
			<PeriodSwitch />
			<div class="mt-3"><YearChart years={withData} /></div>
			<ul class="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 meta" aria-label="Legende">
				<li class="flex items-center gap-2"><span class="h-[2px] w-3.5 bg-ink"></span>Einkommen</li>
				{#each usedCategories as c (c.id)}
					<li class="flex items-center gap-2"><span class="swatch size-2.5!" style="background: {catColor(c.color)}"></span>{c.name}</li>
				{/each}
			</ul>
		</section>

		<div class="mt-8">
			<Topic group="history" title="Zahlen pro Jahr" answer={lastRate ? `Sparquote ${withData[withData.length - 1].year}: ${decimal(lastRate.total)} %` : ''}>
				<p class="soft mb-2">CHF {prefs.period === 'year' ? 'im Jahr' : 'im Monat'}, Änderungen unter dem Jahr sind anteilig eingerechnet</p>
				<table class="tbl num">
					<thead><tr><th><span class="sr-only">Zeile</span></th>{#each withData as s (s.year)}<th>{s.year}</th>{/each}</tr></thead>
					<tbody>
						{#each rows as r (r.label)}
							<tr class={r.strong ? 'strong' : ''}>
								<th scope="row">{r.label}</th>
								{#each withData as s, i (s.year)}
									<td>
										{chf(forPeriod(r.get(s)))}
										{#if i > 0}<span class="soft block text-[length:var(--text-xs)] font-normal">{chfDelta(forPeriod(r.get(s) - r.get(withData[i - 1])))}</span>{/if}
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
					</tbody>				</table>
			</Topic>
			<Topic group="history" title="Nach Kategorie" answer="dein Anteil">
				<table class="tbl num" aria-label="Nach Kategorie, dein Anteil">
					<thead><tr><th>CHF {prefs.period === 'year' ? 'im Jahr' : 'im Monat'}</th>{#each withData as s (s.year)}<th>{s.year}</th>{/each}</tr></thead>
					<tbody>
						{#each usedCategories as c (c.id)}
							<tr>
								<th scope="row"><span class="mr-2 swatch size-2.5!" style="background: {catColor(c.color)}"></span>{c.name}</th>
								{#each withData as s (s.year)}<td>{chf(forPeriod(catValue(s, c.id)))}</td>{/each}
							</tr>
						{/each}
					</tbody>				</table>
			</Topic>
			<Topic group="history" title="Jahresrückblick" answer="zum Drucken">
				{#each [...withData].reverse() as s (s.year)}
					<a href="/verlauf/{s.year}" class="line"><span class="k">{s.year}</span></a>
				{/each}
			</Topic>
		</div>
	{/if}
</div></div></div>
