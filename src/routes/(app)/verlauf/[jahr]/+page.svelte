<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import Printer from '@lucide/svelte/icons/printer';
	import {
		compareYears,
		currentMonth,
		savingsRate,
		summarizeAssets,
		summarizeYear,
		yearPerformance,
		yearRange
	} from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfDelta, decimal, percent } from '#lib/money.ts';
	import { incomeVerdict } from '#lib/verdict.ts';
	import type { PageProps } from './$types';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/** A year on one page, made to be printed or saved as PDF. All amounts are per year. */
	let { data }: PageProps = $props();
	const budget = $derived(data.data);
	const year = $derived(data.year);
	const today = currentMonth();
	const running = $derived(year === Number(today.slice(0, 4)));

	const s = $derived(summarizeYear(budget, year));
	const prev = $derived(yearRange(budget, today).includes(year - 1) ? summarizeYear(budget, year - 1) : null);
	const rate = $derived(savingsRate(s));
	const prevRate = $derived(prev ? savingsRate(prev) : null);
	const changes = $derived(prev ? compareYears(prev, s).slice(0, 8) : []);
	const verdict = $derived(prev && prev.income.counted > 0 ? incomeVerdict(t, prev, s) : null);

	const y = (monthly: number) => monthly * 12;

	const figures = $derived([
		{ label: t.common.income, value: s.income.counted, before: prev?.income.counted },
		{ label: t.common.fixed, value: s.fixed, before: prev?.fixed },
		{ label: t.common.variable, value: s.variable, before: prev?.variable },
		{ label: t.common.saving, value: s.saving, before: prev?.saving },
		{ label: t.common.free, value: s.free, before: prev?.free }
	]);

	const categories = $derived(
		s.categories.map((c) => ({
			...c,
			before: prev?.categories.find((p) => p.category.id === c.category.id)?.monthly.mine ?? 0
		}))
	);

	/** Assets at the end of the year, today for the running year */
	const assetMonth = $derived(running ? today : `${year}-12`);
	const assets = $derived(summarizeAssets(budget.assets, assetMonth));
	const prevAssets = $derived(summarizeAssets(budget.assets, `${year - 1}-12`));
	const performance = $derived(yearPerformance(budget, year));
	const checkIns = $derived(
		budget.checkIns.filter((c) => c.asOf.startsWith(`${year}-`)).sort((a, b) => a.asOf.localeCompare(b.asOf))
	);

	const headline = $derived.by(() => {
		if (s.income.counted <= 0) return t.review.noIncome(year);
		const head = t.review.income(year, chf(y(s.income.counted)), running);
		if (s.free < 0) return `${head} ${t.review.overspent(chf(y(-s.free)))}`;
		return `${head} ${t.review.saved(decimal(rate!.total), running)}`;
	});
</script>

<svelte:head><title>{t.review.title(year)} · Batzen</title></svelte:head>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="spl"><div class="mainp" tabindex="0" role="region" aria-label={t.review.title(year)}><div class="page">
<Head title={t.review.title(year)} back="/verlauf" backLabel={t.nav.history}>
	<button type="button" class="btn max-md:size-11 max-md:border-0 max-md:p-0" onclick={() => print()}><Printer size={20} strokeWidth={1.75} /><span class="max-md:sr-only">{t.review.print}</span></button>
</Head>
<article class="review">
	<header class="mt-8 md:mt-14 print:mt-0">
		<p class="hidden font-semibold print:block">{t.review.title(year)}</p>
		<p class="lead max-w-[34ch]! print:text-[1.25rem]">{headline}</p>
		<p class="meta mt-3 max-w-[65ch]">
			{running
				? t.review.stateRunning(today)
				: t.review.stateDone}
		</p>
	</header>

	<section class="mt-6" aria-labelledby="figures">
		<h2 id="figures" class="sr-only">{t.review.figures}</h2>
		<dl class="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 print:grid-cols-3">
			{#each figures as f (f.label)}
				<div>
					<dt class="meta">{f.label}</dt>
					<dd class="num mt-0.5 text-[length:var(--text-l)] font-semibold {f.label === t.common.free ? 'font-medium text-accent' : ''}">{chf(y(f.value))}</dd>
					{#if f.before !== undefined}
						<dd class="num meta">{t.review.comparedTo(chfDelta(y(f.value - f.before)), year - 1)}</dd>
					{/if}
				</div>
			{/each}
			<div>
				<dt class="meta">{t.common.savingsRate}</dt>
				<dd class="num mt-0.5 text-[length:var(--text-l)] font-semibold">{rate ? `${decimal(rate.total)} %` : '–'}</dd>
				{#if rate}
					<dd class="num meta">{t.review.rateSplit(decimal(rate.planned), decimal(rate.leftover))}</dd>
				{/if}
				{#if rate && prevRate}
					<dd class="num meta">
						{t.review.comparedTo(t.common.points(`${rate.total >= prevRate.total ? '+' : '−'}${decimal(Math.abs(rate.total - prevRate.total))}`), year - 1)}
					</dd>
				{/if}
			</div>
		</dl>
		{#if verdict}<p class="mt-4 max-w-[60ch] read soft">{verdict}</p>{/if}
		{#if s.excluded.length}
			<p class="mt-2 meta">
				{t.review.excluded(s.excluded.map((x) => `${x.name} ${chf(x.monthly * 12)}`).join(', '))}
			</p>
		{/if}
	</section>

	<div class="mt-12 print:mt-8 grid gap-12 min-[1200px]:grid-cols-2 print:grid-cols-2 print:gap-8">
		<section aria-labelledby="categories">
			<h2 id="categories" class="mb-3">{t.common.byCategory}</h2>
			<table class="tbl num">
				<thead>
					<tr>
						<th>{t.review.perYear}</th>
						<th>{t.review.amount}</th>
						<th>{t.review.ofSalary}</th>
						{#if prev}<th>{t.review.versus(year - 1)}</th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each categories as c (c.category.id)}
						<tr>
							<th scope="row">
								<span class="flex items-center gap-2"><span class="swatch" style="background: {catColor(c.category.color)}"></span>{c.category.name}</span>
							</th>
							<td>{chf(y(c.monthly.mine))}</td>
							<td class="soft">{percent(c.monthly.mine, s.income.counted)}</td>
							{#if prev}<td class="soft">{chfDelta(y(c.monthly.mine - c.before))}</td>{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</section>

		<section aria-labelledby="changes">
			<h2 id="changes" class="mb-3">{t.common.biggestChanges}</h2>
			{#if !prev}
				<p class="read soft">{t.review.noComparison(year - 1)}</p>
			{:else if changes.length}
				<ul class="">
					{#each changes as c (c.item.id)}
						<li class="flex items-baseline justify-between gap-4 py-2">
							<span class="min-w-0 [overflow-wrap:anywhere]">{c.item.name}</span>
							<span class="num whitespace-nowrap soft">
								{#if c.kind === 'new'}
									{t.common.new(chf(y(c.after)))}
								{:else if c.kind === 'ended'}
									{t.common.dropped(chfDelta(y(-c.before)))}
								{:else}
									{t.common.fromTo(chf(y(c.before)), chf(y(c.after)))}
								{/if}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="read soft">{t.review.noChanges(year - 1)}</p>
			{/if}
		</section>
	</div>

	{#if assets.total > 0}
		<section class="mt-12 print:mt-8" aria-labelledby="assets">
			<h2 id="assets" class="mb-3">{t.review.assets}</h2>
			<p class="mt-1 soft">{running ? t.review.assetsAt(today) : t.review.assetsAtEnd(year)}</p>
			<dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 print:grid-cols-4">
				<div>
					<dt class="meta">{t.common.total}</dt>
					<dd class="num mt-0.5 text-[length:var(--text-l)] font-semibold font-medium">{chf(assets.total)}</dd>
					{#if prevAssets.total > 0}
						<dd class="num meta">{t.common.sinceEndOf(chfDelta(assets.total - prevAssets.total), year - 1)}</dd>
					{/if}
				</div>
				<div>
					<dt class="meta">{t.common.freelyAvailable}</dt>
					<dd class="num mt-0.5 text-[length:var(--text-l)] font-semibold">{chf(assets.free)}</dd>
				</div>
				<div>
					<dt class="meta">{t.common.tied}</dt>
					<dd class="num mt-0.5 text-[length:var(--text-l)] font-semibold">{chf(assets.tied)}</dd>
				</div>
				{#if performance}
					<div>
						<dt class="meta">{t.common.market}</dt>
						<dd class="num mt-0.5 text-[length:var(--text-l)] font-semibold">{chfDelta(performance.market)}</dd>
						<dd class="num meta">{t.review.paidIn(chf(performance.paidIn), performance.since)}</dd>
					</div>
				{/if}
			</dl>
			<ul class="mt-3 grid gap-x-8 sm:grid-cols-2 print:grid-cols-2">
				{#each assets.byType as row (row.type)}
					<li class="flex items-baseline justify-between gap-4 py-2">
						<span>{t.assetType[row.type]}</span>
						<span class="num soft">{chf(row.total)}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if checkIns.length}
		<section class="mt-12 print:mt-8" aria-labelledby="notes">
			<h2 id="notes" class="mb-3">{t.review.checkIns}</h2>
			<ol class="">
				{#each checkIns as c (c.id)}
					<li class="grid gap-x-6 py-2.5 sm:grid-cols-[9rem_1fr] print:grid-cols-[9rem_1fr]">
						<span class="font-medium">{t.month(c.asOf)}</span>
						<span class={c.note ? 'soft' : 'text-ink-3'}>{c.note ?? t.common.noNote}</span>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	<p class="mt-8 hidden meta print:block">{t.review.printedOn(t.dateShort(new Date()))}</p>
</article>
</div></div></div>

<style>
	/* Keep tables and lists of one section on the same sheet where possible */
	.review section {
		break-inside: avoid;
	}
</style>
