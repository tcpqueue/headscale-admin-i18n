<script lang="ts">
	import UserListPreAuthKeys from '$lib/cards/user/UserListPreAuthKeys.svelte';
	import UserCreate from '$lib/cards/user/UserCreate.svelte';
	import UserListCard from '$lib/cards/user/UserListCard.svelte';
	import UserTileCard from '$lib/cards/user/UserTileCard.svelte';
	import CardTilePage from '$lib/cards/CardTilePage.svelte';
	import ExportModal from '$lib/parts/ExportModal.svelte';
	import type { Direction } from '$lib/common/types';
	import { App } from '$lib/States.svelte';
	import { countUserNodes, getSortedFilteredUsers, type UserNodeFilter } from '$lib/common/funcs';
	import { _ } from 'svelte-i18n';
	import Download from '~icons/mdi/download';
	import Plus from '~icons/mdi/plus';
	import KeyIcon from '~icons/mdi/key-outline';
	import Grid from '~icons/mdi/view-grid-outline';
	import List from '~icons/mdi/view-list-outline';
	import Magnify from '~icons/mdi/magnify';
	import Chevron from '~icons/mdi/chevron-down';
	let showCreate = $state(false);
	let showExport = $state(false);
	let sortMethod = $state<'id' | 'name'>('id');
	let sortDirection = $state<Direction>('up');
	let filter = $state<UserNodeFilter>('all');
	let query = $state('');
	const counts = $derived(countUserNodes(App.nodes.value));
	const tagKeys = $derived(App.preAuthKeys.value.filter((key) => !key.user).length);
	const valid = $derived.by(() => {
		try {
			new RegExp(query, 'i');
			return true;
		} catch {
			return false;
		}
	});
	const users = $derived(
		getSortedFilteredUsers(App.users.value, query, sortMethod, sortDirection, filter, counts),
	);
	const sortFields = ['id', 'name'] as const;
	const options = $derived([
		{ value: 'all', label: $_('users.all') },
		{ value: 'online', label: $_('users.onlineNodes') },
		{ value: 'offline', label: $_('users.offlineNodes') },
		{ value: 'empty', label: $_('users.noNodes') },
	] as const);
	function toggle(method: 'id' | 'name') {
		sortDirection = method === sortMethod && sortDirection === 'up' ? 'down' : 'up';
		sortMethod = method;
	}
</script>

<svelte:head><title>{$_('users.title')} · Headscale</title></svelte:head>
<main>
	<header>
		<h1>{$_('users.title')} <span>{App.users.value.length}</span></h1>
		<button onclick={() => (showExport = true)}><Download />{$_('common.export')}</button>
		<button class="primary" aria-expanded={showCreate} onclick={() => (showCreate = !showCreate)}
			><Plus />{$_('common.createUser')}</button
		>
	</header>
	{#if showCreate}<div class="creation"><UserCreate bind:show={showCreate} /></div>{/if}
	<section>
		<div class="toolbar">
			<label class:invalid={!valid}
				><Magnify /><input
					id="page-header-search"
					type="search"
					bind:value={query}
					aria-invalid={!valid}
					placeholder={$_('users.search')}
					aria-label={$_('users.search')}
				/></label
			>
			<div class="group filters">
				{#each options as option}
					<button aria-pressed={filter === option.value} onclick={() => (filter = option.value)}
						>{option.label}</button
					>
				{/each}
			</div>
			<div class="group sorting">
				{#each sortFields as method}
					<button aria-pressed={sortMethod === method} onclick={() => toggle(method)}>
						{method === 'id' ? $_('common.id') : $_('common.name')}
						{#if sortMethod === method}<span>{sortDirection === 'up' ? '↑' : '↓'}</span>{/if}
					</button>
				{/each}
			</div>
			<div class="group layouts">
				<button
					title={$_('users.list')}
					aria-label={$_('users.list')}
					aria-pressed={App.layoutUser.value === 'list'}
					onclick={() => (App.layoutUser.value = 'list')}><List /></button
				>
				<button
					title={$_('users.grid')}
					aria-label={$_('users.grid')}
					aria-pressed={App.layoutUser.value === 'tile'}
					onclick={() => (App.layoutUser.value = 'tile')}><Grid /></button
				>
			</div>
		</div>
		{#if !users.length}
			<div class="empty">
				{!valid
					? $_('users.invalid')
					: App.users.value.length
						? $_('users.none')
						: $_('users.empty')}
				{#if query || filter !== 'all'}<button
						onclick={() => {
							filter = 'all';
							query = '';
						}}>{$_('users.clear')}</button
					>{/if}
			</div>
		{:else if App.layoutUser.value === 'list'}
			{#each users as user (user.id)}
				<UserListCard {user} counts={counts.get(user.id)} />
			{/each}
		{:else}
			<div class="tiles">
				<CardTilePage>
					{#each users as user (user.id)}
						<UserTileCard {user} counts={counts.get(user.id)} />
					{/each}
				</CardTilePage>
			</div>
		{/if}
	</section>
	<details class="keys">
		<summary
			><KeyIcon /><strong>{$_('users.tagKeys')}</strong><span>{tagKeys}</span><small
				>{$_('users.keyHint')}</small
			><i><Chevron /></i></summary
		>
		<div class="key-content">
			<UserListPreAuthKeys user={null} title={$_('users.taggedKeys')} />
		</div>
	</details>
</main>
<ExportModal bind:show={showExport} />

<style>
	main {
		--ink: #17334d;
		--subtle: #53697e;
		--paper: #fff;
		--border: #d5e1eb;
		--soft: #f6f9fc;
		--tint: #e1f1ff;
		--accent: #09638d;
		--up: #067663;
		--down: #a44a13;
		max-width: 1550px;
		margin: auto;
		padding: 20px 14px;
		color: var(--ink);
	}
	:global(.dark) main {
		--ink: #e2eefa;
		--subtle: #aac1d5;
		--paper: #142538;
		--border: #344d65;
		--soft: #102031;
		--tint: #183e5b;
		--accent: #82d9ff;
		--up: #5eead4;
		--down: #fcb970;
	}
	header,
	h1,
	button,
	.toolbar,
	.group,
	label,
	summary,
	.empty {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	header {
		margin-bottom: 16px;
	}
	h1 {
		margin-right: auto;
		font-size: 25px;
		font-weight: 700;
	}
	h1 span,
	summary span {
		font-size: 12px;
		font-weight: 600;
		border-radius: 18px;
		padding: 2px 9px;
		background: var(--tint);
		color: var(--accent);
	}
	button {
		font-size: 13px;
		font-weight: 600;
		border-radius: 7px;
		padding: 8px 14px;
		gap: 6px;
		justify-content: center;
	}
	header button,
	.empty button {
		background: var(--paper);
		border: 1px solid var(--border);
		color: var(--accent);
	}
	button:hover {
		filter: brightness(0.94);
	}
	button.primary {
		background: #096b9c;
		color: white;
		border-color: #096b9c;
	}
	section,
	.keys,
	.creation {
		background: var(--paper);
		border: 1px solid var(--border);
		border-radius: 13px;
		box-shadow: 0 2px 8px #1030500a;
	}
	section {
		overflow: hidden;
	}
	.creation {
		padding: 16px;
		margin-bottom: 13px;
	}
	.toolbar {
		flex-wrap: wrap;
		padding: 15px 18px;
		gap: 12px;
	}
	label,
	.group {
		border: 1px solid var(--border);
		border-radius: 8px;
		min-height: 38px;
		background: var(--soft);
		gap: 2px;
		padding: 3px;
	}
	label {
		color: var(--subtle);
		padding: 0 10px;
		flex: 1 1 200px;
		max-width: 360px;
		gap: 7px;
		background: var(--paper);
	}
	label:focus-within {
		border-color: var(--accent);
	}
	label.invalid {
		border-color: var(--down);
	}
	input {
		background: none;
		color: var(--ink);
		font-size: 13px;
		padding: 0;
		border: 0;
		width: 100%;
		min-width: 0;
		box-shadow: none;
	}
	.group button {
		padding: 5px 10px;
		color: var(--subtle);
		border-radius: 5px;
		font-weight: 500;
		white-space: nowrap;
	}
	.group button[aria-pressed='true'] {
		background: var(--tint);
		color: var(--accent);
		font-weight: 600;
	}
	.sorting {
		margin-left: auto;
	}
	.layouts button {
		font-size: 18px;
		padding: 6px 8px;
	}
	.empty {
		border-top: 1px solid var(--border);
		padding: 32px;
		justify-content: center;
		flex-wrap: wrap;
		font-size: 14px;
	}
	.tiles {
		padding: 0 0 8px 16px;
	}
	.keys {
		margin-top: 16px;
	}
	summary {
		cursor: pointer;
		list-style: none;
		padding: 16px 20px;
		gap: 10px;
		font-size: 14px;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary small {
		font-size: 12px;
		color: var(--subtle);
	}
	i {
		font-size: 18px;
		margin-left: auto;
	}
	details[open] i {
		transform: rotate(180deg);
	}
	.key-content {
		padding: 16px 20px;
		border-top: 1px solid var(--border);
		overflow: auto;
	}
	@media (max-width: 850px) {
		.toolbar {
			gap: 9px;
			padding: 12px;
		}
		label {
			max-width: none;
			flex-basis: 100%;
		}
		.filters {
			width: 100%;
			flex-wrap: wrap;
		}
		.filters button {
			flex: auto;
		}
		.sorting {
			margin-left: 0;
			margin-right: auto;
		}
		main {
			padding: 14px 3px;
		}
		header button {
			padding: 7px 10px;
		}
		summary small {
			display: none;
		}
	}
	@media (max-width: 530px) {
		h1 {
			font-size: 21px;
			gap: 4px;
		}
		header {
			gap: 5px;
			flex-wrap: wrap;
		}
		.group button {
			padding: 5px 7px;
			font-size: 12px;
		}
		.layouts button {
			font-size: 17px;
		}
		.filters {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
