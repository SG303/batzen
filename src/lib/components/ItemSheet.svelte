<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { here } from '#lib/action.ts';
	import { enhance, type SubmitFunction } from '#lib/enhance.ts';
	import {
		currentMonth,
		KINDS,
		lastVersionUpTo,
		type Asset,
		type Category,
		type Interval,
		type Item,
		type ItemKind
	} from '#lib/domain.ts';
	import { untrack } from 'svelte';
	import AmountFields from './AmountFields.svelte';
	import MonthField from './MonthField.svelte';
	import Segmented from './Segmented.svelte';
	import Topic from './Topic.svelte';
	import VersionEditor from './VersionEditor.svelte';
	import { failureText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/** Create a cost (item = null) or edit an existing one. */
	let {
		item,
		categories,
		assets,
		defaultCategory,
		onclose,
		dirty = $bindable(false)
	}: {
		item: Item | null;
		categories: Category[];
		assets: Asset[];
		defaultCategory?: number;
		onclose: () => void;
		dirty?: boolean;
	} = $props();

	let kind = $state<ItemKind>(untrack(() => item?.kind ?? 'fixed'));
	let from = $state(currentMonth());
	let error = $state('');
	/** An amount is being entered in the history; then that form has the main button */
	let busy = $state(false);
	let reserve = $state(untrack(() => item?.reserve ?? true));
	/** Interval picked for a new item; the reserve only matters for bills that are not monthly */
	let newInterval = $state<Interval>('monthly');
	const showReserve = $derived(
		item ? item.versions.some((v) => !v.ended && v.interval !== 'monthly') : newInterval !== 'monthly'
	);
	// Unsaved changes: any typed or selected field, or a different kind than saved.
	let touched = $state(false);
	let savedKind = $state<ItemKind>(untrack(() => item?.kind ?? 'fixed'));
	const changed = $derived(touched || (!!item && kind !== savedKind));
	/** An unfinished amount in the history */
	let amountDirty = $state(false);
	$effect(() => {
		dirty = changed || amountDirty;
	});
	/** Nothing to lose any more; also right away, not only with the next effect */
	function clean() {
		touched = false;
		savedKind = kind;
		amountDirty = false;
		dirty = false;
	}

	const submit =
		(closeAfter: boolean): SubmitFunction =>
		() =>
		async ({ result, update }) => {
			if (result.type === 'failure') {
				error = failureText(t, result.data);
				return;
			}
			error = '';
			clean();
			await update({ reset: false });
			notify(item ? t.common.saved : t.item.created);
			if (closeAfter) onclose();
		};

	// Open assets, plus the linked one even if it was closed since
	const assetOptions = $derived(
		assets.filter((a) => !lastVersionUpTo(a.versions, currentMonth())?.ended || a.id === item?.assetId)
	);
</script>

{#snippet details()}
<form
	method="post"
	action={item ? here('updateItem') : here('createItem')}
	use:enhance={submit(!item)}
	oninput={() => (touched = true)}
	class="fm"
>
	{#if item}<input type="hidden" name="id" value={item.id} />{/if}
	<input type="hidden" name="kind" value={kind} />
	<input type="hidden" name="reserve" value={reserve ? '1' : '0'} />

	<div>
		<label class="label" for="item-name">{t.common.name}</label>
		<input id="item-name" name="name" class="field" value={item?.name ?? ''} required autocomplete="off" placeholder={t.item.namePlaceholder} />
	</div>

	<div>
		<label class="label" for="item-category">{t.common.category}</label>
		<select id="item-category" name="categoryId" class="field" value={item?.categoryId ?? defaultCategory ?? categories[0]?.id}>
			{#each categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
		</select>
	</div>

	<div>
		<span class="label">{t.common.kind}</span>
		<Segmented label={t.common.kind} options={KINDS.map(({ value }) => ({ value, label: t.kind[value] }))} bind:value={kind} />
		{#if !item}<p class="hint">{t.item.kindHint[kind]}</p>{/if}
	</div>

	{#if kind === 'saving' && assetOptions.length}
		<div>
			<label class="label" for="item-asset">{t.item.asset}</label>
			<select id="item-asset" name="assetId" class="field" value={item?.assetId ?? ''}>
				<option value="">{t.item.noAsset}</option>
				{#each assetOptions as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
			</select>
			<p class="hint">
				{t.item.assetHint}
			</p>
		</div>
	{/if}

	{#if !item}
		<div>
			<AmountFields variant="item" idPrefix="new" notes oninterval={(i) => (newInterval = i)} />
		</div>
		<MonthField name="from" id="item-from" label={t.item.since} bind:value={from} />
	{/if}

	{#if showReserve}
		<div>
			<label class="ck">
				<input type="checkbox" bind:checked={reserve} />
				{t.item.reserve}
			</label>
			<p class="hint">
				{t.item.reserveHint}
			</p>
		</div>
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	{#if !busy && (!item || changed)}
		<div class="fa bar">
			<button class="btn btn-primary">{item ? t.common.save : t.item.create}</button>
			{#if !item}<button type="button" class="textbtn" onclick={onclose}>{t.common.cancel}</button>{/if}
		</div>
	{/if}
</form>
{/snippet}

{#snippet remove()}
	<form
		method="post"
		action="?/deleteItem"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'failure') return notify(failureText(t, result.data));
				if (result.type === 'success') clean();
				await update();
				onclose();
			}}
	>
		<input type="hidden" name="id" value={item?.id} />
		<button class="textbtn del">{t.item.remove}</button>
	</form>
{/snippet}

{#if item}
	<VersionEditor variant="item" ownerId={item.id} versions={item.versions} footer={remove} bind:busy bind:dirty={amountDirty}>
		<Topic level={3} title={t.common.details} answer={[categories.find((c) => c.id === item.categoryId)?.name, t.kind[item.kind].toLowerCase()].filter(Boolean).join(', ')}>{@render details()}</Topic>
	</VersionEditor>
{:else}
	{@render details()}
{/if}
