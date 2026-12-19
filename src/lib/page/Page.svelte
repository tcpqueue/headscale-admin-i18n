<script lang="ts">
	import type { Snippet } from 'svelte';
	type PageProps = {
		classes?: string;
		children: Snippet;
	};
	let { classes = '', children }: PageProps = $props();
</script>

<div class={'console-page ' + classes}>
	{@render children()}
</div>
