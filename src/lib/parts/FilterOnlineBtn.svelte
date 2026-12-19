<script lang="ts">
	import type { OnlineStatus } from '$lib/common/types';
	let {
		value = $bindable(),
		status,
		name,
	}: { value: OnlineStatus; status: OnlineStatus; name: string } = $props();
</script>

<button type="button" aria-pressed={value === status} onclick={() => (value = status)}>
	{#if status !== 'all'}<i class:online={status === 'online'}></i>{/if}{name}
</button>

<style>
	i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #8496a8;
	}
	.online {
		background: #13a283;
	}
</style>
