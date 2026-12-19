<script lang="ts">
	import { slide } from 'svelte/transition';
	import { type Snippet } from 'svelte';

	type DeployCheckTypes = {
		name: string;
		help?: string;
		checked: boolean;
		children?: Snippet;
	};

	let { name, help, checked = $bindable(), children = undefined }: DeployCheckTypes = $props();

	const id = $props.id();
</script>

<div class="setting">
	<label for={id}>
		<input {id} class="checkbox" type="checkbox" bind:checked />
		<span
			><strong>{name}</strong>{#if help}<small>{help}</small>{/if}</span
		>
	</label>
	{#if children && checked}<div transition:slide class="pt-3">{@render children()}</div>{/if}
</div>

<style>
	.setting {
		padding: 16px 20px;
		min-width: 0;
		border-top: 1px solid var(--border);
	}
	label {
		display: flex;
		gap: 11px;
		cursor: pointer;
		align-items: flex-start;
		overflow-wrap: anywhere;
	}
	input {
		margin-top: 3px;
	}
	strong {
		font-size: 14px;
		font-weight: 600;
	}
	small {
		display: block;
		color: var(--subtle);
		font-size: 12px;
		line-height: 1.5;
		margin-top: 4px;
	}
	@media (max-width: 640px) {
		.setting {
			padding: 13px;
		}
	}
</style>
