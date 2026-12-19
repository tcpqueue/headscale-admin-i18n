<script lang="ts">
	import { LOCALE_OPTIONS, type SupportedLocale } from '$lib/i18n';

	type LanguageGateProps = {
		onSelect: (language: SupportedLocale) => void | Promise<void>;
		selecting?: boolean;
	};

	let { onSelect, selecting = false }: LanguageGateProps = $props();
</script>

<div class="gate">
	<section class="panel">
		<h1 class="console-title">Headscale Admin</h1>
		<p>Choose your language · 选择界面语言</p>
		{#each LOCALE_OPTIONS as option}
			<button type="button" disabled={selecting} onclick={() => onSelect(option.code)}>
				<span>{option.label}</span><span aria-hidden="true">→</span>
			</button>
		{/each}
	</section>
</div>

<style>
	.gate {
		display: grid;
		min-height: 100dvh;
		place-items: center;
		padding: 20px;
	}
	section {
		padding: 28px;
		width: min(100%, 430px);
	}
	p {
		color: var(--subtle);
		margin: 8px 0 22px;
	}
	button {
		width: 100%;
		display: flex;
		justify-content: space-between;
		padding: 15px 18px;
		background: var(--soft);
		border: 1px solid var(--border);
		border-radius: 9px;
		margin-top: 12px;
		font-weight: 600;
	}
	button:hover {
		color: var(--accent);
		background: var(--tint);
	}
</style>
