<script lang="ts">
	import { getUserDisplay, type User } from '$lib/common/types';
	import type { UserNodeCounts } from '$lib/common/funcs';
	import UserInfo from './UserInfo.svelte';
	import UserIcon from '~icons/mdi/account-outline';
	import Chevron from '~icons/mdi/chevron-down';
	import { _, locale } from 'svelte-i18n';

	let { user, counts }: { user: User; counts?: UserNodeCounts } = $props();
	let expanded = $state(false);
</script>

<details bind:open={expanded} class="user-row">
	<summary>
		<div class="identity">
			<span class="avatar"><UserIcon /></span>
			<div>
				<strong>{getUserDisplay(user)}</strong>
				<small
					>ID {user.id}{#if user.email}
						· {user.email}{/if}</small
				>
			</div>
		</div>
		<div class="provider">
			<small>{$_('users.provider')}</small>{user.provider || $_('cards.local')}
		</div>
		<div class="created">
			<small>{$_('common.createdAt')}</small>{user.createdAt
				? new Date(user.createdAt).toLocaleDateString($locale ?? undefined)
				: '—'}
		</div>
		<div class="presence" class:online={counts?.online} class:offline={counts && !counts.online}>
			<i></i>
			{counts
				? $_('users.onlineCount', { values: { online: counts.online, total: counts.total } })
				: $_('users.noNodes')}
		</div>
		<span class="arrow"><Chevron /></span>
	</summary>
	{#if expanded}
		<div class="info"><UserInfo {user} /></div>
	{/if}
</details>

<style>
	.user-row {
		border-top: 1px solid var(--border);
	}
	summary {
		cursor: pointer;
		list-style: none;
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 20px;
		align-items: center;
		gap: 15px;
		padding: 17px 20px;
		font-size: 14px;
		overflow-wrap: anywhere;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover,
	details[open] summary {
		background: var(--soft);
	}
	.identity,
	.presence,
	.avatar {
		display: flex;
		align-items: center;
	}
	.identity {
		gap: 12px;
		min-width: 0;
	}
	.identity strong {
		font-size: 15px;
	}
	.avatar {
		justify-content: center;
		flex-shrink: 0;
		width: 39px;
		height: 39px;
		border-radius: 50%;
		color: var(--accent);
		background: var(--tint);
		font-size: 23px;
	}
	small {
		display: block;
		font-size: 12px;
		color: var(--subtle);
		margin-top: 2px;
	}
	.presence {
		justify-self: end;
		font-size: 12px;
		font-weight: 600;
		color: var(--subtle);
		gap: 7px;
		line-height: 1.4;
	}
	i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: currentColor;
		flex: none;
	}
	.online {
		color: var(--up);
	}
	.offline {
		color: var(--down);
	}
	.arrow {
		font-size: 20px;
		color: var(--subtle);
	}
	details[open] .arrow {
		transform: rotate(180deg);
	}
	.info {
		padding: 0 15px 14px;
		background: var(--soft);
		overflow-wrap: anywhere;
		overflow-x: auto;
	}
	@media (max-width: 800px) {
		summary {
			padding: 14px;
			gap: 8px;
			grid-template-columns: minmax(0, 1fr) minmax(0, auto) 18px;
		}
		.provider,
		.created {
			display: none;
		}
		.identity {
			gap: 7px;
		}
		.avatar {
			width: 30px;
			height: 30px;
			font-size: 18px;
		}
		.info {
			padding: 0;
		}
	}
	@media (max-width: 500px) {
		summary {
			grid-template-columns: minmax(0, 1fr) 18px;
		}
		.presence {
			justify-self: start;
			padding-left: 38px;
			grid-area: 2/1;
		}
		.arrow {
			grid-area: 1/2/3/3;
		}
	}
</style>
