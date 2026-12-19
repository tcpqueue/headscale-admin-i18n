<script lang="ts">
	import type { Node } from '$lib/common/types';
	import NodeRoutes from '../node/NodeRoutes.svelte';

	type RouteInfoProps = {
		node: Node;
	};

	let { node = $bindable() }: RouteInfoProps = $props();
</script>

<NodeRoutes showTitle={false} {node} />
