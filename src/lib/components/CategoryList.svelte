<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import { slide } from 'svelte/transition';
	import { intervalLabel, type CategorySummary } from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfExact, percent } from '#lib/money.ts';
	import { forPeriod } from '#lib/prefs.svelte.ts';

	let { categories, income }: { categories: CategorySummary[]; income: number } = $props();

	let open = $state<number | null>(null);

	type SortKey = 'name' | 'amount';
	let sort = $state<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null);

	/** First click: A to Z, or largest first for the amount. Clicking again reverses. */
	function sortBy(key: SortKey | null) {
		if (!key) sort = null;
		else if (sort?.key === key) sort = { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' };
		else sort = { key, dir: key === 'name' ? 'asc' : 'desc' };
	}

	function sorted<T>(list: T[], name: (x: T) => string, amount: (x: T) => number): T[] {
		if (!sort) return list;
		const f = sort.dir === 'asc' ? 1 : -1;
		const cmp =
			sort.key === 'name'
				? (a: T, b: T) => name(a).localeCompare(name(b), 'de-CH')
				: (a: T, b: T) => amount(a) - amount(b);
		return [...list].sort((a, b) => f * cmp(a, b));
	}

	const rows = $derived(
		sorted(
			categories,
			(c) => c.category.name,
			(c) => c.monthly.mine
		)
	);
</script>

<div>
	{#each rows as c (c.category.id)}
		{@const expanded = open === c.category.id}
		<button type="button" class="line" aria-expanded={expanded} onclick={() => (open = expanded ? null : c.category.id)}>
			<span class="k flex items-center gap-3.5">
				<span class="swatch" style="background: {catColor(c.category.color)}"></span>
				<span>{c.category.name}{#if expanded}<span class="soft">, {percent(c.monthly.mine, income)} vom Lohn</span>{/if}</span>
			</span>
			<span class="v">{chf(forPeriod(c.monthly.mine))}</span>
		</button>
		{#if expanded}
			<ul class="mb-4 ml-[1.625rem]" transition:slide={{ duration: 180 }}>
				{#each sorted(c.items, (x) => x.item.name, (x) => x.monthly.mine) as s (s.item.id)}
					{@const shared = s.current && s.current.share < 100}
					<li class="line">
						<span class="k">
							{s.item.name}
							<small>
								{#if s.current}
									{s.item.kind === 'variable' ? 'ca. ' : ''}{chfExact(s.current.amount)} {intervalLabel(s.current.interval)}{shared ? `, dein Anteil ${s.current.share} %` : ''}
								{:else}nicht mehr aktiv{/if}
							</small>
						</span>
						<span class="v">{chf(forPeriod(s.monthly.mine))}</span>
					</li>
				{/each}
			</ul>
		{/if}
	{/each}
	<div class="mt-2 flex flex-wrap items-center gap-x-5 soft" role="group" aria-label="Sortieren">
		<span class="meta">Sortieren</span>
		{#each [{ key: null, label: 'Reihenfolge' }, { key: 'name', label: 'Name' }, { key: 'amount', label: 'Betrag' }] as const as o (o.label)}
			{@const active = (sort?.key ?? null) === o.key}
			<button
				type="button"
				class="inline-flex min-h-11 items-center gap-1 hover:text-ink {active ? 'font-semibold text-ink' : ''}"
				aria-pressed={active}
				aria-label={active && sort ? `${o.label}, ${sort.dir === 'asc' ? 'aufsteigend' : 'absteigend'}` : o.label}
				onclick={() => sortBy(o.key)}
			>
				{o.label}{#if active && sort}{#if sort.dir === 'asc'}<ArrowUp size={14} />{:else}<ArrowDown size={14} />{/if}{/if}
			</button>
		{/each}
	</div>
</div>
