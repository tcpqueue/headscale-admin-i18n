<script lang="ts">
	import type { PreAuthKey } from '$lib/common/types';
	import RawMdiClipboard from '~icons/mdi/clipboard';
	import { getToastStore, popup, type PopupSettings } from '@skeletonlabs/skeleton';
	import { copyToClipboard } from '$lib/common/funcs';
	import Delete from '$lib/parts/Delete.svelte';
	import { toastError } from '$lib/common/funcs';
	import { expirePreAuthKey, deletePreAuthKey } from '$lib/common/api';
	import { App } from '$lib/States.svelte';
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';

	type UserListPreAuthKeyProps = {
		preAuthKey: PreAuthKey,
	}
	let { preAuthKey }: UserListPreAuthKeyProps = $props()

	const toastStore = getToastStore();
	let pakIsExpired = $state(isExpired(preAuthKey))

	function isExpired(preAuthKey: PreAuthKey): boolean {
		return !!preAuthKey.expiration && new Date() > new Date(preAuthKey.expiration);
	}

	onMount(()=>{
		const interval = setInterval(() => {
			pakIsExpired = isExpired(preAuthKey)
		}, 1000)

		return () => {
			clearInterval(interval)
		}
	})
</script>

<div class="flex flex-row items-start">
	<div class="flex flex-col px-2 gap-2">
		{#if preAuthKey.key && preAuthKey.key.length > 0}
			<button
				class="font-mono flex items-center border-2 border-dashed w-auto py-1.5 px-2 mr-3 border-slate-300 dark:border-slate-700 text-xs sm:text-sm"
				onclick={() => copyToClipboard(preAuthKey.key, toastStore)}
				disabled={preAuthKey.key.includes('*')}
				title={preAuthKey.key.includes('*') ? $_('users.maskedKey') : preAuthKey.key}
			>
				{#if preAuthKey.key.includes('*')}
					{preAuthKey.key}
				{:else}
					<RawMdiClipboard />
					<span class="break-all ml-2">{preAuthKey.key}</span>
				{/if}
			</button>
		{:else}
			<div class="font-mono flex items-center border-2 border-dashed w-auto py-1.5 px-2 mr-3 border-red-300 dark:border-red-700 text-xs opacity-50">
				<span class="mr-2">⚠️</span>
				No key available
			</div>
		{/if}
	</div>
	<div class="flex flex-col lg:flex-row gap-2">
		{#each preAuthKey.aclTags as tag}<span class="badge variant-soft-primary">{tag}</span>{/each}
		<div class="items-center flex flex-row gap-1 lg:gap-2">
			<span
				class="badge badge-glass {preAuthKey.used
					? 'variant-ghost-success'
					: 'variant-flat opacity-50'}"
			>
				{$_('cards.used')}
			</span>
			<span
				class="badge badge-glass {pakIsExpired
					? 'variant-ghost-error'
					: 'variant-flat opacity-50'}"
			>
				{$_('cards.expired')}
			</span>
		</div>
		<div class="items-center flex flex-row gap-1 lg:gap-2">
			<span
				class="badge badge-glass {preAuthKey.ephemeral
					? 'variant-ghost-secondary'
					: 'variant-flat opacity-50'}"
			>
				{$_('cards.ephemeral')}
			</span>
			<span
				class="badge badge-glass {preAuthKey.reusable
					? 'variant-ghost-tertiary'
					: 'variant-flat opacity-50'}"
			>
				{$_('cards.reusable')}
			</span>
		</div>
	</div>
	<div class="flex items-center ml-auto">
		{#key pakIsExpired}
			<span class="text-xs">{pakIsExpired ? $_('common.delete') : $_('users.expireKey')}</span>
			<Delete func={async () => {
				try {
					if (pakIsExpired) await deletePreAuthKey(preAuthKey);
					else await expirePreAuthKey(preAuthKey);
					await App.populatePreAuthKeys();
				} catch (err) {
					toastError($_('settings.operationFailed'), toastStore, err instanceof Error ? err : undefined);
				}
			}} />
		{/key}
	</div>
</div>
