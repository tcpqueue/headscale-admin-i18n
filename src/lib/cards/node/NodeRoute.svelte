<script lang="ts">
	import { disableRoutes, enableRoutes } from '$lib/common/api';
	import type { Node } from '$lib/common/types';

	import RawMdiToggleSwitchOn from '~icons/mdi/toggle-switch';
	import RawMdiToggleSwitchOff from '~icons/mdi/toggle-switch-off';

	import { isExpired } from '$lib/common/funcs';
	import { toastError } from '$lib/common/funcs';
	import { getToastStore } from '@skeletonlabs/skeleton';
	import { _ } from 'svelte-i18n';
	const toastStore = getToastStore();

	type NodeRouteProps = {
		route: string;
		node: Node;
		disable?: boolean;
		loading?: boolean;
	};
	let {
		route,
		node = $bindable(),
		disable = false,

		loading = $bindable(false),
	}: NodeRouteProps = $props();

	const approved = $derived(node.approvedRoutes.includes(route));
	const available = $derived(node.availableRoutes.includes(route));
	const subnet = $derived(node.subnetRoutes.includes(route));

	// component is disabled
	const disabled = $derived(
		disable || loading || !route || (!approved && (!available || isExpired(node.expiry || ''))),
	);
</script>

<code>{route}</code>
<span class:approved={approved && available}>
	{#if route === '0.0.0.0/0' || route === '::/0'}{$_('topology.exit')} ·
	{/if}
	{!available
		? $_('topology.withdrawn')
		: !approved
			? $_('topology.pending')
			: subnet && !route.endsWith('/0')
				? $_('topology.primary')
				: $_('topology.approved')}
</span>
<button
	type="button"
	aria-label={route}
	aria-pressed={approved}
	{disabled}
	class:approved
	class="route-toggle"
	onclick={async () => {
		loading = true;
		try {
			if (approved) {
				await disableRoutes(node, route);
			} else {
				await enableRoutes(node, route);
			}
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
	{#if approved}
		<RawMdiToggleSwitchOn />
	{:else}
		<RawMdiToggleSwitchOff />
	{/if}
</button>

<style>
	code {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
		color: var(--ink);
		font-size: 13px;
	}
	span {
		font-size: 12px;
		color: var(--down);
	}
	.approved {
		color: var(--up);
	}
	button {
		color: var(--subtle);
		font-size: 24px;
		display: flex;
		align-items: center;
	}
</style>
