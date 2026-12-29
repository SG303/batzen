<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { enhance, type SubmitFunction } from '#lib/enhance.ts';
	import { addMonths, currentMonth, lastVersionUpTo, type Asset, type Goal } from '#lib/domain.ts';
	import { toInput } from '#lib/money.ts';
	import { untrack } from 'svelte';
	import MonthField from './MonthField.svelte';
	import { failureText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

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
		const message = goal ? t.common.saved : t.goal.created;
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				error = failureText(t, result.data);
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
		<label class="label" for="goal-name">{t.goal.name}</label>
		<input id="goal-name" name="name" class="field" value={goal?.name ?? ''} required autocomplete="off" placeholder={t.goal.namePlaceholder} />
	</div>

	<div>
			<label class="label" for="goal-target">{t.goal.target}</label>
			<input id="goal-target" name="target" class="field num" inputmode="decimal" autocomplete="off" placeholder="8000" value={goal ? toInput(goal.target) : ''} required />
		</div>

	<MonthField name="due" id="goal-due" label={t.goal.due} bind:value={due} yearsAhead={40} />

	<div>
		<label class="label" for="goal-asset">{t.goal.progress}</label>
		<select id="goal-asset" name="assetId" class="field" bind:value={assetId} onchange={() => (dirty = true)}>
			<option value="">{t.goal.byHand}</option>
			{#each assetOptions as a (a.id)}<option value={String(a.id)}>{t.goal.balanceOf(a.name)}</option>{/each}
		</select>
		<p class="hint">
			{assetId
				? t.goal.balanceHint
				: t.goal.byHandHint}
		</p>
	</div>

	{#if !assetId}
		<div>
				<label class="label" for="goal-saved">{t.goal.saved}</label>
				<input id="goal-saved" name="saved" class="field num" inputmode="decimal" autocomplete="off" placeholder="0" value={goal?.saved ? toInput(goal.saved) : ''} />
			</div>
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	{#if !goal || dirty}
		<div class="fa bar">
			<button class="btn btn-primary">{goal ? t.common.save : t.goal.create}</button>
			{#if !goal}<button type="button" class="textbtn" onclick={onclose}>{t.common.cancel}</button>{/if}
		</div>
	{/if}
</form>

{#if goal}
	<form
		method="post"
		action="/planen?/deleteGoal"
		class="mt-6"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'failure') return notify(failureText(t, result.data));
				if (result.type === 'success') dirty = false;
				await update();
				onclose();
			}}
	>
		<input type="hidden" name="id" value={goal.id} />
		<button class="textbtn del">{t.goal.remove}</button>
	</form>
{/if}
