<script lang="ts">
	import { dueMonthsOfYear, INTERVALS, ITEM_NOTE_MAX, MONTH_NAMES, perYear, type Interval } from '#lib/domain.ts';
	import { chf, parseChf, toInput } from '#lib/money.ts';
	import { untrack } from 'svelte';

	/**
	 * Amount, interval and either the own share and due month (costs) or the 13th salary (income).
	 * For assets only the balance is asked; it is posted as `amount` like the other variants.
	 */
	let {
		variant,
		amount = 0,
		interval = 'monthly',
		share = 100,
		thirteenth = false,
		dueMonth = null,
		note = null,
		idPrefix,
		dueMonths = true,
		notes = false,
		oninterval
	}: {
		variant: 'item' | 'income' | 'asset';
		amount?: number;
		interval?: Interval;
		share?: number;
		thirteenth?: boolean;
		dueMonth?: number | null;
		note?: string | null;
		idPrefix: string;
		/** Ask for the due month of costs that are not monthly */
		dueMonths?: boolean;
		/** Ask for a note on costs, e.g. the provider */
		notes?: boolean;
		/** Called with the chosen interval, also initially */
		oninterval?: (interval: Interval) => void;
	} = $props();

	let amountText = $state(untrack(() => (amount ? toInput(amount) : '')));
	let intervalValue = $state<Interval>(untrack(() => interval));
	let shared = $state(untrack(() => share < 100));
	/** null while the field is empty */
	let shareValue = $state<number | null>(untrack(() => (share < 100 ? share : 50)));
	let thirteenthValue = $state(untrack(() => thirteenth));
	let noteText = $state(untrack(() => note ?? ''));
	let dueValue = $state(untrack(() => (dueMonth ? String(dueMonth) : '')));

	$effect(() => oninterval?.(intervalValue));

	/** All months the bill falls due, shown when there is more than one */
	const dueHint = $derived.by(() => {
		const months = dueMonthsOfYear({ interval: intervalValue, dueMonth: dueValue ? Number(dueValue) : null });
		if (months.length < 2) return null;
		const names = months.map((m) => MONTH_NAMES[m - 1]);
		return `Also im ${names.slice(0, -1).join(', ')} und ${names.at(-1)}.`;
	});

	const intervals = $derived(
		variant === 'income' ? INTERVALS.filter((i) => i.value === 'monthly' || i.value === 'yearly') : INTERVALS
	);

	const preview = $derived.by(() => {
		const a = parseChf(amountText);
		if (a === null) return null;
		const factor =
			variant === 'income' && intervalValue === 'monthly' && thirteenthValue ? 13 : perYear(intervalValue);
		const monthly = (a * factor) / 12;
		return variant === 'item' && shared ? (monthly * (shareValue ?? 0)) / 100 : monthly;
	});
</script>

<div class={variant === 'asset' ? '' : 'two amt'}>
	<div>
		<label class="label" for="{idPrefix}-amount">{variant === 'asset' ? 'Saldo in CHF' : 'Betrag in CHF'}</label>
		<input
			id="{idPrefix}-amount"
			name="amount"
			class="field num"
			inputmode="decimal"
			autocomplete="off"
			placeholder="0.00"
			bind:value={amountText}
			required
		/>
	</div>
	{#if variant !== 'asset'}
		<div>
			<label class="label" for="{idPrefix}-interval">Wie oft</label>
			<select id="{idPrefix}-interval" name="interval" class="field" bind:value={intervalValue}>
				{#each intervals as i (i.value)}<option value={i.value}>{i.label}</option>{/each}
			</select>
		</div>
	{/if}
</div>

{#if variant === 'item' && dueMonths && intervalValue !== 'monthly'}
	<div class="mt-4">
		<label class="label" for="{idPrefix}-due">Fällig im</label>
		<select id="{idPrefix}-due" name="dueMonth" class="field" bind:value={dueValue}>
			<option value="">Keine Angabe</option>
			{#each MONTH_NAMES as name, i (name)}<option value={String(i + 1)}>{name}</option>{/each}
		</select>
		<p class="hint">
			{dueValue ? (dueHint ?? 'Dann erscheint die Rechnung im Kalender in der Übersicht.') : 'Freiwillig. Mit dem Monat erscheint die Rechnung im Kalender in der Übersicht.'}
		</p>
	</div>
{/if}

{#if variant === 'asset'}
	<!-- Only the balance -->
{:else if variant === 'item'}
	<div class="mt-4">
		<label class="ck">
			<input type="checkbox" bind:checked={shared} />
			Geteilte Kosten
		</label>
		{#if shared}
			<div class="mt-1">
				<label class="label" for="{idPrefix}-share">Dein Anteil in %</label>
				<input
					id="{idPrefix}-share"
					name="share"
					type="number"
					min="0"
					max="100"
					step="1"
					inputmode="numeric"
					autocomplete="off"
					class="field"
					bind:value={shareValue}
					required
				/>
			</div>
		{:else}
			<input type="hidden" name="share" value="100" />
		{/if}
	</div>
{:else if intervalValue === 'monthly'}
	<label class="ck">
		<input type="checkbox" name="thirteenth" bind:checked={thirteenthValue} />
		Mit 13. Monatslohn
	</label>
{/if}

{#if variant === 'item' && notes}
	<div class="mt-4">
		<label class="label" for="{idPrefix}-note">Notiz</label>
		<textarea
			id="{idPrefix}-note"
			name="note"
			class="field"
			rows="2"
			maxlength={ITEM_NOTE_MAX}
			placeholder="Anbieter, Vertragsnummer, enthaltene Leistungen …"
			bind:value={noteText}
		></textarea>
		<p class="hint">Freiwillig. Gilt ab dem gewählten Monat, ein späterer Eintrag kann sie ersetzen.</p>
	</div>
{/if}

{#if variant !== 'asset' && preview !== null}
	<p class="hint mt-3!">
		Entspricht {chf(preview)} Franken im Monat{variant === 'item' && shared ? ' für dich' : ''}.
	</p>
{/if}
