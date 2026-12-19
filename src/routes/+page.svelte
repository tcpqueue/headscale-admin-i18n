<script lang="ts">
	import { onMount } from 'svelte';
	import Page from '$lib/page/Page.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import { base } from '$app/paths';
	import { getToastStore } from '@skeletonlabs/skeleton';
	import { createPopulateErrorHandler } from '$lib/common/errors';
	import { getSortedNodes, isExpired } from '$lib/common/funcs';
	import { getHealth } from '$lib/common/api';
	import type { HealthStatus } from '$lib/common/types';

	import RawMdiDevices from '~icons/mdi/devices';
	import RawMdiRouter from '~icons/mdi/router';
	import RawMdiUser from '~icons/mdi/user';
	import RawMdiDatabase from '~icons/mdi/database';
	import RawMdiCheckCircle from '~icons/mdi/check-circle';
	import RawMdiAlertCircle from '~icons/mdi/alert-circle';
	import RawMdiRefresh from '~icons/mdi/refresh';
	import RawMdiKey from '~icons/mdi/key-variant';

	import { App } from '$lib/States.svelte';
	import { _, locale } from 'svelte-i18n';
	import Arrow from '~icons/mdi/arrow-top-right';
	import Lan from '~icons/mdi/lan';

	let nodes = $derived(App.nodes.value);
	const online = $derived(nodes.filter((node) => node.online).length);
	const recent = $derived(getSortedNodes(nodes, 'lastSeen', 'down').slice(0, 6));
	const routes = $derived(
		nodes.flatMap((node) =>
			[...new Set([...node.availableRoutes, ...node.approvedRoutes])].map((prefix) => ({
				prefix,
				node,
				state: !node.availableRoutes.includes(prefix)
					? 'withdrawn'
					: node.approvedRoutes.includes(prefix)
						? 'approved'
						: 'pending',
			})),
		),
	);
	const approved = $derived(routes.filter((route) => route.state === 'approved').length);
	const pending = $derived(routes.filter((route) => route.state === 'pending').length);
	const activeKeys = $derived(
		App.preAuthKeys.value.filter(
			(key) => !isExpired(key.expiration) && !(key.used && !key.reusable),
		).length,
	);
	const owners = $derived(new Set(nodes.map((n) => n.user?.id).filter(Boolean)).size);
	const stats = $derived([
		{
			title: $_('home.totalNodes'),
			value: nodes.length,
			icon: RawMdiDevices,
			path: '/nodes/',
			detail: $_('status.onlineNodes'),
			n: online,
		},
		{
			title: $_('home.totalUsers'),
			value: App.users.value.length,
			icon: RawMdiUser,
			path: '/users/',
			detail: $_('console.withNodes'),
			n: owners,
		},
		{
			title: $_('home.totalRoutes'),
			value: routes.length,
			icon: RawMdiRouter,
			path: '/routes/',
			detail: $_('topology.pending'),
			n: pending,
		},
		{
			title: $_('home.validPreAuthKeys'),
			value: activeKeys,
			icon: RawMdiKey,
			path: '/users/',
			detail: $_('status.totalPreAuthKeys'),
			n: App.preAuthKeys.value.length,
		},
	]);
	let checked = $state(false);
	let healthStatus = $state<HealthStatus>({
		databaseConnectivity: false,
		lastChecked: new Date(),
	});
	let refreshing = $state(false);
	let autoRefreshEnabled = $state(true);
	const handleError = createPopulateErrorHandler(getToastStore());

	async function checkHealth() {
		try {
			const health = await getHealth();
			healthStatus = {
				databaseConnectivity: health.databaseConnectivity,
				lastChecked: new Date(),
			};
		} catch {
			healthStatus = {
				databaseConnectivity: false,
				lastChecked: new Date(),
			};
		} finally {
			checked = true;
		}
	}

	async function refreshAll() {
		refreshing = true;
		try {
			await Promise.all([checkHealth(), App.populateAll(handleError)]);
		} finally {
			refreshing = false;
		}
	}

	onMount(() => {
		void checkHealth();
	});

	$effect(() => {
		if (!autoRefreshEnabled) return;
		const timer = setInterval(checkHealth, 30000);
		return () => clearInterval(timer);
	});
</script>

<Page>
	<PageHeader title={$_('navigation.home')}>
		<button class="ui-button" onclick={refreshAll} disabled={refreshing}
			><RawMdiRefresh class={refreshing ? 'animate-spin' : ''} />{refreshing
				? $_('status.refreshing')
				: $_('status.refresh')}</button
		>
		<a class="ui-button primary" href={base + '/topology/'}><Lan />{$_('navigation.topology')}</a>
	</PageHeader>
	<div class="health panel">
		<RawMdiDatabase /><strong>{$_('status.databaseConnectivity')}</strong>
		<span
			class:good={checked && healthStatus.databaseConnectivity}
			class:bad={checked && !healthStatus.databaseConnectivity}
		>
			{#if !checked}{$_(
					'common.loading',
				)}{:else if healthStatus.databaseConnectivity}<RawMdiCheckCircle />{$_(
					'status.healthy',
				)}{:else}<RawMdiAlertCircle />{$_('status.unhealthy')}{/if}
		</span>
		{#if checked}<small
				>{$_('status.lastChecked')} · {healthStatus.lastChecked.toLocaleTimeString(
					$locale ?? undefined,
					{ hour12: false },
				)}</small
			>{/if}
		<label
			><input class="checkbox" type="checkbox" bind:checked={autoRefreshEnabled} />{$_(
				'status.autoRefresh',
			)}</label
		>
	</div>
	<div class="stats">
		{#each stats as stat}
			<a href={base + stat.path} class="panel metric">
				<div><span><stat.icon /></span><strong>{stat.title}</strong><Arrow /></div>
				<b>{stat.value}</b>
				<small>{stat.detail}<strong>{stat.n}</strong></small>
			</a>
		{/each}
	</div>
	<div class="dashboard">
		<section class="panel">
			<header>
				<h2 class="panel-title">{$_('console.recent')}</h2>
				<a href={base + '/nodes/'}>{$_('navigation.nodes')} →</a>
			</header>
			{#each recent as node (node.id)}
				<a class="recent-node" href={base + '/nodes/' + node.id + '/'}>
					<div>
						<strong>{node.givenName || node.name}</strong><small>{node.ipAddresses[0] || '—'}</small
						>
					</div>
					<span>{node.tags.join(', ') || node.user?.name || '—'}</span>
					<span class:good={node.online}
						><i></i>{node.online ? $_('common.online') : $_('common.offline')}</span
					>
				</a>
			{:else}<p class="ui-empty">{$_('console.emptyNodes')}</p>{/each}
		</section>
		<section class="panel">
			<header>
				<h2 class="panel-title">{$_('status.systemStatistics')}</h2>
				<a href={base + '/routes/'}>{$_('navigation.routes')} →</a>
			</header>
			<div class="ring-box">
				<div class="availability-chart">
					<svg viewBox="0 0 120 120" aria-hidden="true">
						<circle cx="60" cy="60" r="53" stroke="var(--border)" />
						<circle
							cx="60"
							cy="60"
							r="53"
							stroke="#14a391"
							pathLength="100"
							stroke-dasharray={(nodes.length ? (online * 100) / nodes.length : 0) + ' 100'}
							transform="rotate(-90 60 60)"
						/>
					</svg>
					<div>
						<b>{nodes.length ? Math.round((100 * online) / nodes.length) + '%' : '—'}</b><small
							>{$_('console.onlineShare')}</small
						>
					</div>
				</div>
				<div class="legend">
					<span><i class="active"></i>{$_('status.onlineNodes')}<strong>{online}</strong></span>
					<span><i></i>{$_('status.offlineNodes')}<strong>{nodes.length - online}</strong></span>
				</div>
			</div>
			<div class="distribution">
				<strong>{$_('console.approvals')}</strong>
				<div class="track">
					{#if routes.length}<div
							class="active"
							style:width={(approved * 100) / routes.length + '%'}
						></div>
						<div class="waiting" style:width={(pending * 100) / routes.length + '%'}></div>{/if}
				</div>
				<div class="legend">
					<span><i class="active"></i>{$_('topology.approved')}<strong>{approved}</strong></span>
					<span><i class="waiting"></i>{$_('topology.pending')}<strong>{pending}</strong></span>
					<span
						><i></i>{$_('topology.withdrawn')}<strong>{routes.length - approved - pending}</strong
						></span
					>
				</div>
			</div>
		</section>
	</div>
</Page>

<style>
	.health,
	.health label,
	.health span,
	.metric div,
	.metric small,
	header,
	.legend span,
	.ring-box,
	.recent-node span,
	.track {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.health,
	.metric,
	header,
	.recent-node,
	.ring-box,
	.distribution {
		padding: 17px 20px;
	}
	.health {
		flex-wrap: wrap;
		color: var(--subtle);
		font-size: 13px;
		gap: 12px;
	}
	.health strong,
	.legend strong,
	.metric strong,
	.recent-node strong {
		color: var(--ink);
	}
	.health span {
		gap: 5px;
		font-weight: 600;
	}
	.health small,
	.legend strong,
	.metric small strong {
		margin-left: auto;
	}
	.good {
		color: var(--up);
	}
	.bad {
		color: var(--danger);
	}
	small {
		font-size: 12px;
		color: var(--subtle);
	}
	.health label {
		cursor: pointer;
		font-size: 12px;
	}
	.stats,
	.dashboard {
		display: grid;
		gap: 16px;
		margin-top: 16px;
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	.metric {
		color: var(--subtle);
		display: flex;
		flex-direction: column;
	}
	.metric:hover {
		border-color: var(--accent);
	}
	.metric div {
		justify-content: space-between;
		font-size: 14px;
	}
	.metric div span {
		display: grid;
		place-items: center;
		background: var(--tint);
		color: var(--accent);
		border-radius: 9px;
		font-size: 21px;
		width: 36px;
		height: 36px;
		flex: none;
	}
	.metric div strong {
		margin-right: auto;
	}
	.metric b {
		color: var(--ink);
		font-size: 32px;
		font-weight: 650;
		line-height: 1.3;
		margin: 12px 0 10px;
	}
	.metric small {
		border-top: 1px solid var(--border);
		padding-top: 10px;
		margin-top: auto;
	}
	.dashboard {
		grid-template-columns: minmax(0, 1.45fr) minmax(345px, 1fr);
	}
	header {
		justify-content: space-between;
		border-bottom: 1px solid var(--border);
	}
	header a {
		color: var(--accent);
		font-weight: 600;
		font-size: 13px;
	}
	.recent-node {
		display: grid;
		grid-template-columns: 1.2fr 1fr auto;
		align-items: center;
		gap: 10px;
		overflow-wrap: anywhere;
		padding-block: 12px;
	}
	.recent-node:hover {
		background: var(--soft);
	}
	.recent-node small {
		display: block;
		font-family: ui-monospace, monospace;
	}
	.recent-node span,
	.legend {
		font-size: 13px;
		color: var(--subtle);
	}
	.recent-node + .recent-node,
	.distribution {
		border-top: 1px solid var(--border);
	}
	.recent-node span.good {
		color: var(--up);
	}
	i {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #91a6b9;
		flex: none;
	}
	.good i,
	.active {
		background: #14a391;
	}
	.ring-box {
		gap: 28px;
		padding-block: 26px;
	}
	.availability-chart {
		width: 36%;
		max-width: 138px;
		position: relative;
		flex: none;
	}
	.availability-chart div {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		text-align: center;
	}
	.availability-chart b {
		font-size: 22px;
	}
	.availability-chart small {
		font-size: 11px;
	}
	circle {
		fill: none;
		stroke-width: 10;
	}
	.legend {
		flex: 1;
		display: grid;
		gap: 13px;
	}
	.track {
		height: 8px;
		background: var(--border);
		border-radius: 8px;
		overflow: hidden;
		margin: 14px 0 18px;
		gap: 0;
	}
	.track div {
		height: 100%;
	}
	.waiting {
		background: #d99132;
	}
	@media (max-width: 1100px) {
		.stats {
			grid-template-columns: 1fr 1fr;
		}
	}
	@media (max-width: 800px) {
		.dashboard {
			grid-template-columns: 100%;
		}
		.health small {
			margin-left: 0;
		}
	}
	@media (max-width: 520px) {
		.health,
		.metric,
		header,
		.recent-node,
		.ring-box,
		.distribution {
			padding: 13px;
		}
		.health,
		.stats,
		.dashboard {
			gap: 9px;
		}
		.metric div {
			font-size: 12px;
			gap: 6px;
		}
		.metric div span {
			width: 26px;
			height: 26px;
			font-size: 16px;
		}
		.metric b {
			font-size: 25px;
		}
		.recent-node {
			grid-template-columns: 1fr auto;
		}
		.recent-node span:first-of-type {
			display: none;
		}
		.stats,
		.dashboard {
			margin-top: 10px;
		}
		.ring-box {
			gap: 18px;
		}
	}
</style>
