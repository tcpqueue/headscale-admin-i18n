<script lang="ts">
	import { Accordion, getToastStore } from '@skeletonlabs/skeleton';
	import { ACLBuilder, HAMetaDefault, saveConfig, type AclPolicies, type AclPoliciesIndexed } from '$lib/common/acl.svelte';
	import { debug } from '$lib/common/debug';
	import { toastSuccess } from '$lib/common/funcs';
	import { _ } from 'svelte-i18n';
	import CardListPage from '$lib/cards/CardListPage.svelte';
	import RawMdiSave from '~icons/mdi/content-save-outline'

	import PolicyListCard from '$lib/cards/acl/PolicyListCard.svelte';

	const ToastStore = getToastStore();

	let {acl = $bindable(), loading = $bindable(false)}: {acl: ACLBuilder, loading?: boolean} = $props();
	let policyFilterString = $state('')

	const filteredPolicies = $derived.by(() => {
		const policiesIndexed = acl.getAllPolicies().map((policy, idx) => ({policy, idx}))
		try{
			if (policyFilterString === '') {
				return policiesIndexed
			}

			const r = RegExp(policyFilterString.toLowerCase())
			return policiesIndexed.filter(({policy, idx}) => {
				return policy.src.some(src => r.test(src)) ||
				policy.dst.some(dst => r.test(dst)) ||
				(policy.proto !== undefined && r.test(policy.proto)) ||
				(r.test(ACLBuilder.getPolicyTitle(policy, idx).toLowerCase()))
			})
		} catch {
			debug(`Policy Regex "${policyFilterString}" is invalid`);
			return policiesIndexed;
		}
	});

	function newPolicy() {
		const policy = ACLBuilder.EmptyPolicy()
		ACLBuilder.addPolicyMeta(policy)

		acl.createPolicy(policy)
		debug("created new policy at index " + (acl.acls.length - 1).toString())
		toastSuccess($_('acls.policyCreated', { values: { count: acl.acls.length } }), ToastStore)
	}

	function makeReorderFunc(idx: number, direction: 'up' | 'down'): () => void {
		return () => {
			const length = acl.acls.length
			if((idx === 0 && direction === 'up')
			|| (idx === (length - 1) && direction === 'down')
			) {
				return
			}

			const targetIdx = direction === "up" ? idx - 1 : idx + 1;
			const temp = acl.acls[targetIdx];
			acl.acls[targetIdx] = acl.acls[idx];
			acl.acls[idx] = temp;
		}
	}
</script>

<CardListPage>
	<div class="mb-2">
		<div class="action-row">
			<button disabled={loading} class="ui-button primary" onclick={() => {
				saveConfig(acl, ToastStore, {setLoadingTrue: () => { loading = true}, setLoadingFalse: ()=> { loading = false }})
			}}>
				<RawMdiSave />{$_('acls.saveConfig')}
			</button>
			<button class="ui-button" onclick={newPolicy}>
				{$_('acls.createPolicy')}
			</button>
		</div>
	</div>

	<div class="flex items-center pb-4 mt-4">
		<input
			autocomplete="off"
			type="text"
			class="input rounded-md text-sm mb-0"
			placeholder={$_('common.search')} aria-label={$_('acls.policies')}
			bind:value={policyFilterString}
		/>
	</div>
	<Accordion autocollapse={false}>
	{#each filteredPolicies as {idx}}
		<PolicyListCard
			bind:acl
			bind:loading
			{idx}
			reorderUp={makeReorderFunc(idx, 'up')}
			reorderDown={makeReorderFunc(idx, 'down')}
			/>
	{:else}<p class="ui-empty">{$_('console.noEntries')}</p>{/each}
	</Accordion>
</CardListPage>
