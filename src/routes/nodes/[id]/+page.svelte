<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { _ } from 'svelte-i18n';
	import Page from '$lib/page/Page.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import NodeInfo from '$lib/cards/node/NodeInfo.svelte';
	import { getNode } from '$lib/common/api';
	import { App } from '$lib/States.svelte';
	
	// icons
	import RawMdiArrowLeft from '~icons/mdi/arrow-left';

	let loading = $state(false);
	let notFound = $state(false);
	const nodeId = $derived(page.params.id ?? '');
	const node = $derived(App.nodes.value.find(n => n.id === nodeId));

	// Fetch once per route. Updates to the shared node list must not retrigger the request.
	$effect(() => {
		const id = nodeId;
		const controller = new AbortController();
		notFound = !/^\d+$/.test(id);
		if (notFound) return;
		loading = true;
		untrack(() => getNode(id, { signal: controller.signal })).then(fetched => {
			if (controller.signal.aborted) return;
			if (App.nodes.value.some(n => n.id === id)) App.updateValue(App.nodes, fetched);
			else App.nodes.value.push(fetched);
		}).catch(() => {
			if (!controller.signal.aborted) notFound = true;
		}).finally(() => {
			if (!controller.signal.aborted) loading = false;
		});
		return () => controller.abort();
	});
</script>

<Page classes="items-start">
	<div class="max-w-4xl mx-auto p-6">
		<a class="btn btn-sm variant-ghost-primary mb-4" href={`${base}/nodes`}>
			<RawMdiArrowLeft class="w-4 h-4 mr-1" />
			{$_('common.backToNodes')}
		</a>
		
		<PageHeader title={node ? node.givenName : $_('navigation.nodes')} />

		{#if loading && !node}
			<div class="text-sm text-gray-500">{$_('common.loading')}</div>
		{:else if notFound}
			<div class="text-sm text-error-500">{$_('common.notFound')}</div>
		{:else if node}
			<div class="card p-4 shadow">
				<NodeInfo {node} loading={loading} />
			</div>
		{/if}
	</div>
</Page>
