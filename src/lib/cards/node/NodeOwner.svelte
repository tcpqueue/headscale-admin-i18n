<script lang="ts">
	import CardListEntry from '../CardListEntry.svelte';
	import type { Node } from '$lib/common/types';
	import OnlineUserIndicator from '$lib/parts/OnlineUserIndicator.svelte';
	import { openDrawer } from '$lib/common/funcs';
	import { getDrawerStore } from '@skeletonlabs/skeleton';
	import { _ } from 'svelte-i18n';

	type NodeOwnerProps = {
		node: Node,
	}
	let { node }: NodeOwnerProps = $props()
	
	const drawerStore = getDrawerStore();

</script>

<CardListEntry title={$_('cards.owner')} top>
	<div class="flex flex-row items-center gap-3 justify-end">
		{#if node.user && !node.tags.length}
			{@const owner = node.user}
			<button type="button" onclick={() => openDrawer(drawerStore, 'userDrawer-' + owner.id, owner)}>
				{owner.name}
			</button>
			<OnlineUserIndicator user={owner} />
		{:else}
			{node.tags.join(', ') || '—'}
		{/if}
	</div>
</CardListEntry>
