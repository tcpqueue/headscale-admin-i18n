<script lang="ts">
	import type { Node } from '$lib/common/types';
	import CardTileContainer from '../CardTileContainer.svelte';
	import RouteInfo from './RouteInfo.svelte';
	import OnlineNodeIndicator from '$lib/parts/OnlineNodeIndicator.svelte';
	import { _ } from 'svelte-i18n';
	let { node }: { node: Node } = $props();
</script>

<CardTileContainer classes="">
	<div class="flex justify-between items-center mb-4 mt-2 align-text-top">
		<div class="flex items-center">
			<OnlineNodeIndicator {node} />
			<span class="ml-2 text-lg font-semibold">{$_('common.id')}: {node.id}</span>
		</div>
		<div class="flex items-center font-bold">
			{node.givenName}
		</div>
	</div>
	<RouteInfo {node} />
</CardTileContainer>
