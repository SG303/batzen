<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { guardUnsaved } from '#lib/unsaved.ts';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		currentMonth,
		INCOME_TYPES,
		incomeMonthly,
		stateAt,
		versionMonthly,
		type IncomeSource,
		type Item
	} from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfExact } from '#lib/money.ts';
	import { forPeriod, prefs } from '#lib/prefs.svelte.ts';
	import Segmented from '#lib/components/Segmented.svelte';
	import Head from '#lib/components/Head.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import More from '#lib/components/More.svelte';
	import PeriodSwitch from '#lib/components/PeriodSwitch.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import ItemSheet from '#lib/components/ItemSheet.svelte';
	import IncomeSheet from '#lib/components/IncomeSheet.svelte';
	import type { PageProps } from './$types';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { data }: PageProps = $props();
	const budget = $derived(data.data);
	const today = currentMonth();

	/** The open entry is part of the URL: ?posten=ID, ?einkommen=ID or ?neu */
	const params = $derived(page.url.searchParams);
	let tab = $state<'costs' | 'income'>(
		untrack(() => (page.url.searchParams.get('tab') === 'einkommen' || page.url.searchParams.has('einkommen') ? 'income' : 'costs'))
	);
	const sheet = $derived.by((): { type: 'item' | 'income'; id: number | null; category?: number } | null => {
		// An entry that does not exist (any more) opens nothing
		const item = Number(params.get('posten'));
		if (params.has('posten')) return budget.items.some((i) => i.id === item) ? { type: 'item', id: item } : null;
		const income = Number(params.get('einkommen'));
		if (params.has('einkommen')) return budget.incomes.some((i) => i.id === income) ? { type: 'income', id: income } : null;
		if (params.has('neu')) return { type: params.get('tab') === 'einkommen' ? 'income' : 'item', id: null, category: Number(params.get('kategorie')) || undefined };
		return null;
	});
	let sheetDirty = $state(false);

	/** Open categories. The one with the open entry opens too and stays so, for the way back to the list */
	let opened = $state<Record<number, boolean>>({});
	$effect.pre(() => {
		const id = sheet?.type === 'item' ? (budget.items.find((i) => i.id === sheet.id)?.categoryId ?? sheet.category) : undefined;
		if (id) untrack(() => (opened[id] = true));
	});

	const base = $derived(tab === 'income' ? '/posten?tab=einkommen' : '/posten');
	const newHref = $derived(tab === 'income' ? '/posten?tab=einkommen&neu=1' : '/posten?neu=1');
	const close = () => goto(base, { reset: false });
	/** After saving, deleting or cancelling: closes without asking */
	function done() {
		sheetDirty = false;
		return close();
	}

	guardUnsaved(
		() => sheetDirty,
		() => (sheetDirty = false)
	);

	const snapshot = $derived(stateAt(budget, today));

	const groups = $derived(
		budget.categories.map((category) => {
			const rows = snapshot.items
				.filter((r) => r.item.categoryId === category.id && r.version)
				.map((r) => {
					const m = versionMonthly(r.version!);
					return { ...r, value: prefs.share === 'mine' ? m.mine : m.total };
				})
				.sort((a, b) => b.value - a.value);
			return { category, rows, sum: rows.reduce((a, r) => a + r.value, 0) };
		})
	);
	const inactive = $derived(snapshot.items.filter((r) => !r.version));
	const total = $derived(groups.reduce((a, g) => a + g.sum, 0));

	/** Salaries first, in the order of the types */
	const incomes = $derived(
		INCOME_TYPES.flatMap((t) =>
			snapshot.incomes
				.filter((r) => r.source.type === t.value && r.version)
				.map((r) => ({ ...r, value: incomeMonthly(r.version!) }))
		)
	);
	const inactiveIncome = $derived(snapshot.incomes.filter((r) => !r.version));

	const editingItem = $derived<Item | null>(
		sheet?.type === 'item' && sheet.id ? (budget.items.find((i) => i.id === sheet!.id) ?? null) : null
	);
	const editingIncome = $derived<IncomeSource | null>(
		sheet?.type === 'income' && sheet.id ? (budget.incomes.find((i) => i.id === sheet!.id) ?? null) : null
	);

	const nextVersion = (versions: { from: string }[]) =>
		versions.filter((v) => v.from > today).sort((a, b) => a.from.localeCompare(b.from))[0];

	/** Only what tells this row apart: monthly and unshared costs need no second line */
	function hint(r: (typeof groups)[number]['rows'][number]): string {
		const v = r.version!;
		const next = nextVersion(r.item.versions);
		return [
			v.interval === 'monthly' ? '' : v.interval === 'yearly' && v.dueMonth ? t.items.dueIn(t.interval[v.interval], v.dueMonth) : t.interval[v.interval],
			next ? t.items.changesFrom(next.from) : ''
		]
			.filter(Boolean)
			.join(', ');
	}
</script>

<svelte:head><title>{t.items.title} · Batzen</title></svelte:head>

<div class="spl" class:open={!!sheet}>
	<div class="mainp"><div class="page">
		<Head title={t.items.title}>
			<a href={newHref} class="btn {sheet ? '' : 'btn-primary'}" data-sveltekit-reset="false">
				<Plus size={18} strokeWidth={1.75} />{tab === 'costs' ? t.items.new : t.items.addIncomeShort}
			</a>
		</Head>
		<div class="mt-3">
			<Segmented label={t.items.view} options={[{ value: 'costs', label: t.common.spending }, { value: 'income', label: t.common.income }]} bind:value={tab} />
		</div>

		{#if tab === 'costs'}
			<div class="mt-8 mb-8 md:mt-12 md:mb-12">
				<p class="mid">{chf(forPeriod(total))}</p>
				<div class="mt-1 flex flex-wrap items-baseline gap-x-6">
					<PeriodSwitch />
					<Menu label={prefs.share === 'mine' ? t.items.mineShort : t.items.totalShort}>
						<Segmented low label={t.items.share} options={[{ value: 'mine', label: t.items.mine }, { value: 'total', label: t.items.total }]} bind:value={prefs.share} />
					</Menu>
				</div>
			</div>

			{#each groups as g (g.category.id)}
				{@const isOpen = !!opened[g.category.id]}
				<section class={isOpen ? 'mb-6' : ''} aria-labelledby="cat-{g.category.id}">
					<h2 class="text-[length:inherit]! tracking-normal!"><button type="button" class="line tall" aria-expanded={isOpen} onclick={() => (opened[g.category.id] = !isOpen)}>
						<span class="k flex items-center gap-3.5">
							<span class="swatch" style="background: {catColor(g.category.color)}"></span>
							<span id="cat-{g.category.id}">{g.category.name}</span>
						</span>
						<span class="v text-[length:var(--text-m)] font-normal soft">{chf(forPeriod(g.sum))}</span>
					</button></h2>
					{#if isOpen}
						<ul class="pl-[1.625rem]">
							{#each g.rows as r (r.item.id)}
								{@const on = sheet?.type === 'item' && sheet.id === r.item.id}
								<li>
									<a href="/posten?posten={r.item.id}" class="line" class:on aria-current={on ? 'true' : undefined} data-sveltekit-reset="false">
										<span class="k">{r.item.name}{#if hint(r)}<small>{hint(r)}</small>{/if}</span>
										<span class="v">{chf(forPeriod(r.value))}</span>
									</a>
								</li>
							{:else}
								<li><a href="/posten?neu=1&kategorie={g.category.id}" class="line soft" data-sveltekit-reset="false"><span class="k">{t.items.none} <span class="link">{t.common.add}</span></span></a></li>
							{/each}
						</ul>
					{/if}
				</section>
			{/each}

			{#if inactive.length}
				<div class="mt-4"><More label={t.items.inactive(inactive.length)}>
					<ul>
						{#each inactive as r (r.item.id)}
							{@const upcoming = nextVersion(r.item.versions)}
							<li>
								<a href="/posten?posten={r.item.id}" class="line" class:on={sheet?.type === 'item' && sheet.id === r.item.id} data-sveltekit-reset="false">
									<span class="k">{r.item.name}<small>{upcoming ? t.items.startsIn(upcoming.from) : r.last ? t.items.since(r.last.from) : t.items.noAmount}</small></span>
								</a>
							</li>
						{/each}
					</ul>
				</More></div>
			{/if}
		{:else}
			<div class="mt-6"><PeriodSwitch low /></div>
			{#each incomes as r (r.source.id)}
				{@const on = sheet?.type === 'income' && sheet.id === r.source.id}
				<a href="/posten?einkommen={r.source.id}" class="line" class:on aria-current={on ? 'true' : undefined} data-sveltekit-reset="false">
					<span class="k">{r.source.name}<small>{chfExact(r.version!.amount)} {t.interval[r.version!.interval]}{r.version!.thirteenth ? `, ${t.common.thirteenTimesAYear}` : ''}{r.source.counted ? '' : `, ${t.common.notInBudget}`}</small></span>
					<span class="v num">{chf(forPeriod(r.value))}</span>
				</a>
			{:else}
				<div class="mt-10">
					<p class="read soft mb-5">{t.items.noIncome}</p>
					<a href={newHref} class="btn">{t.items.addIncome}</a>
				</div>
			{/each}
			{#if inactiveIncome.length}
				<div class="mt-8"><More label={t.items.inactive(inactiveIncome.length)}>
					<ul>{#each inactiveIncome as r (r.source.id)}<li><a href="/posten?einkommen={r.source.id}" class="line" data-sveltekit-reset="false"><span class="k">{r.source.name}</span></a></li>{/each}</ul>
				</More></div>
			{/if}
		{/if}
	</div></div>

	{#if sheet}
		{#key `${sheet.type}-${sheet.id}`}
			<Detail
				title={sheet.type === 'income' ? (editingIncome?.name ?? t.items.newIncome) : (editingItem?.name ?? t.items.new)}
				onclose={close}
			>
				{#if sheet.type === 'item'}
					<ItemSheet
						item={editingItem}
						categories={budget.categories}
						assets={budget.assets}
						defaultCategory={sheet.category}
						onclose={done}
						bind:dirty={sheetDirty}
					/>
				{:else}
					<IncomeSheet source={editingIncome} onclose={done} bind:dirty={sheetDirty} />
				{/if}
			</Detail>
		{/key}
	{/if}
</div>
