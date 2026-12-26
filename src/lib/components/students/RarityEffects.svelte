<!--
  Hiệu ứng theo độ hiếm cho thẻ học sinh, tăng dần: sự kiện, giới hạn, giới hạn lễ hội.
  `back` nằm sau lưng nhân vật, `front` là viền và ánh sáng phía trên ảnh.
  Chỉ chuyển động bằng transform và opacity để cả lưới thẻ vẫn mượt.
-->
<script lang="ts">
	import { spinCanvas } from '#lib/actions/spin-canvas';
	import type { ShinyTier } from '#lib/core/combat-meta';

	/** `offset` (giây) làm lệch nhịp giữa các thẻ để chúng không cùng lóe một lúc. */
	let { tier, part, offset }: { tier: ShinyTier; part: 'back' | 'front'; offset: number } = $props();

	/** Vị trí (%), cỡ (px) và độ trễ (giây) của sao bốn cánh; sắp tay để tránh khuôn mặt. */
	const SPARKS: Record<'back' | 'front', readonly (readonly [x: number, y: number, size: number, delay: number])[]> = {
		back: [[14, 30, 20, 0], [83, 40, 24, 1.3], [68, 15, 14, 2.2], [30, 13, 16, 2.9]],
		front: [[7, 47, 16, 0.7], [92, 57, 18, 2], [88, 28, 11, 3.1]]
	};
</script>

<div class="fx {tier} {part}" style:--offset="{-offset}s" aria-hidden="true">
	{#if part === 'back'}
		<i class="glow"></i>
		{#if tier === 'event'}
			<i class="meteor"></i><i class="meteor two"></i><i class="meteor three"></i>
		{:else if tier === 'limited'}
			<i class="dust"></i><i class="dust far"></i>
		{:else}
			<canvas class="rays" width="384" height="384" use:spinCanvas={'rays'}></canvas>
		{/if}
	{:else}
		<i class="rim">{#if tier === 'fes'}<canvas class="rainbow" width="256" height="256" use:spinCanvas={'rainbow'}></canvas>{/if}</i>
		{#if tier !== 'event'}<i class="sheen"></i>{/if}
		{#if tier === 'fes'}<i class="foil"></i>{/if}
	{/if}
	{#if tier === 'fes'}
		{#each SPARKS[part] as [x, y, size, delay] (x)}
			<svg viewBox="0 0 24 24" width={size} height={size} style="left:{x}%;top:{y}%;animation-delay:-{delay + offset}s">
				<path d="M12 0c.8 7.6 3.6 11.2 12 12-8.4.8-11.2 4.4-12 12-.8-7.6-3.6-11.2-12-12C8.4 11.2 11.2 7.6 12 0Z" />
			</svg>
		{/each}
	{/if}
</div>

<style>
	.fx,
	.fx i {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
	}
	.fx {
		overflow: hidden;
	}
	:global([data-paused]) .fx * {
		animation-play-state: paused !important;
	}

	/* Quầng sáng sau đầu */
	.event .glow {
		background: radial-gradient(75% 50% at 50% 22%, rgb(45 212 191 / 0.34), transparent 75%);
	}
	.limited .glow {
		background: radial-gradient(80% 54% at 50% 24%, rgb(255 196 92 / 0.5), rgb(255 120 140 / 0.2) 52%, transparent 78%);
		animation: breathe 4.6s ease-in-out var(--offset) infinite;
	}
	.fes .glow {
		background:
			radial-gradient(60% 44% at 22% 20%, rgb(255 120 200 / 0.55), transparent 72%),
			radial-gradient(60% 44% at 82% 26%, rgb(96 200 255 / 0.55), transparent 72%),
			radial-gradient(70% 40% at 50% 62%, rgb(170 120 255 / 0.5), transparent 74%);
		animation: breathe 6s ease-in-out var(--offset) infinite;
	}

	/* Sự kiện: sao băng */
	.fx .meteor {
		inset: 8% auto auto 104%;
		width: 46%;
		height: 2px;
		background: linear-gradient(90deg, #d7fff6, rgb(94 234 212 / 0.7) 18%, transparent);
		opacity: 0;
		animation: meteor 7s ease-in var(--offset) infinite;
	}
	.fx .two {
		top: 30%;
		width: 32%;
		animation-delay: calc(var(--offset) - 4.7s);
	}
	.fx .three {
		top: -4%;
		width: 38%;
		animation-delay: calc(var(--offset) - 2.3s);
	}

	/* Giới hạn: bụi vàng bay lên, hai lớp gần xa */
	.fx .dust {
		inset: 0 0 -60%;
		background:
			radial-gradient(circle, #ffe9b0 0 1.5px, transparent 2.5px) 0 0 / 74px 118px,
			radial-gradient(circle, #ffc56b 0 1.1px, transparent 2px) 31px 47px / 98px 142px;
		mask-image: linear-gradient(transparent, #000 20% 60%, transparent 80%);
		animation: rise 13s linear var(--offset) infinite;
		--step: -118px;
	}
	.fx .far {
		background: radial-gradient(circle, #fff3d6 0 0.9px, transparent 1.7px) 18px 20px / 52px 84px;
		opacity: 0.7;
		animation-duration: 17s;
		--step: -84px;
	}

	/* Giới hạn lễ hội: tia sáng tỏa từ sau đầu */
	.rays {
		position: absolute;
		top: 26%;
		left: 50%;
		width: 170%;
		max-width: none;
		aspect-ratio: 1;
		margin: -85% 0 0 -85%;
		animation: spin 60s linear calc(var(--offset) * 5) infinite;
	}

	/* Viền phát sáng: chỉ giữ phần rìa của lớp màu bên trong */
	.fx .rim {
		overflow: hidden;
		padding: var(--line);
		mask:
			linear-gradient(#000 0 0) content-box exclude,
			linear-gradient(#000 0 0);
	}
	.rim::before {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--paint);
	}
	.event {
		--line: 2px;
		--paint: linear-gradient(150deg, #7ef5dc, #1fa99a 38%, rgb(31 169 154 / 0.3) 62%, #6ee7f0);
	}
	.limited {
		--line: 2.5px;
		--paint: linear-gradient(150deg, #fff0bd, #f5b13f 26%, #ff86a2 52%, #c9822a 74%, #ffe49a);
	}
	.fes {
		--line: 3px;
	}
	/* Vuông và rộng hơn đường chéo thẻ, để xoay tới góc nào cũng phủ kín viền */
	.rainbow {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 240%;
		max-width: none;
		aspect-ratio: 1;
		margin: -120% 0 0 -120%;
		animation: spin 7s linear var(--offset) infinite;
	}

	/* Vệt sáng quét chéo qua thẻ */
	.fx .sheen {
		inset: -20% auto -20% 0;
		width: 34%;
		border-radius: 0;
		background: linear-gradient(90deg, transparent, rgb(255 240 205 / 0.34), transparent);
		transform: translateX(-160%) skewX(-18deg);
		animation: sweep 7.5s ease-in-out var(--offset) infinite;
	}
	.fes .sheen {
		width: 52%;
		background: linear-gradient(90deg, transparent, rgb(255 160 220 / 0.26), rgb(255 255 255 / 0.36), rgb(140 220 255 / 0.28), transparent);
		animation-duration: 5.5s;
	}

	/* Lớp hologram hiện ra khi rê chuột, dải màu chạy theo con trỏ */
	.fx .foil {
		background: repeating-linear-gradient(
				115deg,
				rgb(255 110 190 / 0.5) 0%,
				rgb(255 220 120 / 0.5) 9%,
				rgb(120 255 200 / 0.5) 18%,
				rgb(110 190 255 / 0.5) 27%,
				rgb(255 110 190 / 0.5) 36%
			)
			var(--lg-sx, 50%) var(--lg-sy, 50%) / 260% 260%;
		mask-image: radial-gradient(circle at var(--lg-sx, 50%) var(--lg-sy, 50%), #000, transparent 62%);
		mix-blend-mode: overlay;
		opacity: 0;
		transition: opacity 320ms;
	}
	:global(a:hover) .foil {
		opacity: 1;
	}

	.fx svg {
		position: absolute;
		translate: -50% -50%;
		fill: #fff;
		filter: drop-shadow(0 0 5px rgb(255 170 230 / 0.95));
		animation: twinkle 3.8s ease-in-out infinite;
	}

	@keyframes breathe {
		50% {
			opacity: 0.62;
		}
	}
	@keyframes meteor {
		0%,
		62% {
			opacity: 0;
			transform: rotate(-32deg) translateX(0);
		}
		66% {
			opacity: 1;
		}
		88%,
		100% {
			opacity: 0;
			transform: rotate(-32deg) translateX(-420%);
		}
	}
	@keyframes rise {
		to {
			transform: translateY(var(--step));
		}
	}
	@keyframes spin {
		to {
			transform: rotate(1turn);
		}
	}
	@keyframes sweep {
		0%,
		58% {
			transform: translateX(-160%) skewX(-18deg);
		}
		100% {
			transform: translateX(420%) skewX(-18deg);
		}
	}
	@keyframes twinkle {
		0%,
		100% {
			opacity: 0;
			transform: scale(0.3) rotate(-20deg);
		}
		50% {
			opacity: 1;
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.fx i,
		.rays,
		.rainbow,
		.fx svg {
			animation: none !important;
		}
		.fx .sheen {
			display: none;
		}
	}
</style>
