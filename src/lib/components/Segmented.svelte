<script lang="ts" generics="T extends string">
	/** A choice as words in a line; the chosen one has the accent bar. */
	let {
		options,
		value = $bindable(),
		label,
		low = false
	}: {
		/** `lang` when the label is in another language than the page */
		options: { value: T; label: string; lang?: string }[];
		value: T;
		label: string;
		/** A second choice beside another one: only weight marks the chosen word */
		low?: boolean;
	} = $props();
</script>

<div role="radiogroup" aria-label={label} class="seg" class:low>
	{#each options as option (option.value)}
		<button type="button" role="radio" aria-checked={value === option.value} lang={option.lang} onclick={() => (value = option.value)}>
			{option.label}
		</button>
	{/each}
</div>
