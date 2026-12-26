<!--
  Chòm sao quan hệ: học sinh đang xem ở giữa, các phiên bản khác nối bằng đường sáng,
  bạn cùng câu lạc bộ nối thành vòng quanh. Mỗi ngôi sao là một liên kết thật nên dùng được bàn phím.
-->
<script lang="ts">
	import { getStudentIconUrl } from '#lib/core/assets';
	import type { StudentDetail, StudentSummary } from '#lib/core/types';

	let { student, color }: { student: StudentDetail; color: string } = $props();

	const nodes = $derived.by(() => {
		const list: { s: StudentSummary; alt: boolean }[] = [
			...student.altVersions.filter((s) => s.id !== student.id).map((s) => ({ s, alt: true })),
			...student.clubmates.map((s) => ({ s, alt: false }))
		];
		return list.map((node, i) => {
			const angle = -Math.PI * 0.82 + (i / list.length) * Math.PI * 2;
			// So le gần/xa cho giống chòm sao thật hơn là một vòng tròn đều
			const reach = i % 2 === 0 ? 1 : 0.8;
			return { ...node, x: 50 + Math.cos(angle) * 40 * reach, y: 48 + Math.sin(angle) * 37 * reach };
		});
	});
	const mates = $derived(nodes.filter((n) => !n.alt));
</script>

<div class="field" style:--c={color}>
	<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
		{#each nodes.filter((n) => n.alt) as n (n.s.id)}
			<line class="alt" x1="50" y1="48" x2={n.x} y2={n.y} />
		{/each}
		{#if mates.length > 0}
			<line x1="50" y1="48" x2={mates[0].x} y2={mates[0].y} />
			{#each mates.slice(1) as n, i (n.s.id)}
				<line x1={mates[i].x} y1={mates[i].y} x2={n.x} y2={n.y} />
			{/each}
		{/if}
	</svg>
	<div class="node center" style:left="50%" style:top="48%">
		<img src={getStudentIconUrl(student.id)} alt="" width="120" height="120" />
		<span>{student.name}</span>
	</div>
	{#each nodes as n (n.s.id)}
		<a class="node" class:alt={n.alt} href="/hoc-sinh/{n.s.slug}" data-art={n.s.slug} style:left="{n.x}%" style:top="{n.y}%">
			<img src={getStudentIconUrl(n.s.id)} alt="" width="120" height="120" loading="lazy" />
			<span>{n.s.name}</span>
		</a>
	{/each}
</div>

<style>
	.field {
		position: relative;
		height: 540px;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	line {
		stroke: color-mix(in srgb, var(--c) 60%, #fff);
		stroke-width: 1.5;
		opacity: 0.5;
		vector-effect: non-scaling-stroke;
	}
	line.alt {
		stroke: #fff;
		stroke-width: 2.5;
		stroke-dasharray: 3 9;
		stroke-linecap: round;
		opacity: 0.85;
		animation: flow 1.6s linear infinite;
	}
	@keyframes flow {
		to {
			stroke-dashoffset: -24;
		}
	}
	.node {
		--size: 80px;
		position: absolute;
		width: var(--size);
		height: var(--size);
		transform: translate(-50%, -50%);
	}
	.node.center {
		--size: 108px;
	}
	.node img {
		width: 100%;
		height: 100%;
		border: 3px solid var(--c);
		border-radius: 50%;
		background: #f4dcea;
		box-shadow: 0 0 30px 2px color-mix(in srgb, var(--c) 65%, transparent);
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy), box-shadow 260ms;
	}
	.node.alt img,
	.node.center img {
		border-color: #fff;
	}
	a.node:hover img {
		box-shadow: 0 0 46px 8px var(--c);
		transform: scale(1.12);
	}
	a.node:active img {
		transform: scale(0.94);
	}
	a.node:focus-visible {
		outline: 3px solid var(--ring);
		outline-offset: 5px;
		border-radius: 50%;
	}
	.node span {
		position: absolute;
		top: calc(100% + 8px);
		left: 50%;
		width: max-content;
		max-width: 150px;
		color: #fff3f9;
		font-size: 14px;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		text-shadow: 0 1px 8px #120720, 0 0 3px #120720;
		transform: translateX(-50%);
	}
	@media (max-width: 640px) {
		.field {
			height: 620px;
			margin-inline: 8px;
		}
		.node {
			--size: 62px;
		}
		.node.center {
			--size: 92px;
		}
		.node span {
			max-width: 96px;
			font-size: 13px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		line.alt {
			animation: none;
		}
	}
</style>
