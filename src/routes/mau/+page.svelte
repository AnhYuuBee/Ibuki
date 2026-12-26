<!-- Trang tổng hợp: ba mẫu đặt cạnh nhau, mỗi khung là một bản thu nhỏ dựng từ dữ liệu thật. -->
<script lang="ts">
	import type { PageProps } from './$types';
	import { getStudentIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import { buildStarMap } from '#lib/core/star-map';

	let { data }: PageProps = $props();

	const sky = $derived(buildStarMap(data.students, 0.75));
	const newest = $derived([...data.students].sort((a, b) => b.defaultOrder - a.defaultOrder));
	const star = $derived(newest[0]);
	const rgb = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
</script>

<svelte:head>
	<title>Ba mẫu giao diện | Kivotos Archive</title>
</svelte:head>

<div class="hub">
	<a class="sky" href="/">
		<svg viewBox="{-sky.halfWidth * 0.72} {-sky.halfHeight * 0.9} {sky.halfWidth * 1.44} {sky.halfHeight * 1.8}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
			{#each sky.edges as [a, b], i (i)}
				<line x1={sky.stars[a].x} y1={-sky.stars[a].y} x2={sky.stars[b].x} y2={-sky.stars[b].y} stroke={rgb(sky.schools[sky.stars[a].school].color)} />
			{/each}
			{#each sky.stars as s (s.id)}
				<circle cx={s.x} cy={-s.y} r="0.34" fill={rgb(sky.schools[s.school].color)} />
			{/each}
		</svg>
		<div class="text">
			<h2>Bản đồ chòm sao</h2>
			<p>Bay qua bầu trời, từ trường đến câu lạc bộ đến từng học sinh. Hợp để khám phá.</p>
		</div>
	</a>
	<a class="stage" href="/mau/san-khau">
		<div class="slab"></div>
		<img src={getStudentPortraitUrl(star.id)} alt="" width="820" height="1920" />
		<div class="text">
			<h2>Sân khấu chọn nhân vật</h2>
			<p>Mỗi học sinh chiếm trọn màn hình, đổi người bằng phím hoặc tay cầm. Hợp để ngắm.</p>
		</div>
	</a>
	<a class="board" href="/mau/ban-chien-thuat">
		<div class="mini">
			{#each newest.slice(1, 7) as s, i (s.id)}
				<img src={getStudentIconUrl(s.id)} alt="" width="120" height="120" style:grid-area="{(i % 2) + 1} / {Math.floor(i / 2) + 1}" />
			{/each}
		</div>
		<div class="text">
			<h2>Bàn chiến thuật</h2>
			<p>Kéo thả để xếp đội và xem phân tích khắc hệ ngay. Hợp để sử dụng lâu dài.</p>
		</div>
	</a>
</div>

<style>
	.hub {
		position: fixed;
		inset: 0;
		display: flex;
		padding-top: var(--bar-h);
	}
	a {
		position: relative;
		flex: 1;
		min-width: 0;
		overflow: hidden;
		transition: flex-grow 520ms var(--lg-ease-out);
	}
	@media (hover: hover) {
		a:hover,
		a:focus-visible {
			flex-grow: 1.45;
		}
	}
	a:focus-visible {
		outline: 4px solid var(--lg-sakura-400);
		outline-offset: -4px;
	}
	.text {
		position: absolute;
		inset: auto 0 0;
		padding: 90px 32px 32px;
		color: #fff;
	}
	h2 {
		font-size: clamp(26px, 2.5vw, 38px);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.1;
		text-wrap: balance;
	}
	p {
		max-width: 38ch;
		margin-top: 10px;
		font-size: 16px;
		line-height: 1.5;
	}
	.sky {
		background: linear-gradient(180deg, #150c2c, #150820 55%, #4a1238);
	}
	.sky svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.sky line {
		stroke-width: 0.1;
		opacity: 0.7;
	}
	.sky .text {
		background: linear-gradient(180deg, transparent, rgba(30, 9, 34, 0.94) 48%);
	}
	.stage {
		background: var(--lg-bg-elevated);
	}
	.stage .slab {
		position: absolute;
		inset: 0;
		background: linear-gradient(200deg, #ef6aa5, #b91d5f);
		clip-path: polygon(46% 0, 100% 0, 100% 100%, 0 100%);
	}
	.stage img {
		position: absolute;
		top: 5%;
		left: 50%;
		width: auto;
		max-width: none;
		height: 150%;
		transform: translateX(-50%);
		filter: drop-shadow(0 20px 30px rgba(60, 10, 40, 0.35));
	}
	.stage .text {
		background: linear-gradient(180deg, transparent, rgba(122, 16, 62, 0.95) 48%);
	}
	.board {
		background: linear-gradient(180deg, #f7d3e4, #e9a3c5);
		perspective: 900px;
	}
	.mini {
		position: absolute;
		top: 40%;
		left: 50%;
		display: grid;
		grid-template: repeat(2, 110px) / repeat(3, 110px);
		gap: 34px;
		padding: 40px;
		border: 3px solid #ffc0dd;
		border-radius: 20px;
		background:
			repeating-linear-gradient(0deg, rgba(255, 170, 212, 0.18) 0 1px, transparent 1px 34px),
			repeating-linear-gradient(90deg, rgba(255, 170, 212, 0.18) 0 1px, transparent 1px 34px),
			#5d1b45;
		box-shadow: 0 50px 60px -20px rgba(110, 20, 66, 0.6);
		transform: translate(-50%, -50%) rotateX(50deg) rotateZ(-24deg);
	}
	.mini img {
		width: 110px;
		height: 110px;
		border: 4px solid #fff;
		border-radius: 50%;
		background: #ffe3f0;
		box-shadow: -10px 14px 18px rgba(20, 4, 18, 0.5);
	}
	.board .text {
		background: linear-gradient(180deg, transparent, rgba(76, 18, 54, 0.95) 48%);
	}
	@media (max-width: 767px) {
		.hub {
			position: relative;
			flex-direction: column;
			height: auto;
		}
		a {
			flex: none;
			height: 340px;
		}
		.text {
			padding: 70px 20px 22px;
		}
		.mini {
			transform: translate(-50%, -50%) scale(0.72) rotateX(50deg) rotateZ(-24deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		a {
			transition: none;
		}
	}
</style>
