<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import Undo from '@lucide/svelte/icons/undo-2';
	import X from '@lucide/svelte/icons/x';
	import { chrome } from '#lib/chrome.svelte.ts';
	import { messages, notify } from '#lib/messages.svelte.ts';

	/**
	 * Messages above the tab bar: "Gespeichert" for a few seconds, and after a deletion the offer to
	 * take it back. That one has no time limit; it stays until it is used, closed or the page changes.
	 */
	let { undo }: { undo: { token: string; label: string } | null } = $props();

	const SHOWN_FOR = 5000;

	/** Token of an offer that was used or closed; the layout data still has it until the next load */
	let closed = $state('');
	const offer = $derived(undo && undo.token !== closed ? undo : null);
	let button = $state<HTMLButtonElement | null>(null);
	let shownOn = '';

	$effect(() => {
		if (!messages.count) return;
		const timer = setTimeout(() => (messages.text = ''), SHOWN_FOR);
		return () => clearTimeout(timer);
	});

	// The deleted entry had the focus: hand it to the offer instead of losing it
	$effect(() => {
		if (!offer) return;
		messages.text = '';
		shownOn = untrack(() => page.url.pathname);
		const timer = setTimeout(() => {
			if (!document.activeElement || document.activeElement === document.body) button?.focus({ preventScroll: true });
		}, 100);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		// The running check-in has its buttons where the message would be
		if (page.url.pathname !== shownOn || chrome.focus) untrack(() => offer && drop(offer.token));
	});

	const post = (fields: Record<string, string>) =>
		fetch('/rueckgaengig', { method: 'POST', body: new URLSearchParams(fields) });

	/** The buttons disappear once used: continue from the start of the page instead of nowhere */
	const leave = () => document.getElementById('inhalt')?.focus({ preventScroll: true });

	function drop(token: string) {
		closed = token;
		post({ token, drop: '1' }).catch(() => {
			// Only tidies up; the server forgets the offer by itself
		});
	}

	async function takeBack(token: string) {
		closed = token;
		leave();
		let result = 'failed';
		try {
			const response = await post({ token });
			result = (await response.json()).result;
		} catch {
			// Offline or signed out: reported below
		}
		await invalidateAll();
		await tick();
		notify(
			{
				restored: 'Wiederhergestellt',
				conflict: 'Nicht wiederhergestellt: Dazu hat sich inzwischen etwas geändert.',
				gone: 'Nicht wiederhergestellt: Das geht nur kurz nach dem Löschen.'
			}[result] ?? 'Nicht wiederhergestellt. Versuche es mit einer Sicherung.'
		);
	}
</script>

<div class="msgs print:hidden">
	<div role="status">
		{#if messages.text}<span class="block">{messages.text}</span>{/if}
		{#if offer}<span class="block" id="undo-label">{offer.label}</span>{/if}
	</div>
	{#if offer}
		<div class="ml-auto flex items-center gap-1">
			<button type="button" class="btn" aria-describedby="undo-label" bind:this={button} onclick={() => takeBack(offer.token)}>
				<Undo size={16} strokeWidth={1.75} />Rückgängig
			</button>
			<button type="button" class="ib" aria-label="Meldung schliessen" onclick={() => { drop(offer.token); leave(); }}>
				<X size={18} strokeWidth={1.75} />
			</button>
		</div>
	{/if}
</div>
