<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { enhance } from '#lib/enhance.ts';
	import { invalidateAll } from '$app/navigation';
	import { guardUnsaved } from '#lib/unsaved.ts';
	import { type CheckIn } from '#lib/domain.ts';
	import { failureText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	/** The general note of a check-in, editable in place. */
	let { checkIn, back }: { checkIn: CheckIn; back: string } = $props();

	let editing = $state(false);
	let dirty = $state(false);
	const completed = $derived(
		t.date(new Date(checkIn.completedAt))
	);
	function stop() {
		editing = false;
		dirty = false;
	}
	guardUnsaved(() => dirty, stop);
</script>

<section class="mt-4" aria-labelledby="note-title">
	<h2 id="note-title">{t.overview.stateAt(checkIn.asOf)}</h2>
	{#if editing}
		<form
			method="post"
			action="/check-in?/updateNote"
			class="mt-3 max-w-[40rem]"
			oninput={() => (dirty = true)}
			use:enhance={() =>
				async ({ result, update }) => {
					// Stay here with the text; update() would go to /check-in, where the action belongs
					if (result.type === 'failure') return notify(failureText(t, result.data));
					dirty = false;
					if (result.type === 'success') await invalidateAll();
					else await update({ reset: false });
					stop();
					if (result.type === 'success') notify(t.common.saved);
				}}
		>
			<input type="hidden" name="id" value={checkIn.id} />
			<input type="hidden" name="back" value={back} />
			<label class="label" for="check-in-note">{t.common.note}</label>
			<textarea
				id="check-in-note"
				name="note"
				rows="3"
				maxlength="2000"
				class="field"
				placeholder={t.checkIn.editNotePlaceholder}
				value={checkIn.note ?? ''}
			></textarea>
			<div class="fa mt-3">
				<button class="btn btn-primary">{t.common.save}</button>
				<button type="button" class="textbtn" onclick={stop}>{t.common.cancel}</button>
				<button formaction="/check-in?/delete" class="textbtn del ml-auto">{t.checkIn.remove}</button>
			</div>
		</form>
	{:else}
		<p class="read soft mt-1 whitespace-pre-line">{checkIn.note ?? t.checkIn.noNote}</p>
		<p class="meta mt-1">{t.checkIn.recordedOn(completed)}</p>
		<button type="button" class="textbtn" onclick={() => (editing = true)}>{t.checkIn.editNote}</button>
	{/if}
</section>
