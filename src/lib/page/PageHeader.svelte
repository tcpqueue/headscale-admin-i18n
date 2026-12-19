<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, count, children }: { title: string; count?: number; children?: Snippet } = $props();
</script>

<svelte:head><title>{title} · Headscale</title></svelte:head>
<header class="page-heading">
	<h1 class="console-title">
		{title}{#if count !== undefined}<span class="title-count">{count}</span>{/if}
	</h1>
	{#if children}<div class="action-row">{@render children()}</div>{/if}
</header>
