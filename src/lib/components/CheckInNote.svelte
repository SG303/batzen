<script lang="ts">
	import { enhance } from '$app/forms';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { monthLabel, type CheckIn } from '#lib/domain.ts';

	/** The general note of a check-in, editable in place. */
	let { checkIn, back }: { checkIn: CheckIn; back: string } = $props();

	let editing = $state(false);
	const completed = $derived(
		new Date(checkIn.completedAt).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' })
	);
</script>

<section class="sec border-b border-rule" aria-labelledby="note-title">
	<div class="flex items-center justify-between gap-4">
		<h2 id="note-title" class="font-semibold">Stand beim Check-in {monthLabel(checkIn.asOf)}</h2>
		{#if !editing}
			<button type="button" class="ib -my-2 -mr-2" aria-label="Notiz bearbeiten" onclick={() => (editing = true)}>
				<Pencil size={16} strokeWidth={1.75} />
			</button>
		{/if}
	</div>

	{#if editing}
		<form
			method="post"
			action="/check-in?/updateNote"
			class="mt-2"
			use:enhance={() =>
				async ({ update }) => {
					await update({ reset: false });
					editing = false;
				}}
		>
			<input type="hidden" name="id" value={checkIn.id} />
			<input type="hidden" name="back" value={back} />
			<label class="label" for="check-in-note">Notiz</label>
			<textarea
				id="check-in-note"
				name="note"
				rows="3"
				maxlength="2000"
				class="field"
				placeholder="Zum Beispiel: Franchise Krankenkasse auf 300 gesenkt."
				value={checkIn.note ?? ''}
			></textarea>
			<div class="fa mt-3">
				<button class="btn btn-primary">Speichern</button>
				<button type="button" class="btn" onclick={() => (editing = false)}>Abbrechen</button>
				<button
					formaction="/check-in?/delete"
					class="btn btn-danger"
					onclick={(e) => {
						if (!confirm('Check-in mit Snapshot und Notiz löschen? Die erfassten Beträge bleiben erhalten.')) e.preventDefault();
					}}
				>
					<Trash size={16} strokeWidth={1.75} />Check-in löschen
				</button>
			</div>
		</form>
	{:else}
		<p class="read mt-1 whitespace-pre-line {checkIn.note ? '' : 'soft'}">{checkIn.note ?? 'Keine Notiz.'}</p>
		<p class="meta mt-1">Erfasst am {completed}</p>
	{/if}
</section>
