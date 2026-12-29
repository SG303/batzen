<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { chrome } from '#lib/chrome.svelte.ts';
	import Topic from '#lib/components/Topic.svelte';
	import Head from '#lib/components/Head.svelte';
	import PrivacyToggle from '#lib/components/PrivacyToggle.svelte';
	import { enhance } from '$app/forms';
	import { guardUnsaved } from '#lib/unsaved.ts';
	import { onDestroy, tick } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import {
		ASSET_TYPES,
		assetPerformance,
		checkInReminder,
		contributionPrompts,
		currentMonth,
		dueLabel,
		intervalLabel,
		lastVersionUpTo,
		monthLabel,
		monthsAgoLabel,
		normalizeDueMonth,
		perYear,
		versionAt,
		type Interval
	} from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfExact, parseChf } from '#lib/money.ts';
	import AmountFields from '#lib/components/AmountFields.svelte';
	import ContributionStep from '#lib/components/ContributionStep.svelte';
	import MonthField from '#lib/components/MonthField.svelte';
	import PerformanceList from '#lib/components/PerformanceList.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const budget = $derived(data.data);
	const reminder = $derived(checkInReminder(budget.checkIns, currentMonth(), data.startedMonth));

	type Decision =
		| { action: 'keep' }
		| { action: 'skip' }
		| { action: 'end' }
		| { action: 'update'; amount: number; interval: Interval; share: number; thirteenth: boolean; dueMonth: number | null }
		| { action: 'paid'; amount: number };

	type Entry = {
		key: string;
		/** `contribution`: money paid into the asset `id` since the previous check-in */
		target: 'item' | 'income' | 'asset' | 'contribution';
		id: number;
		name: string;
		group: string;
		color: string | null;
		current: { amount: number; interval: Interval; share: number; thirteenth: boolean; dueMonth: number | null } | null;
		variable: boolean;
		/** Assets: month of the balance shown, and where the money is */
		since?: string;
		detail?: string | null;
		/** Contributions: previous check-in month, balance then and planned amount */
		prompt?: { since: string; before: number; planned: number };
	};

	let step = $state<'start' | 'run' | 'done'>('start');
	let asOf = $state(currentMonth());
	let index = $state(0);
	let decisions = $state<Record<string, Decision>>({});
	let editing = $state(false);
	let note = $state('');
	let primary = $state<HTMLButtonElement | null>(null);

	const entries = $derived.by((): Entry[] => {
		const cats = [...budget.categories].sort((a, b) => a.sort - b.sort);
		const items = cats.flatMap((c) =>
			budget.items
				.filter((i) => i.categoryId === c.id)
				.sort((a, b) => a.name.localeCompare(b.name, 'de'))
				.map((i): Entry => {
					const v = versionAt(i.versions, asOf);
					return {
						key: `item-${i.id}`,
						target: 'item',
						id: i.id,
						name: i.name,
						group: c.name,
						color: catColor(c.color),
						variable: i.kind === 'variable',
						current: v
							? { amount: v.amount, interval: v.interval, share: v.share, thirteenth: false, dueMonth: v.dueMonth }
							: null
					};
				})
		);
		const incomes = budget.incomes.map((s): Entry => {
			const v = versionAt(s.versions, asOf);
			return {
				key: `income-${s.id}`,
				target: 'income',
				id: s.id,
				name: s.name,
				group: 'Einkommen',
				color: null,
				variable: false,
				current: v ? { amount: v.amount, interval: v.interval, share: 100, thirteenth: v.thirteenth, dueMonth: null } : null
			};
		});
		// The "Vermögen" step comes last. Closed assets are left out. Assets fed by a saving item
		// are followed by the question how much was paid in.
		const prompts = contributionPrompts(budget, asOf);
		const assets = ASSET_TYPES.flatMap((t) =>
			budget.assets
				.filter((a) => a.type === t.value && !lastVersionUpTo(a.versions, asOf)?.ended)
				.sort((a, b) => a.name.localeCompare(b.name, 'de'))
				.flatMap((a): Entry[] => {
					const v = versionAt(a.versions, asOf);
					const entry: Entry = {
						key: `asset-${a.id}`,
						target: 'asset',
						id: a.id,
						name: a.name,
						group: `Vermögen, ${t.label}`,
						color: null,
						variable: false,
						current: v ? { amount: v.balance, interval: 'monthly', share: 100, thirteenth: false, dueMonth: null } : null,
						since: v?.from,
						detail: a.provider
					};
					const prompt = prompts.find((p) => p.assetId === a.id);
					if (!prompt) return [entry];
					return [entry, { ...entry, key: `contribution-${a.id}`, target: 'contribution', prompt }];
				})
		);
		return [...incomes, ...items, ...assets];
	});

	const entry = $derived(entries[index]);
	const history = $derived(
		[...budget.checkIns].sort((a, b) => b.asOf.localeCompare(a.asOf) || b.id - a.id)
	);
	const isPast = $derived(asOf < currentMonth());

	async function focusPrimary() {
		await tick();
		primary?.focus();
	}

	/** No contributions are asked for an asset closed in this check-in. */
	const skipped = (e: Entry) => e.target === 'contribution' && decisions[`asset-${e.id}`]?.action === 'end';

	function decide(d: Decision) {
		decisions[entry.key] = d;
		editing = false;
		let next = index + 1;
		while (next < entries.length && skipped(entries[next])) next++;
		if (next < entries.length) {
			index = next;
			focusPrimary();
		} else step = 'done';
	}

	function back() {
		editing = false;
		if (step === 'done') {
			step = 'run';
			return;
		}
		let prev = index - 1;
		while (prev >= 0 && skipped(entries[prev])) prev--;
		if (prev >= 0) index = prev;
		else step = 'start';
	}

	/** The balance of an asset after this check-in. */
	function balanceAfter(e: Entry): number {
		const d = decisions[`asset-${e.id}`];
		return d?.action === 'update' ? d.amount : (e.current?.amount ?? 0);
	}

	function applyEdit(e: SubmitEvent) {
		e.preventDefault();
		const fd = new FormData(e.currentTarget as HTMLFormElement);
		const amount = parseChf(String(fd.get('amount') ?? ''));
		if (amount === null) return;
		const interval = String(fd.get('interval')) as Interval;
		decide({
			action: 'update',
			amount,
			interval,
			share: Number(fd.get('share') ?? 100),
			thirteenth: fd.get('thirteenth') === 'on',
			dueMonth: normalizeDueMonth(interval, fd.get('dueMonth'))
		});
	}

	function describe(c: NonNullable<Entry['current']>, target: Entry['target']) {
		if (target === 'asset') return `Saldo ${chfExact(c.amount)}`;
		let text = `${chfExact(c.amount)} ${intervalLabel(c.interval)}`;
		const due = target === 'item' ? dueLabel(c) : null;
		if (due) text += `, ${due}`;
		if (target === 'item' && c.share < 100) text += `, dein Anteil ${c.share} %`;
		if (target === 'income' && c.thirteenth) text += ', 13 Mal';
		return text;
	}

	const changes = $derived(
		entries
			.map((e) => ({ e, d: decisions[e.key] }))
			.filter(({ d }) => d && (d.action === 'update' || d.action === 'end'))
	);
	const paidIn = $derived(
		entries.flatMap((e) => {
			const d = decisions[e.key];
			return d?.action === 'paid' && !skipped(e) ? [{ e, amount: d.amount }] : [];
		})
	);
	const performance = $derived(
		paidIn.map(({ e, amount }) => assetPerformance(e, e.prompt!.before, balanceAfter(e), amount))
	);
	const contributionsPayload = $derived(JSON.stringify(paidIn.map(({ e, amount }) => ({ id: e.id, amount }))));
	const payload = $derived(
		JSON.stringify(
			changes.map(({ e, d }) =>
				d!.action === 'end'
					? { target: e.target, id: e.id, action: 'end' }
					: { target: e.target, id: e.id, ...d }
			)
		)
	);

	const endedLabel = { item: 'gekündigt', income: 'beendet', asset: 'aufgelöst', contribution: '' };

	/** Change per month for costs and incomes, change of the balance for assets. */
	const delta = (e: Entry, d: Decision) => {
		if (e.target === 'asset') {
			const after = d.action === 'end' ? 0 : d.action === 'update' ? d.amount : (e.current?.amount ?? 0);
			return after - (e.current?.amount ?? 0);
		}
		return monthlyDelta(e, d);
	};

	const monthlyDelta = (e: Entry, d: Decision) => {
		const m = (c: NonNullable<Entry['current']> | null) => {
			if (!c) return 0;
			const factor = e.target === 'income' && c.interval === 'monthly' && c.thirteenth ? 13 : perYear(c.interval);
			return ((c.amount * factor) / 12) * (e.target === 'item' ? c.share / 100 : 1);
		};
		const after = d.action === 'end' ? 0 : d.action === 'update' ? m(d) : m(e.current);
		return after - m(e.current);
	};

	// While going through the entries the navigation is hidden; the back button leads out again
	$effect(() => {
		chrome.focus = step !== 'start';
	});
	onDestroy(() => (chrome.focus = false));

	let left = false;
	guardUnsaved(
		() => step !== 'start' && !left && Object.keys(decisions).length > 0,
		() => (left = true)
	);
</script>

<svelte:head><title>Check-in · Batzen</title></svelte:head>
<svelte:window
	onkeydown={(e) => {
		if (e.key !== 'Escape' || step === 'start') return;
		if (editing) editing = false;
		else back();
	}}
/>

{#if step === 'start'}
	<div class="spl"><div class="mainp"><div class="page">
		<Head title="Check-in" />
		<section class="mt-8 max-w-[34rem] md:mt-14">
			<p class="lead">
				{reminder.last ? `Der letzte war ${monthsAgoLabel(reminder.monthsAgo!)}, im ${monthLabel(reminder.last.asOf)}.` : 'Prüfe deine Zahlen in ein paar Minuten.'}
			</p>
			<p class="read soft mt-4">
				Geh deine Posten und Konten einmal durch und bestätige oder korrigiere sie. Was du änderst, gilt ab dem gewählten Monat.
			</p>
			<div class="mt-7">
				<MonthField name="asOf" id="asof" label="Stand per" bind:value={asOf} />
				<p class="hint">Ein früherer Monat, zum Beispiel Januar 2021, erfasst vergangene Jahre nach.</p>
			</div>
			<button
				class="btn btn-primary mt-6"
				onclick={() => {
					step = 'run';
					index = 0;
					decisions = {};
					focusPrimary();
				}}
				disabled={entries.length === 0}
			>
				{entries.length} Einträge durchgehen
			</button>
			{#if entries.length === 0}
				<p class="soft mt-4">Erfasse zuerst ein paar <a href="/posten" class="link">Posten</a>.</p>
			{/if}
		</section>

		{#if history.length}
			<div class="mt-10">
				<Topic title="Bisherige Check-ins" answer={String(history.length)}>
					{#each history as c (c.id)}
						<a href="/?jahr={c.asOf.slice(0, 4)}&stand={c.id}" class="line"><span class="k">{monthLabel(c.asOf)}<small>{c.note ?? 'Keine Notiz'}</small></span></a>
					{/each}
				</Topic>
			</div>
		{/if}
	</div></div></div>
{:else}
	<div class="h-[3px] flex-none bg-sunken" aria-hidden="true">
		<div class="h-full bg-accent transition-[width] duration-300" style="width: {step === 'done' ? 100 : ((index + 1) / entries.length) * 100}%"></div>
	</div>
	<div class="spl"><div class="mainp"><div class="page max-w-[40rem]!">
	<header class="top">
		<button class="ib -ml-3" onclick={back} aria-label="Zurück" title="Zurück (Esc)"><ArrowLeft size={20} strokeWidth={1.75} /></button>
		<h1 class="soft text-[length:inherit]! font-normal! tracking-normal!">Check-in {monthLabel(asOf, true)}{#if step === 'run'}<span class="num">, {index + 1} von {entries.length}</span>{/if}</h1>
		<PrivacyToggle />
	</header>
	{#if step === 'run' && entry}
		<section class="mt-8 pb-32 md:mt-20 md:pb-0" aria-live="polite">
			<p class="soft flex items-center gap-2.5">
				{#if entry.color}<span class="swatch" style="background: {entry.color}"></span>{/if}
				{entry.group}
			</p>
			<h2 class="mid mt-2 tracking-[-0.045em]! [overflow-wrap:anywhere]">{entry.name}</h2>
			{#if entry.target === 'contribution'}
				{@const d = decisions[entry.key]}
				{@const prompt = entry.prompt!}
				{#key entry.key}
					<ContributionStep
						since={prompt.since}
						planned={prompt.planned}
						change={balanceAfter(entry) - prompt.before}
						amount={d?.action === 'paid' ? d.amount : undefined}
						onconfirm={(amount) => decide({ action: 'paid', amount })}
					/>
				{/key}
			{:else}
				<p class="num mt-4 text-[length:var(--text-l)]">
					{#if entry.current}
						{entry.variable ? 'Geschätzt ' : ''}{describe(entry.current, entry.target)}{#if entry.target === 'asset' && entry.since}<span class="soft">, {entry.since === asOf ? 'diesen Monat erfasst' : `von ${monthLabel(entry.since)}`}</span>
						{/if}
					{:else}
						Für diesen Monat ist {entry.target === 'asset' ? 'kein Saldo' : 'kein Betrag'} erfasst.
					{/if}
				</p>
				{#if entry.detail}<p class="soft mt-1">{entry.detail}</p>{/if}

				{#if editing}
					{#key entry.key}
						<form class="mt-7" onsubmit={applyEdit}>
							<AmountFields
								variant={entry.target}
								idPrefix="ci"
								amount={entry.current?.amount ?? 0}
								interval={entry.current?.interval}
								share={entry.current?.share ?? 100}
								thirteenth={entry.current?.thirteenth ?? false}
								dueMonth={entry.current?.dueMonth ?? null}
							/>
							<div class="fa bar md:mt-6">
								<button class="btn btn-primary">Übernehmen</button>
								<button type="button" class="textbtn" onclick={() => (editing = false)}>Abbrechen</button>
							</div>
						</form>
					{/key}
				{:else}
					<div class="fa bar md:mt-10">
						{#if entry.current}
							<button bind:this={primary} class="btn btn-primary basis-full md:basis-auto" onclick={() => decide({ action: 'keep' })}>
								Stimmt so <kbd class="pc font-normal opacity-75">Enter</kbd>
							</button>
							<button class="textbtn" onclick={() => (editing = true)}>
								{entry.target === 'asset' ? 'Neuer Saldo' : 'Anderer Betrag'}
							</button>
							<button class="textbtn" onclick={() => decide({ action: 'end' })}>
								{{ item: 'Gekündigt', income: 'Beendet', asset: 'Aufgelöst' }[entry.target]}
							</button>
						{:else}
							<button bind:this={primary} class="btn btn-primary" onclick={() => (editing = true)}>
								{entry.target === 'asset' ? 'Saldo eintragen' : 'Betrag eintragen'}
							</button>
							<button class="textbtn" onclick={() => decide({ action: 'skip' })}>
								{isPast ? 'Gab es damals nicht' : 'Überspringen'}
							</button>
						{/if}
					</div>
				{/if}
			{/if}
		</section>
	{:else if step === 'done'}
		<section class="mt-8 pb-28 md:mt-14 md:pb-0">
			<h2 class="lead">
				{changes.length === 0 ? 'Alles stimmt' : `${changes.length} ${changes.length === 1 ? 'Änderung' : 'Änderungen'} ab ${monthLabel(asOf)}`}
			</h2>
			{#if changes.length}
				<ul class="mt-4">
					{#each changes as { e, d } (e.key)}
						{@const change = delta(e, d!)}
						<li class="line">
							<span class="k">{e.name}<small>{d!.action === 'end' ? endedLabel[e.target] : describe(d as Extract<Decision, { action: 'update' }>, e.target)}</small></span>
							<span class="v num">{change >= 0 ? '+' : '−'}{chf(Math.abs(change))}{#if e.target !== 'asset'}<small>im Monat</small>{/if}</span>
						</li>
					{/each}
				</ul>
			{/if}
			{#if performance.length}
				<h2 class="mt-10 mb-1">Einzahlungen und Markt</h2>
				<p class="soft">seit {monthLabel(paidIn[0].e.prompt!.since)}</p>
				<PerformanceList rows={performance} />
			{/if}
			<form method="post" action="?/apply" use:enhance={() => async ({ result, update }) => { left = result.type === 'redirect'; await update(); if (left) notify('Check-in abgeschlossen'); }} class="fm mt-10">
				<input type="hidden" name="asOf" value={asOf} />
				<input type="hidden" name="changes" value={payload} />
				<input type="hidden" name="contributions" value={contributionsPayload} />
				<div>
					<label class="label" for="note">Notiz zu diesem Check-in</label>
					<textarea
						id="note"
						name="note"
						rows="3"
						maxlength="2000"
						class="field"
						placeholder="Zum Beispiel: Franchise Krankenkasse auf 300 gesenkt, deshalb höhere Prämie."
						bind:value={note}
					></textarea>
					<p class="hint">
						Du findest den Stand danach in der Übersicht beim Jahr {asOf.slice(0, 4)}.
						Fehlt ein Posten? Neue erfasst du unter <a href="/posten" class="link">Posten</a>.
					</p>
				</div>
				{#if form?.error}<p class="err" role="alert">{form.error}</p>{/if}
				<div class="fa bar"><button class="btn btn-primary">Check-in abschliessen</button></div>
			</form>
		</section>
	{/if}
	</div></div></div>
{/if}
