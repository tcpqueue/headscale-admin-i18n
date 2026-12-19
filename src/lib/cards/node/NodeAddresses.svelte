<script lang="ts">
	import CardListEntry from '../CardListEntry.svelte';
	import { _ } from 'svelte-i18n';
	import type { Node } from '$lib/common/types';

	type NodeAddressesProps = {
		node: Node,
	}

	let { node }: NodeAddressesProps = $props()
</script>

<CardListEntry title={$_('cards.ipAddresses')} top>
	<div class="grid grid-cols-1">
		{#each node.ipAddresses as ipAddress}
			<div>{ipAddress}</div>
		{/each}
	</div>
</CardListEntry>
