<script lang="ts">
	import { enhance } from '#lib/enhance.ts';
	import AuthShell from '#lib/components/AuthShell.svelte';
	import type { PageProps } from './$types';
	import { messageText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { form }: PageProps = $props();
	let pending = $state(false);
</script>

<svelte:head><title>{t.login.title} · Batzen</title></svelte:head>

<AuthShell title={t.login.title} intro={t.login.intro}>
	<form
		method="post"
		class="space-y-5"
		use:enhance={() => {
			pending = true;
			return async ({ result, update }) => {
				await update();
				pending = false;
				if (result.type === 'failure') {
					// A wrong password is retyped from scratch.
					const field = document.getElementById('password') as HTMLInputElement;
					field.value = '';
					field.focus();
				}
			};
		}}
	>
		<div>
			<label class="label" for="username">{t.login.username}</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				id="username"
				name="username"
				class="field"
				value={form?.username ?? ''}
				autocomplete="username"
				autocapitalize="none"
				spellcheck="false"
				required
				autofocus={!form?.username}
			/>
		</div>
		<div>
			<label class="label" for="password">{t.login.password}</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				id="password"
				name="password"
				type="password"
				class="field"
				autocomplete="current-password"
				required
				autofocus={!!form?.username}
			/>
		</div>

		{#if form?.error}
			<p class="err" role="alert">{messageText(t, form.error)}</p>
		{/if}

		<button class="btn btn-primary w-full" disabled={pending}>{t.login.submit}</button>
	</form>
</AuthShell>
