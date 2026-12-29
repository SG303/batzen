<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { untrack } from 'svelte';
	import { enhance } from '#lib/enhance.ts';
	import ArrowUp from '@lucide/svelte/icons/chevron-up';
	import ArrowDown from '@lucide/svelte/icons/chevron-down';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Topic from '#lib/components/Topic.svelte';
	import ApiKeys from '#lib/components/ApiKeys.svelte';
	import Head from '#lib/components/Head.svelte';
	import LanguageChoice from '#lib/components/LanguageChoice.svelte';
	import ThemeChoice from '#lib/components/ThemeChoice.svelte';
	import { ensureLogin } from '#lib/requests.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import { catColor, PALETTE_SIZE } from '#lib/categories.ts';
	import type { PageProps } from './$types';
	import { failureText, messageText, useTexts, type Message } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { data, form }: PageProps = $props();

	const categories = $derived(data.data.categories);
	const itemCount = (id: number) => data.data.items.filter((i) => i.categoryId === id).length;

	let newColor = $state(1);
	let confirmReset = $state('');
	let restoreFile = $state<File | null>(null);
	/** User whose deletion is being confirmed with the own password; stays open after a wrong one. */
	let deleting = $state<number | null>(null);
	/** User whose deletion failed with the last post */
	const failedDelete = $derived(form && 'deleting' in form ? Number(form.deleting) : null);
	$effect(() => {
		if (failedDelete) deleting = failedDelete;
	});

	// The login was put off: the forms here have no common place for it
	$effect(() => {
		const failed = form && 'error' in form ? (form as { error: Message }) : null;
		// notify() counts, which must not run this again
		if (failed) untrack(() => notify(failureText(t, failed)));
	});

	/** Focuses the password field of the delete confirmation once it is shown. */
	const autofocus = (node: HTMLInputElement) => node.focus();

	const date = (iso: string) => t.date(new Date(iso));
	const time = (iso: string) => t.time(new Date(iso));

	/** Without a login the browser would show the login page instead of downloading */
	async function exportFile(e: MouseEvent) {
		if (e.ctrlKey || e.metaKey || e.shiftKey) return;
		e.preventDefault();
		if (await ensureLogin()) location.assign('/export');
	}

	const backup = $derived(data.backup);
	/** A nightly backup older than two days means something stopped working. */
	const backupStale = $derived(
		backup.latest !== null && Date.now() - new Date(backup.latest.at).getTime() > 2 * 24 * 60 * 60 * 1000
	);

	const backupProblem = $derived(!!(form?.backupError ?? backup.error) || backupStale);
	const backupAnswer = $derived(
		backupProblem ? t.settings.backupCheck : backup.latest ? t.settings.backupOn(date(backup.latest.at)) : backup.enabled ? t.settings.backupNone : ''
	);
</script>

<svelte:head><title>{t.settings.title} · Batzen</title></svelte:head>

<div class="spl"><div class="mainp"><div class="page">
<Head title={t.settings.title} privacy={false} />
<div class="mt-6 md:mt-10">
<Topic group="settings" title={t.theme.label} answer={t.settings.themeAnswer[theme.value]}>
	<div>
		<p class="meta mb-4">{t.settings.themeHint}</p>
		<ThemeChoice />
	</div>
</Topic>

<Topic group="settings" title={t.language.label} answer={t.language.name}>
	<LanguageChoice />
</Topic>

<Topic group="settings" title={t.settings.categories} answer={String(categories.length)}>
	<div>
		<p class="meta mb-4">{t.settings.categoriesHint}</p>
		{#if form?.category}
			<p class="mb-4 err" role="alert">{messageText(t, form.category)}</p>
		{/if}
		<ul class="">
			{#each categories as c, i (c.id)}
				<li class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center py-1 max-sm:[&>form:first-child]:col-span-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
					<form method="post" action="?/saveCategory" use:enhance={() => async ({ result, update }) => { await update({ reset: false }); if (result.type === 'success') notify(t.common.saved); }} class="flex min-w-0 items-center">
						<input type="hidden" name="id" value={c.id} />
						<details class="relative">
							<summary class="ib -ml-3" aria-label={t.settings.chooseColor}>
								<span class="swatch" style="background: {catColor(c.color)}"></span>
							</summary>
							<div class="absolute top-full left-0 z-10 mt-1 grid w-max grid-cols-4 gap-1 rounded-(--radius-m) bg-surface p-2 shadow-(--shadow)">
								{#each Array.from({ length: PALETTE_SIZE }, (_, k) => k + 1) as slot (slot)}
									<button name="color" value={slot} class="ib {slot === c.color ? 'bg-sunken' : ''}" aria-label={t.settings.colorNumber(slot)}>
										<span class="swatch" style="background: {catColor(slot)}"></span>
									</button>
								{/each}
							</div>
						</details>
						<input type="hidden" name="color" value={c.color} />
						<input
							name="name"
							value={c.name}
							class="min-h-[2.75rem] min-w-0 flex-1 rounded-(--radius-s) bg-transparent px-0 font-medium sm:px-1 text-ellipsis max-sm:tracking-[-0.07em] hover:bg-sunken focus:outline-2 focus:outline-accent"
							aria-label={t.settings.categoryName}
							data-autosave
							onchange={(e) => e.currentTarget.form?.requestSubmit()}
						/>
					</form>
					<span class="meta mr-2 pl-9 sm:pl-0">{t.settings.itemCount(itemCount(c.id))}</span>
					<form method="post" action="?/moveCategory" data-repeat use:enhance class="flex">
						<input type="hidden" name="id" value={c.id} />
						<button name="direction" value="up" class="ib" disabled={i === 0} aria-label={t.settings.up}><ArrowUp size={18} strokeWidth={1.75} /></button>
						<button name="direction" value="down" class="ib" disabled={i === categories.length - 1} aria-label={t.settings.down}><ArrowDown size={18} strokeWidth={1.75} /></button>
					</form>
					<form method="post" action="?/deleteCategory" use:enhance>
						<input type="hidden" name="id" value={c.id} />
						<button class="ib hover:text-critical" aria-label={t.settings.removeCategory}><Trash size={18} strokeWidth={1.75} /></button>
					</form>
				</li>
			{/each}
		</ul>
		<form method="post" action="?/saveCategory" use:enhance class="mt-4 flex flex-wrap items-center gap-3">
			<input type="hidden" name="color" value={newColor} />
			<div class="flex basis-full flex-wrap" role="radiogroup" aria-label={t.settings.color}>
				{#each Array.from({ length: PALETTE_SIZE }, (_, k) => k + 1) as slot (slot)}
					<button type="button" role="radio" aria-checked={newColor === slot} aria-label={t.settings.colorNumber(slot)} onclick={() => (newColor = slot)} class="grid size-11 place-items-center rounded-(--radius-s) border {newColor === slot ? 'border-ink bg-sunken' : 'border-transparent'} ">
						<span class="swatch" style="background: {catColor(slot)}"></span>
					</button>
				{/each}
			</div>
			<input name="name" placeholder={t.settings.newCategory} class="field max-w-72 flex-1 basis-52" required />
			<button class="btn">{t.common.add}</button>
		</form>
	</div>
</Topic>

<Topic group="settings" title={t.settings.data} answer={backupAnswer} alert={backupProblem}>
	<div class="space-y-8">
		<p class="meta">{t.settings.dataIntro}</p>
		<div>
			{#if backup.enabled}
				<p class="read soft">
					{t.settings.backupRule(backup.hour, backup.keep)}
				</p>
				<p class="mt-2" role="status">
					{#if backup.latest}
						{t.settings.backupLatest(date(backup.latest.at), time(backup.latest.at), backup.count)}
					{:else}
						{t.settings.backupMissing}
					{/if}
				</p>
				{#if form?.backupError ?? backup.error}
					<p class="mt-2 err" role="alert">
						{t.settings.backupFailed(form?.backupError ?? backup.error ?? '')}
					</p>
				{:else if backupStale}
					<p class="mt-2 err" role="alert">
						{t.settings.backupStale}
					</p>
				{/if}
				<form method="post" action="?/backup" use:enhance class="mt-3">
					<button class="btn">{t.settings.backupNow}</button>
				</form>
				{#if form?.backupDone}<p class="mt-2 text-good">{messageText(t, form.backupDone)}</p>{/if}
			{:else}
				<p class="read soft">
					{t.settings.backupOff}
				</p>
			{/if}
		</div>
		<div>
			<a href="/export" class="btn" data-sveltekit-reload onclick={exportFile}>{t.settings.export}</a>
		</div>
		<div>
			<p class="read soft">
				{t.settings.restoreIntro}
			</p>
			<form
				method="post"
				action="?/restore"
				enctype="multipart/form-data"
				use:enhance={({ formElement }) => async ({ update }) => {
					await update();
					// The form is reset after a successful restore but keeps the file after an error
					restoreFile = (formElement.elements.namedItem('file') as HTMLInputElement).files?.[0] ?? null;
				}}
				class="mt-3 flex flex-wrap items-center gap-3"
			>
				<label class="btn min-w-0 max-w-full cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
										<span class="truncate">{restoreFile?.name ?? t.settings.chooseFile}</span>
					<input
						type="file"
						name="file"
						accept=".json,application/json"
						class="sr-only"
						required
						onchange={(e) => (restoreFile = e.currentTarget.files?.[0] ?? null)}
					/>
				</label>
				<button
					class="btn"
					disabled={!restoreFile}
					onclick={(e) => { if (!confirm(t.settings.restoreConfirm(restoreFile?.name))) e.preventDefault(); }}
				>{t.settings.restore}</button>
			</form>
			{#if form?.restore}<p class="mt-2 err" role="alert">{messageText(t, form.restore)}</p>{/if}
			{#if form?.restoreDone}<p class="mt-2 text-good" role="status">{messageText(t, form.restoreDone)}</p>{/if}
		</div>
		<div>
			<p class="read soft">
				{t.settings.sampleIntro}
			</p>
			<form method="post" action="?/sample" use:enhance class="mt-3">
				<button class="btn" onclick={(e) => { if (!confirm(t.settings.sampleConfirm)) e.preventDefault(); }}>{t.settings.sample}</button>
			</form>
		</div>
		<form method="post" action="?/reset" use:enhance>
			<label class="label" for="confirm">{t.settings.resetLabel}</label>
			<div class="flex flex-wrap gap-3">
				<input id="confirm" name="confirm" bind:value={confirmReset} class="field sm:max-w-56" autocomplete="off" />
				<button class="textbtn del" disabled={confirmReset !== t.settings.confirmWord}>{t.settings.reset}</button>
			</div>
			{#if form?.reset}<p class="mt-2 err">{messageText(t, form.reset)}</p>{/if}
		</form>
	</div>
</Topic>

<Topic group="settings" title={t.settings.account} answer={data.user.username}>
	<div class="space-y-8">
		<div>
			<p>{t.settings.loggedInAs(data.user.username)}</p>
			<p class="meta mt-1">{t.settings.stayHint(data.sessionDays)}</p>
			{#if data.otherDevices > 0}
				<form method="post" action="?/signOutOthers" use:enhance={() => async ({ result, update }) => { await update(); if (result.type === 'success') notify(t.settings.othersSignedOut); }}>
					<button class="textbtn mt-1">{t.settings.signOutOthers(data.otherDevices)}</button>
				</form>
			{/if}
		</div>
		<form method="post" action="?/changePassword" use:enhance class="max-w-sm space-y-4">
			<div>
				<label class="label" for="current">{t.settings.currentPassword}</label>
				<input id="current" name="current" type="password" class="field" autocomplete="current-password" required />
			</div>
			<div>
				<label class="label" for="password">{t.settings.newPassword}</label>
				<input id="password" name="password" type="password" class="field" autocomplete="new-password" minlength="10" aria-describedby="password-hint" required />
				<p id="password-hint" class="hint">{t.settings.newPasswordHint}</p>
			</div>
			<div>
				<label class="label" for="repeat">{t.settings.repeatPassword}</label>
				<input id="repeat" name="repeat" type="password" class="field" autocomplete="new-password" required />
			</div>
			{#if form?.account}<p class="err" role="alert">{messageText(t, form.account)}</p>{/if}
			{#if form?.accountDone}<p class="text-good" role="status">{messageText(t, form.accountDone)}</p>{/if}
			<button class="btn">{t.settings.changePassword}</button>
		</form>
	</div>
</Topic>

<Topic group="settings" title={t.keys.title} answer={String(data.keys.length)}>
	<ApiKeys keys={data.keys} username={data.user.username} created={form?.keyCreated ?? null} error={form?.keys ?? null} />
</Topic>

<Topic group="settings" title={t.settings.users} answer={String(data.users.length)}>
	<div>
		<p class="meta mb-4">{t.settings.usersIntro}</p>
		{#if form?.users && !failedDelete}<p class="mb-4 err" role="alert">{messageText(t, form.users)}</p>{/if}
		{#if form?.usersDone}<p class="mb-4 text-good" role="status">{messageText(t, form.usersDone)}</p>{/if}
		<ul class="">
			{#each data.users as u (u.id)}
				{@const self = u.id === data.user.id}
				<li class="flex min-h-[2.75rem] flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5">
					<span class="font-medium">{u.username}</span>
					{#if self}<span class="meta">{t.settings.you}</span>{/if}
					<span class="ml-auto meta">
						{u.lastLoginAt ? t.settings.lastLogin(date(u.lastLoginAt)) : t.settings.neverLoggedIn}
					</span>
					{#if !self && deleting !== u.id}
						<button
							type="button"
							class="ib hover:text-critical"
							aria-label={t.settings.removeUser(u.username)}
							onclick={() => (deleting = u.id)}
						><Trash size={18} strokeWidth={1.75} /></button>
					{/if}
					{#if !self && deleting === u.id}
						<form
							method="post"
							action="?/deleteUser"
							class="mt-2 w-full"
							use:enhance={({ formElement }) => async ({ result, update }) => {
								if (result.type === 'success') deleting = null;
								await update();
								if (result.type === 'failure') {
									// A wrong password is retyped from scratch.
									const field = formElement.elements.namedItem('current') as HTMLInputElement;
									field.value = '';
									field.focus();
								}
							}}
						>
							<input type="hidden" name="id" value={u.id} />
							<label class="label" for="delete-current">
								{t.settings.removeUserConfirm(u.username)}
							</label>
							<div class="flex flex-wrap items-center gap-3">
								<input id="delete-current" name="current" type="password" class="field sm:max-w-56" autocomplete="current-password" required use:autofocus />
								<button class="textbtn del">{t.settings.remove}</button>
								<button type="button" class="btn" onclick={() => (deleting = null)}>{t.common.cancel}</button>
							</div>
							{#if failedDelete === u.id}<p class="mt-2 err" role="alert">{form?.users ? messageText(t, form.users) : ''}</p>{/if}
						</form>
					{/if}
				</li>
			{/each}
		</ul>
		<form method="post" action="?/addUser" use:enhance class="mt-4 flex flex-wrap items-center gap-3">
			<input name="username" value={form?.username ?? ''} placeholder={t.settings.username} aria-label={t.settings.username} class="field sm:max-w-56" autocomplete="off" autocapitalize="none" spellcheck="false" required />
			<input name="password" placeholder={t.settings.startPassword} aria-label={t.settings.startPassword} class="field sm:max-w-56" autocomplete="off" minlength="10" required />
			<input name="current" type="password" placeholder={t.settings.ownPassword} aria-label={t.settings.ownPasswordLabel} class="field sm:max-w-56" autocomplete="current-password" required />
			<button class="btn">{t.common.add}</button>
		</form>
		<p class="hint">{t.settings.addUserHint}</p>
	</div>
</Topic>
</div>
<form method="post" action="?/logout" class="mt-4"><button class="textbtn">{t.settings.logout}</button></form>
</div></div></div>
