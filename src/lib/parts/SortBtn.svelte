<script lang="ts">
	import type { Direction } from '$lib/common/types';
	import RawMdiArrowUpThin from '~icons/mdi/arrow-up-thin';
	import RawMdiArrowDownThin from '~icons/mdi/arrow-down-thin';

	type SortBtnProps = {
		value: string;
		name: string;
		field: 'id' | 'name' | 'lastSeen';
		direction: Direction;
		toggle: (_: string) => void;
	};
	let { value = $bindable(), name, field, direction, toggle }: SortBtnProps = $props();
</script>

<button type="button" aria-pressed={value === field} onclick={() => toggle(field)}>
	<span class={value === field ? '' : 'invisible'}>
		{#if direction === 'up'}
			<RawMdiArrowUpThin />
		{:else}
			<RawMdiArrowDownThin />
		{/if}
	</span>
	{name}
</button>
