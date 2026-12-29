<script lang="ts">
	import { chf, chfDelta, parseChf, toInput } from '#lib/money.ts';
	import { onMount, untrack } from 'svelte';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/**
	 * Asks how much was paid into an asset since the previous check-in. Prefilled with the budget
	 * estimate, which is often wrong for yearly or irregular payments.
	 */
	let {
		since,
		planned,
		change,
		amount,
		onconfirm
	}: {
		/** Month of the previous check-in */
		since: string;
		/** Contributions according to the budget */
		planned: number;
		/** Balance change since the previous check-in */
		change: number;
		/** Amount confirmed earlier in this check-in, if going back */
		amount?: number;
		onconfirm: (amount: number) => void;
	} = $props();

	let text = $state(untrack(() => toInput(amount ?? planned)));
	let input = $state<HTMLInputElement | null>(null);
	const paid = $derived(parseChf(text));

	onMount(() => input?.select());

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (paid !== null) onconfirm(paid);
	}
</script>

<p class="read soft mt-3">{t.checkIn.paidInQuestion(since)}</p>

<form class="mt-6 grid gap-4" onsubmit={submit}>
	<div>
		<label class="label" for="ci-paid">{t.checkIn.paidIn}</label>
		<input
			id="ci-paid"
			class="field num"
			inputmode="decimal"
			autocomplete="off"
			placeholder="0.00"
			required
			bind:this={input}
			bind:value={text}
		/>
		<p class="hint">
			{t.checkIn.paidInHint(chf(planned))}
		</p>
	</div>
	{#if paid !== null}
		<p class="num">
			{t.checkIn.marketBefore(chfDelta(change))} <span class="font-semibold">{chfDelta(change - paid)}</span>
		</p>
	{/if}
	<div class="fa bar">
		<button class="btn btn-primary" disabled={paid === null}>{t.checkIn.next}</button>
	</div>
</form>
