<script lang="ts">
	import { _, locale } from 'svelte-i18n';
	import { base } from '$app/paths';
	import { onMount } from 'svelte';
	import { App } from '$lib/States.svelte';
	import { getPolicy } from '$lib/common/api';
	import { parsePolicy, preview, type Policy, type Device } from '$lib/common/topology';
	import Symbol from './Symbol.svelte';
	import Refresh from '~icons/mdi/refresh';

	let {
		devices,
		source,
		choose,
	}: { devices: Device[]; source: Device; choose: (id: string) => void } = $props();
	let policy = $state.raw<Policy>();
	let loading = $state(true);
	let loaded = $state('');
	async function refresh() {
		loading = true;
		policy = undefined;
		try {
			policy = parsePolicy(await getPolicy());
			loaded = new Date().toLocaleTimeString($locale ?? undefined, { hour12: false });
		} catch {
			policy = undefined;
		} finally {
			loading = false;
		}
	}
	onMount(() => {
		void refresh();
	});
	let result = $derived(policy && preview(policy, source, devices, App.users.value));
</script>

<div class="controls">
	<label
		>{$_('topology.source')}
		<select value={source.node.id} onchange={(e) => choose(e.currentTarget.value)}>
			{#each devices as item}
				<option value={item.node.id}
					>{item.label} · {item.node.ipAddresses[0] ?? item.node.id}</option
				>
			{/each}
		</select>
	</label>
	{#if result}<small>{$_('topology.readAt')} {loaded}</small>{/if}
	<button disabled={loading} onclick={refresh}><Refresh />{$_('topology.refresh')}</button>
	<a href={base + '/acls/'}>{$_('topology.edit')} ↗</a>
</div>
<div class="notes">
	<p>{$_('topology.note')}</p>
	{#if result?.incomplete}<p class="warning">{$_('topology.unsupported')}</p>{/if}
	{#if policy?.implicit}<p class="warning">{$_('topology.implicit')}</p>{/if}
</div>
{#if loading}
	<p class="message" role="status">{$_('topology.loading')}</p>
{:else if !result}
	<p class="message warning" role="alert">{$_('topology.failed')}</p>
{:else if !result.targets.length}
	<p class="message">{$_('topology.noMatches')}</p>
{:else}
	{#key source.node.id}
		<div class="flow">
			<div class="origin">
				<div class="source">
					<small>{$_('topology.source')}</small>
					<Symbol kind={source.branches.length ? 'router' : 'client'} size={66} />
					<strong>{source.label}</strong>
					<code>{source.node.ipAddresses.join(' · ')}</code>
					<span>{source.node.tags.join(', ') || source.node.user?.name || ''}</span>
					<small class:warning={!source.node.online}
						>{source.node.online ? $_('topology.online') : $_('topology.offline')}</small
					>
				</div>
			</div>
			<div class="destinations">
				<header>{$_('topology.matched')} · {result.targets.length}</header>
				{#each result.targets as target (target.key)}
					{@const device = target.device}
					{@const exit = target.key === 'internet'}
					<div class="target">
						<div class="labels">
							{#each [...new Set(target.matches.map((item) => item.service))] as service}
								<b>{service === '*' ? $_('topology.any') : service}</b>
							{/each}
						</div>
						<details>
							<summary>
								<Symbol
									kind={device
										? device.branches.length
											? 'router'
											: 'client'
										: exit
											? 'exit'
											: 'subnet'}
									size={42}
								/>
								<div>
									<strong
										>{device?.label ?? (exit ? $_('topology.internet') : target.prefix)}</strong
									>
									{#if device}
										<small
											>{device.node.ipAddresses.join(' · ')} · {device.node.online
												? $_('topology.online')
												: $_('topology.offline')}</small
										>
									{:else}
										<small
											>{$_('topology.routers')} · {target.routers
												.map((r) => r.label)
												.join(', ')}</small
										>
									{/if}
									{#each [...new Set(target.matches.map((m) => m.scope).filter(Boolean))] as scope}
										<small class="scope">{$_('topology.scope')} {scope}</small>
									{/each}
								</div>
								<span
									>{[
										...new Set(
											target.matches.map((m) =>
												m.id === 'default' ? $_('topology.default') : m.id,
											),
										),
									].join(' · ')}</span
								>
							</summary>
							{#each target.matches as match}
								<div class="reason">
									<b>{match.id === 'default' ? $_('topology.default') : match.id}</b>
									<code>{match.source} → {match.destination} · {match.service}</code>
									{#if match.scope}<small>{$_('topology.scope')} {match.scope}</small>{/if}
								</div>
							{/each}
							{#if device}<a href={base + '/nodes/' + device.node.id + '/'}
									>{$_('topology.details')} →</a
								>{/if}
						</details>
					</div>
				{/each}
			</div>
		</div>
	{/key}
{/if}

<style>
	.controls,
	.controls label,
	.controls button {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.controls {
		padding: 12px 18px;
		font-size: 13px;
		background: var(--paper);
		border-bottom: 1px solid var(--edge);
	}
	.controls label {
		margin-right: auto;
		font-weight: 600;
	}
	.controls button,
	a {
		font-weight: 600;
		color: var(--accent);
		gap: 5px;
	}
	.controls button:disabled {
		opacity: 0.5;
	}
	select {
		background-color: var(--paper);
		border: 1px solid var(--edge);
		border-radius: 7px;
		font-size: 13px;
		padding: 7px 32px 7px 10px;
		max-width: min(62vw, 310px);
	}
	.notes {
		padding: 12px 18px;
		font-size: 12px;
		line-height: 1.7;
		color: var(--muted);
		background: var(--frost);
	}
	.flow {
		display: grid;
		grid-template-columns: 24% 1fr;
		gap: 4%;
		padding: 0 24px 24px;
		max-height: clamp(440px, calc(100dvh - 342px), 1040px);
		overflow: auto;
		overflow-wrap: anywhere;
		font-size: 14px;
	}
	.origin {
		padding-top: 30px;
		min-width: 0;
	}
	.source {
		background: var(--paper);
		position: sticky;
		top: 20px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		border: 1px solid var(--accent);
		border-radius: 12px;
		padding: 14px 10px;
		gap: 5px;
		box-shadow: 0 4px 12px #0c4a6e0c;
	}
	.source::after {
		content: '';
		position: absolute;
		top: 49%;
		width: 17%;
		left: 100%;
		border-top: 2px solid var(--line);
	}
	.source span,
	.source small {
		color: var(--accent);
		font-size: 12px;
	}
	code,
	small,
	header {
		font-size: 12px;
		color: var(--muted);
		display: block;
	}
	header {
		padding: 6px 0 7px 28%;
		font-weight: 600;
	}
	.destinations {
		position: relative;
		min-width: 0;
	}
	.destinations::before {
		content: '';
		position: absolute;
		top: 32px;
		bottom: 0;
		left: 0;
		width: 2px;
		background: var(--line);
	}
	.target {
		display: grid;
		grid-template-columns: 28% minmax(0, 1fr);
		align-items: center;
		padding: 6px 0;
	}
	.labels {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 3px;
		flex-wrap: wrap;
		padding: 0 13px;
	}
	.labels::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		border-top: 2px solid var(--line);
	}
	.labels::after {
		content: '';
		position: absolute;
		right: 0;
		top: calc(50% - 4px);
		border-left: 8px solid var(--line);
		border-top: 5px solid transparent;
		border-bottom: 5px solid transparent;
	}
	.labels b {
		position: relative;
		text-align: center;
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 3px 7px;
		font:
			600 12px ui-monospace,
			monospace;
		background: var(--paper);
		color: var(--good);
	}
	details {
		background: var(--paper);
		border-radius: 10px;
		border: 1px solid var(--edge);
		padding: 0 14px;
	}
	details:hover,
	details[open] {
		border-color: var(--line);
	}
	summary {
		display: flex;
		align-items: center;
		gap: 12px;
		cursor: pointer;
		padding: 12px 0;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary div {
		flex: 1;
	}
	summary span {
		color: var(--accent);
		font-size: 12px;
		max-width: 28%;
	}
	summary::after {
		content: '⌄';
		font-size: 15px;
		color: var(--muted);
	}
	details[open] summary::after {
		transform: rotate(180deg);
	}
	.scope {
		color: var(--good);
	}
	.reason {
		padding: 9px 0;
		border-top: 1px solid var(--edge);
		font-size: 12px;
	}
	details a {
		font-size: 12px;
		display: block;
		padding-bottom: 12px;
	}
	.message {
		text-align: center;
		padding: 60px 18px;
		background: var(--frost);
	}
	.warning,
	.source .warning {
		color: var(--warn);
	}
	@media (max-width: 760px) {
		.flow {
			display: block;
			padding: 0 12px 16px;
			max-height: none;
		}
		.origin {
			padding: 0;
		}
		.source {
			flex-direction: row;
			flex-wrap: wrap;
			justify-content: center;
			gap: 8px;
		}
		.source::after {
			width: 0;
			height: 24px;
			top: 100%;
			left: 50%;
			border-left: 2px solid var(--line);
		}
		.destinations::before {
			top: 22px;
			right: 50%;
			width: auto;
			border-top: 2px solid var(--line);
			border-left: 2px solid var(--line);
			background: none;
		}
		header {
			text-align: center;
			padding: 6px 0;
			position: relative;
			background: var(--paper);
			width: fit-content;
			margin: auto;
		}
		.labels {
			padding: 0 9px;
		}
		.labels b {
			font-size: 11px;
			padding: 3px;
		}
		summary {
			gap: 6px;
			flex-wrap: wrap;
		}
		summary span {
			max-width: none;
		}
		summary div {
			min-width: 55%;
		}
		details {
			padding: 0 8px;
		}
	}
</style>
