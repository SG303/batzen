<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { confirmDiscard, guardUnsaved } from '#lib/unsaved.ts';
	import { enhance } from '#lib/enhance.ts';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		compareScenario,
		currentMonth,
		goalStatuses,
		type Goal,
		type GoalStatus
	} from '#lib/domain.ts';
	import { chf, chfDelta } from '#lib/money.ts';
	import More from '#lib/components/More.svelte';
	import Head from '#lib/components/Head.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import GoalSheet from '#lib/components/GoalSheet.svelte';
	import type { PageProps } from './$types';
	import { messageText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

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
		if (!goals.length) return t.planning.noGoals;
		if (goals.length === 1) {
			const g = goals[0];
			if (g.state === 'reached') return t.planning.oneReached(g.goal.name);
			return g.state === 'onTrack' ? t.planning.oneOnTrack(g.goal.name) : t.planning.oneTooSlow(g.goal.name);
		}
		if (onTrack === goals.length) return t.planning.allOnTrack(goals.length);
		if (onTrack === 0) return t.planning.noneOnTrack(goals.length);
		return t.planning.someOnTrack(onTrack, goals.length);
	});

	/** One or two plain sentences on where a goal stands. */
	function status(g: GoalStatus): string {
		if (g.state === 'reached') return t.planning.reached(chf(g.current), chf(g.goal.target));
		if (g.state === 'missed') return t.planning.missed(g.goal.due, chf(g.remaining));
		const need = t.planning.need(g.goal.due, chf(g.remaining), chf(g.needed!));
		if (g.pace <= 0) return `${need} ${t.planning.noPace}`;
		const pace = g.paceFrom === 'budget' && sharedPace ? t.planning.paceLeft(chf(g.pace)) : t.planning.paceSaved(chf(g.pace));
		if (g.state === 'onTrack') {
			return `${need} ${pace}${g.reachedBy && g.reachedBy < g.goal.due ? t.planning.early(g.reachedBy) : ''}.`;
		}
		return `${need} ${pace}${t.planning.late(g.reachedBy!)}.`;
	}

	const paceLabel = (g: GoalStatus) =>
		g.paceFrom === 'items'
			? t.planning.paceItems(g.asset!.name)
			: sharedPace
				? t.planning.paceShare
				: t.planning.paceFree;
</script>

<svelte:head><title>{t.planning.title} · Batzen</title></svelte:head>

{#snippet state(g: GoalStatus)}
	<span class={g.state === 'onTrack' || g.state === 'reached' ? 'text-accent' : 'text-(--warn)'}>
		{t.planning.state[g.state]}
	</span>
{/snippet}

{#snippet bar(g: GoalStatus)}
	{@const progress = Math.min(g.current / g.goal.target, 1)}
	<span
		class="block h-2 overflow-hidden rounded-[2px] bg-sunken"
		role="progressbar"
		aria-label={t.planning.progress(g.goal.name)}
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={Math.round(progress * 100)}
	>
		<span class="block h-full {g.state === 'onTrack' || g.state === 'reached' ? 'bg-accent' : 'bg-rule-strong'}" style="width: {progress * 100}%"></span>
	</span>
{/snippet}

<div class="spl" class:open={!!sheet}>
	<div class="mainp"><div class="page">
		<Head title={t.planning.title}>
			<a href="/planen?neu=1" class="btn {sheet ? '' : 'btn-primary'}" data-sveltekit-reset="false"><Plus size={18} strokeWidth={1.75} />{t.planning.newGoal}</a>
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
									<span class="v num">{chf(g.current)} <span class="soft">{t.planning.of(chf(g.goal.target))}</span></span>
								</span>
								{@render bar(g)}
								<small class="mt-2 text-[length:var(--text-m)]!">{@render state(g)}{t.planning.until(g.goal.due)}</small>
							</a>
						</li>
					{/each}
				</ul>
				<More label={t.planning.how}>
					<p class="read soft">
						{t.planning.basis(today)}
						{sharedPace ? t.planning.sharedPace : ''}
					</p>
				</More>
			{:else}
				<p class="read soft mt-4">
					{t.planning.goalsIntro}
				</p>
			{/if}
		</section>

		<section class="sect" aria-labelledby="scenarios">
			<h2 id="scenarios">{t.planning.scenarios}</h2>
			{#if scenarios.length}
				<ul class="mt-2 mb-2">
					{#each scenarios as { scenario, c } (scenario.id)}
						{@const delta = c.scenario.free - c.actual.free}
						<li>
							<a href="/planen/{scenario.id}" class="line">
								<span class="k">{scenario.name}<small>{scenario.note ?? t.planning.changes(scenario.changes.length)}</small></span>
								<span class="v num">
									{c.scenario.free >= 0 ? t.planning.left(chf(c.scenario.free)) : t.planning.missing(chf(-c.scenario.free))}
									<small>{t.planning.perMonth(chfDelta(delta))}</small>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="read soft mt-3">{t.planning.scenariosIntro}</p>
			{/if}
			<More label={t.planning.newScenario}>
				<form method="post" action="?/createScenario" use:enhance={({ cancel }) => {
					// Beside an open goal: ask before the scenario is created, not after
					if (!sheetDirty) return;
					if (confirmDiscard(t)) sheetDirty = false;
					else cancel();
				}}>
					<label class="label" for="scenario-new">{t.common.name}</label>
					<div class="flex flex-wrap gap-2">
						<input id="scenario-new" name="name" placeholder={t.planning.scenarioPlaceholder} class="field max-w-72 flex-1 basis-52" autocomplete="off" required />
						<button class="btn">{t.planning.create}</button>
					</div>
					{#if form?.error}<p class="err mt-2" role="alert">{messageText(t, form.error)}</p>{/if}
				</form>
			</More>
		</section>
	</div></div>

	{#if sheet}
		{#key sheet.id}
			{@const g = goals.find((x) => x.goal.id === sheet.id)}
			<Detail title={editing?.name ?? t.planning.newGoal} onclose={close}>
				{#if g}
					<div class="mb-7">
						{@render bar(g)}
						<p class="mt-3 font-medium">{@render state(g)}</p>
						<p class="read mt-1">{status(g)}</p>
						<p class="meta mt-2">
							{g.asset ? t.planning.stateBalance(g.asset.name) : t.planning.stateByHand}{g.state === 'reached' || g.state === 'missed' ? '' : t.planning.pace(paceLabel(g))}
						</p>
					</div>
				{/if}
				<GoalSheet goal={editing} assets={budget.assets} onclose={done} bind:dirty={sheetDirty} />
			</Detail>
		{/key}
	{/if}
</div>
