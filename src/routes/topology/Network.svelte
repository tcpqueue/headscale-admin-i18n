<script lang="ts">
	import { _ } from 'svelte-i18n';
	import type { Device } from '$lib/common/topology';
	import Symbol from './Symbol.svelte';

	let {
		devices,
		host,
		selected,
		choose,
		zoom,
	}: {
		devices: Device[];
		host: string;
		selected: string;
		choose: (id: string) => void;
		zoom: number;
	} = $props();
	let width = $state(0);
	let canvas = $derived(Math.max(324, Math.floor(width / zoom)));
	let columns = $derived(Math.max(1, Math.floor((canvas - 40) / 192)));
	let rows = $derived.by(() => {
		const result: Device[][] = [];
		for (let i = 0; i < devices.length; i += columns) result.push(devices.slice(i, i + columns));
		return result;
	});
</script>

<div class="viewport" bind:clientWidth={width}>
	<div class="network" style:width={canvas + 'px'} style:zoom>
		<div class="controller">
			<Symbol kind="control" size={54} />
			<div>
				<strong>Headscale</strong><span>{$_('topology.control')}</span><small title={host}
					>{host}</small
				>
			</div>
		</div>
		{#each rows as row, index}
			<div class="row" class:first={index === 0} class:last={index === rows.length - 1}>
				<div class="bus" style:width={'calc(100% - ' + 100 / row.length + '%)'}></div>
				{#each row as device (device.node.id)}
					{@const { node, branches, label } = device}
					<div class="column" class:chosen={node.id === selected}>
						<button
							class="device"
							class:offline={!node.online}
							aria-pressed={node.id === selected}
							title={[label, ...node.ipAddresses, ...node.tags].join(' · ')}
							onclick={() => choose(node.id)}
						>
							<div class="symbol">
								<Symbol kind={branches.length ? 'router' : 'client'} size={64} />
								<i
									aria-label={node.online ? $_('topology.online') : $_('topology.offline')}
									role="img"
								></i>
							</div>
							<strong>{label}</strong>
							<small>{node.ipAddresses[0] ?? '—'}</small>
						</button>
						{#if branches.length}
							<div
								class="branches"
								class:unavailable={branches.every(
									(b) => b.state === 'pending' || b.state === 'withdrawn',
								)}
							>
								{#each branches as branch}
									<button
										class={'branch ' + branch.state}
										title={branch.prefix}
										onclick={() => choose(node.id)}
									>
										<Symbol kind={branch.exit ? 'exit' : 'subnet'} size={28} />
										<div>
											<b>{branch.prefix}</b><span
												>{branch.exit ? $_('topology.exit') + ' · ' : ''}{$_(
													'topology.' + branch.state,
												)}</span
											>
										</div>
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/each}
	</div>
</div>

<style>
	.viewport {
		overflow: auto;
		max-height: clamp(470px, calc(100dvh - 294px), 1050px);
		overscroll-behavior-x: contain;
	}
	.network {
		padding: 22px 20px 12px;
		min-height: 100%;
		margin: auto;
	}
	.controller {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		width: fit-content;
		max-width: 100%;
		padding: 11px 19px;
		color: #effaff;
		background: linear-gradient(120deg, #123757, #0a526e);
		border-radius: 13px;
		margin: 0 auto 32px;
		box-shadow: 0 4px 10px #082f491f;
		line-height: 1.25;
	}
	.controller strong {
		font-size: 16px;
	}
	.controller span {
		font-size: 11px;
		margin-left: 8px;
		color: #a5f3fc;
	}
	.controller small {
		display: block;
		color: #cfebff;
		max-width: 176px;
		margin-top: 3px;
	}
	.controller::after,
	.column::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		height: 33px;
		border-left: 2px dashed var(--wire);
	}
	.row {
		display: flex;
		position: relative;
		padding: 23px 0 26px;
	}
	.row:not(.last)::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: -6px;
		border-left: 2px dashed var(--wire);
	}
	.row:not(.first)::after,
	.row.first:not(.last)::after {
		content: '';
		position: absolute;
		left: -6px;
		right: 50%;
		top: 0;
		border-top: 2px dashed var(--wire);
	}
	.bus {
		position: absolute;
		top: 0;
		right: 50%;
		border-top: 2px dashed var(--wire);
		transform: translateX(50%);
	}
	.row:not(.first) .bus,
	.row.first:not(.last) .bus {
		clip-path: inset(0 0 0 50%);
	}
	.column {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		flex: 1;
		min-width: 0;
	}
	.column::before {
		top: -23px;
		height: 26px;
	}
	.device,
	.branch {
		background: var(--paper);
		position: relative;
		border: 1px solid transparent;
		border-radius: 10px;
		display: flex;
		align-items: center;
		line-height: 1.4;
	}
	.device {
		flex-direction: column;
		padding: 4px 10px 7px;
		width: 176px;
		text-align: center;
		font-size: 14px;
		background: var(--frost);
	}
	button:hover,
	.chosen button {
		border-color: var(--accent);
		background: var(--pale);
		box-shadow: 0 2px 6px #0c4a6e0d;
	}
	.symbol {
		position: relative;
		display: inline-block;
		margin-bottom: 2px;
	}
	.symbol i {
		position: absolute;
		bottom: 1px;
		right: 2px;
		width: 14px;
		height: 14px;
		border: 2px solid var(--paper);
		background: var(--green);
		border-radius: 50%;
	}
	.offline i {
		background: #94a3b8;
	}
	.offline .symbol {
		filter: grayscale(0.9);
		opacity: 0.75;
	}
	small,
	.device strong,
	.branch b {
		display: block;
		max-width: 100%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	small,
	.branch b {
		font:
			12px/1.45 ui-monospace,
			monospace;
		color: var(--muted);
	}
	.branches {
		position: relative;
		margin-top: 16px;
		width: 182px;
		padding-left: 14px;
	}
	.branches::before {
		content: '';
		position: absolute;
		top: -17px;
		left: 50%;
		height: 10px;
		border-left: 2px solid var(--line);
	}
	.branches::after {
		content: '';
		position: absolute;
		top: -8px;
		left: 0;
		right: 50%;
		bottom: 22px;
		border: 2px solid var(--line);
		border-width: 2px 0 0 2px;
		border-radius: 6px 0 0;
	}
	.branches.unavailable::before,
	.branches.unavailable::after {
		border-color: var(--warn);
		border-style: dashed;
	}
	.branch {
		width: 100%;
		height: 44px;
		padding: 3px 7px;
		gap: 8px;
		border-color: var(--edge);
		border-radius: 8px;
		text-align: left;
		--state: var(--good);
	}
	.branch::before {
		content: '';
		width: 14px;
		position: absolute;
		left: -15px;
		top: 50%;
		border-top: 2px solid var(--state);
	}
	.branch.pending,
	.branch.withdrawn {
		--state: var(--warn);
		border-style: dashed;
	}
	.branch.pending::before,
	.branch.withdrawn::before {
		border-top-style: dashed;
	}
	.branch.approved {
		--state: var(--accent);
	}
	.branch + .branch {
		margin-top: 7px;
	}
	.branch div {
		min-width: 0;
		flex: 1;
	}
	.branch b {
		color: var(--ink);
		font-weight: 600;
	}
	.branch span {
		display: block;
		color: var(--state);
		font-size: 11px;
	}
</style>
