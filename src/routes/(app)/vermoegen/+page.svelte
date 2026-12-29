<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { guardUnsaved } from '#lib/unsaved.ts';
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
	import { chf, chfDelta, decimal, percent } from '#lib/money.ts';
	import PerformanceList from '#lib/components/PerformanceList.svelte';
	import Topic from '#lib/components/Topic.svelte';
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

	/** Contributions and market between the last two check-ins */
	const lastTwo = $derived(
		[...budget.checkIns].sort((a, b) => a.asOf.localeCompare(b.asOf) || a.id - b.id).slice(-2)
	);
	const performance = $derived(lastTwo.length === 2 ? checkInPerformance(lastTwo[1], lastTwo[0], budget) : []);
	const market = $derived(performance.reduce((a, p) => a + p.market, 0));

	/** In the order of the types, so accounts come first */
	const rows = $derived(ASSET_TYPES.flatMap((t) => s.assets.filter((r) => r.asset.type === t.value)));
	const inactive = $derived(budget.assets.filter((a) => !versionAt(a.versions, today)));

	const providers = $derived([
		...new Set(budget.assets.map((a) => a.provider?.trim()).filter((p): p is string => !!p))
	]);
	const editing = $derived<Asset | null>(
		sheet?.id ? (budget.assets.find((a) => a.id === sheet!.id) ?? null) : null
	);

	const upcoming = (a: Asset) =>
		a.versions.filter((v) => v.from > today).sort((x, y) => x.from.localeCompare(y.from))[0];

	/** Where the money is, unless the name already says so, and a balance that is still to come */
	function detail(a: Asset): string {
		const next = upcoming(a);
		return [a.provider === a.name ? '' : a.provider, next ? `neuer Saldo ab ${monthLabel(next.from)}` : ''].filter(Boolean).join(', ');
	}
	const largest = $derived([...s.byType].sort((a, b) => b.total - a.total)[0]);
	const yearDelta = $derived(history.length > 1 ? history[0].total - history[1].total : null);
</script>

<svelte:head><title>Vermögen · Batzen</title></svelte:head>

<div class="spl" class:open={!!sheet}>
	<div class="mainp"><div class="page">
		<Head title="Vermögen">
			<a href="/vermoegen?neu=1" class="btn {sheet || !budget.assets.length ? '' : 'btn-primary'}" data-sveltekit-reset="false"><Plus size={18} strokeWidth={1.75} />Neue Anlage</a>
		</Head>

		{#if budget.assets.length === 0}
			<section class="mt-[10vh] grid justify-items-start gap-5">
				<h2 class="lead">Noch keine Konten und Anlagen</h2>
				<p class="read soft">
					Erfasse deine Konten, die 3. Säule, die Pensionskasse und dein Depot mit dem aktuellen Saldo.
					Beim Check-in bestätigst du die Salden, so entsteht mit der Zeit ein Verlauf.
				</p>
				{#if !sheet}<a href="/vermoegen?neu=1" class="btn btn-primary">Erste Anlage erfassen</a>{/if}
			</section>
		{:else}
			<section class="mt-10 md:mt-16" aria-label="Vermögen {monthLabel(today)}">
				{#if s.total <= 0}
					<p class="lead">Für {monthLabel(today)} ist kein Saldo erfasst.</p>
				{:else}
					<div class="fit"><p class="big long" style="--n: {chf(s.total).length}">{chf(s.total)}</p></div>
					<p class="soft mt-4">{s.tied > 0 ? `davon ${chf(s.free)} Franken frei verfügbar` : 'Franken, alles frei verfügbar'}</p>
					<div class="mt-9 md:mt-12"><AssetBand summary={s} /></div>
				{/if}
			</section>

			<section class="mt-10 md:mt-14" aria-labelledby="list">
				<h2 id="list" class="mb-2">Konten und Anlagen</h2>
				<ul>
					{#each rows as r (r.asset.id)}
						<li>
							<a href="/vermoegen?anlage={r.asset.id}" class="line" class:on={sheet?.id === r.asset.id} aria-current={sheet?.id === r.asset.id ? 'true' : undefined} data-sveltekit-reset="false">
								<span class="k">{r.asset.name}{#if detail(r.asset)}<small>{detail(r.asset)}</small>{/if}</span>
								<span class="v num">{chf(r.balance)}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>

			<div class="mt-8">
				{#if s.total > 0}
					<Topic group="assets" title="Aufteilung" answer={largest ? `am meisten ${assetTypeInfo(largest.type).label}` : ''}>
						<h3 class="text-[length:inherit] font-semibold">Nach Art</h3>
						<dl>
							{#each s.byType as t (t.type)}
								{@const info = assetTypeInfo(t.type)}
								<div class="line"><dt class="k">{info.label}<small>{percent(t.total, s.total)}{info.tied ? ', gebunden' : ''}</small></dt><dd class="v num">{chf(t.total)}</dd></div>
							{/each}
						</dl>
						<h3 class="mt-6 text-[length:inherit] font-semibold">Nach Anbieter</h3>
						<dl>
							{#each s.byProvider as p (p.provider)}
								<div class="line"><dt class="k">{p.provider}<small>{percent(p.total, s.total)}</small></dt><dd class="v num">{chf(p.total)}</dd></div>
							{/each}
						</dl>
					</Topic>
				{/if}
				<Topic group="assets" title="Notgroschen" answer={months === null || s.cash <= 0 ? 'noch keiner' : `${decimal(months)} Monate`}>
					<p class="read soft">
						{#if months === null}
							Sobald du Ausgaben erfasst hast, siehst du hier, wie lange dein Geld auf Konten reichen würde.
						{:else if s.cash <= 0}
							Auf Konten liegt nichts. Für den Notgroschen zählt nur Geld auf Konten und Sparkonten.
						{:else}
							So lange reicht dein Geld auf Konten und Sparkonten, wenn du weiter {chf(spending)} Franken im Monat ausgibst, ohne zu sparen.
						{/if}
					</p>
				</Topic>
				{#if performance.length}
					<Topic group="assets" title="Einzahlungen und Markt" answer={`${chfDelta(market)} vom Markt`}>
						<p class="soft">Vom Check-in {monthLabel(lastTwo[0].asOf)} bis {monthLabel(lastTwo[1].asOf)}</p>
						<PerformanceList rows={performance} />
					</Topic>
				{/if}
				{#if history.length}
					<Topic group="assets" title="Vermögen per Jahresende" answer={yearDelta === null ? '' : `${chfDelta(yearDelta)} seit Ende ${history[1].year}`}>
						<table class="tbl num">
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
						<p class="meta mt-3 max-w-[65ch]">
							Stand am 31. Dezember, zum Beispiel für die Steuererklärung. Das laufende Jahr zeigt den
							heutigen Stand. Fehlt ein Saldo, zählt der letzte davor.
						</p>
					</Topic>
				{/if}
				{#if inactive.length}
					<Topic group="assets" title="Aufgelöst oder noch nicht eröffnet" answer={String(inactive.length)}>
						{#each inactive as a (a.id)}
							{@const next = upcoming(a)}
							{@const last = lastVersionUpTo(a.versions, today)}
							<a href="/vermoegen?anlage={a.id}" class="line" class:on={sheet?.id === a.id} data-sveltekit-reset="false">
								<span class="k">{a.name}<small>{next ? `ab ${monthLabel(next.from)}` : last ? `aufgelöst ${monthLabel(last.from)}` : ''}</small></span>
							</a>
						{/each}
					</Topic>
				{/if}
			</div>
		{/if}
	</div></div>

	{#if sheet}
		{#key sheet.id}
			<Detail title={editing?.name ?? 'Neue Anlage'} onclose={close}>
				<AssetSheet asset={editing} {providers} items={budget.items} onclose={done} bind:dirty={sheetDirty} />
			</Detail>
		{/key}
	{/if}
</div>
