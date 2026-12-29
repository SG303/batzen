<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { here } from '#lib/action.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
	import {
		currentMonth,
		dueLabel,
		intervalLabel,
		monthLabel,
		versionAt,
		type AssetVersion,
		type IncomeVersion,
		type ItemVersion
	} from '#lib/domain.ts';
	import { chfExact } from '#lib/money.ts';
	import AmountFields from './AmountFields.svelte';
	import MonthField from './MonthField.svelte';

	/**
	 * The amount history of a cost, income or asset balance. Every row applies from its month
	 * until the next row, so adding a row in the past fills in earlier years.
	 */
	let {
		variant,
		ownerId,
		versions,
		busy = $bindable(false),
		dirty = $bindable(false)
	}: {
		/** An amount is being entered */
		busy?: boolean;
		/** ... and something was typed or chosen */
		dirty?: boolean;
		variant: 'item' | 'income' | 'asset';
		ownerId: number;
		versions: (ItemVersion | IncomeVersion | AssetVersion)[];
	} = $props();

	type Mode = { kind: 'new' } | { kind: 'end' } | { kind: 'edit'; version: ItemVersion | IncomeVersion | AssetVersion };
	let mode = $state<Mode | null>(null);
	let from = $state(currentMonth());
	let error = $state('');

	$effect(() => {
		busy = mode !== null;
	});

	const sorted = $derived([...versions].sort((a, b) => b.from.localeCompare(a.from)));
	const active = $derived(versionAt(versions, currentMonth()));
	const saveAction = $derived(variant === 'income' ? here('saveIncomeVersion') : here('saveVersion'));
	const deleteAction = $derived(variant === 'income' ? here('deleteIncomeVersion') : here('deleteVersion'));
	const ownerField = $derived({ item: 'itemId', income: 'sourceId', asset: 'assetId' }[variant]);
	const endWord = $derived({ item: 'Kündigen', income: 'Beenden', asset: 'Auflösen' }[variant]);
	const endedWord = $derived({ item: 'gekündigt', income: 'beendet', asset: 'aufgelöst' }[variant]);
	const ended = $derived({ item: 'Gekündigt', income: 'Beendet', asset: 'Aufgelöst' }[variant]);
	const endFrom = $derived({ item: 'Gekündigt ab', income: 'Beendet ab', asset: 'Aufgelöst ab' }[variant]);

	function open(next: Mode | null) {
		mode = next;
		dirty = false;
		error = '';
		from = next?.kind === 'edit' ? next.version.from : currentMonth();
	}

	function describe(v: ItemVersion | IncomeVersion | AssetVersion): string {
		if (v.ended) return endedWord;
		if ('balance' in v) return chfExact(v.balance);
		let text = `${chfExact(v.amount)} ${intervalLabel(v.interval)}`;
		const due = 'dueMonth' in v ? dueLabel(v) : null;
		if (due) text += `, ${due}`;
		if ('share' in v && v.share < 100) text += `, dein Anteil ${v.share} %`;
		if ('thirteenth' in v && v.thirteenth) text += ', 13 Mal';
		return text;
	}

	const save: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				error = String(result.data?.error ?? 'Speichern fehlgeschlagen.');
				return;
			}
			const message = mode?.kind === 'end' ? ended : 'Gespeichert';
			open(null);
			await update({ reset: false });
			notify(message);
		};
	};

	/** Deleting another entry leaves an unfinished amount alone */
	const remove =
		(id: number): SubmitFunction =>
		() =>
		async ({ update }) => {
			if (mode?.kind === 'edit' && mode.version.id === id) open(null);
			await update({ reset: false });
		};
</script>

<div class="gh"><h3>Verlauf</h3><span class="c">{variant === 'asset' ? 'Saldo' : 'Betrag'} in CHF</span></div>

{#if mode}
	<form method="post" action={saveAction} use:enhance={save} oninput={() => (dirty = true)} class="fm border-b border-rule">
		<input type="hidden" name={ownerField} value={ownerId} />
		{#if mode.kind === 'edit'}<input type="hidden" name="versionId" value={mode.version.id} />{/if}
		{#if mode.kind === 'end' || (mode.kind === 'edit' && mode.version.ended)}
			<input type="hidden" name="ended" value="1" />
		{/if}

		<MonthField name="from" id="version-from" label={mode.kind === 'end' ? endFrom : 'Gilt ab'} bind:value={from} />

		{#if mode.kind === 'new' || (mode.kind === 'edit' && !mode.version.ended)}
			{@const base = mode.kind === 'edit' ? mode.version : (active ?? sorted[0])}
			{#key mode.kind === 'edit' ? mode.version.id : mode.kind}
				<div>
					<AmountFields
						{variant}
						idPrefix="version"
						amount={base && !base.ended ? ('balance' in base ? base.balance : base.amount) : 0}
						interval={base && 'interval' in base ? base.interval : undefined}
						share={base && 'share' in base ? base.share : 100}
						thirteenth={base && 'thirteenth' in base ? base.thirteenth : false}
						dueMonth={base && 'dueMonth' in base ? base.dueMonth : null}
						note={base && 'note' in base ? base.note : null}
						notes
					/>
				</div>
			{/key}
		{/if}

		{#if error}<p class="err" role="alert">{error}</p>{/if}

		<div class="fa bar">
			<button class="btn btn-primary">{mode.kind === 'end' ? endWord : 'Speichern'}</button>
			<button type="button" class="btn" onclick={() => open(null)}>Abbrechen</button>
		</div>
	</form>
{:else}
	<div class="fa px-(--gutter) pt-3">
		<button type="button" class="btn" onclick={() => open({ kind: 'new' })}>
			{variant === 'asset' ? 'Neuer Saldo' : 'Neuer Betrag'}
		</button>
		{#if active}
			<button type="button" class="btn" onclick={() => open({ kind: 'end' })}>{endWord}</button>
		{/if}
	</div>
{/if}

<ol class="mt-2">
	{#each sorted as v (v.id)}
		<li class="flex items-center gap-1 border-b border-rule py-1.5 pr-2 pl-(--gutter)">
			<div class="min-w-0 flex-1">
				<div class={v === active ? 'font-semibold' : ''}>
					ab {monthLabel(v.from)}{#if v === active}<span class="font-normal soft">, gilt heute</span>{/if}
				</div>
				<div class="meta">{describe(v)}</div>
				{#if 'note' in v && v.note}<div class="meta whitespace-pre-line text-ink!">{v.note}</div>{/if}
			</div>
			<button type="button" class="ib" aria-label="Eintrag ab {monthLabel(v.from)} bearbeiten" onclick={() => open({ kind: 'edit', version: v })}>
				<Pencil size={16} strokeWidth={1.75} />
			</button>
			<form method="post" action={deleteAction} use:enhance={remove(v.id)}>
				<input type="hidden" name="id" value={v.id} />
				<button
					class="ib hover:text-critical"
					aria-label="Eintrag ab {monthLabel(v.from)} löschen"
					disabled={versions.length === 1}
					title={versions.length === 1 ? 'Der letzte Eintrag kann nicht gelöscht werden' : undefined}
				>
					<Trash size={16} strokeWidth={1.75} />
				</button>
			</form>
		</li>
	{/each}
</ol>
<p class="meta px-(--gutter) py-3">
	Jeder Eintrag gilt ab seinem Monat bis zum nächsten. Ältere Einträge kannst du jederzeit nachtragen.
</p>
