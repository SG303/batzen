<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { here } from '#lib/action.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { countedByDefault, currentMonth, INCOME_TYPES, type IncomeSource, type IncomeType } from '#lib/domain.ts';
	import { untrack } from 'svelte';
	import AmountFields from './AmountFields.svelte';
	import MonthField from './MonthField.svelte';
	import Topic from './Topic.svelte';
	import VersionEditor from './VersionEditor.svelte';

	let {
		source,
		onclose,
		dirty = $bindable(false)
	}: { source: IncomeSource | null; onclose: () => void; dirty?: boolean } = $props();

	let from = $state(currentMonth());
	let type = $state<IncomeType>(untrack(() => source?.type ?? 'salary'));
	let counted = $state(untrack(() => source?.counted ?? true));
	// New sources follow the type's default until the checkbox is touched.
	let countedTouched = $state(untrack(() => !!source));
	$effect(() => {
		const t = type;
		if (!untrack(() => countedTouched)) counted = countedByDefault(t);
	});
	let error = $state('');
	/** An amount is being entered in the history; then that form has the main button */
	let busy = $state(false);
	/** Unsaved changes: in these fields, or an unfinished amount in the history */
	let touched = $state(false);
	let amountDirty = $state(false);
	$effect(() => {
		dirty = touched || amountDirty;
	});
	/** Nothing to lose any more; also right away, not only with the next effect */
	function clean() {
		touched = amountDirty = false;
		dirty = false;
	}

	const submit =
		(closeAfter: boolean): SubmitFunction =>
		() =>
		async ({ result, update }) => {
			if (result.type === 'failure') {
				error = String(result.data?.error ?? 'Speichern fehlgeschlagen.');
				return;
			}
			error = '';
			clean();
			await update({ reset: false });
			notify(source ? 'Gespeichert' : 'Einkommen erfasst');
			if (closeAfter) onclose();
		};
</script>

{#snippet details()}
<form
	method="post"
	action={source ? here('updateIncome') : here('createIncome')}
	use:enhance={submit(!source)}
	oninput={() => (touched = true)}
	class="fm"
>
	{#if source}<input type="hidden" name="id" value={source.id} />{/if}

	<div>
		<label class="label" for="income-name">Name</label>
		<input id="income-name" name="name" class="field" value={source?.name ?? ''} required autocomplete="off" placeholder="z. B. Lohn" />
	</div>

	<div>
		<label class="label" for="income-type">Art</label>
		<select id="income-type" name="type" class="field" bind:value={type}>
			{#each INCOME_TYPES as t (t.value)}<option value={t.value}>{t.label}</option>{/each}
		</select>
	</div>

	<div>
		<label class="ck">
			<input
				type="checkbox"
				name="counted"
				bind:checked={counted}
				onchange={() => (countedTouched = true)}
			/>
			Ins Budget einrechnen
		</label>
		<p class="hint">
			{counted
				? 'Zählt zum Einkommen, von dem deine Ausgaben abgehen.'
				: 'Wird separat gezeigt, zum Beispiel ein Bonus, der nicht fest eingeplant ist.'}
		</p>
	</div>

	{#if !source}
		<div>
			<AmountFields variant="income" idPrefix="new-income" thirteenth />
		</div>
		<MonthField name="from" id="income-from" label="Seit wann" bind:value={from} />
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	{#if !busy && (!source || touched)}
		<div class="fa bar">
			<button class="btn btn-primary">{source ? 'Speichern' : 'Einkommen erfassen'}</button>
			{#if !source}<button type="button" class="textbtn" onclick={onclose}>Abbrechen</button>{/if}
		</div>
	{/if}
</form>
{/snippet}

{#snippet remove()}
	<form
		method="post"
		action="?/deleteIncome"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'success') clean();
				await update();
				onclose();
			}}
	>
		<input type="hidden" name="id" value={source?.id} />
		<button class="textbtn del">Einkommen löschen</button>
	</form>
{/snippet}

{#if source}
	<VersionEditor variant="income" ownerId={source.id} versions={source.versions} footer={remove} bind:busy bind:dirty={amountDirty}>
		<Topic level={3} title="Angaben" answer={[INCOME_TYPES.find((t) => t.value === source.type)?.label, source.counted ? '' : 'nicht im Budget'].filter(Boolean).join(', ')}>{@render details()}</Topic>
	</VersionEditor>
{:else}
	{@render details()}
{/if}
