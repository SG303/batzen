<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { guardUnsaved } from '#lib/unsaved.ts';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		ASSET_TYPES,
		assetTypeInfo,
		checkInPerformance,
		currentMonth,
		emergencyMonths,
		lastVersionUpTo,
		monthLabel,
		summarizeAssets,
		summarizeMonth,
		versionAt,
		yearEndAssets,
		type Asset
	} from '#lib/domain.ts';
	import { chf, chfDelta, chfExact, decimal, percent } from '#lib/money.ts';
	import Head from '#lib/components/Head.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import AssetSheet from '#lib/components/AssetSheet.svelte';
	import AssetBand from '#lib/components/AssetBand.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const budget = $derived(data.data);
	const today = currentMonth();

	/** The open asset is part of the URL: ?anlage=ID or ?neu */
	const sheet = $derived.by((): { id: number | null } | null => {
		const id = Number(page.url.searchParams.get('anlage'));
		if (page.url.searchParams.has('anlage')) return budget.assets.some((a) => a.id === id) ? { id } : null;
		return page.url.searchParams.has('neu') ? { id: null } : null;
	});
	let sheetDirty = $state(false);
	const close = () => goto('/vermoegen', { reset: false });
	/** After saving, deleting or cancelling: closes without asking */
	function done() {
		sheetDirty = false;
		return close();
	}

	guardUnsaved(
		() => sheetDirty,
		() => (sheetDirty = false)
	);

	const s = $derived(summarizeAssets(budget.assets, today));
	const spending = $derived(summarizeMonth(budget, today).spending);
	const months = $derived(emergencyMonths(s.cash, spending));
	const history = $derived(yearEndAssets(budget.assets, today).reverse());

	/** Market performance per asset between the last two check-ins. */
	const lastTwo = $derived(
		[...budget.checkIns].sort((a, b) => a.asOf.localeCompare(b.asOf) || a.id - b.id).slice(-2)
	);
	const performance = $derived(
		lastTwo.length === 2
			? new Map(checkInPerformance(lastTwo[1], lastTwo[0], budget).map((p) => [p.id, p]))
			: new Map()
	);
	const period = $derived(
		lastTwo.length === 2 ? `${monthLabel(lastTwo[0].asOf, true)} bis ${monthLabel(lastTwo[1].asOf, true)}` : ''
	);

	const groups = $derived(
		ASSET_TYPES.map((t) => {
			const rows = s.assets.filter((r) => r.asset.type === t.value);
			return { type: t, rows, sum: rows.reduce((a, r) => a + r.balance, 0) };
		}).filter((g) => g.rows.length)
	);
	const inactive = $derived(budget.assets.filter((a) => !versionAt(a.versions, today)));

	const providers = $derived([
		...new Set(budget.assets.map((a) => a.provider?.trim()).filter((p): p is string => !!p))
	]);
	const editing = $derived<Asset | null>(
		sheet?.id ? (budget.assets.find((a) => a.id === sheet!.id) ?? null) : null
	);

	const upcoming = (a: Asset) =>
		a.versions.filter((v) => v.from > today).sort((x, y) => x.from.localeCompare(y.from))[0];

	/** Provider, note and when the balance was last entered. */
	function detail(a: Asset): string {
		const last = lastVersionUpTo(a.versions, today);
		const next = upcoming(a);
		const parts = [a.provider, a.note].filter(Boolean);
		if (last) parts.push(`Saldo von ${monthLabel(last.from, true)}`);
		if (next) parts.push(`neuer Saldo ab ${monthLabel(next.from, true)}`);
		return parts.join(', ');
	}
</script>

<svelte:head><title>Vermögen · Batzen</title></svelte:head>

<Head title="Vermögen">
	<a href="/vermoegen?neu=1" class="btn {sheet || !budget.assets.length ? '' : 'btn-primary'}"><Plus size={18} strokeWidth={1.75} />Neue Anlage</a>
</Head>

<div class="spl" class:open={!!sheet}>
	<div class="mainp">
		{#if budget.assets.length === 0}
			<section class="empty">
				<h2 class="text-[1.25rem]!">Noch keine Konten und Anlagen</h2>
				<p class="read soft">
					Erfasse deine Konten, die 3. Säule, die Pensionskasse und dein Depot mit dem aktuellen Saldo.
					Beim Check-in bestätigst du die Salden, so entsteht mit der Zeit ein Verlauf.
				</p>
				{#if !sheet}<a href="/vermoegen?neu=1" class="btn btn-primary">Erste Anlage erfassen</a>{/if}
			</section>
		{:else}
			<section class="top1" aria-label="Vermögen {monthLabel(today)}">
				<div>
					{#if s.total <= 0}
						<p class="text-[1.25rem] font-semibold tracking-tight">Für {monthLabel(today)} ist kein Saldo erfasst.</p>
					{:else}
						<p class="hero"><span class="text-accent">{chf(s.total)}</span><small>CHF</small></p>
						<p class="meta mt-2">
							{s.tied > 0 ? `Davon ${chf(s.free)} frei verfügbar` : 'Alles frei verfügbar'}, Stand {monthLabel(today)}
						</p>
					{/if}
				</div>
				{#if s.total > 0}<div><AssetBand summary={s} /></div>{/if}
				<div>
					<p>
						{#if months === null}
							Sobald du Ausgaben erfasst hast, siehst du hier, wie lange dein Geld auf Konten reichen würde.
						{:else if s.cash <= 0}
							Auf Konten liegt nichts. Für den Notgroschen zählt nur Geld auf Konten und Sparkonten.
						{:else}
							Notgroschen: <span class="font-semibold">{decimal(months)} Monate</span>
						{/if}
					</p>
					<p class="meta mt-1">
						Konten und Sparkonten geteilt durch deine Ausgaben ohne Sparen{months !== null ? `, ${chf(spending)} im Monat` : ''}.
					</p>
				</div>
			</section>

			{#each groups as g (g.type.value)}
				<section>
					<div class="gh">
						<h2>{g.type.label} <span class="c">{g.rows.length}</span></h2>
						<span class="num">{chf(g.sum)}</span>
					</div>
					<ul>
						{#each g.rows as r (r.asset.id)}
							{@const perf = performance.get(r.asset.id)}
							<li>
								<a href="/vermoegen?anlage={r.asset.id}" class="row" class:on={sheet?.id === r.asset.id} data-sveltekit-reset="false">
									<span class="n">{r.asset.name}</span>
									<span class="m">
										<span>{detail(r.asset)}</span>
										{#if perf}
											<span>Markt {chfDelta(perf.market)}, eingezahlt {chf(perf.paidIn)} ({period})</span>
										{/if}
									</span>
									<span class="a num">{chfExact(r.balance)}</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/each}

			{#if inactive.length}
				<details>
					<summary class="gh">
						<ChevronRight size={16} strokeWidth={1.75} class="chev" />
						<span class="flex-1">Aufgelöst oder noch nicht eröffnet <span class="c">{inactive.length}</span></span>
					</summary>
					<ul>
						{#each inactive as a (a.id)}
							{@const next = upcoming(a)}
							{@const last = lastVersionUpTo(a.versions, today)}
							<li>
								<a href="/vermoegen?anlage={a.id}" class="row" class:on={sheet?.id === a.id} data-sveltekit-reset="false">
									<span class="n">{a.name}</span>
									<span class="m">{next ? `ab ${monthLabel(next.from)}` : last ? `aufgelöst ${monthLabel(last.from)}` : ''}</span>
								</a>
							</li>
						{/each}
					</ul>
				</details>
			{/if}

			{#if history.length}
				<section aria-labelledby="year-end">
					<div class="gh"><h2 id="year-end">Vermögen per Jahresende</h2><span class="c">CHF</span></div>
					<table class="tbl dense num">
						<thead>
							<tr><th>Stand</th><th>Total</th><th>Frei</th><th>Gebunden</th><th>Differenz</th></tr>
						</thead>
						<tbody>
							{#each history as y, i (y.year)}
								{@const before = history[i + 1]}
								<tr>
									<th scope="row">{y.month.endsWith('-12') && y.month !== today ? `31.12.${y.year}` : monthLabel(y.month, true)}</th>
									<td class="font-semibold!">{chf(y.total)}</td>
									<td>{chf(y.free)}</td>
									<td class="soft">{chf(y.tied)}</td>
									<td class="soft">{before ? chfDelta(y.total - before.total) : '–'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
					<p class="meta px-(--gutter) py-3">
						Stand am 31. Dezember, zum Beispiel für die Steuererklärung. Das laufende Jahr zeigt den
						heutigen Stand. Fehlt ein Saldo, zählt der letzte davor.
					</p>
				</section>
			{/if}
		{/if}
	</div>

	{#if sheet}
		{#key sheet.id}
			<Detail title={editing?.name ?? 'Neue Anlage'} onclose={close}>
				<AssetSheet asset={editing} {providers} items={budget.items} onclose={done} bind:dirty={sheetDirty} />
			</Detail>
		{/key}
	{:else if s.total > 0}
		<div class="pane">
			<section aria-labelledby="by-type">
				<div class="gh"><h2 id="by-type">Nach Art</h2><span class="c">CHF</span></div>
				<ul>
					{#each s.byType as t (t.type)}
						{@const info = assetTypeInfo(t.type)}
						<li class="cr grid-cols-[minmax(0,1fr)_auto_3.6rem]!">
							<span class="min-w-0">{info.label}{#if info.tied}<span class="meta block">gebunden</span>{/if}</span>
							<span class="num text-right">{chf(t.total)}</span>
							<span class="num soft text-right">{percent(t.total, s.total)}</span>
						</li>
					{/each}
				</ul>
			</section>
			<section aria-labelledby="by-provider">
				<div class="gh"><h2 id="by-provider">Nach Anbieter</h2><span class="c">CHF</span></div>
				<ul>
					{#each s.byProvider as p (p.provider)}
						<li class="cr grid-cols-[minmax(0,1fr)_auto_3.6rem]!">
							<span class="min-w-0">{p.provider}</span>
							<span class="num text-right">{chf(p.total)}</span>
							<span class="num soft text-right">{percent(p.total, s.total)}</span>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	{/if}
</div>
