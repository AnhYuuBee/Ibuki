<!-- Thanh chọn cấp kỹ năng: mỗi cấp là một ngôi sao, kéo hoặc bấm để thắp sáng tới cấp đó. -->
<script lang="ts">
	import { t } from '#lib/i18n';

	let { value = $bindable(), max, label }: { value: number; max: number; label: string } = $props();
</script>

<div class="track" style:--at={(value - 1) / (max - 1)}>
	<div class="line" aria-hidden="true"><i></i></div>
	<div class="stars" aria-hidden="true">
		{#each { length: max } as _, i (i)}
			<span class:lit={i < value} class:here={i === value - 1}><b>{i + 1}</b></span>
		{/each}
	</div>
	<input type="range" min="1" {max} bind:value aria-label={label} aria-valuetext={t(`Cấp ${value} trên ${max}`, `レベル${value}／${max}`)} />
</div>

<style>
	.track {
		position: relative;
		height: 60px;
		border-radius: 16px;
	}
	.line {
		position: absolute;
		inset: 17px 16px auto;
		height: 2px;
		background: rgb(255 225 242 / 0.2);
	}
	.line i {
		display: block;
		height: 100%;
		background: #ffd6ea;
		transform: scaleX(var(--at));
		transform-origin: left;
		transition: transform var(--lg-snappy-ms) var(--lg-spring-snappy);
	}
	.stars {
		position: absolute;
		inset: 0 16px;
		display: flex;
		justify-content: space-between;
	}
	.stars span {
		position: relative;
		width: 0;
	}
	.stars span::before {
		content: '';
		position: absolute;
		top: 12px;
		left: -6px;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: #7b6190;
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy), background 200ms, box-shadow 200ms;
	}
	.stars .lit::before {
		background: #ffe3f1;
	}
	.stars .here::before {
		background: #fff;
		box-shadow: 0 0 20px 5px rgb(255 150 200 / 0.75);
		transform: scale(1.9);
	}
	b {
		position: absolute;
		top: 36px;
		left: 0;
		color: var(--lg-ink-2);
		font-size: 14px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		transform: translateX(-50%);
	}
	.here b {
		color: #fff;
		font-weight: 800;
	}
	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.track:focus-within:has(:focus-visible) {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.line i,
		.stars span::before {
			transition: none;
		}
	}
</style>
