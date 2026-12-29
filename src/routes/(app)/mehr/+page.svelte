<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Compass from '@lucide/svelte/icons/compass';
	import LogOut from '@lucide/svelte/icons/log-out';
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

<Head title="Mehr" />
<div class="spl">
	<div class="mainp">
		<ul class="border-t border-rule md:border-0">
			{#each links as l (l.href)}
				<li>
					<a href={l.href} class="row grid-cols-[auto_minmax(0,1fr)_auto]!">
						<l.icon size={20} strokeWidth={1.75} class="soft" />
						<span><span class="n block">{l.label}</span><span class="meta block">{l.note}</span></span>
						<ChevronRight size={18} class="soft" />
					</a>
				</li>
			{/each}
		</ul>
		<div class="sec narrow">
			<p class="label">Darstellung</p>
			<ThemeChoice />
			<form method="post" action="/einstellungen?/logout" class="mt-6">
				<button class="btn"><LogOut size={17} strokeWidth={1.75} />Abmelden</button>
			</form>
			<p class="meta mt-6">Angemeldet als {data.user.username}. Version {VERSION}</p>
		</div>
	</div>
</div>
