<script lang="ts">
	import { _ } from 'svelte-i18n';
	import List from '~icons/mdi/view-list-outline';
	import Grid from '~icons/mdi/view-grid-outline';
	import Search from '~icons/mdi/magnify';
	import type { Direction, OnlineStatus } from '$lib/common/types';
	import type { LayoutStyle, Valued } from '$lib/States.svelte';
	import SortBtn from '$lib/parts/SortBtn.svelte';
	import FilterOnlineBtn from '$lib/parts/FilterOnlineBtn.svelte';
	let {
		layout,
		query = $bindable(),
		status = $bindable(),
		sort = $bindable(),
		direction = $bindable(),
		routes = false,
	}: {
		layout: Valued<LayoutStyle>;
		query: string;
		status: OnlineStatus;
		sort: string;
		direction: Direction;
		routes?: boolean;
	} = $props();
	function toggle(field: string) {
		direction = sort === field && direction === 'up' ? 'down' : 'up';
		sort = field;
	}
	const valid = $derived.by(() => {
		try {
			new RegExp(query, 'i');
			return true;
		} catch {
			return false;
		}
	});
</script>

<div class="inventory-bar">
	<label class:invalid={!valid}
		><Search /><input
			type="search"
			id="page-header-search"
			aria-invalid={!valid}
			aria-label={$_('common.search')}
			placeholder={routes ? $_('console.findRoute') : $_('console.findNode')}
			bind:value={query}
		/></label
	>
	<div class="ui-segment filters">
		<FilterOnlineBtn bind:value={status} status="all" name={$_('common.all')} />
		<FilterOnlineBtn bind:value={status} status="online" name={$_('common.online')} />
		<FilterOnlineBtn bind:value={status} status="offline" name={$_('common.offline')} />
	</div>
	<div class="ui-segment sorting">
		<SortBtn value={sort} {direction} field="id" name={$_('common.id')} {toggle} />
		<SortBtn value={sort} {direction} field="name" name={$_('common.name')} {toggle} />
		{#if !routes}<SortBtn
				value={sort}
				{direction}
				field="lastSeen"
				name={$_('common.lastSeen')}
				{toggle}
			/>{/if}
	</div>
	<div class="ui-segment layouts">
		<button
			aria-pressed={layout.value === 'list'}
			title={$_('users.list')}
			aria-label={$_('users.list')}
			onclick={() => (layout.value = 'list')}><List /></button
		>
		<button
			aria-pressed={layout.value === 'tile'}
			title={$_('users.grid')}
			aria-label={$_('users.grid')}
			onclick={() => (layout.value = 'tile')}><Grid /></button
		>
	</div>
</div>
{#if !valid}<p class="px-4 pb-3" role="alert">{$_('users.invalid')}</p>{/if}

<style>
	.inventory-bar {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		padding: 15px 18px;
	}
	label {
		display: flex;
		gap: 7px;
		align-items: center;
		padding: 0 10px;
		min-height: 38px;
		border: 1px solid var(--border);
		color: var(--subtle);
		flex: 1 1 200px;
		max-width: 360px;
		border-radius: 8px;
	}
	input {
		color: var(--ink);
		background: transparent;
		border: none;
		box-shadow: none;
		font-size: 13px;
		width: 100%;
		min-width: 0;
		padding: 0;
	}
	label:focus-within {
		border-color: var(--accent);
	}
	label.invalid {
		border-color: var(--danger);
	}
	p {
		color: var(--danger);
	}
	.sorting {
		margin-left: auto;
	}
	@media (max-width: 850px) {
		.inventory-bar {
			padding: 12px;
			gap: 9px;
		}
		label {
			max-width: none;
			flex-basis: 100%;
		}
		.sorting {
			margin-left: 0;
			margin-right: auto;
		}
	}
	@media (max-width: 530px) {
		.filters {
			width: 100%;
		}
		.filters :global(button) {
			flex: 1;
		}
		.inventory-bar {
			gap: 7px;
		}
		.layouts :global(button) {
			padding: 4px 6px;
		}
	}
</style>
