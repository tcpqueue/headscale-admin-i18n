<script lang="ts">
	import type { Node } from '$lib/common/types';
	import { _, locale } from 'svelte-i18n';
	import Monitor from '~icons/mdi/monitor';
	import Router from '~icons/mdi/router-network';
	let { node, routes = false }: { node: Node; routes?: boolean } = $props();
</script>

<div class="summary">
	<div class="identity">
		<span
			>{#if routes}<Router />{:else}<Monitor />{/if}</span
		>
		<div>
			<strong class="font-bold">{node.givenName || node.name}</strong><small
				>ID {node.id} · {node.ipAddresses[0] ?? '—'}</small
			>
		</div>
	</div>
	<div class="owner">
		<small>{node.tags.length ? $_('common.tags') : $_('common.owner')}</small>{node.tags.join(
			', ',
		) ||
			node.user?.name ||
			'—'}
	</div>
	<div class="activity">
		{#if routes}
			<small>{$_('routes.advertised')} / {$_('topology.approved')}</small>{node.availableRoutes
				.length} / {node.approvedRoutes.length}
		{:else}
			<small>{$_('common.lastSeen')}</small>{node.online
				? $_('cards.onlineNow')
				: node.lastSeen
					? new Date(node.lastSeen).toLocaleString($locale ?? undefined, {
							dateStyle: 'short',
							timeStyle: 'short',
						})
					: '—'}
		{/if}
	</div>
	<div class="status" class:online={node.online}>
		<i></i>{node.online ? $_('common.online') : $_('common.offline')}
	</div>
</div>

<style>
	.summary {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.65fr);
		gap: 14px;
		align-items: center;
		text-align: left;
		font-size: 14px;
		overflow-wrap: anywhere;
	}
	.identity,
	.status,
	.identity span {
		display: flex;
		align-items: center;
	}
	.identity {
		gap: 12px;
	}
	.identity span {
		width: 39px;
		height: 39px;
		border-radius: 50%;
		flex: none;
		background: var(--tint);
		color: var(--accent);
		justify-content: center;
		font-size: 22px;
	}
	strong {
		font-size: 15px;
	}
	small {
		display: block;
		font-size: 12px;
		line-height: 1.55;
		color: var(--subtle);
		font-weight: 400;
	}
	.status {
		justify-self: end;
		gap: 7px;
		font-size: 12px;
		font-weight: 600;
		color: var(--subtle);
	}
	.status.online {
		color: var(--up);
	}
	i {
		width: 8px;
		height: 8px;
		background: currentColor;
		border-radius: 50%;
	}
	@media (max-width: 790px) {
		.summary {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: 8px;
		}
		.identity {
			gap: 8px;
		}
		.identity span {
			width: 31px;
			height: 31px;
			font-size: 18px;
		}
		.owner,
		.activity {
			display: none;
		}
	}
</style>
