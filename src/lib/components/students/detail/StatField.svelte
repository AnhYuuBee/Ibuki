<!--
  Mỗi chỉ số là một dải trời: chấm mờ là toàn bộ học sinh ở cùng mốc, sao sáng là học sinh đang xem.
  Nối bốn sao lại thành "chòm sao chỉ số", nhìn là biết mạnh yếu ở đâu so với cả đội hình.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { MainStat } from '#lib/core/stat-calculator';
	import { prefersReducedMotion } from '#lib/motion';
	import { num, t } from '#lib/i18n';

	/** Chỉ số của mọi học sinh ở cùng một mức nuôi; các mảng xếp cùng thứ tự với `names`. */
	export interface StatField {
		readonly names: readonly string[];
		readonly values: Readonly<Record<MainStat, readonly number[]>>;
		/** Mức cao nhất từng có, giữ cho thang đo đứng yên khi đổi cấp hay sao. */
		readonly max: Readonly<Record<MainStat, number>>;
	}
	export interface StatRow {
		readonly key: MainStat;
		readonly label: string;
		readonly value: number;
		/** Phần tăng thêm so với bậc sao liền trước. */
		readonly gain: number;
		/** Mức cao nhất học sinh này đạt được, dùng khi chưa tải xong dữ liệu so sánh. */
		readonly ceiling: number;
	}

	let { rows, field, name, color }: { rows: readonly StatRow[]; field: StatField | null; name: string; color: string } = $props();

	const ROW = 66;
	const PAD = 12;
	const GLIDE_MS = 520;
	let width = $state(300);
	let calm = $state(false);
	onMount(() => void (calm = prefersReducedMotion()));

	const lanes = $derived(
		rows.map((row) => {
			const all = field?.values[row.key] ?? [];
			const max = (field?.max[row.key] ?? row.ceiling) * 1.02;
			return { ...row, all, max, rank: all.filter((v) => v > row.value).length + 1 };
		})
	);
	const place = (value: number, max: number) => PAD + (Math.min(value, max) / max) * (width - PAD * 2);
	/** Lệch dọc cố định theo thứ tự để các chấm trùng giá trị không đè nhau. */
	const jitter = (i: number) => (((i * 0.618034) % 1) - 0.5) * 32;

	const dots = $derived(
		lanes.map((lane, r) =>
			lane.all.map((v, i) => `M${place(v, lane.max).toFixed(1)} ${(r * ROW + ROW / 2 + jitter(i)).toFixed(1)}h0`).join('')
		)
	);

	const target = $derived(lanes.map((lane) => lane.value / lane.max));
	/** Vị trí đang vẽ, trượt dần tới `target`; tự chạy vì `Spring` của Svelte 5.61 ở đây không báo vẽ lại. */
	// svelte-ignore state_referenced_locally
	let shown = $state.raw<readonly number[]>(target);
	$effect(() => {
		const to = target;
		const from = untrack(() => shown);
		if (calm || to.every((v, i) => v === from[i])) {
			shown = to;
			return;
		}
		const start = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const left = 1 - Math.min(1, Math.max(0, now - start) / GLIDE_MS);
			shown = to.map((v, i) => v + (from[i] - v) * left ** 4);
			if (left > 0) frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	});
	const points = $derived(shown.map((at, r) => ({ x: PAD + at * (width - PAD * 2), y: r * ROW + ROW / 2 })));

	let hover = $state<{ r: number; i: number } | null>(null);
	function onMove(event: PointerEvent): void {
		const box = (event.currentTarget as Element).getBoundingClientRect();
		const x = event.clientX - box.left;
		const y = event.clientY - box.top;
		const r = Math.max(0, Math.min(lanes.length - 1, Math.floor(y / ROW)));
		let best = -1;
		let distance = 14;
		lanes[r].all.forEach((v, i) => {
			const d = Math.hypot(place(v, lanes[r].max) - x, r * ROW + ROW / 2 + jitter(i) - y);
			if (d < distance) [best, distance] = [i, d];
		});
		hover = best < 0 ? null : { r, i: best };
	}
	const tip = $derived.by(() => {
		if (!hover) return null;
		const lane = lanes[hover.r];
		const value = lane.all[hover.i];
		return { x: place(value, lane.max), y: hover.r * ROW + ROW / 2 + jitter(hover.i), name: field?.names[hover.i] ?? '', value };
	});
</script>

<div class="table" style:--c={color} style:--row="{ROW}px">
	<ul class="names">
		{#each lanes as lane (lane.key)}
			<li>
				<span>{lane.label}</span>
				<small>{field ? t(`Hạng ${lane.rank}/${field.names.length}`, `${lane.rank}位/${field.names.length}人`) : '…'}</small>
			</li>
		{/each}
	</ul>

	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="sky" bind:clientWidth={width} onpointermove={onMove} onpointerdown={onMove} onpointerleave={() => (hover = null)}>
		<svg {width} height={ROW * lanes.length} aria-hidden="true">
			{#each lanes as lane, r (lane.key)}
				<line class="axis" x1={PAD} x2={width - PAD} y1={r * ROW + ROW / 2} y2={r * ROW + ROW / 2} />
				<path class="others" d={dots[r]} />
			{/each}
			<polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} />
			{#each points as p, i (i)}
				<circle class="halo" cx={p.x} cy={p.y} r="13" />
				<circle class="me" cx={p.x} cy={p.y} r="6.5" />
			{/each}
			{#if tip}<circle class="pick" cx={tip.x} cy={tip.y} r="5" />{/if}
		</svg>
		{#if tip}
			<p class="tip" class:flip={tip.x > width * 0.6} style:left="{tip.x}px" style:top="{tip.y}px">
				<b>{num(tip.value)}</b> {tip.name}
			</p>
		{/if}
	</div>

	<ul class="values">
		{#each lanes as lane (lane.key)}
			<li>
				<b>{num(lane.value)}</b>
				{#if lane.gain > 0}<small><span>{t('nhờ sao này', 'この★で')}</span> +{num(lane.gain)}</small>{/if}
			</li>
		{/each}
	</ul>
</div>
<p class="note">
	{t(
		`Sao sáng là ${name}. Chấm mờ là các học sinh khác ở cùng mức nuôi: cùng cấp, sao, trang bị, thân mật và tiềm năng.`,
		`明るい星が${name}です。淡い点はレベル・★・装備・絆・能力解放を同じ条件にそろえた他の生徒です。`
	)}
</p>

<style>
	.table {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr) max-content;
		gap: 14px;
	}
	li {
		display: grid;
		align-content: center;
		height: var(--row);
	}
	.names span {
		font-size: 17px;
		font-weight: 700;
	}
	small {
		color: var(--lg-ink-2);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.values {
		text-align: right;
	}
	.values b {
		font-size: 25px;
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.values small {
		color: #ffb3d6;
	}
	.sky {
		position: relative;
		min-width: 0;
		touch-action: pan-y;
	}
	svg {
		position: absolute;
		top: 0;
		left: 0;
		overflow: visible;
	}
	.axis {
		stroke: rgb(255 225 242 / 0.13);
	}
	.others {
		fill: none;
		stroke: rgb(255 225 242 / 0.36);
		stroke-width: 3;
		stroke-linecap: round;
	}
	polyline {
		fill: none;
		stroke: color-mix(in srgb, var(--c) 45%, #fff);
		stroke-width: 2;
		stroke-linejoin: round;
	}
	.halo {
		fill: var(--c);
		opacity: 0.5;
		filter: blur(4px);
	}
	.me {
		fill: #fff;
	}
	.pick {
		fill: #ffd6ea;
		stroke: #23103a;
		stroke-width: 2;
	}
	.tip {
		position: absolute;
		z-index: 2;
		padding: 6px 12px;
		border-radius: 12px;
		background: #23103a;
		box-shadow: 0 0 0 1px rgb(255 225 242 / 0.22), 0 12px 26px -10px #0a0314;
		font-size: 14px;
		white-space: nowrap;
		pointer-events: none;
		transform: translate(12px, -120%);
	}
	.tip.flip {
		transform: translate(calc(-100% - 12px), -120%);
	}
	.note {
		margin-top: 8px;
		color: var(--lg-ink-2);
		font-size: 14px;
		line-height: 1.55;
	}
	@media (max-width: 480px) {
		.values small span {
			display: none;
		}
		.table {
			gap: 8px;
		}
		.names span {
			font-size: 15px;
		}
		.values b {
			font-size: 20px;
		}
	}
</style>
