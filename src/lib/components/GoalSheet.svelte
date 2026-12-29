<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { addMonths, currentMonth, lastVersionUpTo, type Asset, type Goal } from '#lib/domain.ts';
	import { toInput } from '#lib/money.ts';
	import { untrack } from 'svelte';
	import MonthField from './MonthField.svelte';

	/** Create a savings goal (goal = null) or edit one. */
	let {
		goal,
		assets,
		onclose,
		dirty = $bindable(false)
	}: { goal: Goal | null; assets: Asset[]; onclose: () => void; dirty?: boolean } = $props();

	const today = currentMonth();
	let due = $state(untrack(() => goal?.due ?? addMonths(today, 12)));
	let assetId = $state(untrack(() => (goal?.assetId ? String(goal.assetId) : '')));
	let error = $state('');

	// Open assets, plus the linked one even if it was closed since
	const assetOptions = $derived(
		assets.filter((a) => !lastVersionUpTo(a.versions, today)?.ended || a.id === goal?.assetId)
	);

	const submit: SubmitFunction = () => {
		// Read before saving: afterwards this form may be gone
		const message = goal ? 'Gespeichert' : 'Ziel erfasst';
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				error = String(result.data?.error ?? 'Speichern fehlgeschlagen.');
				return;
			}
			error = '';
			dirty = false;
			await update({ reset: false });
			notify(message);
			onclose();
		};
	};
</script>

<form method="post" action="/planen?/saveGoal" use:enhance={submit} oninput={() => (dirty = true)} class="fm">
	{#if goal}<input type="hidden" name="id" value={goal.id} />{/if}

	<div>
		<label class="label" for="goal-name">Wofür</label>
		<input id="goal-name" name="name" class="field" value={goal?.name ?? ''} required autocomplete="off" placeholder="z. B. Reise nach Japan" />
	</div>

	<div>
			<label class="label" for="goal-target">Zielbetrag in CHF</label>
			<input id="goal-target" name="target" class="field num" inputmode="decimal" autocomplete="off" placeholder="8000" value={goal ? toInput(goal.target) : ''} required />
		</div>

	<MonthField name="due" id="goal-due" label="Bis wann" bind:value={due} yearsAhead={40} />

	<div>
		<label class="label" for="goal-asset">Fortschritt</label>
		<select id="goal-asset" name="assetId" class="field" bind:value={assetId} onchange={() => (dirty = true)}>
			<option value="">Von Hand eintragen</option>
			{#each assetOptions as a (a.id)}<option value={String(a.id)}>Saldo von {a.name}</option>{/each}
		</select>
		<p class="hint">
			{assetId
				? 'Der Saldo zählt als Stand. Fliesst ein Sparposten in diese Anlage, ist er das Spartempo, sonst das, was jeden Monat frei bleibt.'
				: 'Verglichen wird mit dem, was jeden Monat frei bleibt, plus Sparposten, die in keine Anlage fliessen.'}
		</p>
	</div>

	{#if !assetId}
		<div>
				<label class="label" for="goal-saved">Bereits gespart in CHF</label>
				<input id="goal-saved" name="saved" class="field num" inputmode="decimal" autocomplete="off" placeholder="0" value={goal?.saved ? toInput(goal.saved) : ''} />
			</div>
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	<div class="fa bar">
		<button class="btn btn-primary" disabled={!!goal && !dirty}>{goal ? 'Speichern' : 'Ziel erfassen'}</button>
		{#if goal}
			<button class="btn btn-danger" form="delete-entry"><Trash size={16} strokeWidth={1.75} />Löschen</button>
		{:else}
			<button type="button" class="btn" onclick={onclose}>Abbrechen</button>
		{/if}
	</div>
</form>

{#if goal}
	<form
		method="post"
		action="/planen?/deleteGoal"
		id="delete-entry"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'success') dirty = false;
				await update();
				onclose();
			}}
	>
		<input type="hidden" name="id" value={goal.id} />
	</form>
{/if}
