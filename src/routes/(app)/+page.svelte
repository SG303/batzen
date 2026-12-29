<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '#lib/enhance.ts';
	import { goto } from '$app/navigation';
	import Menu from '#lib/components/Menu.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import Head from '#lib/components/Head.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import More from '#lib/components/More.svelte';
	import PeriodSwitch from '#lib/components/PeriodSwitch.svelte';
	import {
		budgetFlow,
		checkInData,
		checkInPerformance,
		checkInReminder,
		compareYears,
		currentMonth,
		emergencyMonths,
		reservePlan,
		reserveTarget,
		savingsRate,
		summarizeAssets,
		summarizeMonth,
		summarizeYear,
		WORKDAYS_PER_YEAR,
		withoutThirteenth,
		yearRange,
		type CheckIn,
		type YearSummary
	} from '#lib/domain.ts';
	import BillCalendar from '#lib/components/BillCalendar.svelte';
	import CheckInNote from '#lib/components/CheckInNote.svelte';
	import PerformanceList from '#lib/components/PerformanceList.svelte';
	import { incomeVerdict } from '#lib/verdict.ts';
	import { chf, chfDelta, decimal } from '#lib/money.ts';
	import { forPeriod, prefs } from '#lib/prefs.svelte.ts';
	import Lohnband from '#lib/components/Lohnband.svelte';
	import CategoryList from '#lib/components/CategoryList.svelte';
	import FlowChart from '#lib/components/FlowChart.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import YearSwitch from '#lib/components/YearSwitch.svelte';
	import type { PageProps } from './$types';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { data }: PageProps = $props();
	const budget = $derived(data.data);

	const today = currentMonth();
	const years = $derived(yearRange(budget, today));
	const year = $derived.by(() => {
		const y = Number(page.url.searchParams.get('jahr'));
		return years.includes(y) ? y : Number(today.slice(0, 4));
	});

	const empty = $derived(
		budget.items.length === 0 && budget.incomes.length === 0 &&
		budget.assets.length === 0 && budget.checkIns.length === 0
	);

	/** All check-ins in time order; a selected one shows its frozen snapshot instead of the year. */
	const checkIns = $derived(
		[...budget.checkIns].sort((a, b) => a.asOf.localeCompare(b.asOf) || a.id - b.id)
	);
	const yearCheckIns = $derived(checkIns.filter((c) => c.asOf.startsWith(`${year}-`)));
	const selected = $derived.by(() => {
		const id = Number(page.url.searchParams.get('stand'));
		return yearCheckIns.find((c) => c.id === id) ?? null;
	});
	const previousCheckIn = $derived.by((): CheckIn | null => {
		if (!selected) return null;
		const i = checkIns.findIndex((c) => c.id === selected.id);
		return i > 0 ? checkIns[i - 1] : null;
	});

	/** The 13th salary is not available month by month, so only the year view counts it. */
	const monthView = $derived(prefs.period === 'month');
	const shown = (x: YearSummary) => (monthView ? withoutThirteenth(x) : x);

	const full = $derived(
		selected ? summarizeMonth(checkInData(selected, budget), selected.asOf) : summarizeYear(budget, year)
	);
	const s = $derived(shown(full));
	const prev = $derived.by(() => {
		if (selected) {
			return previousCheckIn
				? shown(summarizeMonth(checkInData(previousCheckIn, budget), previousCheckIn.asOf))
				: null;
		}
		return years.includes(year - 1) ? shown(summarizeYear(budget, year - 1)) : null;
	});
	const compareLabel = $derived(
		previousCheckIn ? t.overview.comparedToCheckIn(previousCheckIn.asOf) : t.overview.comparedToPrevious
	);
	const changes = $derived(prev ? compareYears(prev, s).slice(0, 5) : []);

	function selectStand(select: HTMLSelectElement) {
		const { value } = select;
		// Follows the page: it stays there when an unsaved note is kept
		select.value = selected ? String(selected.id) : '';
		goto(value ? `/?jahr=${year}&stand=${value}` : `/?jahr=${year}`, { reset: false });
	}

	/**
	 * Assets at the shown moment: the check-in month of a snapshot, otherwise the end of the year
	 * (today for the running year). Compared with the previous check-in or year end.
	 */
	const assetMonth = (y: number) => (y === Number(today.slice(0, 4)) ? today : `${y}-12`);
	const assets = $derived(
		selected
			? summarizeAssets(checkInData(selected, budget).assets, selected.asOf)
			: summarizeAssets(budget.assets, assetMonth(year))
	);
	const prevAssets = $derived(
		selected
			? previousCheckIn
				? summarizeAssets(checkInData(previousCheckIn, budget).assets, previousCheckIn.asOf)
				: null
			: summarizeAssets(budget.assets, `${year - 1}-12`)
	);
	const assetDelta = $derived(prevAssets && prevAssets.total > 0 ? assets.total - prevAssets.total : null);
	const reserve = $derived(emergencyMonths(assets.cash, s.spending));
	const performance = $derived(selected ? checkInPerformance(selected, previousCheckIn, budget) : []);

	/** Bills that are not monthly; a planning view, so only for the year and not for a snapshot */
	const bills = $derived(reservePlan(budget, year));
	const billTarget = $derived(year === Number(today.slice(0, 4)) ? reserveTarget(budget, today) : null);
	const showBills = $derived(!selected && bills.months.some((m) => m.setAside > 0 || m.due.length));

	const income = $derived(s.income.counted);
	const rate = $derived(savingsRate(s));
	const flow = $derived(budgetFlow(s));
	const out = $derived(s.spending + s.saving);
	const dayValue = $derived((full.income.counted * 12) / WORKDAYS_PER_YEAR);
	const topItems = $derived(
		[...s.items]
			.filter((i) => i.item.kind !== 'saving' && i.monthly.mine > 0)
			.sort((a, b) => b.monthly.mine - a.monthly.mine)
			.slice(0, 6)
	);

	const reminder = $derived(checkInReminder(budget.checkIns, today, data.startedMonth));

	const verdict = $derived(prev ? incomeVerdict(t, prev, s) : null);

	const deltas = $derived(
		prev
			? [
					{ label: t.common.income, value: s.income.counted - prev.income.counted },
					{ label: t.common.spending, value: s.spending - prev.spending },
					{ label: t.common.saving, value: s.saving - prev.saving },
					{ label: t.common.free, value: s.free - prev.free }
				]
			: []
	);

	/** The next three bills from today on, across the turn of the year */
	const nextBills = $derived(
		[...reservePlan(budget, Number(today.slice(0, 4))).months, ...reservePlan(budget, Number(today.slice(0, 4)) + 1).months]
			.filter((m) => m.month >= today)
			.flatMap((m) => m.due.map((d) => ({ month: m.month, ...d })))
			.slice(0, 3)
	);
	const running = $derived(year === Number(today.slice(0, 4)));

	/** The largest part, the next bill and so on: one answer per subject */
	const largest = $derived([...s.categories].sort((a, b) => b.monthly.mine - a.monthly.mine)[0]);
	const freeDelta = $derived(prev ? s.free - prev.free : 0);
</script>

{#snippet deltasRows()}
	<dl>
		{#each deltas as d (d.label)}
			<div class="line"><dt class="k">{d.label}</dt><dd class="v">{chfDelta(forPeriod(d.value))}</dd></div>
		{/each}
	</dl>
{/snippet}

{#snippet changeRows()}
	<dl>
		{#each changes as c (c.item.id)}
			<div class="line">
				<dt class="k">{c.item.name}</dt>
				<dd class="v soft">
					{#if c.kind === 'new'}
						{t.common.new(chf(forPeriod(c.after)))}
					{:else if c.kind === 'ended'}
						{t.common.dropped(chfDelta(forPeriod(-c.before)))}
					{:else}
						{t.common.fromTo(chf(forPeriod(c.before)), chf(forPeriod(c.after)))}
					{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet hero()}
	{#if income <= 0}
		<p class="lead">
			{selected ? t.overview.noIncomeThen : t.overview.noIncome(year)}
		</p>
		<p class="mt-2"><a href="/posten?tab=einkommen" class="link">{t.overview.addIncome}</a></p>
	{:else}
		<div class="fit"><p class="big" style="--n: {chf(forPeriod(Math.abs(s.free))).length}">
			{#if s.free >= 0}<span class="text-accent">{chf(forPeriod(s.free))}</span><small>{t.common.left}</small>
			{:else}<span class="text-critical">{chf(forPeriod(-s.free))}</span><small>{t.common.tooMuch}</small>{/if}
		</p></div>
		<div class="mt-3 flex flex-wrap items-baseline gap-x-5">
			<span class="soft">{t.overview.ofIncome(chf(forPeriod(income)))}</span>
			<PeriodSwitch />
		</div>
	{/if}
{/snippet}

{#if empty}
	<div class="spl"><div class="mainp"><div class="page">
		<Head title={t.overview.title} home privacy={false} />
		<section class="mt-[14vh] grid justify-items-start gap-5">
			<h2 class="lead">{t.common.noFigures}</h2>
			<p class="read soft">
				{t.overview.emptyIntro}
			</p>
			<div class="fa">
				<a href="/posten?neu=1" class="btn btn-primary">{t.common.firstItem}</a>
				<form method="post" action="/einstellungen?/sample" use:enhance>
					<button class="textbtn">{t.overview.trySample}</button>
				</form>
			</div>
		</section>
	</div></div></div>
{:else}
	<div class="spl"><div class="mainp"><div class="page">
		<Head title={t.overview.title} home>
			<Menu label={selected ? t.month(selected.asOf) : String(year)}>
				<div class="flex flex-wrap items-center gap-x-4">
					<YearSwitch {year} {years} href={(y) => `/?jahr=${y}`} />
					{#if yearCheckIns.length}
						<select class="plain" aria-label={t.overview.state} value={selected ? String(selected.id) : ''} onchange={(e) => selectStand(e.currentTarget)}>
							<option value="">{t.overview.wholeYear}</option>
							{#each yearCheckIns as c (c.id)}<option value={String(c.id)}>{t.overview.checkInOf(c.asOf)}</option>{/each}
						</select>
					{/if}
				</div>
			</Menu>
		</Head>

		{#if selected}<CheckInNote checkIn={selected} back={`/?jahr=${year}`} />{/if}

		<section class="mt-14 md:mt-24" aria-label={selected ? t.overview.stateAt(selected.asOf) : t.overview.budgetOf(year)}>
			{@render hero()}
			{#if income > 0 || out > 0}
				<div class="mt-9 md:mt-14"><Lohnband {income} categories={s.categories} /></div>
				<dl class="figs mt-7 mb-3 md:mt-8">
					<div><dt>{t.common.fixed}</dt><dd>{chf(forPeriod(s.fixed))}</dd></div>
					<div><dt>{t.overview.variable}</dt><dd>{chf(forPeriod(s.variable))}</dd></div>
					<div><dt>{t.common.saving}</dt><dd>{chf(forPeriod(s.saving))}</dd></div>
				</dl>
				<More label={t.overview.aside}>
					<div class="read soft grid gap-2 pb-2">
						{#if rate}
							<p>
								{t.overview.rateBefore} <span class="font-semibold text-ink">{decimal(rate.total)} %</span>{#if rate.planned > 0 && rate.leftover > 0}{t.overview.rateSplit(decimal(rate.planned), decimal(rate.leftover))}{/if}.
							</p>
						{/if}
						{#if monthView && s.income.thirteenth > 0}
							<p>{t.overview.thirteenth(chf(s.income.thirteenth * 12))}</p>
						{/if}
						{#if s.excluded.length}
							<p>
								{t.overview.excluded(s.excluded.map((x) => `${x.name} ${chf(x.monthly * 12)}`).join(', '))}
								<a href="/posten?tab=einkommen" class="link">{t.common.change}</a>
							</p>
						{/if}
					</div>
				</More>
			{/if}
		</section>

		<div class="mt-6 md:mt-8">
			{#if reminder.due}
				<a href="/check-in" class="line tall">
					<span class="k"><span class="mr-3 inline-block size-2.5 rounded-full bg-accent" aria-hidden="true"></span>{t.overview.checkInDue}</span>
					<ChevronRight size={18} strokeWidth={1.75} class="soft" />
				</a>
			{/if}
			<Topic group="overview" title={t.overview.where} answer={largest ? t.overview.mostFor(largest.category.name) : ''}>
				<Segmented
										label={t.overview.view}
					options={[
						{ value: 'list', label: t.overview.list },
						{ value: 'chart', label: t.overview.flow }
					]}
					bind:value={prefs.flow}
				/>
			{#if prefs.flow === 'chart' && income > 0}<FlowChart {flow} {income} />{:else}<CategoryList categories={s.categories} {income} />{/if}
			</Topic>
			{#if assets.total > 0}
				<Topic group="overview" title={t.overview.assets} answer={chf(assets.total)}>
				{#if assetDelta !== null}<p class="soft mt-1">{selected ? t.overview.sinceCheckIn(chfDelta(assetDelta)) : t.common.sinceEndOf(chfDelta(assetDelta), year - 1)}</p>{/if}
				<dl class="mt-4">
					<div class="line"><dt class="k">{t.common.freelyAvailable}</dt><dd class="v">{chf(assets.free)}</dd></div>
					<div class="line"><dt class="k">{t.common.tied}<small>{t.overview.tiedHint}</small></dt><dd class="v">{chf(assets.tied)}</dd></div>
					<div class="line"><dt class="k">{t.common.emergencyFund}<small>{t.overview.emergencyHint}</small></dt><dd class="v">{reserve === null ? '–' : t.common.months(decimal(reserve))}</dd></div>
				</dl>
				<a href="/vermoegen" class="textbtn">{t.overview.allAccounts}</a>
				{#if performance.length && previousCheckIn}
					<h3 class="mt-8 font-semibold">{t.overview.marketSince(previousCheckIn.asOf)}</h3>
					<PerformanceList rows={performance} />
				{/if}
				</Topic>
			{/if}
			{#if showBills}
				<Topic group="overview" title={t.overview.bills} answer={running && nextBills.length ? t.overview.nextBill(nextBills[0].item.name) : ''}>
				<p class="read soft mt-3">
					{t.overview.setAsideBefore} <span class="font-semibold text-ink">{t.overview.setAsideAmount(chf(bills.monthly))}</span> {t.overview.setAsideAfter}
				</p>
				{#if running && nextBills.length}
					<dl class="mt-3">
						{#each nextBills as b (b.month + b.item.id)}
							<div class="line"><dt class="k">{b.item.name}<small>{t.month(b.month)}</small></dt><dd class="v">{chf(b.mine)}</dd></div>
						{/each}
					</dl>
				{/if}
				<More label={t.overview.showYear}>
					<BillCalendar plan={bills} target={billTarget} {today} categories={budget.categories} />
				</More>
				</Topic>
			{/if}
			<Topic group="overview" title={selected ? t.overview.comparison : t.overview.comparedTo(year - 1)} answer={prev ? (freeDelta === 0 ? t.overview.sameLeft : (freeDelta > 0 ? t.overview.moreLeft : t.overview.lessLeft)(chf(Math.abs(forPeriod(freeDelta))))) : ''}>
				{#if selected}<p class="soft">{compareLabel}</p>{/if}
			{#if prev && verdict}
				<p class="read soft mt-3 mb-3">{verdict}</p>
				{@render deltasRows()}
				{#if changes.length}
					<More label={t.common.biggestChanges}>
						{@render changeRows()}
					</More>
				{/if}
			{:else if selected}
				<p class="read soft mt-3">{t.overview.firstCheckIn}</p>
			{:else}
				<p class="read soft mt-3">
					{t.overview.noComparison(year - 1)}
				</p>
			{/if}
			</Topic>
			{#if topItems.length}
				<Topic group="overview" title={t.overview.topItems} answer={topItems[0].item.name}>
				<p class="read soft mt-3 mb-3">{t.overview.topItemsHint}</p>
				<ol>
					{#each topItems as top (top.item.id)}
						<li class="line">
							<span class="k">{top.item.name}<small>{dayValue > 0 ? t.overview.workdays(decimal(top.yearly.mine / dayValue)) : ''}</small></span>
							<span class="v">{chf(forPeriod(top.monthly.mine))}</span>
						</li>
					{/each}
				</ol>
				{#if dayValue > 0}<p class="meta mt-2">{t.overview.workdaysHint(WORKDAYS_PER_YEAR)}</p>{/if}
				</Topic>
			{/if}
			{#if !selected}
				<Topic group="overview" title={t.overview.review} answer={t.overview.reviewAnswer}>
				{#each yearCheckIns as c (c.id)}
					<a href="/?jahr={year}&stand={c.id}" class="line"><span class="k">{t.overview.checkInOf(c.asOf)}<small>{c.note ?? t.common.noNote}</small></span></a>
				{/each}
				<a href="/verlauf/{year}" class="line"><span class="k">{t.overview.yearReview(year)}<small>{t.overview.printable}</small></span></a>
				</Topic>
			{/if}
		</div>
	</div></div></div>
{/if}
