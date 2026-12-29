<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { guardUnsaved } from '#lib/unsaved.ts';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		currentMonth,
		INCOME_TYPES,
		incomeMonthly,
		dueLabel,
		intervalLabel,
		monthLabel,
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
	import Detail from '#lib/components/Detail.svelte';
	import ItemSheet from '#lib/components/ItemSheet.svelte';
	import IncomeSheet from '#lib/components/IncomeSheet.svelte';
	import type { PageProps } from './$types';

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

	/** Folded categories */
	let folded = $state<Record<number, boolean>>({});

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

	const incomeGroups = $derived(
		INCOME_TYPES.map((t) => ({
			type: t,
			rows: snapshot.incomes
				.filter((r) => r.source.type === t.value && r.version)
				.map((r) => ({ ...r, value: incomeMonthly(r.version!) }))
		})).filter((g) => g.rows.length)
	);
	const inactiveIncome = $derived(snapshot.incomes.filter((r) => !r.version));

	const editingItem = $derived<Item | null>(
		sheet?.type === 'item' && sheet.id ? (budget.items.find((i) => i.id === sheet!.id) ?? null) : null
	);
	const editingIncome = $derived<IncomeSource | null>(
		sheet?.type === 'income' && sheet.id ? (budget.incomes.find((i) => i.id === sheet!.id) ?? null) : null
	);

	/** ", Sparen", with the asset it goes into if linked. */
	function savingLabel(item: Item): string {
		const asset = budget.assets.find((a) => a.id === item.assetId);
		return asset ? `, Sparen in ${asset.name}` : ', Sparen';
	}

	const nextVersion = (versions: { from: string }[]) =>
		versions.filter((v) => v.from > today).sort((a, b) => a.from.localeCompare(b.from))[0];
</script>

<svelte:head><title>Posten · Batzen</title></svelte:head>

{#snippet itemMeta(r: (typeof groups)[number]['rows'][number])}
	{@const shared = r.version!.share < 100}
	{@const upcoming = nextVersion(r.item.versions)}
	<span class="m">
		<span>
			{r.item.kind === 'variable' ? 'ca. ' : ''}{chfExact(r.version!.amount)}
			{intervalLabel(r.version!.interval)}{dueLabel(r.version!) ? `, ${dueLabel(r.version!)}` : ''}{shared ? `, geteilt, du ${r.version!.share} %` : ''}{r.item.kind ===
			'saving'
				? savingLabel(r.item)
				: ''}{upcoming ? `, ändert ab ${monthLabel(upcoming.from, true)}` : ''}
		</span>
		{#if r.version!.note}<span>{r.version!.note}</span>{/if}
	</span>
{/snippet}

<Head title="Posten">
	<a href={newHref} class="btn {sheet ? '' : 'btn-primary'}">
		<Plus size={18} strokeWidth={1.75} />{tab === 'costs' ? 'Neuer Posten' : 'Einkommen'}
	</a>
</Head>

<div class="tb">
	<Segmented
		label="Ansicht"
		options={[
			{ value: 'costs', label: 'Ausgaben' },
			{ value: 'income', label: 'Einkommen' }
		]}
		bind:value={tab}
	/>
	<span class="sp"></span>
	{#if tab === 'costs'}
		<div class="order-last md:order-none">
			<Segmented
				label="Anteil"
				options={[
					{ value: 'mine', label: 'Mein Anteil' },
					{ value: 'total', label: 'Gesamt' }
				]}
				bind:value={prefs.share}
			/>
		</div>
	{/if}
	<Segmented
		label="Zeitraum"
		options={[
			{ value: 'month', label: 'Monat' },
			{ value: 'year', label: 'Jahr' }
		]}
		bind:value={prefs.period}
	/>
</div>

<div class="spl" class:open={!!sheet}>
	<div class="mainp">
		{#if tab === 'costs'}
			<p class="total">
				<span class="soft">{prefs.share === 'mine' ? 'Dein Anteil' : 'Total'} {prefs.period === 'year' ? 'pro Jahr' : 'pro Monat'}</span>
				<b>{chf(forPeriod(total))}</b>
			</p>

			{#each groups as g (g.category.id)}
				{@const isOpen = !folded[g.category.id]}
				<section aria-labelledby="cat-{g.category.id}">
					<h2 class="fold"><button
						type="button"
						class="gh"
						aria-expanded={isOpen}
						onclick={() => (folded[g.category.id] = isOpen)}
					>
						<ChevronRight size={16} strokeWidth={1.75} class="chev" />
						<span class="swatch" style="background: {catColor(g.category.color)}"></span>
						<span class="min-w-0 flex-1" id="cat-{g.category.id}">{g.category.name} <span class="c">{g.rows.length}</span></span>
						<span class="num">{chf(forPeriod(g.sum))}</span>
					</button></h2>
					{#if isOpen}
						<ul>
							{#each g.rows as r (r.item.id)}
								<li>
									<a
										href="/posten?posten={r.item.id}"
										class="row sub"
										class:on={sheet?.type === 'item' && sheet.id === r.item.id}
										aria-current={sheet?.type === 'item' && sheet.id === r.item.id ? 'true' : undefined}
										data-sveltekit-reset="false"
									>
										<span class="n">{r.item.name}</span>
										{@render itemMeta(r)}
										<span class="a num">{chf(forPeriod(r.value))}</span>
									</a>
								</li>
							{:else}
								<li>
									<a href="/posten?neu=1&kategorie={g.category.id}" class="row sub" data-sveltekit-reset="false">
										<span class="soft">Noch keine Posten. <span class="link">Posten hinzufügen</span></span>
									</a>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{/each}

			{#if inactive.length}
				<details>
					<summary class="gh">
						<ChevronRight size={16} strokeWidth={1.75} class="chev" />
						<span class="flex-1">Nicht mehr aktiv <span class="c">{inactive.length}</span></span>
					</summary>
					<ul>
						{#each inactive as r (r.item.id)}
							{@const upcoming = nextVersion(r.item.versions)}
							<li>
								<a href="/posten?posten={r.item.id}" class="row sub" class:on={sheet?.type === 'item' && sheet.id === r.item.id} data-sveltekit-reset="false">
									<span class="n">{r.item.name}</span>
									<span class="m">
										{upcoming ? `startet ${monthLabel(upcoming.from)}` : r.last ? `seit ${monthLabel(r.last.from)}` : 'ohne Betrag'}
									</span>
								</a>
							</li>
						{/each}
					</ul>
				</details>
			{/if}
		{:else}
			{#each incomeGroups as g (g.type.value)}
				<section>
					<div class="gh"><h2>{g.type.label}</h2><span class="c">CHF {prefs.period === 'year' ? 'pro Jahr' : 'pro Monat'}</span></div>
					<ul>
						{#each g.rows as r (r.source.id)}
							<li>
								<a href="/posten?einkommen={r.source.id}" class="row" class:on={sheet?.type === 'income' && sheet.id === r.source.id} data-sveltekit-reset="false">
									<span class="n">{r.source.name}</span>
									<span class="m">
										{chfExact(r.version!.amount)} {intervalLabel(r.version!.interval)}{r.version!.thirteenth ? ', 13 Mal im Jahr' : ''}{r.source.counted ? '' : ', nicht im Budget'}
									</span>
									<span class="a num">{chf(forPeriod(r.value))}</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{:else}
				<div class="empty">
					<p class="read soft">Noch kein Einkommen erfasst. Mit deinem Lohn zeigt die Übersicht, was frei bleibt.</p>
					<a href={newHref} class="btn">Einkommen erfassen</a>
				</div>
			{/each}

			{#if inactiveIncome.length}
				<details>
					<summary class="gh">
						<ChevronRight size={16} strokeWidth={1.75} class="chev" />
						<span class="flex-1">Nicht mehr aktiv <span class="c">{inactiveIncome.length}</span></span>
					</summary>
					<ul>
						{#each inactiveIncome as r (r.source.id)}
							<li><a href="/posten?einkommen={r.source.id}" class="row" data-sveltekit-reset="false"><span class="n">{r.source.name}</span></a></li>
						{/each}
					</ul>
				</details>
			{/if}
		{/if}
	</div>

	{#if sheet}
		{#key `${sheet.type}-${sheet.id}`}
			<Detail
				title={sheet.type === 'income' ? (editingIncome?.name ?? 'Neues Einkommen') : (editingItem?.name ?? 'Neuer Posten')}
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
