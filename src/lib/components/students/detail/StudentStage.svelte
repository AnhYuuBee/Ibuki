<!--
  Sân khấu nhân vật: ảnh HD đứng tự do giữa trời sao, không có khung.
  "Máy quay" lia và phóng theo chương đang mở; các lớp phía sau trôi lệch nhau theo con trỏ để tạo chiều sâu.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { fade, scale } from 'svelte/transition';
	import { Box, Maximize2, Telescope, User, X } from 'lucide-svelte';
	import { modalLayer } from '#lib/actions/modal-layer';
	import GlassLayer from '#lib/components/ui/GlassLayer.svelte';
	import { getStudentPortraitUrl } from '#lib/core/assets';
	import type { StudentDetail } from '#lib/core/types';
	import { prefersReducedMotion, SPRING_SMOOTH } from '#lib/motion';
	import Student3DViewer from './Student3DViewer.svelte';
	import { lang, t } from '#lib/i18n';

	let { student, chapter, color }: { student: StudentDetail; chapter: string; color: string } = $props();

	let stage: HTMLElement;
	let chibi = $state(false);
	let lightbox = $state(false);

	// Theo mã chứ không theo `student`: đổi ngôn ngữ cũng tạo đối tượng mới nhưng vẫn là một người
	const id = $derived(student.id);
	$effect(() => {
		void id;
		chibi = false;
		lightbox = false;
	});

	const kana = $derived((lang() === 'ja' ? student.name : student.altName).replace(/\s*[（(＊].*$/, ''));

	// Vòng thiên văn sau lưng nhân vật: vạch chia đều, sao đặt lệch nhau
	const TICKS = Array.from({ length: 72 }, (_, i) => {
		const a = (i / 72) * Math.PI * 2;
		const inner = i % 6 === 0 ? 372 : 382;
		return `M${(Math.cos(a) * inner).toFixed(1)} ${(Math.sin(a) * inner).toFixed(1)}L${(Math.cos(a) * 392).toFixed(1)} ${(Math.sin(a) * 392).toFixed(1)}`;
	}).join('');
	const STARS = [0.4, 1.15, 1.7, 2.9, 3.6, 4.5, 5.4].map((a, i) => {
		const r = [300, 392, 300, 392, 300, 392, 300][i];
		return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: i % 3 === 0 ? 7 : 4.5 };
	});
	const FIGURE = STARS.map((s, i) => `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`).join('');

	onMount(() => {
		if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (min-width: 1180px)').matches) return;
		const at = { x: 0, y: 0 };
		const to = { x: 0, y: 0 };
		let raf = 0;
		const frame = () => {
			at.x += (to.x - at.x) * 0.07;
			at.y += (to.y - at.y) * 0.07;
			stage.style.setProperty('--px', at.x.toFixed(4));
			stage.style.setProperty('--py', at.y.toFixed(4));
			raf = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.002 ? requestAnimationFrame(frame) : 0;
		};
		const onMove = (event: PointerEvent) => {
			to.x = (event.clientX / window.innerWidth) * 2 - 1;
			to.y = (event.clientY / window.innerHeight) * 2 - 1;
			raf ||= requestAnimationFrame(frame);
		};
		window.addEventListener('pointermove', onMove, { passive: true });
		return () => {
			window.removeEventListener('pointermove', onMove);
			cancelAnimationFrame(raf);
		};
	});
</script>

<section class="stage" class:chibi bind:this={stage} style:--c={color} data-chapter={chapter} aria-label={t(`Hình ảnh ${student.name}`, `${student.name}の立ち絵`)}>
	<div class="depth far" aria-hidden="true">
		<svg class="orrery" viewBox="-400 -400 800 800">
			<circle r="392" />
			<circle class="dash" r="300" />
			<path class="ticks" d={TICKS} />
			<path class="figure" d={FIGURE} />
			{#each STARS as s, i (i)}
				<circle class="star" cx={s.x} cy={s.y} r={s.r} />
			{/each}
		</svg>
	</div>
	<div class="depth mid" aria-hidden="true"><span class="kana" lang="ja" style:--n={kana.length}>{kana}</span></div>

	{#if chibi && student.model3d}
		<div class="viewer" in:fade={{ duration: 240 }}>
			{#key student.id}
				<Student3DViewer studentName={student.name} model={student.model3d} />
			{/key}
		</div>
	{:else}
		<div class="depth near">
			<div class="camera" data-art={student.slug}>
				{#key student.id}
					<img src={getStudentPortraitUrl(student.id)} alt={student.name} fetchpriority="high" draggable="false" />
				{/key}
			</div>
		</div>
	{/if}

	<div class="tools">
		{#if student.model3d}
			<button type="button" class="lg-press" aria-pressed={chibi} onclick={() => (chibi = !chibi)}>
				<GlassLayer />
				{#if chibi}<User size={20} />{:else}<Box size={20} />{/if}
				<span>{chibi ? t('Tranh vẽ', '立ち絵') : t('Chibi 3D', '3Dモデル')}</span>
			</button>
		{/if}
		<button type="button" class="lg-press" onclick={() => (lightbox = true)}>
			<GlassLayer />
			<Maximize2 size={20} />
			<span>{t('Xem ảnh lớn', '拡大表示')}</span>
		</button>
		<a class="lg-press" href="/?sao={student.slug}">
			<GlassLayer />
			<Telescope size={20} />
			<span>{t('Tìm trên bầu trời', '星空で見る')}</span>
		</a>
	</div>
</section>

{#if lightbox}
	<div
		use:modalLayer={{ onClose: () => (lightbox = false) }}
		role="dialog"
		aria-modal="true"
		aria-label={t(`Ảnh lớn của ${student.name}`, `${student.name}の拡大画像`)}
		tabindex="-1"
		class="lightbox"
	>
		<button type="button" class="veil" aria-label={t('Đóng ảnh', '画像を閉じる')} onclick={() => (lightbox = false)} transition:fade={{ duration: 240 }}></button>
		<img
			in:scale={{ start: 0.82, ...SPRING_SMOOTH }}
			out:scale={{ start: 0.92, duration: 200 }}
			src={getStudentPortraitUrl(student.id)}
			alt={student.name}
		/>
		<button type="button" class="close lg-press" aria-label={t('Đóng ảnh', '画像を閉じる')} onclick={() => (lightbox = false)}>
			<GlassLayer />
			<X size={22} />
		</button>
	</div>
{/if}

<style>
	.stage {
		--px: 0;
		--py: 0;
		/* Tâm nhân vật nằm giữa khối tên bên trái và tấm kính bên phải */
		--cx: 40%;
		position: absolute;
		inset: 0;
		overflow: clip;
		user-select: none;
	}
	.depth {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.far {
		transform: translate3d(calc(var(--px) * 14px), calc(var(--py) * 10px), 0);
	}
	.mid {
		transform: translate3d(calc(var(--px) * 24px), calc(var(--py) * 14px), 0);
	}
	.near {
		transform: translate3d(calc(var(--px) * -12px), calc(var(--py) * -7px), 0);
	}
	.orrery {
		position: absolute;
		top: 46%;
		left: var(--cx);
		width: min(96vh, 60vw);
		overflow: visible;
		translate: -50% -50%;
		/* Xoay cả thẻ svg (chỉ GPU lo), không xoay nhóm bên trong vì sẽ phải vẽ lại mỗi khung hình */
		animation: turn 180s linear infinite;
		will-change: transform;
	}
	.orrery circle,
	.orrery path {
		fill: none;
		stroke: color-mix(in srgb, var(--c) 45%, #fff);
		stroke-width: 1.2;
		stroke-opacity: 0.32;
	}
	.orrery .ticks {
		stroke-opacity: 0.5;
	}
	.orrery .figure {
		stroke-opacity: 0.42;
	}
	.orrery .dash {
		stroke-dasharray: 2 12;
		stroke-linecap: round;
		stroke-width: 2.4;
	}
	.orrery .star {
		fill: #fff;
		stroke: var(--c);
		stroke-width: 9;
		stroke-opacity: 0.38;
	}
	@keyframes turn {
		to {
			transform: rotate(1turn);
		}
	}
	.kana {
		position: absolute;
		top: 47%;
		left: calc(var(--cx) + 13vh);
		color: color-mix(in srgb, var(--c) 62%, #fff);
		font-family: var(--font-jp);
		font-size: min(24vh, calc(78vh / var(--n)));
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.04em;
		white-space: nowrap;
		writing-mode: vertical-rl;
		opacity: 0.2;
		transform: translate(-50%, -50%);
		transition: transform var(--lg-smooth-ms) var(--lg-spring-smooth), opacity 400ms;
	}

	/* Máy quay: gốc phóng đặt ở khuôn mặt (khoảng 16% từ đỉnh ảnh) */
	.camera {
		--zoom: 1;
		--x: 0%;
		--y: 0%;
		position: absolute;
		top: 5%;
		left: var(--cx);
		height: 94%;
		transform: translate3d(calc(-50% + var(--x)), var(--y), 0) scale(var(--zoom));
		transform-origin: 50% 16%;
		transition: transform 1100ms var(--lg-spring-smooth);
		will-change: transform;
	}
	.camera img {
		width: auto;
		max-width: none;
		height: 100%;
	}
	/* Quầng tối sau lưng thay cho drop-shadow, vì bóng đổ theo viền ảnh rất tốn GPU khi máy quay chạy */
	.camera::before {
		content: '';
		position: absolute;
		inset: 4% 0 0;
		z-index: -1;
		background: radial-gradient(closest-side, rgb(12 4 24 / 0.6), transparent);
	}
	[data-chapter='ky-nang'] .camera {
		--zoom: 1.5;
		--y: 7%;
	}
	[data-chapter='chi-so'] .camera {
		--zoom: 1.18;
		--y: 2%;
	}
	[data-chapter='trang-bi'] .camera {
		--zoom: 1.45;
		--y: -14%;
	}
	[data-chapter='cafe'] .camera {
		--zoom: 1.65;
		--y: 10%;
	}
	[data-chapter='chom-sao'] .camera {
		--zoom: 0.9;
		--y: 4%;
	}
	[data-chapter='ky-nang'] .kana,
	[data-chapter='cafe'] .kana {
		transform: translate(-30%, -50%) scale(1.12);
	}

	.viewer {
		position: absolute;
		top: 84px;
		bottom: 92px;
		right: calc(var(--panel-w) + 100px);
		left: min(27vw, 440px);
	}
	.chibi .kana {
		opacity: 0.08;
	}

	.tools {
		position: absolute;
		right: calc(var(--panel-w, 0px) + 40px);
		bottom: 104px;
		display: grid;
		gap: 10px;
	}
	.tools :is(button, a) {
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: 50%;
		color: #fff3f9;
		cursor: pointer;
	}
	.tools span:not(:global(.layer)) {
		position: absolute;
		right: calc(100% + 10px);
		padding: 6px 12px;
		border-radius: 999px;
		background: rgb(24 10 40 / 0.86);
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
		opacity: 0;
		pointer-events: none;
		transform: translateX(6px);
		transition: opacity 160ms, transform var(--lg-snappy-ms) var(--lg-spring-snappy);
	}
	.tools :is(button, a):is(:hover, :focus-visible) > span:not(:global(.layer)) {
		opacity: 1;
		transform: none;
	}
	:is(.tools, .lightbox) :is(button, a):focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 3px;
	}

	.lightbox {
		position: fixed;
		inset: 0;
		z-index: 60;
		display: grid;
		place-items: center;
	}
	.veil {
		position: absolute;
		inset: 0;
		background: rgb(14 7 25 / 0.78);
		-webkit-backdrop-filter: blur(18px);
		backdrop-filter: blur(18px);
		cursor: zoom-out;
	}
	.lightbox img {
		position: relative;
		max-width: 94vw;
		max-height: 96dvh;
		object-fit: contain;
		pointer-events: none;
	}
	.close {
		position: absolute;
		top: 18px;
		right: 18px;
		isolation: isolate;
		display: grid;
		place-items: center;
		width: 52px;
		height: 52px;
		border-radius: 50%;
		cursor: pointer;
	}

	@media (max-width: 1179px) {
		.stage {
			--cx: 56%;
			position: relative;
			inset: auto;
			height: min(74svh, 660px);
			margin-top: -8px;
			-webkit-mask: linear-gradient(180deg, #000 74%, transparent);
			mask: linear-gradient(180deg, #000 74%, transparent);
		}
		.orrery {
			width: min(150vw, 760px);
		}
		.camera {
			top: 2%;
			height: 104%;
		}
		/* Màn hẹp cuộn dọc nên máy quay đứng yên */
		.stage[data-chapter] .camera {
			--zoom: 1;
			--y: 0%;
		}
		.kana {
			left: 17%;
			font-size: min(110px, calc(52svh / var(--n)));
		}
		.stage[data-chapter] .kana {
			transform: translate(-50%, -50%);
		}
		.tools {
			top: 14px;
			right: 14px;
			bottom: auto;
		}
		.viewer {
			top: 72px;
			bottom: 172px;
			right: 70px;
			left: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.orrery {
			animation: none;
		}
		.camera,
		.kana {
			transition: none;
		}
	}
</style>
