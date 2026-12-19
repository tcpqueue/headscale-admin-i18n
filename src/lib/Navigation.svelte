<script lang="ts">
	import { base } from '$app/paths';
	import { getDrawerStore } from '@skeletonlabs/skeleton';

	import RawMdiDevices from '~icons/mdi/devices';
	import RawMdiLan from '~icons/mdi/lan';
	import RawMdiHome from '~icons/mdi/home';
	import RawMdiHomeGroupPlus from '~icons/mdi/home-group-plus';
	import RawMdiPerson from '~icons/mdi/person';
	import RawMdiRouter from '~icons/mdi/router';
	import RawMdiSecurity from '~icons/mdi/security';
	import RawMdiSettings from '~icons/mdi/settings';
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { App } from '$lib/States.svelte';
	import { _ } from 'svelte-i18n';

	type NavigationProps = {
		labels?: boolean;
	};

	let { labels = true }: NavigationProps = $props();

	const DrawerStore = getDrawerStore();

	type Page = {
		path: string;
		nameKey: string;
		logo: Component;
	};

	const allPages: Page[] = [
		{ path: '/', nameKey: 'navigation.home', logo: RawMdiHome },
		{ path: '/topology', nameKey: 'navigation.topology', logo: RawMdiLan },
		{ path: '/users', nameKey: 'navigation.users', logo: RawMdiPerson },
		{ path: '/nodes', nameKey: 'navigation.nodes', logo: RawMdiDevices },
		{ path: '/deploy', nameKey: 'navigation.deploy', logo: RawMdiHomeGroupPlus },
		{ path: '/routes', nameKey: 'navigation.routes', logo: RawMdiRouter },
		{ path: '/acls', nameKey: 'navigation.acls', logo: RawMdiSecurity },
		{ path: '/settings', nameKey: 'navigation.settings', logo: RawMdiSettings },
	];

	const pages = $derived.by(() => (App.hasValidApi ? allPages : allPages.slice(-1)));
</script>

<nav aria-label={$_('navigation.title')}>
	{#each pages as p}
		{@const active =
			page.route.id === p.path || (p.path !== '/' && page.route.id?.startsWith(p.path + '/'))}
		<a
			href={base + p.path}
			aria-current={active ? 'page' : undefined}
			onclick={() => DrawerStore.close()}
			title={$_(p.nameKey)}
		>
			<p.logo />{#if labels}<span>{$_(p.nameKey)}</span>{/if}
		</a>
	{/each}
</nav>

<style>
	nav {
		padding: 19px 11px;
		display: grid;
		gap: 5px;
	}
	a {
		display: flex;
		align-items: center;
		color: var(--subtle);
		font-size: 19px;
		gap: 12px;
		padding: 11px 13px;
		border-radius: 8px;
		line-height: 1.45;
	}
	a span {
		font-weight: 550;
		font-size: 14px;
	}
	a:hover {
		background: var(--soft);
		color: var(--accent);
	}
	a[aria-current='page'] {
		background: var(--tint);
		color: var(--accent);
	}
	a[aria-current='page'] span {
		font-weight: 700;
	}
	a:last-child:not(:only-child) {
		margin-top: 13px;
		position: relative;
	}
	a:last-child:not(:only-child)::before {
		position: absolute;
		content: '';
		top: -10px;
		left: 10px;
		right: 10px;
		border-top: 1px solid var(--border);
	}
</style>
