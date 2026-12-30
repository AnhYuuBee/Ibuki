<!-- Thanh HP hoặc năng lượng trong bảng thông tin. `now` để trống khi chưa giao chiến: thanh HP đầy và chỉ ghi một số. -->
<script lang="ts">
	import { num } from '#lib/i18n';

	interface Props {
		kind: 'hp' | 'foe' | 'mana';
		label: string;
		full: number;
		now?: number | null;
	}
	let { kind, label, full, now = null }: Props = $props();
	const write = (n: number) => num(Math.round(n));
	/** Mỗi vạch là 250 HP, nhìn số vạch biết em nào trâu; máu nhiều thì vạch thưa ra cho dễ đếm. */
	const notch = $derived([250, 1000, 5000, 20000].find((it) => full / it <= 11) ?? full);
</script>

<div class="bar {kind}" style:--fill="{(100 * (now ?? full)) / full}%" style:--notch="{(100 * notch) / full}%">
	<span>{label}</span><b>{now === null ? write(full) : `${write(now)}/${write(full)}`}</b>
</div>

<style>
	.bar {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 23px;
		padding: 0 9px;
		overflow: hidden;
		border-radius: 7px;
		background: #140827;
		font-size: 14px;
		font-weight: 700;
		text-shadow: 0 0 3px #0b0418, 0 1px 2px #0b0418;
	}
	.bar::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		width: var(--fill);
		background: linear-gradient(#4fdb8e, #1f9a5c);
		transition: width 260ms linear;
	}
	.foe::before {
		background: linear-gradient(#ff7d86, #c93a4e);
	}
	.mana::before {
		background: linear-gradient(#5db8ff, #2477cf);
	}
	.bar:not(.mana)::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: repeating-linear-gradient(90deg, transparent 0 calc(var(--notch) - 1.5px), rgb(11 4 24 / 0.42) 0 var(--notch));
	}
	b {
		font-size: 15px;
		font-weight: 800;
	}
</style>
