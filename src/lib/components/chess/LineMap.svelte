<!-- Sơ đồ nửa bàn của mình: hai hàng hợp với em ấy được tô sáng, ô em ấy đang đứng là ô trắng. `small` là bản thu gọn thành bốn vạch cho thẻ tuyển. -->
<script lang="ts">
	import type { Spot } from '#lib/core/chess/grid';
	import { COLS, LINE_ROWS, ROWS, type Line } from '#lib/core/chess/rules';
	import { LINE_COLOR } from './unit-info';

	let { line, at = null, small = false }: { line: Line; at?: Spot | null; small?: boolean } = $props();

	/** Ô lục giác đỉnh nhọn; hàng lẻ lùi sang nửa ô, giống bàn cờ. */
	const W = 10;
	const H = 8.7;
	const hex = (c: number, r: number) => {
		const [x, y] = [c * W + (r % 2 ? W : W / 2), r * H + 5.8];
		return [[0, -5], [4.4, -2.5], [4.4, 2.5], [0, 5], [-4.4, 2.5], [-4.4, -2.5]].map(([dx, dy]) => `${x + dx},${y + dy}`).join(' ');
	};
</script>

{#if small}
	<svg viewBox="0 0 20 20" class="small" style:--line={LINE_COLOR[line]} aria-hidden="true">
		{#each { length: ROWS }, r (r)}<rect x="4.4" y={3.7 + r * 3.4} width="11.2" height="2.4" rx="1.2" class:lit={LINE_ROWS[line].includes(r)} />{/each}
	</svg>
{:else}
	<svg viewBox="0 0 {COLS * W + W / 2} {ROWS * H + 3}" style:--line={LINE_COLOR[line]} aria-hidden="true">
		{#each { length: ROWS * COLS }, i (i)}
			{@const [c, r] = [i % COLS, Math.floor(i / COLS)]}
			<polygon points={hex(c, r)} class:lit={LINE_ROWS[line].includes(r)} class:here={at?.c === c && at.r === r} />
		{/each}
	</svg>
{/if}

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
	}
	.small {
		width: 20px;
		border-radius: 50%;
		background: #1c0d34;
	}
	polygon,
	rect {
		fill: rgb(255 224 242 / 0.17);
	}
	.small rect {
		fill: rgb(255 224 242 / 0.3);
	}
	.lit,
	.small .lit {
		fill: var(--line);
	}
	.here {
		fill: #fff;
		stroke: #fff;
		stroke-width: 1.6;
	}
</style>
