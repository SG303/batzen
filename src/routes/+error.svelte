<script lang="ts">
	import { page } from '$app/state';
	import { messageText, useTexts } from '#lib/i18n/index.ts';

	const t = useTexts();
	const code = $derived(page.error?.code);
</script>

<h1>{page.status}</h1>
<p>{code ? messageText(t, { code }) : page.error?.message}</p>
