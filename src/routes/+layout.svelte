<script lang="ts">
	import Navigation from '$lib/Navigation.svelte';
	import RawMdiGithub from '~icons/mdi/github';
	import '../app.postcss';
	import {
		AppBar,
		AppShell,
		LightSwitch,
		Modal,
		Toast,
		getDrawerStore,
		getToastStore,
		initializeStores,
		type DrawerSettings,
	} from '@skeletonlabs/skeleton';

	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	initializeStores();

	const DrawerStore = getDrawerStore();

	let drawerSettings = $state({
		id: 'navDrawer',
		position: 'left',
		width: 'w-64',
		padding: '',
	}) as DrawerSettings;

	// Highlight JS
	import hljs from 'highlight.js';
	import 'highlight.js/styles/github-dark.css';
	import { storeHighlightJs } from '@skeletonlabs/skeleton';
	storeHighlightJs.set(hljs);

	// Floating UI for Popups
	import { computePosition, autoUpdate, flip, shift, offset, arrow } from '@floating-ui/dom';
	import { storePopup } from '@skeletonlabs/skeleton';
	import { onMount } from 'svelte';
	storePopup.set({ computePosition, autoUpdate, flip, shift, offset, arrow });

	import PageDrawer from '$lib/page/PageDrawer.svelte';
	import { createPopulateErrorHandler } from '$lib/common/errors';
	import { version } from '$lib/common/debug';
	import { App } from '$lib/States.svelte';
	import { setTheme } from '$lib/common/themes';
	import '$lib/i18n';
	import { locale, waitLocale, _, isLoading } from 'svelte-i18n';
	import LanguageGate from '$lib/page/LanguageGate.svelte';
	import { hasStoredLocalePreference, type SupportedLocale } from '$lib/i18n';

	let { children } = $props()

	let ToastStore = $state(getToastStore());
	let appReady = $state(false);
	let showLanguageGate = $state(false);
	let booting = $state(false);
	const handleError = createPopulateErrorHandler(ToastStore);

	// Keep a single polling loop across route changes. Avoid concurrent requests
	// on slow servers, and stop retrying a key rejected by Headscale.
	$effect(() => {
		if (!appReady || showLanguageGate || !App.hasApi || App.apiKeyInfo.value.authorized === false) return;
		const interval = Math.max(1000, Number(App.apiTtl.value) || 10000);
		let cancelled = false;
		let timer = setTimeout(refresh, interval);
		async function refresh() {
			await App.populateAll(handleError);
			if (!cancelled) timer = setTimeout(refresh, interval);
		}
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	});

	$effect(() => {
		if (appReady && !showLanguageGate && !App.hasValidApi && $page.route.id !== '/settings') {
			void goto(`${base}/settings/`, { replaceState: true });
		}
	});

	async function initializeApp() {
		if (booting) {
			return;
		}

		booting = true;

		try {
			locale.set(App.language.value);
			await waitLocale();
			setTheme(App.theme.value || 'skeleton');
			await App.populateAll(handleError);
			appReady = true;
		} finally {
			booting = false;
		}
	}

	async function handleLanguageSelected(language: SupportedLocale) {
		App.language.value = language;
		locale.set(language);
		appReady = false;
		showLanguageGate = false;
		await waitLocale();
		await initializeApp();
	}

	onMount(async () => {
		await waitLocale();

		if (!hasStoredLocalePreference() && !App.hasApi) {
			setTheme(App.theme.value || 'skeleton');
			showLanguageGate = true;
			appReady = true;
			return;
		}

		await initializeApp();
	});
</script>

{#if showLanguageGate}
	<LanguageGate onSelect={handleLanguageSelected} selecting={booting} />
{:else if !appReady}
	<div class="min-h-screen flex items-center justify-center bg-surface-50-900-token px-6">
		<div class="text-center">
			<div class="mx-auto mb-4 h-10 w-10 animate-pulse rounded-full bg-primary-500/20"></div>
			<p class="text-sm uppercase tracking-[0.2em] text-surface-500">Loading / 加载中</p>
		</div>
	</div>
{:else}
	<Toast />
	<PageDrawer />
	<Modal
		background="bg-surface-50-900-token"
	/>
	<AppShell slotSidebarLeft="bg-surface-50-900-token border-r border-surface-500/30 w-0 lg:w-52" scrollGutter="stable both-edges">
		<svelte:fragment slot="header">
			<!-- App Bar -->
			<AppBar>
				<svelte:fragment slot="lead">
					<div class="flex items-center whitespace-nowrap overflow-hidden">
						<button
							aria-label="open navigation panel"
							class="lg:hidden btn btn-sm mr-2 md:mr-4 px-2"
							onclick={() => {
								DrawerStore.open(drawerSettings);
							}}
						>
							<span>
								<svg viewBox="0 0 100 80" class="fill-token w-4 h-4">
									<rect width="100" height="20" />
									<rect y="30" width="100" height="20" />
									<rect y="60" width="100" height="20" />
								</svg>
							</span>
						</button>
						<span class="identity-mark" aria-hidden="true">
 <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
 <path d="M5 5v14M19 5v14M5 12h14"/>{#each [5,19] as x}{#each [5,19] as y}<circle cx={x} cy={y} r="2" fill="currentColor"/>{/each}{/each}
 </svg></span>
 <strong class="product">{$isLoading ? 'Headscale Admin' : $_('app.title')}</strong>
 <span class="version hidden sm:inline">API v{version}</span>
 </div>
				</svelte:fragment>

				<svelte:fragment slot="trail">
					<div class="flex items-center gap-2 md:gap-4">
						<LightSwitch />
						<a
							class="ui-button github"
							href="https://github.com/tcpqueue/headscale-admin-i18n"
							target="_blank"
							rel="noreferrer"
							title="GitHub"
						>
							<RawMdiGithub />
							<span class="hidden md:inline">{$isLoading ? 'GitHub' : $_('app.github')}</span>
						</a>
					</div>
				</svelte:fragment>
			</AppBar>
		</svelte:fragment>
		<svelte:fragment slot="sidebarLeft">
			<Navigation />
		</svelte:fragment>
		<div class="h-full">
			{#if App.hasValidApi || $page.url.pathname.includes('/settings')}
				{@render children()}
			{/if}
		</div>
	</AppShell>
{/if}
<style>
.identity-mark{width:34px;height:34px;display:grid;place-items:center;border-radius:9px;color:white;background:var(--action);margin-right:11px}
.product{font-size:18px;letter-spacing:-.03em;color:var(--ink);font-weight:700}
.version{font-size:11px;font-variant-numeric:tabular-nums;color:var(--subtle);background:var(--soft);border:1px solid var(--border);border-radius:6px;padding:3px 7px;margin-left:13px}
.github{min-height:34px;color:var(--ink)}
@media(max-width:600px){.product{font-size:15px}.identity-mark{width:29px;height:29px;margin-right:7px}.github{padding:6px}}
@media(max-width:370px){.identity-mark{display:none}}
</style>
