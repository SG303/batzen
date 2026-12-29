<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { here } from '#lib/action.ts';
	import { confirmDiscard, guardUnsaved } from '#lib/unsaved.ts';
	import { enhance } from '$app/forms';
	import Copy from '@lucide/svelte/icons/copy';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import {
		compareScenario,
		currentMonth,
		intervalLabel,
		monthLabel,
		savingsRate,
		type ScenarioChange,
		type ScenarioEffect
	} from '#lib/domain.ts';
	import { chf, chfDelta, chfExact, decimal } from '#lib/money.ts';
	import { forPeriod, periodSuffix, prefs } from '#lib/prefs.svelte.ts';
	import Lohnband from '#lib/components/Lohnband.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import Head from '#lib/components/Head.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import ScenarioChangeSheet from '#lib/components/ScenarioChangeSheet.svelte';
	import type { PageProps } from './$types';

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
		{ label: 'Einkommen', actual: c.actual.income.counted, scenario: c.scenario.income.counted },
		{ label: 'Fixkosten', actual: c.actual.fixed, scenario: c.scenario.fixed },
		{ label: 'Variable Kosten', actual: c.actual.variable, scenario: c.scenario.variable },
		{ label: 'Sparen', actual: c.actual.saving, scenario: c.scenario.saving },
		{ label: 'Frei', actual: c.actual.free, scenario: c.scenario.free, strong: true }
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

	/** For buttons beside an open change that lead away from it: asks before anything is written */
	function mayLeave(cancel: () => void) {
		if (!sheetDirty) return;
		if (confirmDiscard()) sheetDirty = false;
		else cancel();
	}

	/** What a change does, in words: "80 % des heutigen Betrags", "fällt weg", "neu, 3’995.– jährlich" */
	function describe(e: ScenarioEffect): string {
		const ch = e.change;
		if (ch.type === 'remove') return 'fällt weg';
		if (ch.type === 'addItem' || ch.type === 'addIncome') return `neu, ${chfExact(ch.amount)} ${intervalLabel(ch.interval)}`;
		return ch.mode === 'percent' ? `${ch.value} % des heutigen Betrags` : `neuer Betrag ${chfExact(ch.value)}`;
	}

	/** Effect on what is left: more income adds, more cost takes away. */
	const onFree = (e: ScenarioEffect) => (e.target === 'income' ? e.after - e.before : e.before - e.after);

	const label = (ch: ScenarioChange) => (ch.type === 'addIncome' || ('target' in ch && ch.target === 'income') ? 'Einkommen' : 'Posten');
</script>

<svelte:head><title>{scenario.name} · Planen · Batzen</title></svelte:head>

<Head title={scenario.name} back="/planen" backLabel="Planen">
	<a href="{base}?umbenennen" class="ib" aria-label="Szenario umbenennen" title="Umbenennen" data-sveltekit-reset="false"><Pencil size={17} strokeWidth={1.75} /></a>
</Head>

<div class="tb">
	<p class="read soft min-w-0 flex-1 basis-52">{scenario.note ?? ''}</p>
	<Segmented
		label="Zeitraum"
		options={[
			{ value: 'month', label: 'Monat' },
			{ value: 'year', label: 'Jahr' }
		]}
		bind:value={prefs.period}
	/>
</div>

<div class="spl" class:open={change !== null || renameOpen}>
	<div class="mainp">
		<section class="top1 border-t border-rule md:border-t-0" aria-label="Was frei bleibt">
			<div>
				{#if c.scenario.free >= 0}
					<p class="hero"><span class="text-accent">{chf(forPeriod(c.scenario.free))}</span><small>frei</small></p>
				{:else}
					<p class="hero"><span class="text-critical">{chf(forPeriod(-c.scenario.free))}</span><small>zu viel</small></p>
				{/if}
				<p class="meta mt-2">
					{#if !scenario.changes.length}
						Noch keine Änderungen, gleich wie heute.
					{:else}
						CHF {periodSuffix()}, heute {chf(forPeriod(c.actual.free))}, Differenz {chfDelta(forPeriod(c.scenario.free - c.actual.free))}
					{/if}
				</p>
			</div>
			{#if scale > 0}
				<div>
					<p class="label font-semibold text-ink!">Mit diesem Szenario</p>
					<Lohnband income={c.scenario.income.counted} categories={c.scenario.categories} {scale} />
				</div>
				<div>
					<p class="label">Heute, {monthLabel(today)}</p>
					<Lohnband income={c.actual.income.counted} categories={c.actual.categories} {scale} />
				</div>
			{/if}
		</section>

		<section aria-labelledby="compare">
			<div class="gh"><h2 id="compare">Im Vergleich</h2><span class="c">CHF {prefs.period === 'year' ? 'pro Jahr' : 'pro Monat'}</span></div>
			<table class="tbl dense num">
				<thead><tr><th><span class="sr-only">Zeile</span></th><th>Heute</th><th>Szenario</th><th>Differenz</th></tr></thead>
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
						<th scope="row">Sparquote</th>
						<td>{rate.actual ? `${decimal(rate.actual.total)} %` : '–'}</td>
						<td>{rate.scenario ? `${decimal(rate.scenario.total)} %` : '–'}</td>
						<td class="soft">
							{rate.actual && rate.scenario ? `${rate.scenario.total >= rate.actual.total ? '+' : '−'}${decimal(Math.abs(rate.scenario.total - rate.actual.total))} Pkt.` : ''}
						</td>
					</tr>
					<tr>
						<th scope="row">Notgroschen</th>
						<td>{c.emergency.actual === null ? '–' : `${decimal(c.emergency.actual)} Mt.`}</td>
						<td>{c.emergency.scenario === null ? '–' : `${decimal(c.emergency.scenario)} Mt.`}</td>
						<td></td>
					</tr>
				</tbody>
			</table>
			<p class="meta px-(--gutter) py-3">Notgroschen: heutiges Geld auf Konten geteilt durch die Ausgaben.</p>
		</section>

		<section aria-labelledby="changes">
			<div class="gh"><h2 id="changes">Änderungen <span class="c">{c.effects.length || ''}</span></h2><span class="c">Wirkung auf frei</span></div>
			<ul>
				{#each c.effects as e, i (i)}
					<li class="flex items-center border-b border-rule pr-2">
						<svelte:element
							this={e.name === null ? 'div' : 'a'}
							href={e.name === null ? undefined : `${base}?aenderung=${i}`}
							data-sveltekit-reset="false"
							class="row min-w-0 flex-1 border-b-0!"
							class:on={editIndex === i}
						>
							<span class="n">{e.name ?? 'Gelöschter Eintrag'}</span>
							<span class="m">
								{label(e.change)}, {e.active ? describe(e) : e.name === null ? 'gibt es nicht mehr' : 'im Moment nicht aktiv, ohne Wirkung'}
							</span>
							<span class="a num {e.active ? '' : 'soft'}">{chfDelta(forPeriod(onFree(e)))}</span>
						</svelte:element>
						<form method="post" action={change === 'neu' ? here('deleteChange') : '?/deleteChange'} use:enhance={({ cancel }) => {
							// A new change stays open. An open one closes, because the changes after it move up
							if (change !== 'neu' && editIndex !== i) mayLeave(cancel);
							return async ({ update }) => {
								if (change !== 'neu') sheetDirty = false;
								await update({ reset: false });
							};
						}}>
							<input type="hidden" name="index" value={i} />
							<button class="ib hover:text-critical" aria-label="Änderung an {e.name ?? 'gelöschtem Eintrag'} entfernen"><Trash size={16} strokeWidth={1.75} /></button>
						</form>
					</li>
				{/each}
			</ul>
			<div class="fa sec">
				<a href="{base}?aenderung=neu" class="btn {change === null && !renameOpen ? 'btn-primary' : ''}" data-sveltekit-reset="false"><Plus size={18} strokeWidth={1.75} />Änderung hinzufügen</a>
				<form method="post" action="?/copyScenario" use:enhance={({ cancel }) => mayLeave(cancel)}>
					<button class="btn"><Copy size={16} strokeWidth={1.75} />Kopieren</button>
				</form>
				<form
					method="post"
					action="?/deleteScenario"
					class="ml-auto"
					use:enhance={() =>
						async ({ result, update }) => {
							if (result.type === 'redirect') sheetDirty = false;
							await update();
						}}
				>
					<button class="btn btn-danger"><Trash size={16} strokeWidth={1.75} />Szenario löschen</button>
				</form>
			</div>
		</section>
	</div>

	{#if change !== null}
		{#key change}
			<Detail title={editIndex === null ? 'Neue Änderung' : 'Änderung bearbeiten'} onclose={close}>
				<ScenarioChangeSheet
					change={editIndex === null ? null : scenario.changes[editIndex]}
					index={editIndex}
					{budget}
					month={today}
					onclose={done}
					bind:dirty={sheetDirty}
				/>
			</Detail>
		{/key}
	{:else if renameOpen}
		<Detail title="Szenario umbenennen" onclose={close}>
			<form
				method="post"
				action="?/saveScenario"
				class="fm"
				oninput={() => (sheetDirty = true)}
				use:enhance={() => async ({ result, update }) => {
					if (result.type === 'failure') {
						renameError = String(result.data?.error ?? 'Speichern fehlgeschlagen.');
						return;
					}
					renameError = '';
					sheetDirty = false;
					await update({ reset: false });
					notify('Gespeichert');
					close();
				}}
			>
				<div>
					<label class="label" for="scenario-name">Name</label>
					<input id="scenario-name" name="name" class="field" value={scenario.name} required autocomplete="off" />
				</div>
				<div>
					<label class="label" for="scenario-note">Notiz</label>
					<textarea id="scenario-note" name="note" rows="3" class="field" maxlength="500">{scenario.note ?? ''}</textarea>
				</div>
				{#if renameError}<p class="err" role="alert">{renameError}</p>{/if}
				<div class="fa bar">
					<button class="btn btn-primary">Speichern</button>
					<button type="button" class="btn" onclick={done}>Abbrechen</button>
				</div>
			</form>
		</Detail>
	{/if}
</div>
