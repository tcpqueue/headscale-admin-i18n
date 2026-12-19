<script lang="ts">
	import type { Direction } from '$lib/common/types';
	let {
		value,
		direction,
		name,
		field,
		toggle,
	}: {
		value: string;
		direction: Direction;
		name: string;
		field: 'id' | 'name' | 'lastSeen';
		toggle: (field: string) => void;
	} = $props();
</script>

<button type="button" aria-pressed={value === field} onclick={() => toggle(field)}>
	{name}{#if value === field}<span aria-hidden="true">{direction === 'up' ? '↑' : '↓'}</span>{/if}
</button>
