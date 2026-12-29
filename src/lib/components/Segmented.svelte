<script lang="ts" generics="T extends string">
	let {
		options,
		value = $bindable(),
		label
	}: {
		options: { value: T; label: string }[];
		value: T;
		label: string;
	} = $props();
</script>

<div role="radiogroup" aria-label={label} class="seg">
	{#each options as option (option.value)}
		<button type="button" role="radio" aria-checked={value === option.value} onclick={() => (value = option.value)}>
			{option.label}
		</button>
	{/each}
</div>
