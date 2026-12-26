<script lang="ts">
	import type { SkillToken } from '#lib/core/types';

	let { tokens }: { tokens: readonly SkillToken[] } = $props();
</script>

<p>
	{#each tokens as token, idx (idx)}
		{#if token.kind === 'newline'}
			<br />
		{:else if token.kind === 'param'}
			{#key token.value}<strong class="param">{token.value}</strong>{/key}
		{:else if token.kind === 'bold'}
			<strong class={token.tone}>{token.value}</strong>
		{:else if token.kind === 'italic'}
			<em>{token.value}</em>
		{:else if token.kind === 'text'}
			{token.value}
		{:else}
			<span class={token.kind}>{token.value}</span>
		{/if}
	{/each}
</p>

<style>
	p {
		color: rgb(255 238 247 / 0.92);
		font-size: 17px;
		line-height: 1.75;
	}
	.param {
		color: #ffb3d6;
		font-size: 1.1em;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		animation: flash 700ms var(--lg-ease-out);
	}
	/* Số vừa đổi theo cấp thì lóe lên một lần */
	@keyframes flash {
		from {
			color: #fff;
			text-shadow: 0 0 16px #ff9ccb;
		}
	}
	span {
		border-bottom: 2px solid color-mix(in srgb, currentcolor 45%, transparent);
		font-weight: 700;
	}
	.buff {
		color: #7ee2b0;
	}
	.debuff {
		color: #ff9d9d;
	}
	.cc {
		color: #fcd34d;
	}
	.mystic {
		color: #8fc4ff;
	}
	.explosive {
		color: #ff9d9d;
	}
	.piercing {
		color: #fcd34d;
	}
	.special {
		color: #e9a8ff;
	}
	@media (prefers-reduced-motion: reduce) {
		.param {
			animation: none;
		}
	}
</style>
