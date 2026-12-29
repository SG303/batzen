<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { enhance, type SubmitFunction } from '#lib/enhance.ts';
	import {
		incomeMonthly,
		KINDS,
		versionAt,
		versionMonthly,
		type BudgetData,
		type IncomeVersion,
		type ItemKind,
		type ItemVersion,
		type Month,
		type ScenarioChange
	} from '#lib/domain.ts';
	import { chf, chfExact, parseChf, toInput } from '#lib/money.ts';
	import { untrack } from 'svelte';
	import AmountFields from './AmountFields.svelte';
	import Segmented from './Segmented.svelte';
	import { failureText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/**
	 * Add a change to a scenario (change = null) or edit the one at `index`. Existing items and incomes
	 * can be scaled, set to a new amount or dropped; new ones are entered like on the items page.
	 */
	let {
		change,
		index,
		budget,
		month,
		onclose,
		dirty = $bindable(false)
	}: {
		change: ScenarioChange | null;
		index: number | null;
		budget: BudgetData;
		month: Month;
		onclose: () => void;
		dirty?: boolean;
	} = $props();

	type Mode = 'percent' | 'amount' | 'remove';

	const initialWhat = untrack(() => {
		if (!change) return '';
		if (change.type === 'addItem') return 'newItem';
		if (change.type === 'addIncome') return 'newIncome';
		return `${change.target}:${change.id}`;
	});
	let what = $state(initialWhat);
	let mode = $state<Mode>(
		untrack(() => (change?.type === 'remove' ? 'remove' : change?.type === 'change' ? change.mode : 'percent'))
	);
	let value = $state(
		untrack(() =>
			change?.type === 'change' ? (change.mode === 'percent' ? String(change.value) : toInput(change.value)) : ''
		)
	);
	let kind = $state<ItemKind>(untrack(() => (change?.type === 'addItem' ? change.kind : 'fixed')));
	let error = $state('');

	// Switching mode or kind is a change, even without typing. A percentage is no amount, so the
	// value starts empty in the other mode.
	const initialKind = untrack(() => kind);
	let shownMode = untrack(() => mode);
	$effect(() => {
		if (mode !== shownMode) {
			shownMode = mode;
			untrack(() => (value = ''));
			dirty = true;
		}
		if (kind !== initialKind) dirty = true;
	});

	/** Everything active in the month that counts towards the budget, incomes first, items by category */
	const incomes = $derived(
		budget.incomes.flatMap((s) => {
			const v = s.counted ? versionAt(s.versions, month) : null;
			return v ? [{ id: s.id, name: s.name, version: v }] : [];
		})
	);
	const groups = $derived(
		budget.categories
			.map((c) => ({
				category: c,
				items: budget.items.flatMap((i) => {
					const v = i.categoryId === c.id ? versionAt(i.versions, month) : null;
					return v ? [{ id: i.id, name: i.name, version: v }] : [];
				})
			}))
			.filter((g) => g.items.length)
	);

	const selected = $derived.by(() => {
		const m = /^(item|income):(\d+)$/.exec(what);
		if (!m) return null;
		const id = Number(m[2]);
		if (m[1] === 'income') {
			const s = incomes.find((x) => x.id === id);
			return s ? { target: 'income' as const, ...s, monthly: (amount: number) => incomeMonthly({ ...s.version, amount }) } : null;
		}
		const i = groups.flatMap((g) => g.items).find((x) => x.id === id);
		return i ? { target: 'item' as const, ...i, monthly: (amount: number) => versionMonthly({ ...i.version, amount }).mine } : null;
	});

	/** Incomes are usually scaled (workload), costs usually get a new amount */
	function picked() {
		mode = what.startsWith('income:') ? 'percent' : 'amount';
		value = '';
	}

	const modes = $derived<{ value: Mode; label: string }[]>(
		selected?.target === 'income'
			? [
					{ value: 'percent', label: t.change.percent },
					{ value: 'amount', label: t.change.amount },
					{ value: 'remove', label: t.change.remove }
				]
			: [
					{ value: 'amount', label: t.change.amount },
					{ value: 'percent', label: t.change.percent },
					{ value: 'remove', label: t.change.remove }
				]
	);

	/** "Entspricht 5'320 statt 6'650 Franken im Monat" */
	const preview = $derived.by(() => {
		if (!selected) return null;
		const before = selected.monthly(selected.version.amount);
		if (mode === 'remove') return { before, after: 0 };
		if (mode === 'percent') {
			const p = Number(value.replace(',', '.'));
			return value && Number.isFinite(p) ? { before, after: selected.monthly(Math.round((selected.version.amount * p) / 100)) } : null;
		}
		const a = parseChf(value);
		return a === null ? null : { before, after: selected.monthly(a) };
	});

	const currentLabel = $derived.by(() => {
		if (!selected) return '';
		const v = selected.version;
		const base = t.change.today(`${chfExact(v.amount)} ${t.interval[v.interval]}`);
		if (selected.target === 'income') return (v as IncomeVersion).thirteenth ? `${base}, ${t.common.thirteenTimesAYear}` : base;
		const share = (v as ItemVersion).share;
		return share < 100 ? `${base}, ${t.common.myShare(share)}` : base;
	});

	const submit: SubmitFunction = () => {
		// Read before saving: afterwards this form may be gone
		const message = change ? t.common.saved : t.change.added;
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

	const added = $derived(change?.type === 'addItem' || change?.type === 'addIncome' ? change : null);
</script>

<form method="post" action="?/saveChange" use:enhance={submit} oninput={() => (dirty = true)} class="fm">
	{#if index !== null}<input type="hidden" name="index" value={index} />{/if}

	<div>
		<label class="label" for="change-what">{t.change.what}</label>
		<select id="change-what" name="what" class="field" bind:value={what} onchange={picked} required>
			<option value="" disabled>{t.change.choose}</option>
			<optgroup label={t.change.addGroup}>
				<option value="newItem">{t.items.new}</option>
				<option value="newIncome">{t.items.newIncome}</option>
			</optgroup>
			{#if incomes.length}
				<optgroup label={t.common.income}>
					{#each incomes as s (s.id)}<option value="income:{s.id}">{s.name}</option>{/each}
				</optgroup>
			{/if}
			{#each groups as g (g.category.id)}
				<optgroup label={g.category.name}>
					{#each g.items as i (i.id)}<option value="item:{i.id}">{i.name}</option>{/each}
				</optgroup>
			{/each}
		</select>
	</div>

	{#if selected}
		<input type="hidden" name="mode" value={mode} />
		<p class="meta">{currentLabel}</p>
		<Segmented label={t.change.mode} options={modes} bind:value={mode} />
		{#if mode !== 'remove'}
			<div>
					<label class="label" for="change-value">{mode === 'percent' ? t.change.percentLabel : t.change.amountLabel(t.interval[selected.version.interval])}</label>
					<input
						id="change-value"
						name="value"
						class="field num"
						inputmode="decimal"
						autocomplete="off"
						placeholder={mode === 'percent' ? '80' : toInput(selected.version.amount)}
						bind:value
						required
					/>
				</div>
		{/if}
		{#if preview}
			<p class="meta">
				{mode === 'remove'
					? t.change.previewRemove(chf(preview.before))
					: t.change.preview(chf(preview.after), chf(preview.before), selected.target === 'item')}
			</p>
		{/if}
	{:else if what === 'newItem'}
		<div>
			<label class="label" for="change-name">{t.common.name}</label>
			<input id="change-name" name="name" class="field" value={added?.name ?? ''} required autocomplete="off" placeholder={t.change.itemPlaceholder} />
		</div>
		<div>
			<label class="label" for="change-category">{t.common.category}</label>
			<select id="change-category" name="categoryId" class="field" value={added?.type === 'addItem' ? added.categoryId : budget.categories[0]?.id}>
				{#each budget.categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
			</select>
		</div>
		<div>
			<span class="label">{t.common.kind}</span>
			<input type="hidden" name="kind" value={kind} />
			<Segmented label={t.common.kind} options={KINDS.map(({ value }) => ({ value, label: t.kind[value] }))} bind:value={kind} />
		</div>
		<AmountFields
			variant="item"
			idPrefix="change"
			amount={added?.amount}
			interval={added?.type === 'addItem' ? added.interval : undefined}
			share={added?.type === 'addItem' ? added.share : undefined}
			dueMonths={false}
		/>
	{:else if what === 'newIncome'}
		<div>
			<label class="label" for="change-name">{t.common.name}</label>
			<input id="change-name" name="name" class="field" value={added?.name ?? ''} required autocomplete="off" placeholder={t.change.incomePlaceholder} />
		</div>
		<AmountFields
			variant="income"
			idPrefix="change"
			amount={added?.amount}
			interval={added?.type === 'addIncome' ? added.interval : undefined}
			thirteenth={added?.type === 'addIncome' ? added.thirteenth : undefined}
		/>
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	<div class="fa bar">
		<button class="btn btn-primary" disabled={!what || (!!change && !dirty)}>{change ? t.common.save : t.scenario.addChange}</button>
		<button type="button" class="textbtn" onclick={onclose}>{t.common.cancel}</button>
	</div>
</form>
