<script lang="ts">
	import CardListPage from '$lib/cards/CardListPage.svelte';
	import CardTilePage from '$lib/cards/CardTilePage.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import RouteListCard from '$lib/cards/route/RouteListCard.svelte';
	import RouteTileCard from '$lib/cards/route/RouteTileCard.svelte';
	import ExportModal from '$lib/parts/ExportModal.svelte';
	import Page from '$lib/page/Page.svelte';
	import InventoryToolbar from '$lib/page/InventoryToolbar.svelte';
	import type { OnlineStatus, Direction } from '$lib/common/types';
	import { getSortedFilteredNodes } from '$lib/common/funcs';
	import { App } from '$lib/States.svelte';

	import { _ } from 'svelte-i18n';

	// icons
	import RawMdiDownload from '~icons/mdi/download';

	let showExport = $state(false);

	// Sort & Filter
	let sortMethod = $state('id');
	let sortDirection = $state<Direction>('up');
	let filterOnlineStatus = $state<OnlineStatus>('all');
	let filterString = $state('');

	const Outer = $derived(App.layoutRoute.value === 'list' ? CardListPage : CardTilePage);
	const Inner = $derived(App.layoutRoute.value === 'list' ? RouteListCard : RouteTileCard);

	const nodesSortedFiltered = $derived(
		getSortedFilteredNodes(
			App.nodes.value,
			filterString,
			sortMethod,
			sortDirection,
			filterOnlineStatus,
			true,
		),
	);
</script>

<Page>
	<PageHeader title={$_('navigation.routes')} count={nodesSortedFiltered.length}>
		<button type="button" class="ui-button" onclick={() => (showExport = true)}
			><RawMdiDownload />{$_('common.export')}</button
		>
	</PageHeader>

	<section class="panel inventory">
		<InventoryToolbar
			layout={App.layoutRoute}
			bind:query={filterString}
			bind:status={filterOnlineStatus}
			bind:sort={sortMethod}
			bind:direction={sortDirection}
			routes
		/>

		{#if !nodesSortedFiltered.length}
			<div class="ui-empty">
				{$_('console.emptyRoutes')}
				{#if filterString || filterOnlineStatus !== 'all'}
					<button
						class="ui-button mx-auto mt-3"
						onclick={() => {
							filterString = '';
							filterOnlineStatus = 'all';
						}}>{$_('users.clear')}</button
					>
				{/if}
			</div>
		{:else}
			<Outer>
				{#each nodesSortedFiltered as node (node.id)}
					<Inner {node} />
				{/each}
			</Outer>
		{/if}
	</section>

	<ExportModal bind:show={showExport} />
</Page>
