<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { here } from '#lib/action.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import {
		ASSET_TYPES,
		assetTypeInfo,
		currentMonth,
		linkedItems,
		versionAt,
		versionMonthly,
		type Asset,
		type AssetType,
		type Item
	} from '#lib/domain.ts';
	import { chf } from '#lib/money.ts';
	import { untrack } from 'svelte';
	import AmountFields from './AmountFields.svelte';
	import MonthField from './MonthField.svelte';
	import Topic from './Topic.svelte';
	import VersionEditor from './VersionEditor.svelte';

	/** Create an asset (asset = null) or edit an existing one. */
	let {
		asset,
		providers,
		items,
		onclose,
		dirty = $bindable(false)
	}: { asset: Asset | null; providers: string[]; items: Item[]; onclose: () => void; dirty?: boolean } = $props();

	let type = $state<AssetType>(untrack(() => asset?.type ?? 'account'));
	let from = $state(currentMonth());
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
			notify(asset ? 'Gespeichert' : 'Anlage erfasst');
			if (closeAfter) onclose();
		};

	/** Saving items paying into this asset, with their current monthly amount. */
	const feeds = $derived(
		asset
			? linkedItems(items, asset.id).map((item) => {
					const v = versionAt(item.versions, currentMonth());
					return { item, monthly: v ? versionMonthly(v).mine : 0 };
				})
			: []
	);

	const typeHint = $derived(
		assetTypeInfo(type).tied
			? 'Gebunden: zählt zum Vermögen, ist aber nicht frei verfügbar.'
			: type === 'account'
				? 'Zählt für den Notgroschen.'
				: 'Frei verfügbar, zählt aber nicht zum Notgroschen.'
	);
</script>

{#snippet details()}
<form
	method="post"
	action={asset ? here('updateAsset') : here('createAsset')}
	use:enhance={submit(!asset)}
	oninput={() => (touched = true)}
	class="fm"
>
	{#if asset}<input type="hidden" name="id" value={asset.id} />{/if}

	<div>
		<label class="label" for="asset-name">Name</label>
		<input id="asset-name" name="name" class="field" value={asset?.name ?? ''} required autocomplete="off" placeholder="z. B. Sparkonto" />
	</div>

	<div>
		<label class="label" for="asset-type">Art</label>
		<select id="asset-type" name="type" class="field" bind:value={type}>
			{#each ASSET_TYPES as t (t.value)}<option value={t.value}>{t.label}</option>{/each}
		</select>
		<p class="hint">{typeHint}</p>
	</div>

	<div>
		<label class="label" for="asset-provider">Wo liegt das Geld?</label>
		<input
			id="asset-provider"
			name="provider"
			class="field"
			list="asset-providers"
			value={asset?.provider ?? ''}
			autocomplete="off"
			placeholder="z. B. Kantonalbank, VIAC, Swissquote"
		/>
		<datalist id="asset-providers">
			{#each providers as p (p)}<option value={p}></option>{/each}
		</datalist>
	</div>

	<div>
		<label class="label" for="asset-note">Notiz zu den Positionen</label>
		<input id="asset-note" name="note" class="field" value={asset?.note ?? ''} maxlength="500" autocomplete="off" placeholder="z. B. Global ETF, Gold ETF" />
	</div>

	{#if !asset}
		<div>
			<AmountFields variant="asset" idPrefix="new-asset" />
		</div>
		<MonthField name="from" id="asset-from" label="Saldo per" bind:value={from} />
	{/if}

	{#if error}<p class="err" role="alert">{error}</p>{/if}

	{#if !busy && (!asset || touched)}
		<div class="fa bar">
			<button class="btn btn-primary">{asset ? 'Speichern' : 'Anlage erfassen'}</button>
			{#if !asset}<button type="button" class="textbtn" onclick={onclose}>Abbrechen</button>{/if}
		</div>
	{/if}
</form>
{/snippet}

{#snippet remove()}
	<form
		method="post"
		action="?/deleteAsset"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'success') clean();
				await update();
				onclose();
			}}
	>
		<input type="hidden" name="id" value={asset?.id} />
		<button class="textbtn del">Anlage löschen</button>
	</form>
{/snippet}

{#if asset}
	<VersionEditor variant="asset" ownerId={asset.id} versions={asset.versions} footer={remove} bind:busy bind:dirty={amountDirty}>
	{#if feeds.length}
		<p class="meta pb-6">
			Gespeist von
			{#each feeds as f, i (f.item.id)}{i > 0 ? (i === feeds.length - 1 ? ' und ' : ', ') : ''}{f.item.name}
				({f.monthly > 0 ? `${chf(f.monthly)} Franken im Monat` : 'zurzeit nichts'}){/each}.
			Beim Check-in bestätigst du, wie viel wirklich eingezahlt wurde.
		</p>
	{:else if asset.type !== 'account' && asset.type !== 'pension'}
		<p class="meta pb-6">
			Zahlst du regelmässig ein? Wähle beim Sparposten unter <a href="/posten" class="link">Posten</a> diese
			Anlage aus. Dann zeigt der Check-in, wie viel der Markt dazu beigetragen hat.
		</p>
	{/if}
		<Topic level={3} title="Angaben" answer={[assetTypeInfo(asset.type).label, asset.provider].filter(Boolean).join(', ')}>{@render details()}</Topic>
	</VersionEditor>
{:else}
	{@render details()}
{/if}
