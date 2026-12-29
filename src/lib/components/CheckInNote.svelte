<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { guardUnsaved } from '#lib/unsaved.ts';
	import { monthLabel, type CheckIn } from '#lib/domain.ts';

	/** The general note of a check-in, editable in place. */
	let { checkIn, back }: { checkIn: CheckIn; back: string } = $props();

	let editing = $state(false);
	let dirty = $state(false);
	const completed = $derived(
		new Date(checkIn.completedAt).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' })
	);
	function stop() {
		editing = false;
		dirty = false;
	}
	guardUnsaved(() => dirty, stop);
</script>

<section class="mt-4" aria-labelledby="note-title">
	<h2 id="note-title">Stand beim Check-in {monthLabel(checkIn.asOf)}</h2>
	{#if editing}
		<form
			method="post"
			action="/check-in?/updateNote"
			class="mt-3 max-w-[40rem]"
			oninput={() => (dirty = true)}
			use:enhance={() =>
				async ({ result, update }) => {
					if (result.type !== 'failure') dirty = false;
					// The action belongs to /check-in; update() would go there after saving
					if (result.type === 'success') await invalidateAll();
					else await update({ reset: false });
					if (result.type !== 'failure') stop();
					if (result.type === 'success') notify('Gespeichert');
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
				<button type="button" class="textbtn" onclick={stop}>Abbrechen</button>
				<button formaction="/check-in?/delete" class="textbtn del ml-auto">Check-in löschen</button>
			</div>
		</form>
	{:else}
		<p class="read soft mt-1 whitespace-pre-line">{checkIn.note ?? 'Keine Notiz.'}</p>
		<p class="meta mt-1">Erfasst am {completed}</p>
		<button type="button" class="textbtn" onclick={() => (editing = true)}>Notiz bearbeiten</button>
	{/if}
</section>
