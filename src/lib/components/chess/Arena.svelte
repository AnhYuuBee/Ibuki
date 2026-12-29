<!--
  Sân đấu nằm dưới bàn cờ 3D: ảnh dựng sẵn bằng Blender (scripts/san-dau), thêm một lớp WebGL cho nó sống động (arena-gl.ts).
  Không có WebGL hoặc người xem tắt chuyển động thì vẫn còn nguyên ảnh.
-->
<script lang="ts" module>
	export type { Mood } from '#lib/client/arena-gl';
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { ARENAS, POSE, viewFor, type ArenaId, type ArenaView } from '#lib/client/arena';
	import { ArenaPainter, type Mood } from '#lib/client/arena-gl';
	import { prefersReducedMotion } from '#lib/motion';

	/** `streak` dương là chuỗi thắng, âm là chuỗi thua; `interest` là số Credit Cafe sẽ sinh ra. */
	let { arena, field, mood, streak = 0, interest = 0 }: { arena: ArenaId; field: HTMLElement | undefined; mood: Mood; streak?: number; interest?: number } = $props();

	let box: HTMLElement;
	let canvas: HTMLCanvasElement;
	let painter: ArenaPainter | null = null;
	/** Trục máy tính theo góc trên trái của khung nền này, không phải của bàn cờ. */
	let view = $state.raw<ArenaView | null>(null);
	let alive = $state(false);
	const span = $derived(view && POSE[view.layout].span);

	/** Khung hình mỗi giây của nền; bàn cờ phía trên vẫn chạy hết tốc độ. */
	const FPS = 30;

	function touch({ target, clientX, clientY }: PointerEvent): void {
		// Chỉ tính khi chạm vào khoảng trống của trang, không phải nút hay bảng nào
		if (!view || !field || !(target instanceof Element) || !target.closest('.game') || target.closest('button, a, li, input, .shop, .info, .meter, .round, .versus, .veil')) return;
		const outer = box.getBoundingClientRect();
		painter?.touch(view.layout, (clientX - outer.x - view.x) / view.scale, (view.y - clientY + outer.y) / view.scale);
	}

	onMount(() => {
		const gl = prefersReducedMotion() ? null : canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
		if (!gl) return;
		try {
			painter = new ArenaPainter(gl);
		} catch (error) {
			console.warn('Không dựng được lớp hiệu ứng của sân đấu', error);
			return;
		}
		let frame = 0;
		let last = 0;
		const tick = (now: number) => {
			frame = requestAnimationFrame(tick);
			if (now - last < 1000 / FPS - 4 || !view) return;
			last = now;
			const { clientWidth: width, clientHeight: height } = box;
			const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2.3e6 / (width * height)));
			if (painter!.paint({ arena, view, mood, streak, interest, width, height, ratio }, now)) alive = true;
		};
		frame = requestAnimationFrame(tick);
		const lose = (event: Event) => {
			event.preventDefault();
			cancelAnimationFrame(frame);
			alive = false;
		};
		canvas.addEventListener('webglcontextlost', lose);
		return () => {
			cancelAnimationFrame(frame);
			canvas.removeEventListener('webglcontextlost', lose);
			painter!.dispose();
		};
	});

	$effect(() => {
		if (!field) return;
		const target = field;
		const place = () => {
			const inner = target.getBoundingClientRect();
			const outer = box.getBoundingClientRect();
			if (!inner.width || !inner.height) return;
			const it = viewFor(inner.width, inner.height);
			view = { ...it, x: it.x + inner.x - outer.x, y: it.y + inner.y - outer.y };
		};
		const watch = new ResizeObserver(place);
		watch.observe(target);
		watch.observe(box);
		return () => watch.disconnect();
	});
</script>

<svelte:window onpointerdown={touch} />
<div class="arena" bind:this={box} style:--rim={ARENAS[arena].rim} aria-hidden="true">
	{#if view && span && !alive}
		<img src="/san-dau/{arena}-{view.layout}.webp" alt="" draggable="false" style:left="{view.x - span.x * view.scale}px" style:top="{view.y - span.top * view.scale}px" style:width="{span.x * 2 * view.scale}px" style:height="{(span.top - span.bottom) * view.scale}px" />
	{/if}
	<canvas class:alive bind:this={canvas}></canvas>
</div>

<style>
	.arena {
		position: absolute;
		top: -72px;
		left: 0;
		z-index: -1;
		width: 100%;
		height: 100vh;
		height: 100lvh;
		overflow: hidden;
		background: var(--rim);
		transition: background-color 500ms;
		pointer-events: none;
	}
	/* Bằng khoảng đệm phía trên của trang, xem +layout.svelte */
	@media (max-width: 767px) {
		.arena {
			top: -8px;
		}
	}
	img {
		position: absolute;
		max-width: none;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		visibility: hidden;
	}
	.alive {
		visibility: visible;
	}
</style>
