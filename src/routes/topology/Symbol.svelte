<script lang="ts">
	let {
		kind,
		size = 58,
	}: { kind: 'control' | 'router' | 'client' | 'subnet' | 'exit'; size?: number } = $props();
</script>

<svg aria-hidden="true" viewBox="0 0 80 64" width={size} height={size * 0.8} fill="none">
	{#if kind === 'router'}
		<ellipse cx="40" cy="52" rx="33" ry="9" fill="#075985" opacity=".14" />
		<path d="M6 20v22a34 14 0 0 0 68 0V20" fill="#075985" stroke="#08406b" stroke-width="2" />
		<path d="M12 25v19q6 6 22 8V27" fill="#087cad" />
		<path d="M17 31v16m4-14v16" stroke="#71d5f1" opacity=".45" stroke-width="2" />
		<ellipse cx="40" cy="20" rx="34" ry="14.5" fill="#078dc3" stroke="#064f7f" stroke-width="2" />
		<path
			d="M17 16l6-5 1 3 13 5-5 2-12-5zm46 8-6 5-1-3-13-5 5-2 12 5zM53 11l7 2-13 5 4 1-12 1 3-5 2 2zM27 29l-7-2 13-5-4-1 12-1-3 5-2-2z"
			fill="#fff"
		/>
		<circle cx="59" cy="42" r="1.8" fill="#5eead4" />
		<circle cx="65" cy="40" r="1.8" fill="#bae6fd" />
	{:else if kind === 'control'}
		{#each [29, 12, -5] as top}
			<g transform={'translate(0 ' + top + ')'}>
				<path
					d="M10 18l13-9h44l5 9v12H10z"
					fill="#6fc3eb"
					stroke="#133d64"
					stroke-width="2"
					stroke-linejoin="round"
				/>
				<rect
					x="10"
					y="18"
					width="62"
					height="13"
					rx="2"
					fill="#126795"
					stroke="#bae6fd"
					stroke-width="1.5"
				/>
				<path d="M17 24.5h19" stroke="#f0f9ff" stroke-width="3" />
				<circle cx="56" cy="24.5" r="2" fill="#67e8f9" /><circle
					cx="63"
					cy="24.5"
					r="2"
					fill="#86efac"
				/>
			</g>
		{/each}
	{:else if kind === 'client'}
		<ellipse cx="40" cy="56" rx="29" ry="5" fill="#075985" opacity=".12" />
		<path d="M35 43h10l2 10 9 3H24l9-3z" fill="#8bb5d0" stroke="#23537a" stroke-width="2" />
		<rect
			x="10"
			y="5"
			width="60"
			height="41"
			rx="4"
			fill="#21557c"
			stroke="#123d61"
			stroke-width="2"
		/>
		<path d="M14 9h52v30H14z" fill="#7dd3fc" />
		<path d="m14 39 20-30h19L33 39z" fill="#bae6fd" />
		<path d="M20 17l5 4-5 4m8 0h9" stroke="#175582" stroke-width="2.5" />
		<circle cx="62" cy="42.5" r="1.4" fill="#a7f3d0" />
	{:else if kind === 'subnet'}
		<path
			d="M4 26 20 12h48l8 14v23H4z"
			fill="#66c3e5"
			stroke="#075985"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M4 26h72v22H4z" fill="#126894" />
		<path d="M14 33v8m9-8v8m9-8v8m9-8v8m9-8v8" stroke="#e0f2fe" stroke-width="5" />
		<path d="M61 34h8m-8 6h8" stroke="#5eead4" stroke-width="3" />
	{:else}
		<circle cx="40" cy="32" r="29" fill="#0e7490" stroke="#155e75" stroke-width="3" />
		<g stroke="#e0f2fe" stroke-width="3">
			<ellipse cx="40" cy="32" rx="14" ry="29" />
			<path d="M12 32h56M17 16q23 10 46 0M17 48q23-10 46 0" />
		</g>
	{/if}
</svg>
