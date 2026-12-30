<!-- Thanh boss: HP, thanh Choáng, thanh ATG, thời gian còn lại và tuyệt kỹ nó đang tung. Lúc chuẩn bị thì hiện HP đầy để xem trước. -->
<script lang="ts">
	import { Timer, TriangleAlert } from 'lucide-svelte';
	import { getNpcIconUrl } from '#lib/core/assets';
	import { type Battle, RAID_TIME } from '#lib/core/chess/battle';
	import { shieldOf } from '#lib/core/chess/fighter';
	import type { Move, Npc } from '#lib/core/chess/npc';
	import { GROGGY_TIME } from '#lib/core/chess/raid';
	import { num, t, tx } from '#lib/i18n';

	interface Props {
		npc: Npc;
		/** HP lúc đầu trận. */
		hp: number;
		/** Trận đang diễn; chưa đánh thì để trống. */
		battle: () => Battle | null;
		onOpen: () => void;
	}
	let { npc, hp, battle, onOpen }: Props = $props();

	interface View {
		readonly hp: number;
		readonly max: number;
		readonly ward: number;
		readonly atg: number;
		readonly groggy: number;
		readonly dazed: boolean;
		readonly enraged: boolean;
		readonly left: number;
		readonly move: Move | null;
		/** Đã đi được bao nhiêu phần tới lúc trúng đòn. */
		readonly wind: number;
	}
	let live = $state.raw<View | null>(null);
	const view = $derived<View>(live ?? { hp, max: hp, ward: 0, atg: 0, groggy: 0, dazed: false, enraged: false, left: RAID_TIME, move: null, wind: 0 });

	$effect(() => {
		const read = () => {
			const now = battle();
			const it = now?.raid;
			if (!now || !it?.raid) return void (live = null);
			const { raid } = it;
			const dazed = raid.groggyUntil > now.time;
			const { cast } = raid;
			live = {
				hp: Math.max(0, it.hp), max: it.maxHp, ward: shieldOf(it), atg: raid.atg, enraged: raid.enraged, dazed,
				groggy: dazed ? (raid.groggyUntil - now.time) / GROGGY_TIME : raid.groggy,
				left: Math.max(0, RAID_TIME - now.time),
				move: cast?.move ?? null, wind: cast ? Math.min(1, 1 - (cast.at - now.time) / cast.move.wind) : 0
			};
		};
		read();
		const timer = setInterval(read, 90);
		return () => clearInterval(timer);
	});
	const share = $derived(view.hp / view.max);
</script>

<div class="raid" style:--tint={npc.raid!.tint}>
	<button type="button" class="bar" onclick={onOpen} aria-label={t(`Xem tuyệt kỹ của ${tx(npc.name)}`, `${tx(npc.name)}のスキルを見る`)}>
		<img src={getNpcIconUrl(npc.id)} alt="" draggable="false" />
		<span class="top">
			<b>{tx(npc.name)}</b>
			{#if view.enraged && view.hp > 0}<i class="rage">{t('Nổi giận', '激怒')}</i>{/if}
			<span class="time" class:soon={view.left < 10}><Timer size={16} strokeWidth={2.6} />{Math.ceil(view.left)}{t(' giây', '秒')}</span>
		</span>
		<span class="hp" role="meter" aria-label="HP" aria-valuemin="0" aria-valuemax={Math.round(view.max)} aria-valuenow={Math.round(view.hp)}>
			<u style:width="{share * 100}%"></u>
			{#if view.ward > 0}<s style:width="{Math.min(1, view.ward / view.max) * 100}%"></s>{/if}
			<i class="half"></i>
			<em>{num(Math.ceil(view.hp))}{#if view.hp < view.max}<small>{Math.ceil(share * 100)}%</small>{/if}</em>
		</span>
		<span class="gauge groggy" class:dazed={view.dazed}><b>{view.dazed ? t('Đang choáng', 'グロッキー中') : t('Choáng', 'グロッキー')}</b><i><u style:width="{view.groggy * 100}%"></u></i></span>
		<span class="gauge atg" class:full={view.atg >= 1}><b>ATG</b><i><u style:width="{view.atg * 100}%"></u></i></span>
	</button>
	{#if view.move}
		<p class="cast" class:ult={view.move === npc.raid!.ult}><i style:width="{view.wind * 100}%"></i><TriangleAlert size={17} strokeWidth={2.6} /><b>{tx(view.move.name)}</b></p>
	{/if}
</div>

<style>
	.raid {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 540px;
		margin: 0 auto;
	}
	.bar {
		display: grid;
		grid-template: 'face top top' auto 'face hp hp' 17px 'face groggy atg' auto / 54px minmax(0, 1.35fr) minmax(0, 1fr);
		align-items: center;
		gap: 2px 10px;
		width: 100%;
		padding: 4px 14px 5px 5px;
		border-radius: 18px;
		background: linear-gradient(90deg, color-mix(in srgb, var(--tint) 34%, rgb(36 10 36 / 0.92)), rgb(28 10 38 / 0.9) 46%);
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tint) 60%, transparent), 0 8px 22px -10px rgb(10 2 24 / 0.9);
		text-align: left;
		cursor: pointer;
	}
	.bar:hover {
		filter: brightness(1.12);
	}
	.bar > img {
		grid-area: face;
		width: 54px;
		height: 54px;
		border-radius: 14px;
		background: color-mix(in srgb, var(--tint) 40%, #1a0a2c);
		object-fit: cover;
	}
	.top {
		grid-area: top;
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 16px;
		line-height: 1.25;
		white-space: nowrap;
	}
	.top b {
		overflow: hidden;
		font-weight: 900;
		text-overflow: ellipsis;
	}
	.rage {
		padding: 0 8px;
		border-radius: 99px;
		background: #ff4d5e;
		color: #fff;
		font-size: 14px;
		font-style: normal;
		font-weight: 800;
		line-height: 19px;
	}
	.time {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 4px;
		margin-left: auto;
		color: #ffe3f1;
		font-size: 15px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.soon {
		color: #ff9a8a;
	}
	.hp {
		grid-area: hp;
		position: relative;
		overflow: hidden;
		height: 100%;
		border-radius: 6px;
		background: rgb(10 3 20 / 0.8);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.22);
	}
	.hp :is(u, s) {
		position: absolute;
		inset: 0 auto 0 0;
		transition: width 160ms linear;
	}
	.hp u {
		background: linear-gradient(180deg, #ff9f6b, #f1403f 55%, #b81f3a);
	}
	.hp s {
		top: auto;
		height: 6px;
		background: #9fe6ff;
	}
	/* Vạch nửa máu: qua đó là nó nổi giận */
	.half {
		position: absolute;
		inset: 0 auto 0 50%;
		width: 2px;
		background: rgb(255 255 255 / 0.6);
	}
	.hp em {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 8px;
		font-size: 14px;
		font-style: normal;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		text-shadow: 0 0 3px #2a0414, 0 1px 2px #2a0414;
	}
	.hp small {
		font-size: 14px;
	}
	.gauge {
		display: flex;
		align-items: center;
		gap: 7px;
		min-width: 0;
		font-size: 14px;
		line-height: 1.3;
		white-space: nowrap;
	}
	.groggy {
		grid-area: groggy;
	}
	.atg {
		grid-area: atg;
	}
	.gauge b {
		font-weight: 700;
	}
	.gauge i {
		flex: 1;
		overflow: hidden;
		height: 7px;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.17);
	}
	.gauge u {
		display: block;
		height: 100%;
		border-radius: inherit;
		transition: width 160ms linear;
	}
	.groggy {
		color: #a6f0ff;
	}
	.groggy u {
		background: #5fdcff;
	}
	.dazed {
		color: #fff2a8;
	}
	.dazed u {
		background: #ffe14d;
	}
	.atg {
		color: #ffc59c;
	}
	.atg u {
		background: #ff9a4d;
	}
	.full u {
		background: #ff4d5e;
	}

	/* Tên tuyệt kỹ: nền đầy dần tới lúc trúng đòn */
	.cast {
		position: absolute;
		top: calc(100% + 6px);
		left: 50%;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		align-items: center;
		gap: 7px;
		width: max-content;
		max-width: 100%;
		padding: 3px 16px 4px 12px;
		border-radius: 99px;
		background: rgb(46 8 26 / 0.92);
		box-shadow: inset 0 0 0 1.5px #ff8a72;
		color: #ffe1d6;
		font-size: 15px;
		white-space: nowrap;
		translate: -50% 0;
	}
	.cast b {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cast i {
		position: absolute;
		inset: 0 auto 0 0;
		z-index: -1;
		background: rgb(255 82 72 / 0.5);
		transition: width 90ms linear;
	}
	.cast > :global(svg) {
		flex: none;
	}
	.ult {
		box-shadow: inset 0 0 0 2px #ffd45e, 0 0 20px -2px #ff5a4a;
		color: #fff3c4;
		font-size: 17px;
	}
	.bar:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}
	/* Màn rộng: thanh boss bên trái, lịch bên phải, chừa khoảng giữa cho boss lộ cả đầu */
	@media (min-width: 1100px) {
		.raid {
			flex: 0 1 calc(50% - 84px);
			margin: 0;
		}
		.cast {
			left: 0;
			translate: none;
		}
	}
	@media (min-width: 1100px) and (max-width: 1279px) {
		.bar {
			grid-template-columns: 40px minmax(0, 1.2fr) minmax(0, 1fr);
			gap: 2px 7px;
			padding-right: 9px;
		}
		.bar > img {
			width: 40px;
			height: 54px;
		}
		.top {
			gap: 5px;
			font-size: 15px;
		}
		.time > :global(svg) {
			display: none;
		}
		.gauge {
			gap: 4px;
		}
	}
	@media (max-width: 767px) {
		.raid {
			flex: 1 0 100%;
			max-width: none;
		}
		.bar {
			gap: 2px 8px;
			padding: 3px 10px 4px 4px;
			border-radius: 15px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.raid :is(u, s, .cast i) {
			transition: none;
		}
	}
</style>
