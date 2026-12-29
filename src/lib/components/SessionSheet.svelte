<script lang="ts">
	import { messageText, useTexts } from '#lib/i18n/index.ts';
	import { guardRequests, later, logIn, lookAgain } from '#lib/requests.ts';
	import { sheet } from '#lib/session.svelte.ts';
	import { onMount, tick } from 'svelte';

	/** Asks to log in again over the open page, when a request found the login expired. */
	let { user }: { user: { id: number; username: string } } = $props();

	const t = useTexts();
	let dialog: HTMLDialogElement;
	let password = $state<HTMLInputElement | null>(null);
	let username = $state('');
	let error = $state('');
	let busy = $state(false);

	onMount(() => guardRequests(() => user));

	$effect(() => {
		if (sheet.open) {
			username = user.username;
			error = '';
			dialog.showModal();
			tick().then(() => password?.focus());
		} else if (dialog.open) {
			dialog.close();
			if (password) password.value = '';
		}
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		const problem = await logIn(new FormData(event.currentTarget as HTMLFormElement));
		busy = false;
		if (!problem) return;
		error = problem === 'unreachable' ? t.session.unreachable : messageText(t, problem);
		// A wrong password is retyped from scratch
		if (password) password.value = '';
		await tick();
		password?.focus();
	}
</script>

<svelte:window onfocus={lookAgain} />
<svelte:document onvisibilitychange={() => document.visibilityState === 'visible' && lookAgain()} />

<!-- Esc must not reach the page below, where it closes the open entry -->
<dialog
	bind:this={dialog}
	class="ask print:hidden"
	aria-labelledby="session-title"
	aria-describedby="session-text"
	oncancel={(e) => {
		e.preventDefault();
		if (!busy) later();
	}}
	onkeydown={(e) => e.stopPropagation()}
>
	<h2 id="session-title">{t.session.title}</h2>
	<p id="session-text" class="soft mt-2">
		{sheet.other ? t.session.other(sheet.other, user.username) : t.session.text}
	</p>
	<form class="fm mt-5" onsubmit={submit} data-session>
		<div>
			<label class="label" for="session-username">{t.login.username}</label>
			<input
				id="session-username"
				name="username"
				class="field"
				bind:value={username}
				autocomplete="username"
				autocapitalize="none"
				spellcheck="false"
				required
			/>
			{#if username.trim().toLowerCase() !== user.username}<p class="hint">{t.session.otherHint}</p>{/if}
		</div>
		<div>
			<label class="label" for="session-password">{t.login.password}</label>
			<input
				id="session-password"
				name="password"
				type="password"
				class="field"
				autocomplete="current-password"
				required
				bind:this={password}
			/>
		</div>
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<div class="fa">
			<button class="btn btn-primary" disabled={busy}>{t.login.submit}</button>
			<button type="button" class="textbtn" disabled={busy} onclick={later}>{t.session.later}</button>
		</div>
	</form>
</dialog>
