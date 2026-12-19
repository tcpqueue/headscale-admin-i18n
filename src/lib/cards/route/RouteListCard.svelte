<script lang="ts">
	import { AccordionItem } from '@skeletonlabs/skeleton';
	import type { Node } from '$lib/common/types';
	import NodeSummary from '../node/NodeSummary.svelte';
	import RouteInfo from './RouteInfo.svelte';
	let { node, open = true }: { node: Node; open?: boolean } = $props();
</script>

<div class="node-row">
	<AccordionItem {open} id={node.id} class="inventory-item" padding="px-4 py-4">
		<svelte:fragment slot="summary"><NodeSummary {node} routes /></svelte:fragment>
		<svelte:fragment slot="content"><RouteInfo {node} /></svelte:fragment>
	</AccordionItem>
</div>
