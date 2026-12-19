<script lang="ts">
	import { createNode, parseAuthId, resolveAuth } from '$lib/common/api';
	import { toastError, toastSuccess, focus } from '$lib/common/funcs';
	import { getToastStore, getModalStore } from '@skeletonlabs/skeleton';
	import { App } from '$lib/States.svelte';
	import { _ } from 'svelte-i18n';

	let { show = $bindable(false) }: { show: boolean } = $props();
	let authId = $state('');
	let username = $state('');
	let action = $state<'register' | 'approve' | 'reject'>('register');
	let loading = $state(false);
	const ToastStore = getToastStore();
	const ModalStore = getModalStore();

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		let id: string;
		try {
			id = parseAuthId(authId);
		} catch {
			toastError($_('common.invalidAuthId'), ToastStore);
			return;
		}
		const decision = action;
		loading = true;
		try {
			if (decision === 'register') {
				const node = await createNode(id, username);
				App.nodes.value = [...App.nodes.value.filter((n) => n.id !== node.id), node];
				toastSuccess($_('common.createdNode') + ' "' + node.name + '"', ToastStore);
			} else {
				const ok = await new Promise<boolean>((response) =>
					ModalStore.trigger({
						type: 'confirm',
						title: decision === 'approve' ? $_('common.approveAuth') : $_('common.rejectAuth'),
						body: $_('common.confirmAuth') + '<br><code>' + id + '</code>',
						response,
					}),
				);
				if (!ok) return;
				await resolveAuth(id, decision);
				toastSuccess($_('common.authProcessed'), ToastStore);
			}
			show = false;
			authId = '';
			username = '';
		} catch (error) {
			toastError(
				$_('settings.operationFailed'),
				ToastStore,
				error instanceof Error ? error : undefined,
			);
		} finally {
			loading = false;
		}
	}
</script>

<form onsubmit={submit} class="w-full flex flex-wrap gap-2">
	<select
		class="select rounded-md w-auto"
		bind:value={action}
		disabled={loading}
		aria-label={$_('common.authAction')}
	>
		<option value="register">{$_('common.createNode')}</option>
		<option value="approve">{$_('common.approveAuth')}</option>
		<option value="reject">{$_('common.rejectAuth')}</option>
	</select>
	<input
		id="node-create-key"
		class="input rounded-md flex-1 min-w-48"
		type="text"
		placeholder={$_('common.deviceKey')}
		disabled={loading}
		bind:value={authId}
		required
		use:focus
	/>
	{#if action === 'register'}
		<select
			id="node-create-user"
			class="select rounded-md w-auto"
			disabled={loading}
			aria-label={$_('common.user')}
			required
			bind:value={username}
		>
			<option value="" disabled>{$_('common.user')}</option>
			{#each App.users.value as user}
				<option value={user.name}>{user.name} (ID {user.id})</option>
			{/each}
		</select>
	{/if}
	<button type="submit" class="btn variant-filled-primary" disabled={loading}
		>{$_('common.confirm')}</button
	>
</form>
