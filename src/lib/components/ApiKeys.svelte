<script lang="ts">
	import { copyText } from '#lib/clipboard.ts';
	import { enhance } from '#lib/enhance.ts';
	import { messageText, useTexts, type Message } from '#lib/i18n/index.ts';
	import { notify } from '#lib/messages.svelte.ts';
	import type { ApiKey } from '#lib/server/api-keys.ts';
	import { tick } from 'svelte';
	import More from './More.svelte';

	/** The keys of other programs: list, create, revoke. A new key is shown only until it is closed. */
	let {
		keys,
		username,
		created,
		error
	}: { keys: ApiKey[]; username: string; created: { name: string; key: string } | null; error: Message | null } = $props();

	const t = useTexts();
	let selected = $state<number | null>(null);
	/** The key that was closed; the page still has it until the next answer */
	let closed = $state('');
	const shown = $derived(created && created.key !== closed ? created : null);
	let copy = $state<HTMLButtonElement | null>(null);

	$effect(() => {
		if (shown) tick().then(() => copy?.focus());
	});

	const used = (key: ApiKey) => (key.lastUsedAt ? t.keys.used(t.date(new Date(key.lastUsedAt)), t.time(new Date(key.lastUsedAt))) : t.keys.unused);
</script>

{#if shown}
	<div class="fm">
		<div>
			<h3 class="text-[length:inherit] font-semibold">{t.keys.createdTitle(shown.name)}</h3>
			<p class="read soft mt-1">{t.keys.createdHint}</p>
		</div>
		<p class="field flex! h-auto! items-center py-2.5! font-medium select-all [overflow-wrap:anywhere]" data-key>{shown.key}</p>
		<div class="fa">
			<button
				type="button"
				class="btn btn-primary"
				bind:this={copy}
				onclick={async () => notify((await copyText(shown.key)) ? t.keys.copied : t.keys.copyFailed)}>{t.keys.copy}</button
			>
			<button type="button" class="textbtn" onclick={() => (closed = shown.key)}>{t.keys.done}</button>
		</div>
	</div>
{:else}
	<p class="meta mb-3">{t.keys.intro}</p>
	{#each keys as key (key.id)}
		{@const open = selected === key.id}
		<button type="button" class="line" aria-expanded={open} onclick={() => (selected = open ? null : key.id)}>
			<span class="k">{key.name}<small>{used(key)}</small></span>
		</button>
		{#if open}
			<form
				method="post"
				action="?/revokeKey"
				class="mb-4"
				use:enhance={() =>
					async ({ result, update }) => {
						await update();
						if (result.type === 'success') notify(t.keys.revoked(key.name));
					}}
			>
				<p class="meta">{t.keys.details(t.date(new Date(key.createdAt)), key.username === username ? null : key.username, key.name)}</p>
				<input type="hidden" name="id" value={key.id} />
				<button class="textbtn del">{t.keys.revoke}</button>
			</form>
		{/if}
	{/each}
	<div class="mt-3">
		<More label={t.keys.new} open={!!error}>
			<form method="post" action="?/createKey" use:enhance class="fm mt-3 max-w-sm">
				<div>
					<label class="label" for="key-name">{t.keys.name}</label>
					<input id="key-name" name="name" class="field" required maxlength="60" autocomplete="off" placeholder={t.keys.namePlaceholder} aria-describedby="key-sees" />
				</div>
				<div id="key-sees">
					<p class="hint">{t.keys.sees}</p>
					<p class="hint">{t.keys.never}</p>
				</div>
				{#if error}<p class="err" role="alert">{messageText(t, error)}</p>{/if}
				<div class="fa"><button class="btn btn-primary">{t.keys.create}</button></div>
			</form>
		</More>
	</div>
{/if}
