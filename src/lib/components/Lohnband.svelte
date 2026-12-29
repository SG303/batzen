<script lang="ts">
	import type { CategorySummary } from '#lib/domain.ts';
	import { catColor } from '#lib/categories.ts';
	import { chf, percent } from '#lib/money.ts';
	import { forPeriod } from '#lib/prefs.svelte.ts';

	/**
	 * The income as one band: each category takes its share from the left, what stays empty
	 * on the right is what is left over. All values are monthly, own share.
	 */
	let {
		income,
		categories,
		scale: sharedScale
	}: {
		income: number;
		categories: CategorySummary[];
		/** Full width in Rappen, to compare several bands; defaults to the larger of income and spending */
		scale?: number;
	} = $props();

	const out = $derived(categories.reduce((a, c) => a + c.monthly.mine, 0));
	const scale = $derived(Math.max(income, out, 1));
	/** Share of the available width this band takes when compared with others */
	const extent = $derived(scale / Math.max(sharedScale ?? 0, scale));
	const free = $derived(income - out);
	const over = $derived(out > income);

	let width = $state(0);
	let active = $state<number | null>(null);
	let tipX = $state(0);

	type Segment = { key: number; name: string; color: string; value: number; left: number; w: number };

	const segments = $derived.by(() => {
		let left = 0;
		return categories
			.filter((c) => c.monthly.mine > 0)
			.map((c): Segment => {
				const w = c.monthly.mine / scale;
				const s = { key: c.category.id, name: c.category.name, color: catColor(c.category.color), value: c.monthly.mine, left, w };
				left += w;
				return s;
			});
	});

	const activeSegment = $derived(segments.find((s) => s.key === active) ?? null);

	// Only label segments that comfortably fit their text below the band.
	// The free amount is always labelled at the right edge; keep clear of it.
	const freeLabel = $derived(!over && free > 0);
	const labelled = $derived(
		segments.filter((s) => s.w * width >= Math.max(s.name.length * 7.4, 44) + 8 && (!freeLabel || s.left * width + s.name.length * 6.8 < width - 48))
	);

	function pick(e: PointerEvent) {
		const x = (e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left) / width;
		const s = segments.find((s) => x >= s.left && x < s.left + s.w);
		if (s) show(s);
		else active = null;
	}

	function step(e: KeyboardEvent) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d || !segments.length) return;
		e.preventDefault();
		const i = segments.findIndex((s) => s.key === active);
		show(segments[i < 0 ? (d > 0 ? 0 : segments.length - 1) : Math.min(Math.max(i + d, 0), segments.length - 1)]);
	}

	function show(s: Segment) {
		active = s.key;
		tipX = (s.left + s.w / 2) * width;
	}
</script>

<div class="relative" style="width: {extent * 100}%" bind:clientWidth={width}>
	<!-- One target for the whole band: small categories are too thin to hit. Pointer or arrow keys pick one. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="flex h-12 gap-[2px]"
		role="group"
		tabindex="0"
		aria-label="Aufteilung des Einkommens: {segments.map((s) => `${s.name} CHF ${chf(forPeriod(s.value))}, ${percent(s.value, income)}`).join('; ')}"
		onpointermove={pick}
		onpointerdown={pick}
		onpointerleave={() => (active = null)}
		onblur={() => (active = null)}
		onkeydown={step}
	>
		{#each segments as s (s.key)}
			<span
				class="h-full min-w-[3px] rounded-[2px] transition-opacity first:rounded-l-[8px] {active !== null && active !== s.key ? 'opacity-55' : ''}"
				style="width: {s.w * 100}%; background: {s.color}"
			></span>
		{/each}
		{#if freeLabel}<span class="min-w-[3px] flex-1 rounded-[2px] rounded-r-[8px] border-[1.5px] border-dashed border-rule-strong"></span>{/if}
	</div>

	{#if over}
		<div
			class="pointer-events-none absolute -top-2 -bottom-2 w-[2px] rounded-full bg-ink"
			style="left: calc({(income / scale) * 100}% - 1px)"
			aria-hidden="true"
		></div>
	{/if}

	{#if activeSegment}
		<div
			class="tip bottom-full mb-2 -translate-x-1/2 whitespace-nowrap"
			style="left: clamp(110px, {tipX}px, calc(100% - 110px))"
			role="tooltip"
		>
			<div class="text-[1.0625rem] font-semibold">CHF {chf(forPeriod(activeSegment.value))}</div>
			<div class="flex items-center gap-2 text-[0.8125rem] text-ink-2">
				<span class="h-[2px] w-3 rounded-full" style="background: {activeSegment.color}"></span>
				{activeSegment.name}, {percent(activeSegment.value, income)}
			</div>
		</div>
	{/if}

	<div class="relative mt-2 h-9 text-[length:var(--text-xs)]" aria-hidden="true">
		{#each labelled as s (s.key)}
			<div class="absolute top-0 pr-2" style="left: {s.left * 100}%; max-width: {s.w * 100}%">
				<div class="truncate text-ink-2">{s.name}</div>
				<div class="num text-[length:var(--text-s)] font-semibold">{chf(forPeriod(s.value))}</div>
			</div>
		{/each}
		{#if freeLabel}
			<div class="absolute top-0 right-0 text-right">
				<div class="text-ink-2">frei</div>
				<div class="num text-[length:var(--text-s)] font-semibold text-accent">{chf(forPeriod(free))}</div>
			</div>
		{/if}
		{#if over}
			<div class="absolute top-0 text-ink-2" style="left: {(income / scale) * 100}%; transform: translateX(-100%)">
				<div class="pr-2 text-right">Einkommen</div>
			</div>
		{/if}
	</div>
</div>
