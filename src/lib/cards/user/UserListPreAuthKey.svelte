<script lang="ts">
	import type { PreAuthKey } from '$lib/common/types';
	import Clipboard from '~icons/mdi/content-copy';
	import Trash from '~icons/mdi/delete-outline';
	import Expire from '~icons/mdi/clock-remove-outline';
	import { getToastStore } from '@skeletonlabs/skeleton';
	import { copyToClipboard, dateToStr, toastError } from '$lib/common/funcs';
	import { expirePreAuthKey, deletePreAuthKey } from '$lib/common/api';
	import { App } from '$lib/States.svelte';
	import { _ } from 'svelte-i18n';

	let { preAuthKey, expired }: { preAuthKey: PreAuthKey; expired: boolean } = $props();
	const toastStore = getToastStore();
	const masked = $derived(preAuthKey.key.includes('*'));
	const action = $derived(expired ? 'delete' : 'expire');
	const actionLabel = $derived(expired ? $_('common.delete') : $_('users.expireKey'));
	let pending = $state<'delete' | 'expire'>();
	let busy = $state(false);

	async function confirmAction() {
		// A key that expires mid-confirmation must never turn an expiry request into a deletion.
		if (busy || pending !== action) return;
		busy = true;
		try {
			if (pending === 'delete') await deletePreAuthKey(preAuthKey);
			else await expirePreAuthKey(preAuthKey);
			await App.populatePreAuthKeys();
		} catch (error) {
			toastError(
				$_('settings.operationFailed'),
				toastStore,
				error instanceof Error ? error : undefined,
			);
		} finally {
			pending = undefined;
			busy = false;
		}
	}
</script>

<div class="preauth-row">
	<div class="key-info">
		<div class="key-value">
			<code title={masked ? $_('users.maskedKey') : undefined}>{preAuthKey.key}</code>
			{#if !masked}
				<button
					type="button"
					aria-label={$_('users.copyKey')}
					title={$_('users.copyKey')}
					onclick={() => copyToClipboard(preAuthKey.key, toastStore)}><Clipboard /></button
				>
			{/if}
		</div>
		<small
			>ID {preAuthKey.id} · {preAuthKey.expiration &&
			preAuthKey.expiration !== '0001-01-01T00:00:00Z'
				? $_('cards.expires') + ' ' + dateToStr(preAuthKey.expiration)
				: $_('settings.neverExpire')}</small
		>
	</div>
	<div class="key-badges">
		{#if expired}<span class="expired">{$_('cards.expired')}</span>{/if}
		{#if preAuthKey.used}<span>{$_('cards.used')}</span>{/if}
		{#if preAuthKey.ephemeral}<span>{$_('cards.ephemeral')}</span>{/if}
		<span class="kind">{preAuthKey.reusable ? $_('cards.reusable') : $_('users.singleUse')}</span>
		{#each preAuthKey.aclTags as tag}<span class="tag">{tag}</span>{/each}
	</div>
	<div class="key-actions">
		{#if pending === action}
			<button type="button" disabled={busy} onclick={() => (pending = undefined)}
				>{$_('common.cancel')}</button
			>
			<button type="button" disabled={busy} class="key-action" onclick={confirmAction}
				>{expired ? $_('users.confirmDelete') : $_('users.confirmExpire')}</button
			>
		{:else}
			<button type="button" disabled={busy} class="key-action" onclick={() => (pending = action)}>
				{#if expired}<Trash />{:else}<Expire />{/if}{actionLabel}
			</button>
		{/if}
	</div>
</div>

<style>
	.preauth-row {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(120px, auto);
		align-items: center;
		gap: 14px;
		padding: 13px 0;
		border-top: 1px solid var(--border);
	}
	.key-info,
	.key-value,
	.key-badges {
		min-width: 0;
	}
	.key-value,
	.key-actions,
	.key-badges,
	button {
		display: flex;
		align-items: center;
		gap: 7px;
	}
	code {
		display: block;
		min-width: 0;
		max-width: 100%;
		overflow-x: auto;
		white-space: nowrap;
		overflow-wrap: normal;
		font:
			13px/1.65 ui-monospace,
			Consolas,
			monospace;
		color: var(--ink);
		user-select: all;
		scrollbar-width: thin;
	}
	small {
		display: block;
		color: var(--subtle);
		font-size: 12px;
		margin-top: 4px;
	}
	.key-badges {
		flex-wrap: wrap;
	}
	.key-badges span {
		white-space: nowrap;
		background: var(--soft);
		color: var(--subtle);
		border: 1px solid var(--border);
		font-size: 12px;
		line-height: 1.5;
		padding: 2px 8px;
		font-weight: 550;
		border-radius: 6px;
	}
	.key-badges .kind {
		background: var(--tint);
		color: var(--accent);
		border-color: transparent;
	}
	.key-badges .expired {
		color: var(--danger);
		background: color-mix(in srgb, var(--danger) 8%, var(--paper));
		border-color: transparent;
	}
	.key-badges .tag {
		max-width: 100%;
		white-space: normal;
		overflow-wrap: anywhere;
	}
	.key-actions {
		justify-content: flex-end;
		flex-wrap: wrap;
	}
	button {
		flex: none;
		white-space: nowrap;
		justify-content: center;
		gap: 5px;
		font-weight: 600;
		font-size: 13px;
		border: 1px solid var(--border);
		background: var(--paper);
		color: var(--accent);
		border-radius: 7px;
		padding: 6px 10px;
	}
	button:hover {
		background: var(--soft);
	}
	.key-action {
		color: var(--danger);
	}
	.key-value button {
		width: 30px;
		height: 30px;
		padding: 0;
	}
	button :global(svg) {
		font-size: 17px;
	}
	@container preauth (max-width: 900px) {
		.preauth-row {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: 9px;
		}
		.key-badges {
			grid-column: 1/-1;
		}
		.key-actions {
			grid-column: 2;
			grid-row: 1;
		}
	}
	@container preauth (max-width: 550px) {
		.preauth-row {
			grid-template-columns: minmax(0, 1fr);
		}
		.key-actions {
			grid-column: 1;
			grid-row: auto;
		}
		code {
			font-size: 12px;
		}
	}
</style>
