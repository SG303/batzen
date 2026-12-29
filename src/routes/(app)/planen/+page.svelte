<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { confirmDiscard, guardUnsaved } from '#lib/unsaved.ts';
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		compareScenario,
		currentMonth,
		goalStatuses,
		monthLabel,
		type Goal,
		type GoalStatus
	} from '#lib/domain.ts';
	import { chf, chfDelta } from '#lib/money.ts';
	import More from '#lib/components/More.svelte';
	import Head from '#lib/components/Head.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import GoalSheet from '#lib/components/GoalSheet.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const budget = $derived(data.data);
	const today = currentMonth();

	const goals = $derived(goalStatuses(budget, today));
	const onTrack = $derived(goals.filter((g) => g.state === 'onTrack' || g.state === 'reached').length);
	const sharedPace = $derived(goals.filter((g) => g.paceFrom === 'budget' && g.state !== 'reached').length > 1);

	const scenarios = $derived(
		budget.scenarios.map((sc) => ({ scenario: sc, c: compareScenario(budget, sc.changes, today) }))
	);

	/** The open goal is part of the URL: ?ziel=ID or ?neu */
	const sheet = $derived.by((): { id: number | null } | null => {
		const id = Number(page.url.searchParams.get('ziel'));
		if (page.url.searchParams.has('ziel')) return budget.goals.some((g) => g.id === id) ? { id } : null;
		return page.url.searchParams.has('neu') ? { id: null } : null;
	});
	let sheetDirty = $state(false);
	const editing = $derived<Goal | null>(sheet?.id ? (budget.goals.find((g) => g.id === sheet.id) ?? null) : null);
	const close = () => goto('/planen', { reset: false });
	/** After saving, deleting or cancelling: closes without asking */
	function done() {
		sheetDirty = false;
		return close();
	}

	guardUnsaved(
		() => sheetDirty,
		() => (sheetDirty = false)
	);

	/** Heading over the goals: how many of them the current saving reaches in time. */
	const headline = $derived.by(() => {
		if (!goals.length) return 'Wofür sparst du?';
		if (goals.length === 1) {
			const g = goals[0];
			if (g.state === 'reached') return `Dein Ziel «${g.goal.name}» ist erreicht.`;
			return g.state === 'onTrack' ? `Du bist mit «${g.goal.name}» auf Kurs.` : `Für «${g.goal.name}» reicht das Spartempo noch nicht.`;
		}
		if (onTrack === goals.length) return `Alle ${goals.length} Ziele sind auf Kurs.`;
		if (onTrack === 0) return `Für keines deiner ${goals.length} Ziele reicht das Spartempo.`;
		return `${onTrack} von ${goals.length} Zielen ${onTrack === 1 ? 'ist' : 'sind'} auf Kurs.`;
	});

	/** One or two plain sentences on where a goal stands. */
	function status(g: GoalStatus): string {
		const by = monthLabel(g.goal.due);
		if (g.state === 'reached') return `Erreicht: ${chf(g.current)} von ${chf(g.goal.target)} Franken.`;
		if (g.state === 'missed') return `Der ${by} ist vorbei, es fehlen noch ${chf(g.remaining)} Franken.`;
		const need = `Bis ${by} fehlen ${chf(g.remaining)} Franken, also ${chf(g.needed!)} im Monat.`;
		if (g.pace <= 0) return `${need} Im Moment fliesst nichts in dieses Ziel.`;
		const pace = g.paceFrom === 'budget' && sharedPace ? `Dafür bleiben ${chf(g.pace)}` : `Du sparst ${chf(g.pace)}`;
		if (g.state === 'onTrack') {
			return `${need} ${pace}${g.reachedBy && g.reachedBy < g.goal.due ? `, damit ist es schon im ${monthLabel(g.reachedBy)} erreicht` : ''}.`;
		}
		return `${need} ${pace}, damit dauert es bis ${monthLabel(g.reachedBy!)}.`;
	}

	const paceLabel = (g: GoalStatus) =>
		g.paceFrom === 'items'
			? `Sparposten für ${g.asset!.name}`
			: sharedPace
				? 'dein Anteil an dem, was frei bleibt'
				: 'was frei bleibt, plus Sparposten ohne Anlage';
</script>

<svelte:head><title>Planen · Batzen</title></svelte:head>

{#snippet state(g: GoalStatus)}
	<span class={g.state === 'onTrack' || g.state === 'reached' ? 'text-accent' : 'text-(--warn)'}>
		{g.state === 'reached' ? 'Erreicht' : g.state === 'onTrack' ? 'Auf Kurs' : g.state === 'missed' ? 'Verpasst' : 'Zu langsam'}
	</span>
{/snippet}

{#snippet bar(g: GoalStatus)}
	{@const progress = Math.min(g.current / g.goal.target, 1)}
	<span
		class="block h-2 overflow-hidden rounded-[2px] bg-sunken"
		role="progressbar"
		aria-label="Fortschritt {g.goal.name}"
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={Math.round(progress * 100)}
	>
		<span class="block h-full {g.state === 'onTrack' || g.state === 'reached' ? 'bg-accent' : 'bg-rule-strong'}" style="width: {progress * 100}%"></span>
	</span>
{/snippet}

<div class="spl" class:open={!!sheet}>
	<div class="mainp"><div class="page">
		<Head title="Planen">
			<a href="/planen?neu=1" class="btn {sheet ? '' : 'btn-primary'}" data-sveltekit-reset="false"><Plus size={18} strokeWidth={1.75} />Neues Ziel</a>
		</Head>

		<section class="mt-8 md:mt-14" aria-labelledby="goals">
			<h2 id="goals" class="lead">{headline}</h2>
			{#if goals.length}
				<ul class="mt-5">
					{#each goals as g (g.goal.id)}
						<li>
							<a href="/planen?ziel={g.goal.id}" class="line block! py-4!" class:on={sheet?.id === g.goal.id} aria-current={sheet?.id === g.goal.id ? 'true' : undefined} data-sveltekit-reset="false">
								<span class="mb-2.5 flex items-baseline justify-between gap-4">
									<span class="k text-[length:var(--text-l)] font-medium">{g.goal.name}</span>
									<span class="v num">{chf(g.current)} <span class="soft">von {chf(g.goal.target)}</span></span>
								</span>
								{@render bar(g)}
								<small class="mt-2 text-[length:var(--text-m)]!">{@render state(g)}, bis {monthLabel(g.goal.due)}</small>
							</a>
						</li>
					{/each}
				</ul>
				<More label="So wird gerechnet">
					<p class="read soft">
						Gerechnet mit deinem Budget von {monthLabel(today)}, ohne Marktgewinne.
						{sharedPace ? 'Ziele ohne eigenen Sparposten teilen sich, was frei bleibt; das frühere Ziel geht vor.' : ''}
					</p>
				</More>
			{:else}
				<p class="read soft mt-4">
					Gib einem Betrag ein Datum, zum Beispiel 8’000 Franken für eine Reise bis nächsten Sommer. Batzen rechnet aus,
					ob dein Spartempo reicht und wann du das Ziel erreichst.
				</p>
			{/if}
		</section>

		<section class="sect" aria-labelledby="scenarios">
			<h2 id="scenarios">Was wäre wenn</h2>
			{#if scenarios.length}
				<ul class="mt-2 mb-2">
					{#each scenarios as { scenario, c } (scenario.id)}
						{@const delta = c.scenario.free - c.actual.free}
						<li>
							<a href="/planen/{scenario.id}" class="line">
								<span class="k">{scenario.name}<small>{scenario.note ?? (scenario.changes.length === 1 ? '1 Änderung' : `${scenario.changes.length} Änderungen`)}</small></span>
								<span class="v num">
									{c.scenario.free >= 0 ? `${chf(c.scenario.free)} frei` : `${chf(-c.scenario.free)} fehlen`}
									<small>{chfDelta(delta)} im Monat</small>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="read soft mt-3">Spiel Änderungen durch, etwa ein kleineres Pensum oder einen Umzug. Dein Budget bleibt, wie es ist.</p>
			{/if}
			<More label="Neues Szenario">
				<form method="post" action="?/createScenario" use:enhance={({ cancel }) => {
					// Beside an open goal: ask before the scenario is created, not after
					if (!sheetDirty) return;
					if (confirmDiscard()) sheetDirty = false;
					else cancel();
				}}>
					<label class="label" for="scenario-new">Name</label>
					<div class="flex flex-wrap gap-2">
						<input id="scenario-new" name="name" placeholder="z. B. 80 % Pensum" class="field max-w-72 flex-1 basis-52" autocomplete="off" required />
						<button class="btn">Anlegen</button>
					</div>
					{#if form?.error}<p class="err mt-2" role="alert">{form.error}</p>{/if}
				</form>
			</More>
		</section>
	</div></div>

	{#if sheet}
		{#key sheet.id}
			{@const g = goals.find((x) => x.goal.id === sheet.id)}
			<Detail title={editing?.name ?? 'Neues Ziel'} onclose={close}>
				{#if g}
					<div class="mb-7">
						{@render bar(g)}
						<p class="mt-3 font-medium">{@render state(g)}</p>
						<p class="read mt-1">{status(g)}</p>
						<p class="meta mt-2">
							{g.asset ? `Stand: Saldo von ${g.asset.name}` : 'Stand von Hand eingetragen'}{g.state === 'reached' || g.state === 'missed' ? '' : `. Spartempo: ${paceLabel(g)}`}
						</p>
					</div>
				{/if}
				<GoalSheet goal={editing} assets={budget.assets} onclose={done} bind:dirty={sheetDirty} />
			</Detail>
		{/key}
	{/if}
</div>
