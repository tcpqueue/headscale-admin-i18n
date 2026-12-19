<script lang="ts">

	import type { Node } from '$lib/common/types';
	import { onMount } from 'svelte';
	import {
		dateToStr,
		getTime,
		getTimeDifferenceMessage,
		openDrawer,
	} from '$lib/common/funcs';
	import { getDrawerStore } from '@skeletonlabs/skeleton';
	import CardTileContainer from '../CardTileContainer.svelte';
	import CardTileEntry from '../CardTileEntry.svelte';
	import OnlineNodeIndicator from '$lib/parts/OnlineNodeIndicator.svelte';
	import OnlineUserIndicator from '$lib/parts/OnlineUserIndicator.svelte';

	import { _ } from 'svelte-i18n';

	type NodeTileCardProps = {
		node: Node,
		selectable?: boolean,
		selected?: boolean,
		onToggleSelect?: (nodeId: string) => void,
	}

	let {
		node = $bindable(),
		selectable = false,
		selected = false,
		onToggleSelect = () => {},
	}: NodeTileCardProps = $props()

	let lastSeen = $state(getTimeDifferenceMessage(getTime(node.lastSeen)));
	const routeCount = $derived(node.availableRoutes.length);
	const drawerStore = getDrawerStore();

	function handleCheckboxClick(event: Event) {
		event.stopPropagation();
		onToggleSelect(node.id);
	}

	onMount(() => {
		const lastSeenInterval = setInterval(() => {
			lastSeen = getTimeDifferenceMessage(getTime(node.lastSeen));
		}, 1000);

		return () => {
			clearInterval(lastSeenInterval);
		};
	});
</script>

<CardTileContainer onclick={(_) => openDrawer(drawerStore, 'nodeDrawer-' + node.id, node)} classes={selected ? 'ring-2 ring-primary-500' : ''}>
	{#if selectable}
		<div class="absolute top-5 left-3 z-10">
			<input
				type="checkbox"
				aria-label={node.givenName || node.name} checked={selected}
				onclick={handleCheckboxClick}
				class="checkbox"
			/>
		</div>
	{/if}
	<div class="flex justify-between items-center mb-4 mt-2" class:pl-6={selectable}>
		<div class="flex items-center">
			<OnlineNodeIndicator bind:node />
			<span class="ml-2 text-lg font-semibold">{$_('common.id')}: {node.id}</span>
		</div>
		<div class="flex items-center font-bold">
			{node.givenName}
		</div>
	</div>
	<CardTileEntry title={$_('cards.created')}>
		{dateToStr(node.createdAt)}
	</CardTileEntry>
	<CardTileEntry title={$_('cards.lastSeen')}>
		{#if node.online}
			{$_('cards.onlineNow')}
		{:else}
			{lastSeen}
		{/if}
	</CardTileEntry>
	<CardTileEntry title={$_('cards.user')}>
		<div class="flex flex-row gap-3 items-center">
			{#if node.user && !node.tags.length}
				{node.user.name}
				<OnlineUserIndicator user={node.user} />
			{:else}
				{node.tags.join(', ') || '—'}
			{/if}
		</div>
	</CardTileEntry>
	<CardTileEntry title={$_('cards.ipv4Address')}>
		<div class="flex flex-row gap-3 items-center">
			{node.ipAddresses.filter((s) => /^\d+\.\d+\.\d+\.\d+$/.test(s)).at(0)}
		</div>
	</CardTileEntry>
	<CardTileEntry title={$_('cards.routes')}>
		{routeCount}
	</CardTileEntry>
	<CardTileEntry title={$_('cards.tags')}>
		<div class="flex flex-wrap gap-1 justify-end">
			{#if node.tags.length > 0}
				{#each node.tags as tag}
					<span class="badge variant-soft p-1 text-[10px] leading-none">{tag.replace('tag:', '')}</span>
				{/each}
			{:else}
				<span class="opacity-50">-</span>
			{/if}
		</div>
	</CardTileEntry>
</CardTileContainer>
