<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Head from '#lib/components/Head.svelte';
	import Printer from '@lucide/svelte/icons/printer';
	import {
		budgetFlow,
		checkInData,
		checkInPerformance,
		checkInReminder,
		monthsAgoLabel,
		compareYears,
		currentMonth,
		emergencyMonths,
		monthLabel,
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
	import { catColor } from '#lib/categories.ts';
	import { incomeVerdict } from '#lib/verdict.ts';
	import { chf, chfDelta, decimal } from '#lib/money.ts';
	import { forPeriod, periodSuffix, prefs } from '#lib/prefs.svelte.ts';
	import Lohnband from '#lib/components/Lohnband.svelte';
	import CategoryList from '#lib/components/CategoryList.svelte';
	import FlowChart from '#lib/components/FlowChart.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import YearSwitch from '#lib/components/YearSwitch.svelte';
	import type { PageProps } from './$types';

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
		selected
			? previousCheckIn
				? `Gegenüber Check-in ${monthLabel(previousCheckIn.asOf)}`
				: 'Gegenüber dem vorherigen Check-in'
			: prev
				? `Gegenüber ${year - 1}`
				: 'Gegenüber dem Vorjahr'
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
	const catOf = (id: number) => budget.categories.find((c) => c.id === id);

	const reminder = $derived(checkInReminder(budget.checkIns, today, data.startedMonth));

	const verdict = $derived(prev ? incomeVerdict(prev, s) : null);

	const deltas = $derived(
		prev
			? [
					{ label: 'Einkommen', value: s.income.counted - prev.income.counted },
					{ label: 'Ausgaben', value: s.spending - prev.spending },
					{ label: 'Sparen', value: s.saving - prev.saving },
					{ label: 'Frei', value: s.free - prev.free }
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
	const periodLabel = $derived(prefs.period === 'year' ? 'pro Jahr' : 'pro Monat');
</script>

<Head title="Übersicht" home>
	{#if !empty && !selected}
		<a href="/verlauf/{year}" class="ib" aria-label="Jahresrückblick {year} zum Drucken" title="Jahresrückblick {year}">
			<Printer size={19} strokeWidth={1.75} />
		</a>
	{/if}
</Head>

{#if empty}
	<div class="spl"><div class="mainp">
		<section class="empty">
			<h2 class="text-[1.25rem]!">Noch keine Zahlen</h2>
			<p class="read soft">
				Erfasse deine wiederkehrenden Kosten und dein Einkommen einmal. Danach reicht ein kurzer
				Check-in ein paar Mal im Jahr.
			</p>
			<div class="flex flex-wrap gap-2">
				<a href="/posten?neu=1" class="btn btn-primary">Ersten Posten erfassen</a>
				<form method="post" action="/einstellungen?/sample" use:enhance>
					<button class="btn">Mit Beispieldaten ausprobieren</button>
				</form>
			</div>
		</section>
	</div></div>
{:else}
	<div class="tb">
		<YearSwitch {year} {years} href={(y) => `/?jahr=${y}`} />
		{#if yearCheckIns.length}
			<select
				class="field order-last flex-1 basis-full md:order-none md:flex-none md:basis-auto"
				aria-label="Stand"
				value={selected ? String(selected.id) : ''}
				onchange={(e) => selectStand(e.currentTarget)}
			>
				<option value="">Ganzes Jahr</option>
				{#each yearCheckIns as c (c.id)}
					<option value={String(c.id)}>Check-in {monthLabel(c.asOf)}</option>
				{/each}
			</select>
		{/if}
		<span class="sp"></span>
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
			{#if reminder.due}
				<p class="note">
					<span class="due">
						Check-in fällig{#if reminder.last}<span class="soft">, letzter {monthsAgoLabel(reminder.monthsAgo!)}<span class="pc">, im {monthLabel(reminder.last.asOf)}</span></span>{/if}
					</span>
					<a href="/check-in" class="btn">Starten</a>
				</p>
			{/if}
			{#if selected}
				<CheckInNote checkIn={selected} back={`/?jahr=${year}`} />
			{/if}

			<section class="top1" aria-label={selected ? `Stand beim Check-in ${monthLabel(selected.asOf)}` : `Budget ${year}`}>
				<div>
					{#if income <= 0}
						<p class="text-[1.25rem] font-semibold tracking-tight">
							{selected ? 'Zu diesem Zeitpunkt war kein Einkommen erfasst.' : `Für ${year} ist noch kein Einkommen erfasst.`}
						</p>
						<p class="mt-2"><a href="/posten?tab=einkommen" class="link">Einkommen erfassen</a></p>
					{:else if s.free >= 0}
						<p class="hero"><span class="text-accent">{chf(forPeriod(s.free))}</span><small>frei</small></p>
						<p class="meta mt-2">CHF von {chf(forPeriod(income))} {periodSuffix()}</p>
					{:else}
						<p class="hero"><span class="text-critical">{chf(forPeriod(-s.free))}</span><small>zu viel</small></p>
						<p class="meta mt-2">
							CHF gibst du {periodSuffix()} mehr aus, als reinkommt. Einkommen {chf(forPeriod(income))}
						</p>
					{/if}
				</div>

				{#if income > 0 || out > 0}
					<Lohnband {income} categories={s.categories} />
					<div class="grid gap-2">
						<dl class="small">
							<div><dt>Fixkosten</dt><dd>{chf(forPeriod(s.fixed))}</dd></div>
							<div><dt>Variabel</dt><dd>{chf(forPeriod(s.variable))}</dd></div>
							<div><dt>Sparen</dt><dd>{chf(forPeriod(s.saving))}</dd></div>
							{#if rate}
								<div>
									<dt>Sparquote</dt>
									<dd>{decimal(rate.total)} %</dd>
									{#if rate.planned > 0 && rate.leftover > 0}
										<dd class="font-normal! soft">{decimal(rate.planned)} % gezielt, {decimal(rate.leftover)} % übrig</dd>
									{/if}
								</div>
							{/if}
						</dl>
						{#if monthView && s.income.thirteenth > 0}
							<p class="meta">
								Dazu im Jahr: 13. Monatslohn {chf(s.income.thirteenth * 12)}, nicht im Monatsbudget.
							</p>
						{/if}
						{#if s.excluded.length}
							<p class="meta">
								Nicht eingerechnet:
								{s.excluded.map((x) => `${x.name} ${chf(x.monthly * 12)}`).join(', ')} im Jahr.
								<a href="/posten?tab=einkommen" class="link">Ändern</a>
							</p>
						{/if}
					</div>
				{/if}
			</section>

			<section aria-labelledby="flow">
				<div class="gh">
					<h2 id="flow">Wohin es fliesst</h2>
					<Segmented
						label="Darstellung"
						options={[
							{ value: 'list', label: 'Liste' },
							{ value: 'chart', label: 'Fluss' }
						]}
						bind:value={prefs.flow}
					/>
				</div>
				{#if prefs.flow === 'chart' && income > 0}
					<div class="sec">
						<p class="meta mb-3">CHF {periodLabel}</p>
						<FlowChart {flow} {income} />
					</div>
				{:else}
					<CategoryList categories={s.categories} {income} />
				{/if}
			</section>

			{#if showBills}
				<section aria-labelledby="bills" id="rechnungen">
					<div class="gh"><h2 id="bills">Rechnungen übers Jahr</h2><span class="c">CHF</span></div>
					<BillCalendar plan={bills} target={billTarget} {today} categories={budget.categories} />
				</section>
			{/if}
		</div>

		<div class="pane">
			{#if assets.total > 0}
				<section aria-labelledby="assets">
					<div class="gh">
						<h2 id="assets">Vermögen</h2>
						<span class="c">{selected ? monthLabel(selected.asOf) : assetMonth(year) === today ? monthLabel(today) : `31.12.${year}`}</span>
					</div>
					<dl class="kv">
						<div>
							<dt>Total</dt>
							<dd>
								{chf(assets.total)}
								{#if assetDelta !== null}
									<small>{chfDelta(assetDelta)} {selected ? 'seit letztem Check-in' : `seit Ende ${year - 1}`}</small>
								{/if}
							</dd>
						</div>
						<div><dt>Frei verfügbar</dt><dd>{chf(assets.free)}</dd></div>
						<div><dt>Gebunden</dt><dd>{chf(assets.tied)}<small>3a, Pensionskasse</small></dd></div>
						<div>
							<dt>Notgroschen</dt>
							<dd>{reserve === null ? '–' : `${decimal(reserve)} Monate`}<small>Konten durch Ausgaben</small></dd>
						</div>
					</dl>
					<p class="px-(--gutter) pb-4"><a href="/vermoegen" class="link meta">Alle Konten</a></p>
				</section>
				{#if performance.length && previousCheckIn}
					<section aria-labelledby="perf">
						<div class="gh"><h2 id="perf">Markt</h2><span class="c">seit {monthLabel(previousCheckIn.asOf, true)}</span></div>
						<PerformanceList rows={performance} />
					</section>
				{/if}
			{/if}

			{#if running && !selected && nextBills.length}
				<section class="pc" aria-labelledby="next">
					<div class="gh"><h2 id="next">Nächste Rechnungen</h2><span class="c">CHF</span></div>
					<dl class="kv">
						{#each nextBills as b (b.month + b.item.id)}
							<div><dt>{monthLabel(b.month, true).slice(0, 3)}, {b.item.name}</dt><dd>{chf(b.mine)}</dd></div>
						{/each}
					</dl>
				</section>
			{/if}

			<section aria-labelledby="compare">
				<div class="gh"><h2 id="compare">{compareLabel}</h2></div>
				{#if prev && verdict}
					<p class="read soft px-(--gutter) pt-3">{verdict}</p>
					<dl class="kv">
						{#each deltas as d (d.label)}
							<div><dt>{d.label}</dt><dd>{chfDelta(forPeriod(d.value))}</dd></div>
						{/each}
					</dl>
					{#if changes.length}
						<h3 class="label mb-0! px-(--gutter) font-normal!">Grösste Veränderungen</h3>
						<dl class="kv">
							{#each changes as c (c.item.id)}
								<div>
									<dt class="text-ink!">{c.item.name}</dt>
									<dd class="font-normal! soft">
										{#if c.kind === 'new'}
											neu, {chf(forPeriod(c.after))}
										{:else if c.kind === 'ended'}
											weggefallen, {chfDelta(forPeriod(-c.before))}
										{:else}
											{chf(forPeriod(c.before))} auf {chf(forPeriod(c.after))}
										{/if}
									</dd>
								</div>
							{/each}
						</dl>
					{/if}
				{:else if selected}
					<p class="read soft p-(--gutter)">
						Das ist der erste Check-in. Ab dem nächsten siehst du hier, was sich dazwischen verändert hat.
					</p>
				{:else}
					<p class="read soft p-(--gutter)">
						Sobald es Zahlen für {year - 1} gibt, siehst du hier, ob deine Ausgaben schneller wachsen
						als dein Einkommen. Ältere Jahre kannst du im Check-in nacherfassen.
					</p>
				{/if}
			</section>

			{#if topItems.length}
				<section aria-labelledby="top">
					<div class="gh"><h2 id="top">Die grössten Posten</h2><span class="c">Arbeitstage</span></div>
					<ol>
						{#each topItems as t (t.item.id)}
							{@const cat = catOf(t.item.categoryId)}
							<li class="cr">
								<span class="swatch" style="background: {catColor(cat?.color ?? 1)}"></span>
								<span class="min-w-0 [overflow-wrap:anywhere]">{t.item.name}</span>
								<span class="num text-right">{chf(forPeriod(t.monthly.mine))}</span>
								<span class="num soft text-right">{dayValue > 0 ? decimal(t.yearly.mine / dayValue) : '–'}</span>
							</li>
						{/each}
					</ol>
					{#if dayValue > 0}
						<p class="meta px-(--gutter) py-3">
							So viele Tage im Jahr arbeitest du dafür, gerechnet mit {WORKDAYS_PER_YEAR} Arbeitstagen und deinem Nettolohn.
						</p>
					{/if}
				</section>
			{/if}

			{#if !selected && yearCheckIns.length}
				<section aria-labelledby="checkins">
					<div class="gh"><h2 id="checkins">Check-ins {year}</h2></div>
					<ol>
						{#each yearCheckIns as c (c.id)}
							<li>
								<a href="/?jahr={year}&stand={c.id}" class="row">
									<span class="n">{monthLabel(c.asOf)}</span>
									<span class="m">{c.note ?? 'Keine Notiz'}</span>
								</a>
							</li>
						{/each}
					</ol>
				</section>
			{/if}
		</div>
	</div>
{/if}
