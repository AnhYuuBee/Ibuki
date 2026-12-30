<!-- Cửa hàng đặc biệt của Rút thẻ, Điểm thưởng và Chiêu mộ: chọn một món trong những món đang bày. -->
<script lang="ts">
	import { Eye } from 'lucide-svelte';
	import { PRIZE_NAME, type Prize } from '#lib/core/chess/campaign';
	import type { Holding, Offer } from '#lib/core/chess/game';
	import { t, tx } from '#lib/i18n';
	import ItemIcon from './ItemIcon.svelte';
	import ShopCard from './ShopCard.svelte';
	import TraitIcon from './TraitIcon.svelte';
	import { offerName, STEP_ICON } from './step-info';
	import { groupName, groupsOfUnit, type Units } from './unit-info';

	interface Props {
		offer: Offer;
		units: Units;
		/** Phòng trực còn chỗ cho món này. */
		fits: (prize: Prize) => boolean;
		holding: (id: number) => Holding | null;
		peek: number | null;
		onPick: (at: number) => void;
		onPeek: (id: number) => void;
		/** Cất bảng đi để xem sân; bấm nút lớn ở góc phải thì mở lại. */
		onHide: () => void;
	}
	let { offer, units, fits, holding, peek, onPick, onPeek, onHide }: Props = $props();

	const PRIZE = {
		gold: { icon: 'credit', write: (n: number) => `+${n}` },
		xp: { icon: 'report', write: (n: number) => `+${n} EXP` },
		rolls: { icon: 'ticket', write: (n: number) => t(`${n} vé`, `${n}枚`) },
		ap: { icon: 'ap', write: (n: number) => `+${n} AP` }
	} as const;
	const Icon = $derived(STEP_ICON[offer.kind]);
	const crowded = $derived(offer.options.some((it) => !fits(it)));
</script>

<section class="offer lg-pane {offer.kind}" class:three={offer.options.length === 3} aria-labelledby="chon-qua">
	<header>
		<span class="badge"><Icon size={24} strokeWidth={2.4} /></span>
		<div>
			<h2 id="chon-qua">{offerName(offer.kind)}</h2>
			<p>
				{offer.kind === 'recruit' ? t(`Chọn 1 trong ${offer.options.length} học sinh cùng Trường hoặc Khoa với đội`, `編成中の学園・学科に合う生徒${offer.options.length}人から1人`) : t(`Chọn 1 trong ${offer.options.length} món`, `${offer.options.length}つの中から1つ選択`)}
			</p>
		</div>
		<button type="button" class="hide lg-press" onclick={onHide}><Eye size={18} /> {t('Xem sân', '盤を見る')}</button>
	</header>
	<ul>
		{#each offer.options as prize, i (i)}
			<li style:--i={i}>
				{#if prize.kind === 'unit'}
					<div class="student">
						<ShopCard free unit={units.get(prize.id) ?? null} {units} ready={fits(prize)} short={false} holding={holding(prize.id)} peeking={peek === prize.id} onBuy={() => onPick(i)} onPeek={() => onPeek(prize.id)} />
					</div>
					<span class="kin">{#each groupsOfUnit(prize.id) as group (group.key)}<span title={groupName(group, units)}><TraitIcon rule={group} /></span>{/each}</span>
				{:else}
					<button type="button" class="item lg-press" onclick={() => onPick(i)}>
						<ItemIcon name={PRIZE[prize.kind].icon} size={82} />
						<strong>{PRIZE[prize.kind].write(prize.n)}</strong>
						<span>{tx(PRIZE_NAME[prize.kind])}</span>
					</button>
				{/if}
			</li>
		{/each}
	</ul>
	{#if crowded}<p class="full">{t('Phòng trực đã đầy. Cho bớt một em về trường thì mới nhận thêm học sinh được.', '当番の席がいっぱいです。生徒を1人学園に帰すと、新しい生徒を迎えられます。')}</p>{/if}
</section>

<style>
	.offer {
		--glow: #ffcf5a;
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 14px;
		width: min(100%, 860px);
		padding: 16px 20px 20px;
		border-radius: 28px;
	}
	.card {
		--glow: #b794ff;
	}
	.recruit {
		--glow: #6fd0ff;
	}
	.three {
		width: min(100%, 600px);
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.badge {
		display: grid;
		place-items: center;
		flex: none;
		width: 46px;
		height: 46px;
		border-radius: 15px;
		background: var(--glow);
		color: #22102f;
	}
	header div {
		flex: 1;
		min-width: 0;
	}
	h2 {
		font-size: 24px;
		font-weight: 900;
		line-height: 1.2;
	}
	header p {
		color: rgb(255 235 246 / 0.86);
		font-size: 15px;
		line-height: 1.35;
	}
	.hide {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 7px;
		height: 38px;
		padding: 0 15px 0 12px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.14);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.22);
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	ul {
		display: flex;
		justify-content: center;
		gap: 12px;
	}
	li {
		flex: 1 1 0;
		min-width: 0;
		max-width: 176px;
		animation: deal 460ms calc(var(--i) * 60ms) var(--lg-spring-smooth) both;
	}
	@keyframes deal {
		from {
			opacity: 0;
			transform: translateY(26px) scale(0.92);
		}
	}
	.student,
	.item {
		height: 196px;
	}
	.kin {
		display: none;
	}
	.item {
		position: relative;
		overflow: hidden;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto auto;
		place-items: center;
		width: 100%;
		border-radius: 18px;
		background: radial-gradient(90% 62% at 50% 36%, color-mix(in srgb, var(--glow) 42%, transparent), transparent), linear-gradient(180deg, rgb(74 48 118 / 0.95), rgb(32 16 60 / 0.95));
		box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--glow) 60%, #2a1748);
		text-align: center;
		cursor: pointer;
		transition: translate 320ms var(--lg-spring-smooth), box-shadow 200ms;
	}
	.item strong {
		font-size: 27px;
		font-weight: 900;
		line-height: 1.3;
	}
	.item span {
		align-self: stretch;
		display: grid;
		place-items: center;
		width: 100%;
		min-height: 34px;
		margin-top: 5px;
		padding: 3px 8px 4px;
		background: color-mix(in srgb, var(--glow) 26%, #180a2e);
		font-size: 15px;
		font-weight: 700;
		line-height: 1.2;
	}
	.item:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}
	@media (hover: hover) {
		.item:hover {
			translate: 0 -4px;
			box-shadow: inset 0 0 0 2.5px var(--glow), 0 12px 26px -10px var(--glow);
		}
	}
	.full {
		padding: 7px 14px;
		border-radius: 14px;
		background: rgb(255 212 94 / 0.16);
		color: #ffe6a3;
		font-size: 15px;
		line-height: 1.4;
		text-align: center;
	}
	@media (max-width: 767px) {
		.offer {
			gap: 10px;
			padding: 12px 12px 14px;
			border-radius: 24px;
		}
		header {
			gap: 9px;
		}
		.badge {
			width: 40px;
			height: 40px;
			border-radius: 13px;
		}
		h2 {
			font-size: 20px;
		}
		header p {
			font-size: 14px;
		}
		.hide {
			padding: 0 11px 0 9px;
			font-size: 14px;
		}
		ul {
			flex-wrap: wrap;
			gap: 9px 8px;
		}
		li {
			flex: 0 0 calc((100% - 16px) / 3);
		}
		.student,
		.item {
			height: 124px;
		}
		.item :global(img) {
			height: 54px !important;
		}
		.item strong {
			font-size: 20px;
		}
		.item span {
			min-height: 38px;
			margin-top: 2px;
			font-size: 14px;
		}
		/* Thẻ nhỏ không đủ chỗ ghi tên Trường - Khoa: để biểu tượng ở dưới */
		.kin {
			--hex: 24px;
			display: flex;
			justify-content: center;
			gap: 5px;
			margin-top: 5px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li {
			animation: none;
		}
		.item {
			transition: none;
		}
	}
</style>
