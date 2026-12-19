<script lang="ts">
	import { TabGroup, getToastStore } from '@skeletonlabs/skeleton';
	import { onMount } from 'svelte';

	import RawMdiCodeJSON from '~icons/mdi/code-json';
	import RawMdiConsole from '~icons/mdi/console';
	import RawMdiDevices from '~icons/mdi/devices';
	import RawMdiGroups from '~icons/mdi/account-group';
	import RawMdiSecurity from '~icons/mdi/security';
	import RawMdiTag from '~icons/mdi/tag';

	import { ACLBuilder } from '$lib/common/acl.svelte';
	import { debug } from '$lib/common/debug';
	import { getPolicy } from '$lib/common/api';
	import { toastError } from '$lib/common/funcs';
	import Page from '$lib/page/Page.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import Tabbed from '$lib/parts/Tabbed.svelte';

	import Config from './Config.svelte';
	import Groups from './Groups.svelte';
	import Hosts from './Hosts.svelte';
	import Policies from './Policies.svelte';
	import TagOwners from './TagOwners.svelte'
	import SshRules from './SshRules.svelte';
	import { _ } from 'svelte-i18n';

	const ToastStore = getToastStore()

	let acl = $state<ACLBuilder>();
	let failed = $state(false);
	let missing = $state(false);
	let loading = $state(false)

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
			if (!missing) toastError($_('acls.configLoadFailed'), ToastStore, error instanceof Error ? error : undefined);
		}
	}
	onMount(() => { void loadPolicy(); });
</script>

<Page>
	<PageHeader title={$_('acls.title')} />
	{#if !acl}
		{#if failed}
			<p class="my-3">{missing ? $_('acls.noPolicy') : $_('acls.configLoadFailed')}</p>
			<button class="btn variant-soft-primary" onclick={loadPolicy}>{$_('acls.loadConfig')}</button>
			{#if missing}
				<button class="btn variant-filled-primary" onclick={() => acl = ACLBuilder.emptyACL()}>{$_('acls.newPolicy')}</button>
			{/if}
		{:else}
			<p>{$_('common.loading')}</p>
		{/if}
	{:else}
	<TabGroup
		justify="justify-left"
		active="variant-filled-secondary"
		hover="hover:variant-soft-secondary"
		flex="flex-1 lg:flex-none"
		rounded="rounded-md"
		border=""
		class="bg-surface-100-800-token w-full px-2 py-2"
	>
		<div class="flex text-center">
			<Tabbed {tabs} bind:tabSet />
		</div>
		<svelte:fragment slot="panel">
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
		</svelte:fragment>
	</TabGroup>
	{/if}
</Page>
