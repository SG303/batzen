<script lang="ts" generics="T extends string">
	/** A choice as words in a line; the chosen one has the accent bar. */
	let {
		options,
		value = $bindable(),
		label,
		low = false
	}: {
		options: { value: T; label: string }[];
		value: T;
		label: string;
		/** A second choice beside another one: only weight marks the chosen word */
		low?: boolean;
	} = $props();
</script>

<div role="radiogroup" aria-label={label} class="seg" class:low>
	{#each options as option (option.value)}
		<button type="button" role="radio" aria-checked={value === option.value} onclick={() => (value = option.value)}>
			{option.label}
		</button>
	{/each}
</div>
