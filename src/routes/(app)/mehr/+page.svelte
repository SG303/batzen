<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Compass from '@lucide/svelte/icons/compass';
	import Settings from '@lucide/svelte/icons/settings-2';
	import Head from '#lib/components/Head.svelte';
	import LanguageChoice from '#lib/components/LanguageChoice.svelte';
	import ThemeChoice from '#lib/components/ThemeChoice.svelte';
	import { VERSION } from '#lib/version.ts';
	import type { PageProps } from './$types';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { data }: PageProps = $props();

	const links = [
		{ href: '/verlauf', label: t.nav.history, note: t.more.historyHint, icon: ChartColumn },
		{ href: '/planen', label: t.nav.planning, note: t.more.planningHint, icon: Compass },
		{ href: '/einstellungen', label: t.nav.settings, note: t.more.settingsHint, icon: Settings }
	];
</script>

<svelte:head><title>{t.more.title} · Batzen</title></svelte:head>

<div class="spl"><div class="mainp"><div class="page">
	<Head title={t.more.title} privacy={false} />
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
	<p class="label mt-8 mb-0!">{t.theme.label}</p>
	<ThemeChoice />
	<p class="label mt-6 mb-0!">{t.language.label}</p>
	<LanguageChoice />
	<form method="post" action="/einstellungen?/logout" class="mt-6"><button class="textbtn">{t.settings.logout}</button></form>
	<p class="meta mt-6">{t.more.account(data.user.username, VERSION)}</p>
</div></div></div>
