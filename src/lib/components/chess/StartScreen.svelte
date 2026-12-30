<!-- Màn mở đầu: vào ván ngay, hoặc mở bốn bảng phụ. Mọi lời chỉ dẫn nằm trong bảng Cách chơi. -->
<script lang="ts">
	import { BookOpen, ChevronRight, CircleQuestionMark, Coins, Palette } from 'lucide-svelte';
	import { getStudentIconUrl } from '#lib/core/assets';
	import { roundName } from '#lib/core/chess/economy';
	import { fielded, type Game } from '#lib/core/chess/game';
	import { COST_COLOR, ENTRY } from '#lib/core/chess/rules';
	import { num, t } from '#lib/i18n';
	import type { Units } from './unit-info';

	interface Props {
		units: Units;
		/** Ván đang chơi dở. */
		saved: Game | null;
		/** Đã tìm ván dở xong; chưa xong thì chưa vội mời "Bắt đầu". */
		ready: boolean;
		/** Trình duyệt không vẽ được 3D. */
		broken: boolean;
		onNew: () => void;
		onResume: () => void;
		onHelp: () => void;
		onYards: () => void;
		onLedger: () => void;
	}
	let { units, saved, ready, broken, onNew, onResume, onHelp, onYards, onLedger }: Props = $props();
	const me = $derived(saved?.players[0]);
</script>

<h2>{t('Cờ Kivotos', 'キヴォトスチェス')}</h2>
<p class="about">{t('Tuyển học sinh, gom Trường\u00a0-\u2060\u00a0Khoa và đấu với bảy hội trưởng.', '生徒を募集し、学園と学科をそろえて、7人の生徒会長に挑もう。')}</p>

<div class="play" class:ready>
	{#if broken}
		<p class="bad">{t('Trình duyệt này không mở được đồ họa 3D nên chưa chơi được.', 'このブラウザーでは3D表示ができないため遊べません。')}</p>
	{:else if saved && me}
		{@const team = fielded(me)}
		<button type="button" class="go resume lg-press" onclick={onResume}>
			<span class="hex">{roundName(saved.round)}</span>
			<span class="where">
				<b>{t('Chơi tiếp', '続きから')}</b>
				<small><span>{t(`Sensei cấp ${me.level}`, `先生Lv.${me.level}`)}</span><span>{num(me.hp)} AP</span><span>{num(me.gold)} {t('Credit', 'クレジット')}</span></small>
			</span>
			<ChevronRight size={28} strokeWidth={2.6} />
			{#if team.length}
				<span class="team">{#each team as it (it.uid)}<img src={getStudentIconUrl(it.id)} alt={units.get(it.id)?.student.baseName} style:--cost={COST_COLOR[ENTRY.get(it.id)!.cost]} />{/each}</span>
			{/if}
		</button>
		<button type="button" class="again lg-press" onclick={onNew}>{t('Ván mới', '新しく始める')}<small>{t('bỏ ván đang dở', '今のゲームは消えます')}</small></button>
	{:else}
		<button type="button" class="go first lg-press" onclick={onNew}>{t('Bắt đầu', 'はじめる')}</button>
	{/if}
</div>

<nav aria-label={t('Trước khi chơi', '遊ぶ前に')}>
	<button type="button" class="lg-press" onclick={onHelp}><CircleQuestionMark size={24} />{t('Cách chơi', '遊び方')}</button>
	<button type="button" class="lg-press" onclick={onYards}><Palette size={24} />{t('Sân đấu', 'ステージ')}</button>
	<a class="lg-press" href="/co/truong-khoa"><BookOpen size={24} />{t('Trường - Khoa', '学園と\u200b学科')}</a>
	<button type="button" class="lg-press" onclick={onLedger}><Coins size={24} />{t('Sổ chi tiêu', '家計簿')}</button>
</nav>

<style>
	h2 {
		font-size: clamp(38px, 6vw, 50px);
		font-weight: 900;
		letter-spacing: -0.03em;
		line-height: 1.1;
	}
	.about {
		margin-bottom: 6px;
		color: rgb(255 235 246 / 0.86);
		font-size: 16px;
		text-wrap: balance;
	}
	.play {
		display: grid;
		gap: 10px;
		width: 100%;
		min-height: 64px;
		opacity: 0;
		transition: opacity 260ms;
	}
	.play.ready {
		opacity: 1;
	}
	.play:not(.ready) {
		pointer-events: none;
	}
	.go {
		border-radius: 26px;
		background: linear-gradient(180deg, #ffa9d0, #f7749f);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.55), 0 14px 30px -14px rgb(247 116 159 / 0.9);
		color: #2a0a1c;
		cursor: pointer;
	}
	.first {
		height: 64px;
		font-size: 22px;
		font-weight: 900;
	}
	.resume {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 12px 14px;
		padding: 14px 16px;
		text-align: left;
	}
	.hex {
		display: grid;
		place-items: center;
		width: 58px;
		height: 62px;
		background: #2a0a1c;
		color: #ffd3e6;
		font-size: 19px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	.where {
		display: grid;
		min-width: 0;
	}
	.where b {
		font-size: 22px;
		font-weight: 900;
		line-height: 1.25;
	}
	.where small {
		display: flex;
		flex-wrap: wrap;
		gap: 0 12px;
		font-size: 15px;
		font-weight: 700;
		line-height: 1.35;
	}
	.team {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
		padding-top: 12px;
		border-top: 1px solid rgb(42 10 28 / 0.2);
	}
	.team img {
		width: 42px;
		height: 42px;
		border-radius: 12px;
		background: rgb(42 10 28 / 0.25);
		box-shadow: 0 0 0 2px var(--cost), 0 0 0 3px rgb(42 10 28 / 0.55);
	}
	.again {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0 9px;
		padding: 11px 16px;
		border-radius: 20px;
		background: rgb(255 224 242 / 0.12);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.24);
		font-size: 17px;
		font-weight: 800;
		cursor: pointer;
	}
	.again small {
		color: rgb(255 235 246 / 0.72);
		font-size: 14px;
		font-weight: 600;
	}
	.bad {
		align-self: center;
		color: #ffb0a0;
		font-size: 16px;
	}
	nav {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
		width: 100%;
		margin-top: 6px;
		padding-top: 14px;
		border-top: 1px solid rgb(255 224 242 / 0.16);
	}
	nav > * {
		display: grid;
		justify-items: center;
		gap: 5px;
		padding: 10px 4px;
		border-radius: 18px;
		font-size: 15px;
		font-weight: 700;
		line-height: 1.2;
		cursor: pointer;
		transition: background 200ms;
	}
	nav > :hover {
		background: rgb(255 224 242 / 0.12);
	}
	nav :global(svg) {
		color: #ffb3d6;
	}
	@media (max-width: 479px) {
		h2 {
			font-size: 33px;
		}
		.resume {
			padding: 12px;
		}
		.team {
			gap: 6px;
		}
		.team img {
			width: 37px;
			height: 37px;
		}
		nav {
			grid-template-columns: repeat(2, 1fr);
		}
		nav > * {
			grid-template-columns: auto 1fr;
			align-items: center;
			justify-items: start;
			gap: 8px;
			padding: 11px 10px;
			background: rgb(255 224 242 / 0.08);
			letter-spacing: -0.01em;
			white-space: nowrap;
		}
	}
	/* Máy nhỏ và thấp: bốn nút về một hàng để khỏi phải cuộn */
	@media (max-width: 479px) and (max-height: 720px) {
		.about {
			margin-bottom: 0;
			font-size: 15px;
		}
		nav {
			grid-template-columns: repeat(4, 1fr);
			gap: 4px;
			margin-top: 0;
			padding-top: 8px;
		}
		nav > * {
			grid-template-columns: minmax(0, 1fr);
			align-items: start;
			align-content: start;
			justify-items: center;
			gap: 4px;
			padding: 6px 1px;
			background: none;
			font-size: 14px;
			text-align: center;
			white-space: normal;
			word-break: keep-all;
		}
	}
</style>
