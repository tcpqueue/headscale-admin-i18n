<script lang="ts">
	import CardListEntry from '../CardListEntry.svelte';
	import Delete from '$lib/parts/Delete.svelte';
	import type { Node } from '$lib/common/types';
	import {
		getTimeDifference,
		getTime,
		getTimeDifferenceColor,
		toastError,
	} from '$lib/common/funcs';
	import { expireNode } from '$lib/common/api';
	import { getToastStore } from '@skeletonlabs/skeleton';
	import { onMount } from 'svelte';
	import { App } from '$lib/States.svelte';
	import { _ } from 'svelte-i18n';
	import RawMdiCalendarClock from '~icons/mdi/calendar-clock';

	let { node, loading = $bindable(false) }: { node: Node; loading?: boolean } = $props();
	const toastStore = getToastStore();
	let now = $state(Date.now());
	const diff = $derived(getTimeDifference(getTime(node.expiry), now));
	let editMode = $state(false);
	let newExpiry = $state('');

	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	async function save(expiry?: string | null) {
		loading = true;
		try {
			App.updateValue(App.nodes, await expireNode(node, expiry));
			editMode = false;
		} catch (e) {
			toastError($_('settings.operationFailed'), toastStore, e instanceof Error ? e : undefined);
		} finally {
			loading = false;
		}
	}
</script>

<CardListEntry title={$_('cards.expires')}>
	<div class="flex flex-wrap items-center justify-end gap-2">
		{#if editMode}
			<input
				id="expiry-{node.id}"
				type="datetime-local"
				class="input rounded-md text-sm p-1"
				bind:value={newExpiry}
			/>
			<button
				class="btn btn-xs variant-filled-primary"
				disabled={loading || !newExpiry}
				onclick={() => save(new Date(newExpiry).toISOString())}>{$_('common.save')}</button
			>
			<button class="btn btn-xs variant-soft-primary" disabled={loading} onclick={() => save(null)}
				>{$_('settings.neverExpire')}</button
			>
			<button
				class="btn btn-xs variant-soft-surface"
				disabled={loading}
				onclick={() => (editMode = false)}>{$_('common.cancel')}</button
			>
		{:else}
			<span class={getTimeDifferenceColor(diff)}>{diff.message}</span>
			<button
				title={$_('common.edit')}
				disabled={loading}
				onclick={() => {
					const d = node.expiry && diff.finite ? new Date(node.expiry) : new Date();
					newExpiry = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
						.toISOString()
						.slice(0, 16);
					editMode = true;
				}}><RawMdiCalendarClock /></button
			>
			<Delete func={async () => await save()} disabled={loading} />
		{/if}
	</div>
</CardListEntry>
