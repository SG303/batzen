<script lang="ts">
	import { notify } from '#lib/messages.svelte.ts';
	import { enhance } from '$app/forms';
	import ArrowUp from '@lucide/svelte/icons/chevron-up';
	import ArrowDown from '@lucide/svelte/icons/chevron-down';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Topic from '#lib/components/Topic.svelte';
	import Head from '#lib/components/Head.svelte';
	import ThemeChoice from '#lib/components/ThemeChoice.svelte';
	import { theme } from '#lib/theme.svelte.ts';
	import { catColor, PALETTE_SIZE } from '#lib/categories.ts';
	import type { PageProps } from './$types';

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

	/** Focuses the password field of the delete confirmation once it is shown. */
	const autofocus = (node: HTMLInputElement) => node.focus();

	const date = (iso: string) =>
		new Date(iso).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' });
	const time = (iso: string) => new Date(iso).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });

	const backup = $derived(data.backup);
	/** A nightly backup older than two days means something stopped working. */
	const backupStale = $derived(
		backup.latest !== null && Date.now() - new Date(backup.latest.at).getTime() > 2 * 24 * 60 * 60 * 1000
	);

	const backupProblem = $derived(!!(form?.backupError ?? backup.error) || backupStale);
	const backupAnswer = $derived(
		backupProblem ? 'Sicherung prüfen' : backup.latest ? `gesichert am ${date(backup.latest.at)}` : backup.enabled ? 'noch keine Sicherung' : ''
	);
</script>

<svelte:head><title>Einstellungen · Batzen</title></svelte:head>

<div class="spl"><div class="mainp"><div class="page">
<Head title="Einstellungen" privacy={false} />
<div class="mt-6 md:mt-10">
<Topic group="settings" title="Darstellung" answer={{ system: 'wie das Gerät', light: 'hell', dark: 'dunkel' }[theme.value]}>
	<div>
		<p class="meta mb-4">System folgt der Einstellung deines Geräts.</p>
		<ThemeChoice />
	</div>
</Topic>

<Topic group="settings" title="Kategorien" answer={String(categories.length)}>
	<div>
		<p class="meta mb-4">Die Reihenfolge bestimmt die Anordnung im Einkommensband.</p>
		{#if form?.category}
			<p class="mb-4 err" role="alert">{form.category}</p>
		{/if}
		<ul class="">
			{#each categories as c, i (c.id)}
				<li class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center py-1 max-sm:[&>form:first-child]:col-span-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
					<form method="post" action="?/saveCategory" use:enhance={() => async ({ result, update }) => { await update({ reset: false }); if (result.type === 'success') notify('Gespeichert'); }} class="flex min-w-0 items-center">
						<input type="hidden" name="id" value={c.id} />
						<details class="relative">
							<summary class="ib -ml-3" aria-label="Farbe wählen">
								<span class="swatch" style="background: {catColor(c.color)}"></span>
							</summary>
							<div class="absolute top-full left-0 z-10 mt-1 grid w-max grid-cols-4 gap-1 rounded-(--radius-m) bg-surface p-2 shadow-(--shadow)">
								{#each Array.from({ length: PALETTE_SIZE }, (_, k) => k + 1) as slot (slot)}
									<button name="color" value={slot} class="ib {slot === c.color ? 'bg-sunken' : ''}" aria-label="Farbe {slot}">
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
							aria-label="Name der Kategorie"
							onchange={(e) => e.currentTarget.form?.requestSubmit()}
						/>
					</form>
					<span class="meta mr-2 pl-9 sm:pl-0">{itemCount(c.id)} Posten</span>
					<form method="post" action="?/moveCategory" use:enhance class="flex">
						<input type="hidden" name="id" value={c.id} />
						<button name="direction" value="up" class="ib" disabled={i === 0} aria-label="Nach oben"><ArrowUp size={18} strokeWidth={1.75} /></button>
						<button name="direction" value="down" class="ib" disabled={i === categories.length - 1} aria-label="Nach unten"><ArrowDown size={18} strokeWidth={1.75} /></button>
					</form>
					<form method="post" action="?/deleteCategory" use:enhance>
						<input type="hidden" name="id" value={c.id} />
						<button class="ib hover:text-critical" aria-label="Kategorie löschen"><Trash size={18} strokeWidth={1.75} /></button>
					</form>
				</li>
			{/each}
		</ul>
		<form method="post" action="?/saveCategory" use:enhance class="mt-4 flex flex-wrap items-center gap-3">
			<input type="hidden" name="color" value={newColor} />
			<div class="flex basis-full flex-wrap" role="radiogroup" aria-label="Farbe">
				{#each Array.from({ length: PALETTE_SIZE }, (_, k) => k + 1) as slot (slot)}
					<button type="button" role="radio" aria-checked={newColor === slot} aria-label="Farbe {slot}" onclick={() => (newColor = slot)} class="grid size-11 place-items-center rounded-(--radius-s) border {newColor === slot ? 'border-ink bg-sunken' : 'border-transparent'} ">
						<span class="swatch" style="background: {catColor(slot)}"></span>
					</button>
				{/each}
			</div>
			<input name="name" placeholder="Neue Kategorie" class="field max-w-72 flex-1 basis-52" required />
			<button class="btn">Hinzufügen</button>
		</form>
	</div>
</Topic>

<Topic group="settings" title="Daten" answer={backupAnswer} alert={backupProblem}>
	<div class="space-y-8">
		<p class="meta">Alles liegt in einer Datei auf deinem Server. Der Export ist eine Sicherung zum Mitnehmen, die du hier wiederherstellen kannst.</p>
		<div>
			{#if backup.enabled}
				<p class="read soft">
					Jede Nacht ab {backup.hour}:00 Uhr entsteht eine Sicherung der Datenbank. Die letzten {backup.keep} bleiben erhalten.
				</p>
				<p class="mt-2" role="status">
					{#if backup.latest}
						Letzte Sicherung am {date(backup.latest.at)} um {time(backup.latest.at)} Uhr, {backup.count === 1 ? 'eine Sicherung' : `${backup.count} Sicherungen`} vorhanden.
					{:else}
						Noch keine Sicherung vorhanden.
					{/if}
				</p>
				{#if form?.backupError ?? backup.error}
					<p class="mt-2 err" role="alert">
						Die letzte Sicherung ist fehlgeschlagen ({form?.backupError ?? backup.error}). Prüfe, ob der Sicherungsordner erreichbar ist.
					</p>
				{:else if backupStale}
					<p class="mt-2 err" role="alert">
						Die letzte Sicherung ist älter als zwei Tage. Läuft der Server und ist der Sicherungsordner erreichbar?
					</p>
				{/if}
				<form method="post" action="?/backup" use:enhance class="mt-3">
					<button class="btn">Jetzt sichern</button>
				</form>
				{#if form?.backupDone}<p class="mt-2 text-good">{form.backupDone}</p>{/if}
			{:else}
				<p class="read soft">
					Automatische Sicherungen sind nicht eingerichtet. Sie werden auf dem Server mit der Einstellung BACKUP_DIR eingeschaltet.
				</p>
			{/if}
		</div>
		<div>
			<a href="/export" class="btn" download>Als JSON exportieren</a>
		</div>
		<div>
			<p class="read soft">
				Wiederherstellen ersetzt alle Kategorien, Posten, Einkommen, Anlagen, Check-ins, Ziele und Szenarien durch den Stand einer
				Exportdatei. Benutzer und Passwörter bleiben, wie sie sind.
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
										<span class="truncate">{restoreFile?.name ?? 'Exportdatei wählen'}</span>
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
					onclick={(e) => { if (!confirm(`Alle Einträge durch den Stand aus «${restoreFile?.name}» ersetzen?`)) e.preventDefault(); }}
				>Wiederherstellen</button>
			</form>
			{#if form?.restore}<p class="mt-2 err" role="alert">{form.restore}</p>{/if}
			{#if form?.restoreDone}<p class="mt-2 text-good" role="status">{form.restoreDone}</p>{/if}
		</div>
		<div>
			<p class="read soft">
				Beispieldaten ersetzen alle deine Einträge durch erfundene Zahlen von 2023 bis 2026.
			</p>
			<form method="post" action="?/sample" use:enhance class="mt-3">
				<button class="btn" onclick={(e) => { if (!confirm('Alle Einträge durch Beispieldaten ersetzen?')) e.preventDefault(); }}>Beispieldaten laden</button>
			</form>
		</div>
		<form method="post" action="?/reset" use:enhance>
			<label class="label" for="confirm">Alle Daten löschen. Tippe LÖSCHEN ein, um zu bestätigen.</label>
			<div class="flex flex-wrap gap-3">
				<input id="confirm" name="confirm" bind:value={confirmReset} class="field sm:max-w-56" autocomplete="off" />
				<button class="textbtn del" disabled={confirmReset !== 'LÖSCHEN'}>Alle Daten löschen</button>
			</div>
			{#if form?.reset}<p class="mt-2 err">{form.reset}</p>{/if}
		</form>
	</div>
</Topic>

<Topic group="settings" title="Konto" answer={data.user.username}>
	<div class="space-y-8">
		<p class="meta">Angemeldet als {data.user.username}.</p>
		<form method="post" action="?/changePassword" use:enhance class="max-w-sm space-y-4">
			<div>
				<label class="label" for="current">Aktuelles Passwort</label>
				<input id="current" name="current" type="password" class="field" autocomplete="current-password" required />
			</div>
			<div>
				<label class="label" for="password">Neues Passwort</label>
				<input id="password" name="password" type="password" class="field" autocomplete="new-password" minlength="10" aria-describedby="password-hint" required />
				<p id="password-hint" class="hint">Mindestens 10 Zeichen. Andere Geräte werden danach abgemeldet.</p>
			</div>
			<div>
				<label class="label" for="repeat">Neues Passwort wiederholen</label>
				<input id="repeat" name="repeat" type="password" class="field" autocomplete="new-password" required />
			</div>
			{#if form?.account}<p class="err" role="alert">{form.account}</p>{/if}
			{#if form?.accountDone}<p class="text-good" role="status">{form.accountDone}</p>{/if}
			<button class="btn">Passwort ändern</button>
		</form>
	</div>
</Topic>

<Topic group="settings" title="Benutzer" answer={String(data.users.length)}>
	<div>
		<p class="meta mb-4">Alle Benutzer sehen und bearbeiten dasselbe Budget.</p>
		{#if form?.users && !failedDelete}<p class="mb-4 err" role="alert">{form.users}</p>{/if}
		{#if form?.usersDone}<p class="mb-4 text-good" role="status">{form.usersDone}</p>{/if}
		<ul class="">
			{#each data.users as u (u.id)}
				{@const self = u.id === data.user.id}
				<li class="flex min-h-[2.75rem] flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5">
					<span class="font-medium">{u.username}</span>
					{#if self}<span class="meta">du</span>{/if}
					<span class="ml-auto meta">
						{u.lastLoginAt ? `Zuletzt angemeldet am ${date(u.lastLoginAt)}` : 'Noch nie angemeldet'}
					</span>
					{#if !self && deleting !== u.id}
						<button
							type="button"
							class="ib hover:text-critical"
							aria-label="Benutzer {u.username} löschen"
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
								«{u.username}» löschen? Die Budgetdaten bleiben erhalten. Bestätige mit deinem Passwort.
							</label>
							<div class="flex flex-wrap items-center gap-3">
								<input id="delete-current" name="current" type="password" class="field sm:max-w-56" autocomplete="current-password" required use:autofocus />
								<button class="textbtn del">Löschen</button>
								<button type="button" class="btn" onclick={() => (deleting = null)}>Abbrechen</button>
							</div>
							{#if failedDelete === u.id}<p class="mt-2 err" role="alert">{form?.users}</p>{/if}
						</form>
					{/if}
				</li>
			{/each}
		</ul>
		<form method="post" action="?/addUser" use:enhance class="mt-4 flex flex-wrap items-center gap-3">
			<input name="username" value={form?.username ?? ''} placeholder="Benutzername" aria-label="Benutzername" class="field sm:max-w-56" autocomplete="off" autocapitalize="none" spellcheck="false" required />
			<input name="password" placeholder="Startpasswort" aria-label="Startpasswort" class="field sm:max-w-56" autocomplete="off" minlength="10" required />
			<input name="current" type="password" placeholder="Dein Passwort" aria-label="Dein Passwort zur Bestätigung" class="field sm:max-w-56" autocomplete="current-password" required />
			<button class="btn">Hinzufügen</button>
		</form>
		<p class="hint">Das Startpasswort (mindestens 10 Zeichen) kann die Person danach selbst ändern. Zur Bestätigung braucht es dein eigenes Passwort.</p>
	</div>
</Topic>
</div>
<form method="post" action="?/logout" class="mt-4"><button class="textbtn">Abmelden</button></form>
</div></div></div>
