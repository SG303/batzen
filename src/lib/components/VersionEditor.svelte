<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { here } from '#lib/action.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { tick, type Snippet } from 'svelte';
	import {
		currentMonth,
		dueLabel,
		incomeMonthly,
		versionMonthly,
		intervalLabel,
		monthLabel,
		versionAt,
		type AssetVersion,
		type IncomeVersion,
		type ItemVersion
	} from '#lib/domain.ts';
	import { chf, chfExact } from '#lib/money.ts';
	import AmountFields from './AmountFields.svelte';
	import MonthField from './MonthField.svelte';
	import Topic from './Topic.svelte';

	/**
	 * The amount history of a cost, income or asset balance. Every row applies from its month
	 * until the next row, so adding a row in the past fills in earlier years.
	 */
	let {
		variant,
		ownerId,
		versions,
		children,
		footer,
		busy = $bindable(false),
		dirty = $bindable(false)
	}: {
		/** Shown between the amount that applies today and the history */
		children?: Snippet;
		/** Beside the button that ends it */
		footer?: Snippet;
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
	let top: HTMLElement;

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
		// The form replaces the amount at the top, the button that opened it may be far below
		if (next) {
			tick().then(() => {
				top.scrollIntoView({ block: 'nearest' });
				top.querySelector<HTMLElement>('select, input:not([type=hidden])')?.focus();
			});
		}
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

	/** What it means per month for me; the balance for an asset */
	const figure = $derived.by(() => {
		if (!active || active.ended) return null;
		if ('balance' in active) return chf(active.balance);
		return chf('thirteenth' in active ? incomeMonthly(active) : versionMonthly(active).mine);
	});
</script>

<section bind:this={top}>
	{#if mode}
		<form method="post" action={saveAction} use:enhance={save} oninput={() => (dirty = true)} class="fm">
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
				<button type="button" class="textbtn" onclick={() => open(null)}>Abbrechen</button>
				{#if mode.kind === 'edit' && versions.length > 1}
					<button class="textbtn del ml-auto" form="delete-version">Eintrag löschen</button>
				{/if}
			</div>
		</form>
		{#if mode.kind === 'edit'}
			<form method="post" id="delete-version" action={deleteAction} use:enhance={remove(mode.version.id)}>
				<input type="hidden" name="id" value={mode.version.id} />
			</form>
		{/if}
	{:else}
		{#if figure !== null && active}
			<p class="mid">{figure}</p>
			<p class="soft mt-1">
				{variant === 'asset' ? `Saldo von ${monthLabel(active.from)}` : 'share' in active && active.share < 100 ? 'für dich im Monat' : 'im Monat'}
			</p>
			{#if variant !== 'asset'}<p class="mt-3">{describe(active)}</p>{/if}
			{#if 'note' in active && active.note}<p class="soft mt-1 whitespace-pre-line">{active.note}</p>{/if}
		{:else}
			<p class="soft">Heute gilt {variant === 'asset' ? 'kein Saldo' : 'kein Betrag'}.</p>
		{/if}
		<button type="button" class="btn mt-4" onclick={() => open({ kind: 'new' })}>{variant === 'asset' ? 'Neuer Saldo' : 'Neuer Betrag'}</button>
	{/if}
</section>

<div class="mt-6">
	{@render children?.()}
	<Topic level={3} title="Verlauf" answer={versions.length === 1 ? '1 Eintrag' : `${versions.length} Einträge`}>
		{#each sorted as v (v.id)}
			<button type="button" class="line" aria-label="Eintrag ab {monthLabel(v.from)} bearbeiten" onclick={() => open({ kind: 'edit', version: v })}>
				<span class="k">
					ab {monthLabel(v.from)}<small>{describe(v)}</small>
					{#if 'note' in v && v.note}<small class="whitespace-pre-line">{v.note}</small>{/if}
				</span>
			</button>
		{/each}
		<p class="meta mt-2">Jeder Eintrag gilt ab seinem Monat bis zum nächsten. Ältere kannst du nachtragen.</p>
	</Topic>
</div>

<div class="fa mt-3">
	{#if active && !mode}<button type="button" class="textbtn" onclick={() => open({ kind: 'end' })}>{endWord}</button>{/if}
	{@render footer?.()}
</div>
