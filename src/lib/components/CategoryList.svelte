<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { slide } from 'svelte/transition';
	import { intervalLabel, type CategorySummary } from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, chfExact, percent } from '#lib/money.ts';
	import { forPeriod, prefs } from '#lib/prefs.svelte.ts';

	let { categories, income }: { categories: CategorySummary[]; income: number } = $props();

	let open = $state<number | null>(null);

	type SortKey = 'name' | 'amount';
	let sort = $state<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null);

	/** First click: A to Z, or largest first for numbers. Clicking again reverses. */
	function sortBy(key: SortKey) {
		if (sort?.key === key) sort = { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' };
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

{#snippet head(key: SortKey, label: string, align: string)}
	{@const active = sort?.key === key}
	<span class={align}>
		<button
			type="button"
			class="inline-flex min-h-11 md:min-h-6 items-center gap-1 hover:text-ink {active ? 'text-ink' : ''}"
			aria-label="Nach {key === 'name' ? 'Name' : 'Betrag'} sortieren{active ? (sort?.dir === 'asc' ? ', aufsteigend' : ', absteigend') : ''}"
			onclick={() => sortBy(key)}
		>
			{label}
			{#if active && sort?.dir === 'asc'}
				<ArrowUp size={13} />
			{:else if active}
				<ArrowDown size={13} />
			{:else}
				<ArrowUpDown size={13}  />
			{/if}
		</button>
	</span>
{/snippet}

<div>
	<div class="cr head">
		<span class="swatch opacity-0"></span>
		{@render head('name', 'Kategorie', '')}
		{@render head('amount', prefs.period === 'year' ? 'CHF pro Jahr' : 'CHF pro Monat', 'text-right')}
		<span class="text-right">Anteil</span>
	</div>
	{#each rows as c (c.category.id)}
		{@const expanded = open === c.category.id}
		<button type="button" class="cr" aria-expanded={expanded} onclick={() => (open = expanded ? null : c.category.id)}>
			<span class="swatch" style="background: {catColor(c.category.color)}"></span>
			<span class="flex min-w-0 items-center gap-2">
				<span class="min-w-0 font-medium [overflow-wrap:anywhere]">{c.category.name}</span>
				<span class="soft">{c.items.length}</span>
				<ChevronRight size={15} class="soft flex-none transition-transform {expanded ? 'rotate-90' : ''}" />
			</span>
			<span class="num text-right">{chf(forPeriod(c.monthly.mine))}</span>
			<span class="num soft text-right">{percent(c.monthly.mine, income)}</span>
		</button>

		{#if expanded}
			<ul transition:slide={{ duration: 180 }}>
				{#each sorted(c.items, (x) => x.item.name, (x) => x.monthly.mine) as s (s.item.id)}
					{@const shared = s.current && s.current.share < 100}
					<li class="cr">
						<span class="swatch opacity-0"></span>
						<span class="min-w-0">
							<span class="block [overflow-wrap:anywhere]">{s.item.name}</span>
							<span class="meta block">
								{#if s.current}
									{s.item.kind === 'variable' ? 'ca. ' : ''}{chfExact(s.current.amount)} {intervalLabel(s.current.interval)}{shared
										? `, dein Anteil ${s.current.share} %`
										: ''}
								{:else}
									nicht mehr aktiv
								{/if}
							</span>
						</span>
						<span class="num text-right">{chf(forPeriod(s.monthly.mine))}</span>
						<span class="num soft text-right">{percent(s.monthly.mine, income)}</span>
					</li>
				{/each}
			</ul>
		{/if}
	{/each}
</div>
