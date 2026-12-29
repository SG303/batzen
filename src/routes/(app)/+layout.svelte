<script lang="ts">
	import { page } from '$app/state';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import House from '@lucide/svelte/icons/house';
	import List from '@lucide/svelte/icons/list';
	import Landmark from '@lucide/svelte/icons/landmark';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Compass from '@lucide/svelte/icons/compass';
	import Settings from '@lucide/svelte/icons/settings-2';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { chrome } from '#lib/chrome.svelte.ts';
	import { afterNavigate } from '$app/navigation';
	import SessionSheet from '#lib/components/SessionSheet.svelte';
	import Messages from '#lib/components/Messages.svelte';
	import { VERSION } from '#lib/version.ts';
	import { checkInReminder, currentMonth } from '#lib/domain.ts';
	import { loadPrefs, prefs, savePrefs } from '#lib/prefs.svelte.ts';
	import { onMount } from 'svelte';
	import { tick } from 'svelte';
	import type { LayoutProps, Snapshot } from './$types';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();

	let { children, data }: LayoutProps = $props();

	let prefsReady = false;
	onMount(() => {
		loadPrefs();
		prefsReady = true;
	});
	$effect(() => {
		JSON.stringify(prefs);
		if (prefsReady) savePrefs();
	});

	const nav = [
		{ href: '/', label: t.nav.overview, icon: House },
		{ href: '/posten', label: t.nav.items, icon: List },
		{ href: '/vermoegen', label: t.nav.assets, icon: Landmark },
		{ href: '/verlauf', label: t.nav.history, icon: ChartColumn },
		{ href: '/planen', label: t.nav.planning, icon: Compass },
		{ href: '/check-in', label: t.nav.checkIn, icon: CircleCheck }
	];

	/** A dot on "Check-in" once the last one is a while ago, on every page */
	const checkInDue = $derived(
		data.data.items.length + data.data.incomes.length > 0 && checkInReminder(data.data.checkIns, currentMonth(), data.startedMonth).due
	);
	const due = (href: string) => href === '/check-in' && checkInDue;

	const isActive = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);

	/** Five entries on the phone; the fifth holds the rest */
	const tabs = [nav[0], nav[1], nav[2], nav[5], { href: '/mehr', label: t.nav.more, icon: Ellipsis }];
	const tabActive = (href: string) =>
		href === '/mehr' ? ['/mehr', '/verlauf', '/planen', '/einstellungen'].some((h) => page.url.pathname.startsWith(h)) : isActive(href);

	// On the PC the surfaces scroll, not the page: a new page starts at the top, and going back
	// returns to the old position (SvelteKit only does that for the page itself).
	const pane = () => document.querySelector<HTMLElement>('.mainp');
	afterNavigate(({ from, to }) => {
		if (from?.url.pathname !== to?.url.pathname) pane()?.scrollTo(0, 0);
	});
	export const snapshot: Snapshot<number> = {
		capture: () => pane()?.scrollTop ?? 0,
		restore: (top) => tick().then(() => pane()?.scrollTo(0, top))
	};
</script>

<a class="skip" href="#inhalt">{t.nav.skip}</a>
<div class="app" class:bare={chrome.focus}>
	{#if !chrome.focus}
		<div class="side">
			<a href="/" class="brand" aria-label={t.nav.home}><Logo />Batzen</a>
			<nav class="contents" aria-label={t.nav.label}>
				{#each nav as item (item.href)}
					{@const Icon = item.icon}
					<a href={item.href} class="it" aria-current={isActive(item.href) ? 'page' : undefined}>
						<Icon size={17} strokeWidth={1.75} />{item.label}
						{#if due(item.href)}<span class="bd" aria-hidden="true"></span><span class="sr-only">{t.nav.due}</span>{/if}
					</a>
				{/each}
				<a href="/einstellungen" class="it mt-auto!" aria-current={isActive('/einstellungen') ? 'page' : undefined}>
					<Settings size={17} strokeWidth={1.75} />{t.nav.settings}
				</a>
			</nav>
			<div class="foot"><span>v{VERSION}</span><ThemeToggle /></div>
		</div>
	{/if}

	<main class="main" id="inhalt" tabindex="-1" style="outline: none">
		{@render children()}
	</main>
</div>

<Messages undo={data.undo} />
<SessionSheet user={data.user} />

{#if !chrome.focus}
	<nav class="dock print:hidden" aria-label={t.nav.label}>
		{#each tabs as item (item.href)}
			{@const Icon = item.icon}
			<a href={item.href} aria-current={tabActive(item.href) ? 'page' : undefined}>
				<span class={due(item.href) ? 'dot' : ''}><Icon size={22} strokeWidth={1.75} /></span>
				<span>{item.label}{#if due(item.href)}<span class="sr-only">{t.nav.due}</span>{/if}</span>
			</a>
		{/each}
	</nav>
{/if}
