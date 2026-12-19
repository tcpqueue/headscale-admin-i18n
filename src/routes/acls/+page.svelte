<script lang="ts">
	import { getToastStore } from '@skeletonlabs/skeleton';
	import { onMount } from 'svelte';

	import RawMdiCodeJSON from '~icons/mdi/code-json';
	import RawMdiConsole from '~icons/mdi/console';
	import RawMdiDevices from '~icons/mdi/devices';
	import RawMdiGroups from '~icons/mdi/account-group';
	import RawMdiSecurity from '~icons/mdi/security';
	import RawMdiTag from '~icons/mdi/tag';

	import { ACLBuilder } from '$lib/common/acl.svelte';

	import { getPolicy } from '$lib/common/api';
	import { toastError } from '$lib/common/funcs';
	import Page from '$lib/page/Page.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import { base } from '$app/paths';
	import Lan from '~icons/mdi/lan';

	import Config from './Config.svelte';
	import Groups from './Groups.svelte';
	import Hosts from './Hosts.svelte';
	import Policies from './Policies.svelte';
	import TagOwners from './TagOwners.svelte';
	import SshRules from './SshRules.svelte';
	import { _ } from 'svelte-i18n';

	const ToastStore = getToastStore();

	let acl = $state<ACLBuilder>();
	let failed = $state(false);
	let missing = $state(false);
	let loading = $state(false);

	// Navigation tabs
	let tabSet: number = $state(0);
	const tabs = [
		{ name: 'groups', titleKey: 'acls.groups', logo: RawMdiGroups },
		{ name: 'tag-owners', titleKey: 'acls.tagOwners', logo: RawMdiTag },
		{ name: 'hosts', titleKey: 'acls.hosts', logo: RawMdiDevices },
		{ name: 'policies', titleKey: 'acls.policies', logo: RawMdiSecurity },
		{ name: 'ssh', titleKey: 'acls.sshRules', logo: RawMdiConsole },
		{ name: 'config', titleKey: 'acls.config', logo: RawMdiCodeJSON },
	];

	async function loadPolicy() {
		failed = missing = false;
		try {
			acl = ACLBuilder.fromPolicy(await getPolicy());
		} catch (error) {
			missing = error instanceof Error && error.message.includes('acl policy not found');
			failed = true;
			if (!missing)
				toastError(
					$_('acls.configLoadFailed'),
					ToastStore,
					error instanceof Error ? error : undefined,
				);
		}
	}
	onMount(() => {
		void loadPolicy();
	});
</script>

<Page>
	<PageHeader title={$_('acls.title')}
		><a class="ui-button" href={base + '/topology/'}><Lan />{$_('navigation.topology')}</a
		></PageHeader
	>
	<section class="panel policy-editor">
		{#if !acl}
			{#if failed}
				<p class="my-3">{missing ? $_('acls.noPolicy') : $_('acls.configLoadFailed')}</p>
				<button class="btn variant-soft-primary" onclick={loadPolicy}
					>{$_('acls.loadConfig')}</button
				>
				{#if missing}
					<button class="btn variant-filled-primary" onclick={() => (acl = ACLBuilder.emptyACL())}
						>{$_('acls.newPolicy')}</button
					>
				{/if}
			{:else}
				<p>{$_('common.loading')}</p>
			{/if}
		{:else}
			<div class="policy-nav">
				{#each tabs as tab, i}
					<button type="button" aria-pressed={i === tabSet} onclick={() => (tabSet = i)}
						><tab.logo />{$_(tab.titleKey)}</button
					>
				{/each}
			</div>
			<div class="policy-body">
				{#if tabs[tabSet].name == 'groups'}
					<Groups bind:loading bind:acl />
				{:else if tabs[tabSet].name == 'tag-owners'}
					<TagOwners bind:loading bind:acl />
				{:else if tabs[tabSet].name == 'hosts'}
					<Hosts bind:loading bind:acl />
				{:else if tabs[tabSet].name == 'policies'}
					<Policies bind:loading bind:acl />
				{:else if tabs[tabSet].name == 'ssh'}
					<SshRules bind:loading bind:acl />
				{:else if tabs[tabSet].name == 'config'}
					<Config bind:loading bind:acl />
				{/if}
			</div>
		{/if}
	</section>
</Page>

<style>
	.policy-editor {
		overflow: hidden;
	}
	.policy-nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		padding: 12px 15px;
		gap: 5px;
		border-bottom: 1px solid var(--border);
	}
	.policy-nav button {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 9px 13px;
		gap: 8px;
		border-radius: 7px;
		font-size: 14px;
		color: var(--subtle);
		font-weight: 550;
	}
	.policy-nav button[aria-pressed='true'] {
		background: var(--tint);
		color: var(--accent);
		font-weight: 650;
	}
	.policy-nav button:hover {
		color: var(--accent);
	}
	.policy-body {
		padding: 18px;
		min-width: 0;
	}
	.policy-editor > p {
		margin: 18px;
	}
	.policy-editor > button {
		margin: 0 0 18px 18px;
	}
	.policy-body :global(.accordion-control) {
		background: var(--soft);
	}
	.policy-body :global(.accordion-panel) {
		overflow-x: auto;
	}
	.policy-body :global(.accordion-item) {
		border: 1px solid var(--border);
	}
	.policy-body :global(.input) {
		max-width: 100%;
	}
	@media (max-width: 700px) {
		.policy-body {
			padding: 12px;
		}
		.policy-nav {
			padding: 9px;
			display: grid;
			grid-template-columns: repeat(3, 1fr);
		}
		.policy-nav button {
			font-size: 12px;
			flex-direction: column;
			gap: 4px;
			padding: 8px 1px;
		}
	}
</style>
