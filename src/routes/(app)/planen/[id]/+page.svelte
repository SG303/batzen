<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { confirmDiscard, guardUnsaved } from '#lib/unsaved.ts';
	import { enhance } from '#lib/enhance.ts';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		compareScenario,
		currentMonth,
		savingsRate,
		type ScenarioChange,
		type ScenarioEffect
	} from '#lib/domain.ts';
	import { chf, chfDelta, chfExact, decimal } from '#lib/money.ts';
	import { forPeriod, prefs } from '#lib/prefs.svelte.ts';
	import Lohnband from '#lib/components/Lohnband.svelte';
	import PeriodSwitch from '#lib/components/PeriodSwitch.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import Head from '#lib/components/Head.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import ScenarioChangeSheet from '#lib/components/ScenarioChangeSheet.svelte';
	import type { PageProps } from './$types';
	import { failureText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { data }: PageProps = $props();
	const budget = $derived(data.data);
	const today = currentMonth();

	// Falls back to an empty scenario while leaving the page after deleting it
	const scenario = $derived(
		budget.scenarios.find((s) => s.id === data.id) ?? { id: data.id, name: '', note: null, changes: [] }
	);
	const c = $derived(compareScenario(budget, scenario.changes, today));
	const scale = $derived(
		Math.max(c.actual.income.counted, c.actual.spending + c.actual.saving, c.scenario.income.counted, c.scenario.spending + c.scenario.saving)
	);
	const rate = $derived({ actual: savingsRate(c.actual), scenario: savingsRate(c.scenario) });

	const rows = $derived([
		{ label: t.common.income, actual: c.actual.income.counted, scenario: c.scenario.income.counted },
		{ label: t.common.fixed, actual: c.actual.fixed, scenario: c.scenario.fixed },
		{ label: t.common.variable, actual: c.actual.variable, scenario: c.scenario.variable },
		{ label: t.common.saving, actual: c.actual.saving, scenario: c.scenario.saving },
		{ label: t.common.free, actual: c.actual.free, scenario: c.scenario.free, strong: true }
	]);

	/** What is open is part of the URL: ?aenderung=INDEX, ?aenderung=neu or ?umbenennen */
	const base = $derived(`/planen/${data.id}`);
	const change = $derived(page.url.searchParams.get('aenderung'));
	const editIndex = $derived(change === null || change === 'neu' || !scenario.changes[Number(change)] ? null : Number(change));
	const renameOpen = $derived(page.url.searchParams.has('umbenennen'));
	let sheetDirty = $state(false);
	let renameError = $state('');
	const close = () => goto(base, { reset: false });
	/** After saving, deleting or cancelling: closes without asking */
	function done() {
		sheetDirty = false;
		return close();
	}

	guardUnsaved(
		() => sheetDirty,
		() => (sheetDirty = false)
	);

	/** Copying leads away from an open change: ask before anything is written */
	function mayLeave(cancel: () => void) {
		if (!sheetDirty) return;
		if (confirmDiscard(t)) sheetDirty = false;
		else cancel();
	}

	/** What a change does, in words: "80 % des heutigen Betrags", "fällt weg", "neu, 3’995.– jährlich" */
	function describe(e: ScenarioEffect): string {
		const ch = e.change;
		if (ch.type === 'remove') return t.scenario.dropped;
		if (ch.type === 'addItem' || ch.type === 'addIncome') return t.common.new(`${chfExact(ch.amount)} ${t.interval[ch.interval]}`);
		return ch.mode === 'percent' ? t.scenario.percent(ch.value) : t.scenario.newAmount(chfExact(ch.value));
	}

	/** Effect on what is left: more income adds, more cost takes away. */
	const onFree = (e: ScenarioEffect) => (e.target === 'income' ? e.after - e.before : e.before - e.after);

	const deletedHint = (ch: ScenarioChange) =>
		ch.type === 'addIncome' || ('target' in ch && ch.target === 'income') ? t.scenario.deletedIncome : t.scenario.deletedItem;
</script>

<svelte:head><title>{scenario.name} · {t.nav.planning} · Batzen</title></svelte:head>

{#snippet removeChange(index: number)}
	<form
		method="post"
		action="?/deleteChange"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'failure') return notify(failureText(t, result.data));
				sheetDirty = false;
				await update({ reset: false });
			}}
	>
		<input type="hidden" name="index" value={index} />
		<button class="textbtn del">{t.scenario.removeChange}</button>
	</form>
{/snippet}

<div class="spl" class:open={change !== null || renameOpen}>
	<div class="mainp"><div class="page">
		<Head title={scenario.name} back="/planen" backLabel={t.nav.planning}>
			<a href="{base}?umbenennen" class="ib" aria-label={t.scenario.rename} title={t.scenario.renameShort} data-sveltekit-reset="false"><Pencil size={18} strokeWidth={1.75} /></a>
		</Head>
		{#if scenario.note}<p class="read soft mt-1">{scenario.note}</p>{/if}

		<section class="mt-10 md:mt-16" aria-label={t.scenario.whatIsLeft}>
			<div class="fit"><p class="big" style="--n: {chf(forPeriod(Math.abs(c.scenario.free))).length + 1}">
				{#if c.scenario.free >= 0}<span class="text-accent">{chf(forPeriod(c.scenario.free))}</span><small>{t.common.left}</small>
				{:else}<span class="text-critical">{chf(forPeriod(-c.scenario.free))}</span><small>{t.common.tooMuch}</small>{/if}
			</p></div>
			<div class="mt-3 flex flex-wrap items-baseline gap-x-5">
				<span class="soft">
					{scenario.changes.length ? t.scenario.today(chf(forPeriod(c.actual.free)), chfDelta(forPeriod(c.scenario.free - c.actual.free))) : t.scenario.noChanges}
				</span>
				<PeriodSwitch />
			</div>
			{#if scale > 0}
				<div class="mt-9 grid gap-5 md:mt-12">
					<div>
						<p class="label">{t.scenario.withScenario}</p>
						<Lohnband income={c.scenario.income.counted} categories={c.scenario.categories} {scale} />
					</div>
					<div>
						<p class="label">{t.common.today}</p>
						<Lohnband income={c.actual.income.counted} categories={c.actual.categories} {scale} />
					</div>
				</div>
			{/if}
		</section>

		<section class="mt-10 md:mt-14" aria-labelledby="changes">
			<h2 id="changes" class="mb-2">{t.scenario.changes}</h2>
			<ul>
				{#each c.effects as e, i (i)}
					<li>
						{#if e.name === null}
							<div class="line">
								<span class="k">{t.scenario.deletedEntry}<small>{deletedHint(e.change)}</small></span>
								{@render removeChange(i)}
							</div>
						{:else}
							<a href="{base}?aenderung={i}" class="line" class:on={editIndex === i} aria-current={editIndex === i ? 'true' : undefined} data-sveltekit-reset="false">
								<span class="k">{e.name}<small>{e.active ? describe(e) : t.scenario.inactive}</small></span>
								<span class="v num {e.active ? '' : 'soft'}">{chfDelta(forPeriod(onFree(e)))}</span>
							</a>
						{/if}
					</li>
				{/each}
			</ul>
			<a href="{base}?aenderung=neu" class="btn mt-3 {change === null && !renameOpen ? 'btn-primary' : ''}" data-sveltekit-reset="false"><Plus size={18} strokeWidth={1.75} />{t.scenario.addChange}</a>
		</section>

		<div class="mt-8">
			<Topic title={t.scenario.comparison} answer={t.scenario.comparisonAnswer}>
			<table class="tbl num">
				<thead><tr><th><span class="sr-only">{t.common.row}</span></th><th>{t.common.today}</th><th>{t.scenario.scenario}</th><th>{t.common.difference}</th></tr></thead>
				<tbody>
					{#each rows as r (r.label)}
						<tr class={r.strong ? 'strong' : ''}>
							<th scope="row">{r.label}</th>
							<td>{chf(forPeriod(r.actual))}</td>
							<td>{chf(forPeriod(r.scenario))}</td>
							<td class="soft">{chfDelta(forPeriod(r.scenario - r.actual))}</td>
						</tr>
					{/each}
					<tr>
						<th scope="row">{t.common.savingsRate}</th>
						<td>{rate.actual ? `${decimal(rate.actual.total)} %` : '–'}</td>
						<td>{rate.scenario ? `${decimal(rate.scenario.total)} %` : '–'}</td>
						<td class="soft">
							{rate.actual && rate.scenario ? t.common.points(`${rate.scenario.total >= rate.actual.total ? '+' : '−'}${decimal(Math.abs(rate.scenario.total - rate.actual.total))}`) : ''}
						</td>
					</tr>
					<tr>
						<th scope="row">{t.common.emergencyFund}</th>
						<td>{c.emergency.actual === null ? '–' : t.scenario.months(decimal(c.emergency.actual))}</td>
						<td>{c.emergency.scenario === null ? '–' : t.scenario.months(decimal(c.emergency.scenario))}</td>
						<td></td>
					</tr>
				</tbody>
			</table>				<p class="meta mt-3">{t.scenario.comparisonHint(t.period[prefs.period])}</p>
			</Topic>
		</div>

		<div class="fa mt-6">
			<form method="post" action="?/copyScenario" use:enhance={({ cancel }) => mayLeave(cancel)}><button class="textbtn">{t.scenario.copy}</button></form>
			<form
				method="post"
				action="?/deleteScenario"
				use:enhance={() =>
					async ({ result, update }) => {
						if (result.type === 'redirect') sheetDirty = false;
						await update();
					}}
			>
				<button class="textbtn del">{t.scenario.remove}</button>
			</form>
		</div>
	</div></div>

	{#if change !== null}
		{#key change}
			<Detail title={editIndex === null ? t.scenario.newChange : t.scenario.editChange} onclose={close}>
				<ScenarioChangeSheet
					change={editIndex === null ? null : scenario.changes[editIndex]}
					index={editIndex}
					{budget}
					month={today}
					onclose={done}
					bind:dirty={sheetDirty}
				/>
				{#if editIndex !== null}<div class="mt-6">{@render removeChange(editIndex)}</div>{/if}
			</Detail>
		{/key}
	{:else if renameOpen}
		<Detail title={t.scenario.rename} onclose={close}>
			<form
				method="post"
				action="?/saveScenario"
				class="fm"
				oninput={() => (sheetDirty = true)}
				use:enhance={() => async ({ result, update }) => {
					if (result.type === 'failure') {
						renameError = failureText(t, result.data);
						return;
					}
					renameError = '';
					sheetDirty = false;
					await update({ reset: false });
					notify(t.common.saved);
					close();
				}}
			>
				<div>
					<label class="label" for="scenario-name">{t.common.name}</label>
					<input id="scenario-name" name="name" class="field" value={scenario.name} required autocomplete="off" />
				</div>
				<div>
					<label class="label" for="scenario-note">{t.common.note}</label>
					<textarea id="scenario-note" name="note" rows="3" class="field" maxlength="500">{scenario.note ?? ''}</textarea>
				</div>
				{#if renameError}<p class="err" role="alert">{renameError}</p>{/if}
				<div class="fa bar">
					<button class="btn btn-primary">{t.common.save}</button>
					<button type="button" class="textbtn" onclick={done}>{t.common.cancel}</button>
				</div>
			</form>
		</Detail>
	{/if}
</div>
