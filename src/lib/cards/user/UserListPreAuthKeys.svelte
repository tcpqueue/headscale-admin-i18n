<script lang="ts">
	import RawMdiCheckCircleOutline from '~icons/mdi/check-circle-outline';
	import RawMdiCloseCircleOutline from '~icons/mdi/close-circle-outline';
	import UserListPreAuthKey from '$lib/cards/user/UserListPreAuthKey.svelte';
	import type { User } from '$lib/common/types';
	import { slide } from 'svelte/transition';
	import { createPreAuthKey } from '$lib/common/api';

	import { isValidTag, toastError, isExpired } from '$lib/common/funcs';
	import { InputChip, getToastStore } from '@skeletonlabs/skeleton';

	import { App } from '$lib/States.svelte';
	import { _ } from 'svelte-i18n';

	type UserListPreAuthKeysProps = {
		user: User | null;
		title?: string;
	};
	let { user = $bindable(), title = $_('users.preAuthKeys') }: UserListPreAuthKeysProps = $props();

	const ToastStore = getToastStore();
	let hideInvalid = $state(true);

	let showCreate = $state(false);
	let disableCreate = $state(false);
	let checked = $state(defaultChecked());
	let expires = $state(defaultExpires());
	let tags = $state([] as string[]);
	let now = $state(Date.now());
	const owned = $derived(App.preAuthKeys.value.filter((key) => key.user?.id === user?.id));
	// Refresh only when a key changes status. Cap the delay to avoid overflowing setTimeout.
	$effect(() => {
		let next = Infinity;
		for (const key of owned) {
			const expiry = Date.parse(key.expiration);
			if (expiry >= now) next = Math.min(next, expiry);
		}
		if (!Number.isFinite(next)) return;
		const delay = Math.min(next - Date.now() + 1, 2_147_483_647);
		const timer = setTimeout(() => (now = Date.now()), delay);
		return () => clearTimeout(timer);
	});
	const preAuthKeys = $derived(
		owned
			.map((key) => ({ key, expired: isExpired(key.expiration, now) }))
			.filter(({ key, expired }) => !hideInvalid || (!expired && !(key.used && !key.reusable))),
	);

	function defaultExpires(hours: number = 1, minutes: number = 0) {
		const tzOffset = new Date().getTimezoneOffset() * 60 * 1000;
		return new Date(Date.now() - tzOffset + minutes * 60 * 1000 + hours * 60 * 60 * 1000)
			.toISOString()
			.split(':')
			.slice(0, 2) // up to minutes, remove TZ info
			.join(':');
	}

	function defaultChecked() {
		return {
			ephemeral: false,
			reusable: false,
		};
	}
</script>

<section class="preauth-list">
	<div class="key-header">
		<strong>{title}</strong>
		<label
			><input class="checkbox" type="checkbox" bind:checked={hideInvalid} />{$_(
				'cards.hideInvalid',
			)}</label
		>
		<button
			disabled={disableCreate}
			type="button"
			class="ui-button primary"
			aria-expanded={showCreate}
			onclick={() => {
				if (!showCreate) {
					expires = defaultExpires();
					showCreate = true;
				} else {
					showCreate = false;
				}
			}}
		>
			{$_('cards.create')}
		</button>
	</div>
	{#if showCreate}
		<div transition:slide|global class="key-create flex flex-col gap-3 w-full">
			<!-- Expiration and Tags in one row with equal heights -->
			<div class="key-fields">
				<!-- Expiration time input (left) -->
				<div class="flex flex-col gap-1.5 w-full h-full">
					<label for="pak-expire-{user?.id ?? 'tagged'}" class="text-xs font-medium opacity-70">
						{$_('cards.expires')}
					</label>
					<input
						id="pak-expire-{user?.id ?? 'tagged'}"
						name="pak-expire-{user?.id ?? 'tagged'}"
						disabled={disableCreate}
						type="datetime-local"
						class="input rounded-md text-xs flex-1"
						bind:value={expires}
					/>
				</div>

				<!-- Tags input (right) - same structure for consistent height -->
				<div class="flex flex-col gap-1.5 w-full h-full">
					<label for="pak-tags-{user?.id ?? 'tagged'}" class="text-xs font-medium opacity-70">
						{$_('common.tags')}
					</label>
					<div class="flex-1 flex">
						<InputChip
							name="pak-tags-{user?.id ?? 'tagged'}"
							id="pak-tags-{user?.id ?? 'tagged'}"
							bind:value={tags}
							disabled={disableCreate}
							chips="variant-filled-surface"
							class="w-full text-xs"
							placeholder={$_('common.enterTags')}
							validation={isValidTag}
							on:invalid={() => {
								toastError($_('deploy.tagError'), ToastStore);
							}}
						/>
					</div>
				</div>
			</div>

			<!-- Checkboxes and Action buttons in one row -->
			<div class="key-options">
				<!-- Checkboxes (left) -->
				<div class="flex flex-wrap gap-3">
					<label class="flex items-center space-x-2">
						<input
							id="pak-ephemeral-{user?.id ?? 'tagged'}"
							name="pak-ephemeral-{user?.id ?? 'tagged'}"
							disabled={disableCreate}
							class="checkbox"
							type="checkbox"
							bind:checked={checked.ephemeral}
						/>
						<p class="text-sm">{$_('cards.ephemeral')}</p>
					</label>
					<label class="flex items-center space-x-2">
						<input
							id="pak-reusable-{user?.id ?? 'tagged'}"
							name="pak-reusable-{user?.id ?? 'tagged'}"
							disabled={disableCreate}
							class="checkbox"
							type="checkbox"
							bind:checked={checked.reusable}
						/>
						<p class="text-sm">{$_('cards.reusable')}</p>
					</label>
				</div>

				<!-- Action buttons (right) -->
				<div class="flex gap-2">
					<button
						disabled={disableCreate}
						class="btn btn-sm variant-filled-error flex-1 sm:flex-none"
						onclick={() => (showCreate = false)}
					>
						<RawMdiCloseCircleOutline />
						<span class="ml-1">{$_('common.cancel')}</span>
					</button>
					<button
						disabled={disableCreate || !expires || (!user && !tags.length)}
						class="btn btn-sm variant-filled-success flex-1 sm:flex-none"
						onclick={async () => {
							disableCreate = true;
							try {
								const preAuthKey = await createPreAuthKey(
									user,
									checked.ephemeral,
									checked.reusable,
									expires,
									tags,
								);
								// Avoid duplicates if race condition with auto-refresh
								const existingIdx = App.preAuthKeys.value.findIndex((k) => k.id === preAuthKey.id);
								if (existingIdx >= 0) {
									App.preAuthKeys.value[existingIdx] = preAuthKey;
								} else {
									App.preAuthKeys.value.push(preAuthKey);
								}
							} catch (e) {
								toastError(
									$_('settings.operationFailed'),
									ToastStore,
									e instanceof Error ? e : undefined,
								);
							} finally {
								showCreate = false;
								disableCreate = false;
								checked = defaultChecked();
								tags = [];
							}
						}}
					>
						<RawMdiCheckCircleOutline />
						<span class="ml-1">{$_('common.confirm')}</span>
					</button>
				</div>
			</div>
		</div>
	{/if}
	{#each preAuthKeys as { key, expired } (key.id)}
		<UserListPreAuthKey preAuthKey={key} {expired} />
	{/each}
</section>

<style>
	.preauth-list {
		min-width: 0;
		container: preauth / inline-size;
	}
	.key-header,
	.key-header label,
	.key-options {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.key-header strong {
		margin-right: auto;
		font-size: 14px;
		font-weight: 600;
	}
	.key-header label {
		font-size: 13px;
		color: var(--subtle);
		cursor: pointer;
		gap: 7px;
		white-space: nowrap;
	}
	.key-header button {
		padding: 5px 13px;
		min-height: 32px;
	}
	.key-header:not(:last-child) {
		padding-bottom: 12px;
	}
	.key-fields {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.key-create {
		padding: 13px 0;
		border-top: 1px solid var(--border);
	}
	.key-options {
		justify-content: space-between;
	}
	@container preauth (max-width:550px) {
		.key-header strong {
			flex-basis: 100%;
		}
		.key-header label {
			margin-right: auto;
		}
		.key-fields {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
