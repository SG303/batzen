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
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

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
		{ label: t.common.income, get: (s: (typeof summaries)[number]) => s.income.counted, strong: true },
		{ label: t.common.fixed, get: (s: (typeof summaries)[number]) => s.fixed },
		{ label: t.common.variable, get: (s: (typeof summaries)[number]) => s.variable },
		{ label: t.common.saving, get: (s: (typeof summaries)[number]) => s.saving },
		{ label: t.common.free, get: (s: (typeof summaries)[number]) => s.free, strong: true }
	]);

	/** Saving rate, split into saving items ("gezielt") and what is left over */
	const rates = $derived([
		{ label: t.common.savingsRate, get: (s: (typeof summaries)[number]) => savingsRate(s)?.total, strong: true },
		{ label: t.history.planned, get: (s: (typeof summaries)[number]) => savingsRate(s)?.planned },
		{ label: t.history.leftover, get: (s: (typeof summaries)[number]) => savingsRate(s)?.leftover }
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
		if (creep.length < 2 || !last) return t.history.headline;
		if (last.spending > last.income + 2) return t.history.spendingFaster(creep[0].year);
		if (last.spending < last.income - 2) return t.history.incomeFaster(creep[0].year);
		return t.history.samePace(creep[0].year);
	});
	const lastRate = $derived(withData.length ? savingsRate(withData[withData.length - 1]) : null);
</script>

<svelte:head><title>{t.history.title} · Batzen</title></svelte:head>

<div class="spl"><div class="mainp"><div class="page">
	<Head title={t.history.title} />
	{#if withData.length === 0}
		<section class="mt-[10vh] grid justify-items-start gap-5">
			<p class="lead">{t.common.noFigures}</p>
			<p class="read soft">{t.history.empty}</p>
			<a href="/posten?neu=1" class="btn btn-primary">{t.common.firstItem}</a>
		</section>
	{:else}
		<section class="mt-8 md:mt-14" aria-labelledby="creep">
			<h2 id="creep" class="lead">{headline}</h2>
			{#if creep.length > 1 && last}
				<dl class="figs mt-6">
					<div><dt>{t.common.income}</dt><dd>{signed(last.income - 100)}</dd></div>
					<div><dt>{t.common.spending}</dt><dd>{signed(last.spending - 100)}</dd></div>
				</dl>
				{#if last.spending > last.income + 2}
					<p class="read soft mt-4">{t.history.spendingFasterHint}</p>
				{:else if last.spending < last.income - 2}
					<p class="read soft mt-4">{t.history.incomeFasterHint}</p>
				{/if}
			{/if}
		</section>

		<section class="mt-10 md:mt-14" aria-label={t.history.chart}>
			<PeriodSwitch />
			<div class="mt-3"><YearChart years={withData} /></div>
			<ul class="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 meta" aria-label={t.history.legend}>
				<li class="flex items-center gap-2"><span class="h-[2px] w-3.5 bg-ink"></span>{t.common.income}</li>
				{#each usedCategories as c (c.id)}
					<li class="flex items-center gap-2"><span class="swatch size-2.5!" style="background: {catColor(c.color)}"></span>{c.name}</li>
				{/each}
			</ul>
		</section>

		<div class="mt-8">
			<Topic group="history" title={t.history.figures} answer={lastRate ? t.history.rateOf(withData[withData.length - 1].year, decimal(lastRate.total)) : ''}>
				<p class="soft mb-2">{t.history.figuresHint(t.period[prefs.period])}</p>
				<table class="tbl num">
					<thead><tr><th><span class="sr-only">{t.common.row}</span></th>{#each withData as s (s.year)}<th>{s.year}</th>{/each}</tr></thead>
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
			<Topic group="history" title={t.common.byCategory} answer={t.history.myShare}>
				<table class="tbl num" aria-label={t.history.byCategoryLabel}>
					<thead><tr><th>{t.common.chfPer(t.period[prefs.period])}</th>{#each withData as s (s.year)}<th>{s.year}</th>{/each}</tr></thead>
					<tbody>
						{#each usedCategories as c (c.id)}
							<tr>
								<th scope="row"><span class="mr-2 swatch size-2.5!" style="background: {catColor(c.color)}"></span>{c.name}</th>
								{#each withData as s (s.year)}<td>{chf(forPeriod(catValue(s, c.id)))}</td>{/each}
							</tr>
						{/each}
					</tbody>				</table>
			</Topic>
			<Topic group="history" title={t.history.review} answer={t.history.toPrint}>
				{#each [...withData].reverse() as s (s.year)}
					<a href="/verlauf/{s.year}" class="line"><span class="k">{s.year}</span></a>
				{/each}
			</Topic>
		</div>
	{/if}
</div></div></div>
