<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Compass from '@lucide/svelte/icons/compass';
	import Settings from '@lucide/svelte/icons/settings-2';
	import Head from '#lib/components/Head.svelte';
	import ThemeChoice from '#lib/components/ThemeChoice.svelte';
	import { VERSION } from '#lib/version.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const links = [
		{ href: '/verlauf', label: 'Verlauf', note: 'Jahre vergleichen, Jahresrückblick', icon: ChartColumn },
		{ href: '/planen', label: 'Planen', note: 'Sparziele und Was wäre wenn', icon: Compass },
		{ href: '/einstellungen', label: 'Einstellungen', note: 'Kategorien, Daten, Konto, Benutzer', icon: Settings }
	];
</script>

<svelte:head><title>Mehr · Batzen</title></svelte:head>

<div class="spl"><div class="mainp"><div class="page">
	<Head title="Mehr" privacy={false} />
	<ul class="mt-5">
		{#each links as l (l.href)}
			<li>
				<a href={l.href} class="line grid-cols-[auto_minmax(0,1fr)]! tall">
					<l.icon size={22} strokeWidth={1.75} class="soft" />
					<span class="k">{l.label}<small>{l.note}</small></span>
				</a>
			</li>
		{/each}
	</ul>
	<p class="label mt-8 mb-0!">Darstellung</p>
	<ThemeChoice />
	<form method="post" action="/einstellungen?/logout" class="mt-6"><button class="textbtn">Abmelden</button></form>
	<p class="meta mt-6">Angemeldet als {data.user.username}. Version {VERSION}</p>
</div></div></div>
