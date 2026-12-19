<script lang="ts">
	import CardListPage from '$lib/cards/CardListPage.svelte';
	import CardTilePage from '$lib/cards/CardTilePage.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import NodeListCard from '$lib/cards/node/NodeListCard.svelte';
	import NodeTileCard from '$lib/cards/node/NodeTileCard.svelte';
	import NodeCreate from '$lib/cards/node/NodeCreate.svelte';
	import ExportModal from '$lib/parts/ExportModal.svelte';
	import BatchOperationsBar from '$lib/parts/BatchOperationsBar.svelte';
	import Page from '$lib/page/Page.svelte';
	import type { OnlineStatus, Direction } from '$lib/common/types';
	import InventoryToolbar from '$lib/page/InventoryToolbar.svelte';
	import { getSortedFilteredNodes } from '$lib/common/funcs';
	import { App } from '$lib/States.svelte';
	import Plus from '~icons/mdi/plus';
	import { _ } from 'svelte-i18n';

	// icons
	import RawMdiDownload from '~icons/mdi/download';
	import RawMdiCheckboxMultipleMarked from '~icons/mdi/checkbox-multiple-marked';

	let showCreate = $state(false);
	let showExport = $state(false);
	let batchMode = $state(false);
	let selectedNodeIds = $state<Set<string>>(new Set());

	let sortMethod = $state('id');
	let sortDirection = $state<Direction>('up');
	let filterOnlineStatus = $state<OnlineStatus>('all');
	let filterString = $state('');
	let filterTags = $state<string[]>([]);

	const Outer = $derived(App.layoutNode.value === 'list' ? CardListPage : CardTilePage);
	const Inner = $derived(App.layoutNode.value === 'list' ? NodeListCard : NodeTileCard);

	const allTags = $derived.by(() => {
		const tags = new Set<string>();
		for (const node of App.nodes.value) {
			for (const tag of node.tags) {
				tags.add(tag);
			}
		}
		return Array.from(tags).sort();
	});

	const nodesSortedFiltered = $derived.by(() => {
		let filtered = getSortedFilteredNodes(
			App.nodes.value,
			filterString,
			sortMethod,
			sortDirection,
			filterOnlineStatus,
		);
		if (filterTags.length > 0) {
			filtered = filtered.filter((node) =>
				filterTags.every((ft) => node.tags.some((nt) => nt === ft)),
			);
		}
		return filtered;
	});

	function toggleTag(tag: string) {
		if (filterTags.includes(tag)) {
			filterTags = filterTags.filter((t) => t !== tag);
		} else {
			filterTags = [...filterTags, tag];
		}
	}

	function toggleBatchMode() {
		batchMode = !batchMode;
		if (!batchMode) {
			selectedNodeIds = new Set();
		}
	}

	function toggleNodeSelection(nodeId: string) {
		const next = new Set(selectedNodeIds);
		if (next.has(nodeId)) {
			next.delete(nodeId);
		} else {
			next.add(nodeId);
		}
		selectedNodeIds = next;
	}

	function selectAll() {
		selectedNodeIds = new Set(nodesSortedFiltered.map((n) => n.id));
	}

	function clearSelection() {
		selectedNodeIds = new Set();
	}
</script>

<Page>
	<PageHeader title={$_('navigation.nodes')} count={nodesSortedFiltered.length}>
		<button type="button" class="ui-button" onclick={() => (showExport = true)}
			><RawMdiDownload />{$_('common.export')}</button
		>
		<button
			type="button"
			class="ui-button"
			class:primary={batchMode}
			aria-pressed={batchMode}
			onclick={toggleBatchMode}
			><RawMdiCheckboxMultipleMarked />{$_('common.batchOperations')}</button
		>
		<button
			class="ui-button primary"
			aria-expanded={showCreate}
			onclick={() => (showCreate = !showCreate)}><Plus />{$_('common.createNode')}</button
		>
	</PageHeader>
	{#if showCreate}<div class="panel p-4 mb-4"><NodeCreate bind:show={showCreate} /></div>{/if}
	<section class="panel inventory">
		<InventoryToolbar
			layout={App.layoutNode}
			bind:query={filterString}
			bind:status={filterOnlineStatus}
			bind:sort={sortMethod}
			bind:direction={sortDirection}
		/>
		{#if allTags.length || batchMode}
			<div class="tags-row">
				{#if allTags.length}<span>{$_('common.tags')}</span>{/if}
				{#each allTags as tag}
					<button aria-pressed={filterTags.includes(tag)} onclick={() => toggleTag(tag)}
						>{tag.replace(/^tag:/, '')}</button
					>
				{/each}
				{#if batchMode && nodesSortedFiltered.length}
					<button
						class="ml-auto"
						onclick={nodesSortedFiltered.every((n) => selectedNodeIds.has(n.id))
							? clearSelection
							: selectAll}
						>{nodesSortedFiltered.every((n) => selectedNodeIds.has(n.id))
							? $_('common.deselectAll')
							: $_('common.selectAll')}</button
					>
				{/if}
			</div>
		{/if}
		{#if !nodesSortedFiltered.length}
			<div class="ui-empty">
				{$_('console.emptyNodes')}
				{#if filterString || filterOnlineStatus !== 'all' || filterTags.length}
					<button
						class="ui-button mx-auto mt-3"
						onclick={() => {
							filterString = '';
							filterOnlineStatus = 'all';
							filterTags = [];
						}}>{$_('users.clear')}</button
					>
				{/if}
			</div>
		{:else}
			<Outer>
				{#each nodesSortedFiltered as node (node.id)}
					<Inner
						{node}
						selectable={batchMode}
						selected={selectedNodeIds.has(node.id)}
						onToggleSelect={toggleNodeSelection}
					/>
				{/each}
			</Outer>
		{/if}
	</section>

	<BatchOperationsBar
		selectedNodes={selectedNodeIds}
		allNodes={App.nodes.value}
		onClearSelection={clearSelection}
	/>

	<ExportModal bind:show={showExport} />
</Page>
