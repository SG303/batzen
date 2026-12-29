<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { here } from '#lib/action.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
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
				error = String(result.data?.error ?? 'Speichern fehlgeschlagen.');
				return;
			}
			error = '';
			clean();
			await update({ reset: false });
			notify(item ? 'Gespeichert' : 'Posten erfasst');
			if (closeAfter) onclose();
		};

	// Open assets, plus the linked one even if it was closed since
	const assetOptions = $derived(
		assets.filter((a) => !lastVersionUpTo(a.versions, currentMonth())?.ended || a.id === item?.assetId)
	);

	const kindHint: Record<ItemKind, string> = {
		fixed: 'Feste Beträge wie Miete, Abos oder Versicherungen.',
		variable: 'Schätzungen wie Lebensmittel oder Ausgang. Ein ungefährer Wert reicht.',
		saving: 'Geld, das du zur Seite legst: 3. Säule, ETF, Sparkonto.'
	};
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
		<label class="label" for="item-name">Name</label>
		<input id="item-name" name="name" class="field" value={item?.name ?? ''} required autocomplete="off" placeholder="z. B. Krankenkasse" />
	</div>

	<div>
		<label class="label" for="item-category">Kategorie</label>
		<select id="item-category" name="categoryId" class="field" value={item?.categoryId ?? defaultCategory ?? categories[0]?.id}>
			{#each categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
		</select>
	</div>

	<div>
		<span class="label">Art</span>
		<Segmented label="Art" options={KINDS} bind:value={kind} />
		{#if !item}<p class="hint">{kindHint[kind]}</p>{/if}
	</div>

	{#if kind === 'saving' && assetOptions.length}
		<div>
			<label class="label" for="item-asset">Fliesst in</label>
			<select id="item-asset" name="assetId" class="field" value={item?.assetId ?? ''}>
				<option value="">Keine Anlage</option>
				{#each assetOptions as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
			</select>
			<p class="hint">
				Der Check-in fragt dann, wie viel du eingezahlt hast, und zeigt, wie viel der Markt dazu beigetragen hat.
			</p>
		</div>
	{/if}

	{#if !item}
		<div>
			<AmountFields variant="item" idPrefix="new" notes oninterval={(i) => (newInterval = i)} />
		</div>
		<MonthField name="from" id="item-from" label="Seit wann" bind:value={from} />
	{/if}

	{#if showReserve}
		<div>
			<label class="ck">
				<input type="checkbox" bind:checked={reserve} />
				Monatlich zurücklegen
			</label>
			<p class="hint">
				Ausschalten, wenn du es anders bezahlst, zum Beispiel mit dem Bonus.
			</p>
		</div>
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	{#if !busy && (!item || changed)}
		<div class="fa bar">
			<button class="btn btn-primary">{item ? 'Speichern' : 'Posten erfassen'}</button>
			{#if !item}<button type="button" class="textbtn" onclick={onclose}>Abbrechen</button>{/if}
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
				if (result.type === 'success') clean();
				await update();
				onclose();
			}}
	>
		<input type="hidden" name="id" value={item?.id} />
		<button class="textbtn del">Posten löschen</button>
	</form>
{/snippet}

{#if item}
	<VersionEditor variant="item" ownerId={item.id} versions={item.versions} footer={remove} bind:busy bind:dirty={amountDirty}>
		<Topic level={3} title="Angaben" answer={[categories.find((c) => c.id === item.categoryId)?.name, KINDS.find((k) => k.value === item.kind)?.label.toLowerCase()].filter(Boolean).join(', ')}>{@render details()}</Topic>
	</VersionEditor>
{:else}
	{@render details()}
{/if}
