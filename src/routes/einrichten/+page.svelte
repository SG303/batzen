<script lang="ts">
	import { enhance } from '#lib/enhance.ts';
	import AuthShell from '#lib/components/AuthShell.svelte';
	import type { PageProps } from './$types';
	import { messageText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { form }: PageProps = $props();
	let pending = $state(false);
</script>

<svelte:head><title>{t.setup.title} · Batzen</title></svelte:head>

<AuthShell
	title={t.setup.title}
	intro={t.setup.intro}
>
	<form
		method="post"
		class="space-y-5"
		use:enhance={() => {
			pending = true;
			return async ({ update }) => {
				await update();
				pending = false;
			};
		}}
	>
		<div>
			<label class="label" for="code">{t.setup.code}</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				id="code"
				name="code"
				class="field"
				autocomplete="off"
				autocapitalize="characters"
				spellcheck="false"
				placeholder={t.setup.codePlaceholder}
				aria-describedby="code-hint"
				required
				autofocus
			/>
			<p id="code-hint" class="hint">{t.setup.codeHint}</p>
		</div>
		<div>
			<label class="label" for="username">{t.login.username}</label>
			<input
				id="username"
				name="username"
				class="field"
				value={form?.username ?? ''}
				autocomplete="username"
				autocapitalize="none"
				spellcheck="false"
				required
			/>
		</div>
		<div>
			<label class="label" for="password">{t.login.password}</label>
			<input
				id="password"
				name="password"
				type="password"
				class="field"
				autocomplete="new-password"
				minlength="10"
				aria-describedby="password-hint"
				required
			/>
			<p id="password-hint" class="hint">{t.setup.passwordHint}</p>
		</div>
		<div>
			<label class="label" for="repeat">{t.setup.repeat}</label>
			<input id="repeat" name="repeat" type="password" class="field" autocomplete="new-password" required />
		</div>

		{#if form?.error}
			<p class="err" role="alert">{messageText(t, form.error)}</p>
		{/if}

		<button class="btn btn-primary w-full" disabled={pending}>{t.setup.submit}</button>
	</form>
</AuthShell>
