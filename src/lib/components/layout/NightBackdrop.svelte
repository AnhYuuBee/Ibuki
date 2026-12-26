<!--
  Bầu trời đêm phía sau mọi trang: cùng bảng màu với bản đồ chòm sao ở trang chủ.
  Sao và chòm sao trang trí chỉ vẽ một lần lên canvas; khi cuộn chỉ dịch cả lớp nên gần như không tốn tài nguyên.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { sky } from '#lib/stores/sky.svelte';

	let canvas: HTMLCanvasElement;
	const TWINKLES = Array.from({ length: 16 }, (_, i) => ({
		x: (i * 61.8) % 100,
		y: (i * 37.3 + 8) % 96,
		delay: (i * 0.73) % 5
	}));

	onMount(() => {
		const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		function draw(): void {
			const w = window.innerWidth;
			const h = Math.round(window.innerHeight * 1.3);
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = w * dpr;
			canvas.height = h * dpr;
			const ctx = canvas.getContext('2d');
			if (!ctx) return;
			ctx.scale(dpr, dpr);

			// Bộ sinh số có hạt giống để bầu trời giống nhau giữa các trang
			let seed = 20261226;
			const rand = () => {
				seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
				return seed / 4294967296;
			};
			const dot = (x: number, y: number, r: number, alpha: number) => {
				ctx.fillStyle = `rgb(255 238 248 / ${alpha})`;
				ctx.beginPath();
				ctx.arc(x, y, r, 0, Math.PI * 2);
				ctx.fill();
			};
			const count = Math.round((w * h) / 6500);
			for (let i = 0; i < count; i++) dot(rand() * w, rand() * h, 0.4 + rand() * 0.8, 0.18 + rand() * 0.5);

			// Chòm sao trang trí, dồn về hai mép; màn hẹp không có mép trống nên bỏ để khỏi cắt ngang chữ
			const groups = w < 768 ? 0 : 8;
			for (let g = 0; g < groups; g++) {
				let x = (g % 2 === 0 ? 0.01 + rand() * 0.1 : 0.88 + rand() * 0.1) * w;
				let y = ((g + 0.5) / groups) * h;
				let heading = rand() * Math.PI * 2;
				for (let i = 0; i < 5; i++) {
					dot(x, y, 1.7, 0.85);
					if (i === 4) break;
					heading += (rand() - 0.5) * 1.9;
					const nx = x + Math.cos(heading) * (34 + rand() * 40);
					const ny = y + Math.sin(heading) * (34 + rand() * 40);
					ctx.strokeStyle = 'rgb(255 190 222 / 0.3)';
					ctx.lineWidth = 1;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(nx, ny);
					ctx.stroke();
					x = nx;
					y = ny;
				}
			}
		}

		let raf = 0;
		const onScroll = () => {
			if (raf) return;
			raf = requestAnimationFrame(() => {
				raf = 0;
				const range = document.documentElement.scrollHeight - window.innerHeight;
				const progress = range > 0 ? Math.min(1, window.scrollY / range) : 0;
				canvas.style.transform = `translate3d(0, ${(-progress * window.innerHeight * 0.3).toFixed(1)}px, 0)`;
			});
		};
		draw();
		window.addEventListener('resize', draw);
		if (!calm) window.addEventListener('scroll', onScroll, { passive: true });
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('resize', draw);
			window.removeEventListener('scroll', onScroll);
		};
	});
</script>

<div class="night" style:--sky-color={sky.color} aria-hidden="true">
	<canvas bind:this={canvas}></canvas>
	{#each TWINKLES as t, i (i)}
		<i style:left="{t.x}%" style:top="{t.y}%" style:animation-delay="{t.delay}s"></i>
	{/each}
</div>

<style>
	.night {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		background:
			radial-gradient(58% 60% at 80% 18%, color-mix(in srgb, var(--sky-color) 34%, transparent), transparent 72%),
			radial-gradient(46% 52% at 8% 62%, color-mix(in srgb, var(--sky-color) 20%, transparent), transparent 74%),
			radial-gradient(60% 50% at 22% 0%, rgb(46 42 128 / 0.42), transparent 72%),
			linear-gradient(180deg, #0f0a22 0%, #120720 52%, #38102f 100%);
		transition: --sky-color 900ms ease;
	}
	canvas {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 130%;
	}
	i {
		position: absolute;
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 0 8px 2px rgb(255 190 224 / 0.6);
		animation: twinkle 5s ease-in-out infinite;
	}
	@keyframes twinkle {
		0%,
		100% {
			opacity: 0.12;
		}
		50% {
			opacity: 0.85;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.night {
			transition: none;
		}
		i {
			opacity: 0.5;
			animation: none;
		}
	}
</style>
