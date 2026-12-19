<script lang="ts">
	import type { Node } from '$lib/common/types';
	import { toastError } from '$lib/common/funcs';
	import { getToastStore } from '@skeletonlabs/skeleton';
	const toastStore = getToastStore();
	import NodeRoute from './NodeRoute.svelte';
	import { _ } from 'svelte-i18n';
	import ToggleOff from '~icons/mdi/toggle-switch-variant-off';
	import ToggleOn from '~icons/mdi/toggle-switch-variant';
	import { disableRoutes, enableRoutes } from '$lib/common/api';

	import type { Snippet } from 'svelte';

	type NodeRoutesProps = {
		node: Node;
		showTitle?: boolean;
		childBottom?: Snippet;
	};

	let { node = $bindable(), showTitle = true, childBottom = undefined }: NodeRoutesProps = $props();

	let loading = $state(false);
	const routes = $derived([...new Set([...node.availableRoutes, ...node.approvedRoutes])]);
</script>

<div class="routes-box">
	<div class="routes-actions">
		{#if showTitle}<strong>{$_('navigation.routes')}</strong>{/if}
		{#if routes.length > 0}
			<div class="flex flex-wrap items-center gap-3">
				<button
					title={$_('common.enableAll')}
					class="approve"
					disabled={loading}
					onclick={async () => {
						loading = true;
						try {
							await enableRoutes(node, ...node.availableRoutes);
						} catch (error) {
							toastError(
								$_('settings.operationFailed'),
								toastStore,
								error instanceof Error ? error : undefined,
							);
						} finally {
							loading = false;
						}
					}}
				>
					<ToggleOn />{$_('common.enableAll')}
				</button>
				<button
					title={$_('common.disableAll')}
					class="revoke"
					disabled={loading}
					onclick={async () => {
						loading = true;
						try {
							await disableRoutes(node, ...node.approvedRoutes);
						} catch (error) {
							toastError(
								$_('settings.operationFailed'),
								toastStore,
								error instanceof Error ? error : undefined,
							);
						} finally {
							loading = false;
						}
					}}
				>
					<ToggleOff />{$_('common.disableAll')}
				</button>
			</div>
		{/if}
	</div>
	{#if childBottom === undefined}
		{#each routes as route}
			<div class="route-entry">
				<NodeRoute {route} bind:loading {node} />
			</div>
		{/each}
	{:else}
		{@render childBottom()}
	{/if}
</div>

<style>
	.routes-box {
		min-width: 0;
	}
	.routes-actions,
	.routes-actions button,
	.route-entry {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.routes-actions {
		justify-content: space-between;
		flex-wrap: wrap;
		padding-bottom: 9px;
	}
	.routes-actions div {
		margin-left: auto;
	}
	.routes-actions button {
		font-size: 12px;
		font-weight: 600;
		gap: 5px;
	}
	.approve {
		color: var(--accent);
	}
	.revoke {
		color: var(--danger);
	}
	.route-entry {
		padding: 7px 0;
		border-top: 1px solid var(--border);
		font-size: 13px;
	}
</style>
