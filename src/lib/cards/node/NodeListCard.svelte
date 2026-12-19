<script lang="ts">
	import { AccordionItem } from '@skeletonlabs/skeleton';
	import type { Node } from '$lib/common/types';
	import NodeSummary from './NodeSummary.svelte';
	import NodeInfo from './NodeInfo.svelte';
	let {
		node,
		open = false,
		selectable = false,
		selected = false,
		onToggleSelect,
	}: {
		node: Node;
		open?: boolean;
		selectable?: boolean;
		selected?: boolean;
		onToggleSelect?: (nodeId: string) => void;
	} = $props();
</script>

<div class="node-row" class:selected>
	{#if selectable}<input
			type="checkbox"
			class="checkbox"
			aria-label={node.givenName || node.name}
			checked={selected}
			onchange={() => onToggleSelect?.(node.id)}
		/>{/if}
	<AccordionItem {open} id={node.id} class="inventory-item" padding="px-4 py-4">
		<svelte:fragment slot="summary"><NodeSummary {node} /></svelte:fragment>
		<svelte:fragment slot="content"><NodeInfo {node} /></svelte:fragment>
	</AccordionItem>
</div>
