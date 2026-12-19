<script lang="ts">
	import { xxHash32 } from 'js-xxhash';
	import { type User, getUserDisplay } from '$lib/common/types';
	import { dateToStr, openDrawer } from '$lib/common/funcs';
	import { getDrawerStore } from '@skeletonlabs/skeleton';
	import CardTileContainer from '../CardTileContainer.svelte';
	import UserIcon from '~icons/mdi/account-outline';
	import type { UserNodeCounts } from '$lib/common/funcs';
	import { _ } from 'svelte-i18n';

	type UserTileCardProps = {
		user: User;
		counts?: UserNodeCounts;
	};
	let { user = $bindable(), counts }: UserTileCardProps = $props();

	const drawerStore = getDrawerStore();
	const color = $derived(
		(xxHash32(user.id + ':' + user.name, 0xbeefbabe) & 0xff_ff_ff).toString(16).padStart(6, '0'),
	);
</script>

<CardTileContainer onclick={(_) => openDrawer(drawerStore, 'userDrawer-' + user.id, user)}>
	<div class="flex justify-between items-center mb-4 mt-2">
		<div class="flex items-center">
			<UserIcon />
			<span class="ml-2 text-lg font-semibold">{$_('common.id')}: {user.id}</span>
		</div>
		<div class="flex items-center font-bold break-all text-right">
			{getUserDisplay(user)}
		</div>
	</div>
	<div class="flex justify-between items-center mb-2 mt-2">
		<div class="flex items-center font-semibold">{$_('cards.created')}</div>
		<div class="flex items-center">
			{dateToStr(new Date(user.createdAt))}
		</div>
	</div>
	<div class="flex justify-between items-center mb-2 mt-2">
		<div class="flex items-center font-semibold">{$_('cards.nodes')}</div>
		<div class="flex items-center">
			{counts
				? $_('users.onlineCount', { values: { online: counts.online, total: counts.total } })
				: $_('users.noNodes')}
		</div>
	</div>
	<hr style="background-color: #{color}" class="w-full h-0.5 mx-auto my-4 border-0 rounded" />
</CardTileContainer>
