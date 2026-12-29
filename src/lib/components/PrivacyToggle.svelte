<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import { privacy, setPrivacy } from '#lib/privacy.svelte.ts';
	import { useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();
</script>

<button
	type="button"
	onclick={() => setPrivacy(!privacy.on)}
	class="ib"
	aria-pressed={privacy.on}
	aria-label={t.privacy.hide}
	title={privacy.on ? t.privacy.show : t.privacy.hide}
>
	{#if privacy.on}<EyeOff size={19} strokeWidth={1.75} />{:else}<Eye size={19} strokeWidth={1.75} />{/if}
</button>
