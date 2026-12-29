<!--
  Sân đấu nằm dưới bàn cờ 3D: ảnh dựng sẵn bằng Blender (scripts/san-dau), thêm một lớp WebGL cho nó sống động (arena-gl.ts).
  Riêng sân bãi biển có Ibuki chạy quanh, vẽ trong một khung nhỏ đi theo em ấy (arena-ibuki.ts).
  Không có WebGL hoặc người xem tắt chuyển động thì vẫn còn nguyên ảnh.
-->
<script lang="ts" module>
	export type { Mood } from '#lib/client/arena-gl';
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { ARENAS, FLOOR_Y, onPlane, POSE, project, viewFor, type ArenaId, type ArenaView } from '#lib/client/arena';
	import { Beach } from '#lib/client/arena-beach';
	import { ArenaPainter, type Mood } from '#lib/client/arena-gl';
	import type { Ibuki } from '#lib/client/arena-ibuki';
	import type { Text } from '#lib/core/lang';
	import { tx as say } from '#lib/i18n';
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

	const layout = $derived(view?.layout);
	const beach = $derived(arena === 'ibuki' && layout ? new Beach(layout) : null);
	let ibuki = $state.raw<Ibuki | null>(null);
	/** Em ấy chỉ hiện ra khi cảnh phía sau đã sáng hẳn. */
	let here = $state(false);
	let line = $state.raw<Text | null>(null);
	let bubble = $state<HTMLElement>();
	let side = $state<'top' | 'left' | 'right'>('top');
	/** Mép trên của bàn cờ trong khung nền; bong bóng nói không vượt lên trên mép này. */
	let brim = 0;
	/** Dạt sang ngang, hạ xuống bao nhiêu để không chui xuống dưới mấy cái bảng. */
	let nudge = 0;
	let drop = 0;
	/** Trên đầu không còn chỗ, câu này phải nằm bên cạnh. */
	let cramped = false;

	/** Khung hình mỗi giây của nền; bàn cờ phía trên vẫn chạy hết tốc độ. */
	const FPS = 30;

	/** Khoảng trống của trang, không phải nút hay bảng nào. */
	const isOpen = (it: EventTarget | null): boolean => it instanceof Element && !!it.closest('.game') && !it.closest('button, a, li, input, .shop, .info, .meter, .round, .versus, .panel');

	function touch({ target, clientX, clientY }: PointerEvent): void {
		if (!view || !field || !isOpen(target) || (target as Element).closest('.veil')) return;
		const outer = box.getBoundingClientRect();
		const [tx, ty] = [(clientX - outer.x - view.x) / view.scale, (view.y - clientY + outer.y) / view.scale];
		if (beach && here) {
			if (ibuki?.hit(tx, ty)) return ibuki.poke();
			const { x, y, z } = beach.ball;
			const ball = project(view.layout, x, FLOOR_Y + y, z);
			if (Math.hypot(tx - ball.x, ty - ball.y) < 0.03) {
				const from = onPlane(view.layout, tx, ty, FLOOR_Y + y);
				return beach.kick(from.x, from.z + 0.12, 3);
			}
		}
		const hit = painter?.touch(view.layout, tx, ty);
		if (!hit || !beach) return;
		const now = performance.now();
		if (!hit.flat) return beach.puff([hit.x, 0.7, hit.z], 'star', now);
		const shell = beach.tap(hit.x, hit.z, now, reach);
		if (shell) ibuki?.notice(shell);
	}
	function reach(x: number, z: number, bare = false): boolean {
		if (!view || !painter) return false;
		const { layout, scale, x: left, y: top } = view;
		const outer = box.getBoundingClientRect();
		const open = (y: number) => {
			const at = project(layout, x, FLOOR_Y + y, z);
			const px = left + at.x * scale;
			// Sát mép màn hình thì người bị cắt mất một nửa, coi như không thấy
			return px > 34 && px < outer.width - 34 && isOpen(document.elementFromPoint(outer.x + px, outer.y + top - at.y * scale));
		};
		const feet = project(layout, x, FLOOR_Y, z);
		// Màn dọc chỉ hở một dải hẹp trên bàn nên thấy được chân là đủ; màn ngang thì phải thấy cả người
		return (!bare || painter.isFloor(layout, feet.x, feet.y)) && open(0) && (layout === 'tall' || open(1.3));
	}

	/** Tải Ibuki vào khung vẽ của em ấy; hỏng thì bãi biển vẫn còn đó, chỉ vắng người. */
	const invite = (home: Beach) => (stage: HTMLCanvasElement) => {
		let made: Ibuki | null = null;
		let gone = false;
		void import('#lib/client/arena-ibuki')
			.then(({ Ibuki }) => Ibuki.create(stage, home))
			.then((it) => {
				if (gone) return it.dispose();
				if (!painter) it.still();
				ibuki = made = it;
			})
			.catch((error) => console.warn('Không đưa được Ibuki ra bãi biển', error));
		return () => {
			gone = true;
			made?.dispose();
			[ibuki, line, here] = [null, null, false];
		};
	};
	/** Bong bóng nói nằm trên đầu; chật quá thì dạt sang bên còn rộng hơn. */
	function follow({ head: { x, y } }: Ibuki): void {
		if (!bubble) return;
		const { offsetWidth: w, offsetHeight: h } = bubble;
		const above = !cramped && y - h - 12 > brim;
		const right = x < box.clientWidth / 2;
		side = above ? 'top' : right ? 'right' : 'left';
		const left = Math.round(Math.max(8, Math.min(box.clientWidth - w - 8, above ? x - w / 2 + nudge : right ? x + 34 : x - w - 34)));
		const top = Math.round(above ? y - h - 12 : Math.max(brim, y - h / 2 + 10) + drop);
		const outer = box.getBoundingClientRect();
		const free = (x: number, y: number) => isOpen(document.elementFromPoint(outer.x + left + x, outer.y + top + y));
		if (!above) drop = free(8, 2) && free(w - 8, 2) ? drop : Math.min(70, drop + 12);
		else if (!free(-4, h / 2)) nudge += 16;
		else if (!free(w + 4, h / 2)) nudge -= 16;
		else cramped = !free(14, 2) || !free(w - 14, 2);
		cramped ||= Math.abs(nudge) > w / 2 - 10;
		bubble.style.transform = `translate(${left}px, ${top}px)`;
		bubble.style.setProperty('--tail', `${Math.round(Math.max(18, Math.min(w - 18, x - left)))}px`);
	}
	$effect(() => {
		// Tắt chuyển động: không có vòng vẽ, chỉ vẽ lại khi khung hình đổi
		if (ibuki && view && !painter) {
			ibuki.draw(view);
			here = true;
		}
	});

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
			const dt = Math.min(0.1, (now - last) / 1000);
			last = now;
			const { clientWidth: width, clientHeight: height } = box;
			const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2.3e6 / (width * height)));
			beach?.step(dt, now, reach);
			if (painter!.paint({ arena, view, mood, streak, interest, width, height, ratio, beach }, now)) alive = true;
			if (!ibuki) return;
			here = painter!.showing === 'ibuki';
			ibuki.step(dt, now, mood, reach);
			ibuki.draw(view);
			if (line !== ibuki.line) [line, nudge, drop, cramped] = [ibuki.line, 0, 0, false];
			follow(ibuki);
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
			brim = inner.y - outer.y + 4;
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
	<canvas class="scene" class:alive bind:this={canvas}></canvas>
	{#if beach}
		{#key beach}
			<canvas class="ibuki" class:here {@attach invite(beach)}></canvas>
		{/key}
	{/if}
</div>
{#if line && here}
	<div class="talk" aria-hidden="true"><p class={side} bind:this={bubble}><span>{say(line).replaceAll('！', '！\u200b')}</span></p></div>
{/if}

<style>
	.arena,
	.talk {
		position: absolute;
		top: -72px;
		left: 0;
		width: 100%;
		height: 100vh;
		height: 100lvh;
		overflow: hidden;
		pointer-events: none;
	}
	.arena {
		z-index: -1;
		background: var(--rim);
		transition: background-color 500ms;
	}
	/* Bong bóng nói nằm trên quân cờ, dưới các bảng */
	.talk {
		z-index: 1;
	}
	/* Bằng khoảng đệm phía trên của trang, xem +layout.svelte */
	@media (max-width: 767px) {
		.arena,
		.talk {
			top: -8px;
		}
	}
	img {
		position: absolute;
		max-width: none;
	}
	.scene {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		visibility: hidden;
	}
	.alive {
		visibility: visible;
	}
	.ibuki {
		position: absolute;
		top: 0;
		left: 0;
		opacity: 0;
		/* Cát và nắng đều sáng, tăng sắc một chút cho em ấy nổi lên */
		filter: saturate(1.28) contrast(1.04);
		transition: opacity 400ms;
	}
	.here {
		opacity: 1;
	}
	p {
		position: absolute;
		top: 0;
		left: 0;
		width: max-content;
		max-width: min(250px, 62vw);
	}
	/* Bong bóng nói: giấy trắng viền hồng như tin nhắn MomoTalk */
	span {
		position: relative;
		display: block;
		padding: 7px 14px;
		border-radius: 18px;
		background: #fff;
		box-shadow: 0 0 0 2.5px #ff9fbd, 0 8px 18px -6px rgb(90 40 20 / 0.45);
		color: #7a2d49;
		font-size: 15px;
		font-weight: 800;
		line-height: 1.35;
		text-align: center;
		text-wrap: balance;
		word-break: keep-all;
		overflow-wrap: anywhere;
		transform-origin: var(--tail, 50%) 100%;
		animation: talk 420ms var(--lg-spring-pop) both;
	}
	span::after {
		content: '';
		position: absolute;
		bottom: -7px;
		left: calc(var(--tail, 50%) - 6px);
		width: 12px;
		height: 12px;
		rotate: 45deg;
		border-radius: 0 0 4px;
		background: #fff;
		box-shadow: 2.5px 2.5px 0 #ff9fbd;
	}
	.right span::after {
		bottom: calc(50% - 6px);
		left: -6px;
		rotate: 135deg;
	}
	.left span::after {
		bottom: calc(50% - 6px);
		left: calc(100% - 6px);
		rotate: -45deg;
	}
	@keyframes talk {
		from {
			opacity: 0;
			scale: 0.5;
		}
	}
</style>
