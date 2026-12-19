<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { base } from '$app/paths';
	import { App } from '$lib/States.svelte';
	import { devices, matchesQuery } from '$lib/common/topology';
	import Network from './Network.svelte';
	import Access from './Access.svelte';
	import Lan from '~icons/mdi/lan';
	import Shield from '~icons/mdi/shield-check-outline';
	import Search from '~icons/mdi/magnify';

	let mode = $state<'network' | 'access'>('network');
	let query = $state('');
	let filter = $state('all');
	let selected = $state('');
	let zoom = $state(100);
	let network = $derived(devices(App.nodes.value));
	let routers = $derived(network.filter((device) => device.branches.length));
	let online = $derived(network.filter((device) => device.node.online).length);
	let prefixes = $derived(
		new Set(
			routers.flatMap((device) =>
				device.branches.filter((b) => !b.exit && b.state !== 'withdrawn').map((b) => b.prefix),
			),
		),
	);
	let source = $derived(network.find((device) => device.node.id === selected));
	let visible = $derived(
		(filter === 'routers' ? routers : network).filter(
			(device) => (filter !== 'offline' || !device.node.online) && matchesQuery(device, query),
		),
	);
	let host = $derived(new URL(App.apiUrl.value || location.origin).host);
	function choose(id: string) {
		selected = id;
	}
	function showAccess() {
		if (mode === 'network' && (!source || !visible.includes(source)))
			selected = visible[0]?.node.id ?? '';
		mode = 'access';
	}
</script>

<svelte:head><title>{$_('navigation.topology')} · Headscale</title></svelte:head>

<main>
	<header>
		<div>
			<h1>{$_('navigation.topology')}</h1>
			<p>{$_('topology.description')}</p>
		</div>
		<div class="counts">
			<span><b>{online}<em> / {network.length}</em></b>{$_('topology.online')}</span>
			<span><b>{routers.length}</b>{$_('topology.routers')}</span>
			<span><b>{prefixes.size}</b>{$_('topology.subnets')}</span>
		</div>
	</header>
	<section>
		<div class="toolbar">
			<div class="switch">
				<button aria-pressed={mode === 'network'} onclick={() => (mode = 'network')}
					><Lan />{$_('topology.structure')}</button
				>
				<button aria-pressed={mode === 'access'} onclick={showAccess}
					><Shield />{$_('topology.access')}</button
				>
			</div>
			{#if mode === 'network'}
				<label
					><Search /><input
						type="search"
						aria-label={$_('topology.search')}
						placeholder={$_('topology.search')}
						bind:value={query}
					/></label
				>
				<select aria-label={$_('topology.filter')} bind:value={filter}>
					<option value="all">{$_('topology.all')}</option>
					<option value="routers">{$_('topology.routers')}</option>
					<option value="offline">{$_('topology.offline')}</option>
				</select>
				<div class="zoom">
					<button
						aria-label={$_('topology.smaller')}
						disabled={zoom <= 60}
						onclick={() => (zoom -= 10)}>−</button
					>
					<button title={$_('topology.reset')} onclick={() => (zoom = 100)}>{zoom}%</button>
					<button
						aria-label={$_('topology.larger')}
						disabled={zoom >= 160}
						onclick={() => (zoom += 10)}>+</button
					>
				</div>
			{/if}
		</div>
		{#if !network.length}
			<p class="empty">{$_('topology.empty')}</p>
		{:else if mode === 'network'}
			{#if source && visible.includes(source)}
				<div class="info">
					<strong>{source.label}</strong>
					<code>{source.node.ipAddresses.join(' · ')}</code>
					<span>{source.node.tags.join(', ') || source.node.user?.name || ''}</span>
					<span>{source.node.online ? $_('topology.online') : $_('topology.offline')}</span>
					<a href={base + '/nodes/' + source.node.id + '/'}>{$_('topology.details')} ↗</a>
					<button onclick={() => (mode = 'access')}>{$_('topology.from')} →</button>
					<button aria-label={$_('topology.close')} onclick={() => (selected = '')}>×</button>
				</div>
				{#if source.branches.length}
					<div class="route-list">
						{#each source.branches as branch}
							<span>{branch.prefix} · {$_('topology.' + branch.state)}</span>
						{/each}
						<a href={base + '/routes/'}>{$_('topology.manage')} ↗</a>
					</div>
				{/if}
			{/if}
			{#if visible.length}
				<Network devices={visible} {host} {selected} {choose} zoom={zoom / 100} />
			{:else}
				<p class="empty">{$_('topology.none')}</p>
			{/if}
			<footer>
				<span><i class="dashed"></i>{$_('topology.coordination')}</span>
				<span><i class="line"></i>{$_('topology.route')}</span>
				<span><i class="paused"></i>{$_('topology.inactive')}</span>
				<span><i class="online"></i>{$_('topology.online')}</span>
				<span><i></i>{$_('topology.offline')}</span>
				<small>{$_('topology.hint')}</small>
			</footer>
		{:else}
			<Access devices={network} source={source ?? network[0]} {choose} />
		{/if}
	</section>
</main>

<style>
	main {
		--ink: #17334d;
		--muted: #52677a;
		--paper: #fff;
		--canvas: #f8fbfe;
		--frost: #f8fbfeed;
		--pale: #e6f4ff;
		--edge: #d7e3ee;
		--wire: #6199c8;
		--accent: #0369a1;
		--line: #15998e;
		--green: #10b981;
		--good: #08766b;
		--warn: #a65509;
		--dot: #dce7f1;
		padding: 18px 14px;
		color: var(--ink);
		max-width: 2200px;
		margin: auto;
	}
	:global(.dark) main {
		--ink: #e3edf7;
		--muted: #adc1d3;
		--paper: #142538;
		--canvas: #0e1c2c;
		--frost: #0e1c2ced;
		--pale: #163b57;
		--edge: #304961;
		--wire: #558dbb;
		--accent: #7dd3fc;
		--line: #2ab8a4;
		--green: #34d399;
		--good: #5eead4;
		--warn: #fdba74;
		--dot: #233951;
	}
	header,
	.toolbar,
	.info,
	.route-list,
	footer,
	.counts,
	.zoom,
	.switch,
	.toolbar label,
	button,
	footer span {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	header {
		justify-content: space-between;
		margin: 0 0 16px;
		color: inherit;
	}
	h1 {
		font-size: 25px;
		font-weight: 700;
		letter-spacing: -0.02em;
		line-height: 1.3;
	}
	header p {
		font-size: 13px;
		margin-top: 4px;
		color: var(--muted);
	}
	.counts {
		gap: 0;
	}
	.counts span {
		display: grid;
		padding: 0 20px;
		font-size: 12px;
		color: var(--muted);
	}
	.counts span + span {
		border-left: 1px solid var(--edge);
	}
	.counts b {
		font-weight: 650;
		font-size: 21px;
		color: var(--ink);
		line-height: 1.3;
	}
	em {
		font-style: normal;
		font-size: 15px;
		color: var(--muted);
	}
	section {
		border: 1px solid var(--edge);
		background:
			radial-gradient(circle, var(--dot) 1px, transparent 1.2px) 50% 0/16px 16px,
			var(--canvas);
		border-radius: 14px;
		overflow: hidden;
		box-shadow: 0 3px 9px #12375a08;
	}
	.toolbar,
	.info,
	.route-list,
	footer {
		font-size: 13px;
		padding: 12px 15px;
		background: var(--paper);
		border-bottom: 1px solid var(--edge);
	}
	.switch,
	.zoom,
	.toolbar label,
	select {
		gap: 2px;
		flex-wrap: nowrap;
		border-radius: 8px;
		border: 1px solid var(--edge);
		background-color: var(--paper);
	}
	.switch {
		padding: 3px;
		background: var(--canvas);
		margin-right: auto;
	}
	button {
		font-weight: 600;
		gap: 6px;
	}
	.switch button {
		padding: 7px 13px;
		border-radius: 6px;
		color: var(--muted);
	}
	.switch button[aria-pressed='true'] {
		color: white;
		background: #096b9c;
		box-shadow: 0 1px 3px #0c4a6e24;
	}
	.toolbar label {
		padding-left: 9px;
		color: var(--muted);
		flex: 0 1 230px;
	}
	input,
	select {
		font: inherit;
		color: var(--ink);
		height: 35px;
		padding-block: 4px;
	}
	input {
		padding-inline: 7px;
		border: none;
		background: none;
		min-width: 90px;
		width: 100%;
	}
	.zoom button {
		justify-content: center;
		min-width: 29px;
		height: 35px;
		font-size: 16px;
	}
	.zoom button:nth-child(2) {
		font-size: 12px;
		width: 44px;
		color: var(--muted);
	}
	button:disabled {
		opacity: 0.4;
	}
	.info,
	.route-list {
		padding: 8px 16px;
		background: var(--pale);
		overflow-wrap: anywhere;
	}
	.route-list {
		font-size: 12px;
	}
	.info a,
	.route-list a {
		margin-left: auto;
	}
	.info button,
	a {
		color: var(--accent);
		font-weight: 600;
	}
	.info button:last-child {
		padding-inline: 5px;
		font-size: 18px;
	}
	.empty {
		text-align: center;
		padding: 56px 20px;
	}
	footer {
		border-top: 1px solid var(--edge);
		border-bottom: none;
		color: var(--muted);
		font-size: 12px;
		gap: 16px;
	}
	footer span {
		gap: 6px;
	}
	footer small {
		font-size: 12px;
		margin-left: auto;
	}
	i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #94a3b8;
	}
	.online {
		background: var(--green);
	}
	.line,
	.dashed,
	.paused {
		width: 24px;
		border-radius: 0;
		height: 0;
		background: none;
		border-top: 2px solid var(--line);
	}
	.dashed {
		border-top: 2px dashed var(--wire);
	}
	.paused {
		border-top: 2px dashed var(--warn);
	}
	@media (max-width: 900px) {
		main {
			padding: 14px 3px;
		}
		.counts span {
			padding: 0 15px;
		}
		.counts span:first-child {
			padding-left: 0;
		}
		.toolbar,
		.info,
		footer {
			padding: 10px;
			gap: 8px;
		}
		.toolbar label {
			flex: auto;
		}
		.switch {
			width: 100%;
		}
		.switch button {
			flex: 1;
			justify-content: center;
			padding: 7px 4px;
		}
		footer small {
			width: 100%;
		}
	}
</style>
