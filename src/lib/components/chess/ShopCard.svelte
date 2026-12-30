<!-- Một học sinh đang chờ tuyển: ảnh thẻ, trường, khoa, giá tuyển, dấu "đang dùng" và hiệu ứng báo sắp lên sao. -->
<script lang="ts">
	import { Check, Info } from 'lucide-svelte';
	import { getStudentCollectionUrl } from '#lib/core/assets';
	import type { Holding } from '#lib/core/chess/game';
	import { COST_COLOR } from '#lib/core/chess/rules';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { t, tx } from '#lib/i18n';
	import LineMap from './LineMap.svelte';
	import TraitIcon from './TraitIcon.svelte';
	import { entryOf, groupName, groupsOfUnit, LINE_NAME, type UnitInfo, type Units } from './unit-info';

	interface Props {
		/** Để trống là đã tuyển rồi. */
		unit: UnitInfo | null;
		units: Units;
		/** Mua được ngay: đủ Credit và còn chỗ. */
		ready: boolean;
		/** Thiếu Credit. */
		short: boolean;
		/** Sensei đang có gì ở em này. */
		holding: Holding | null;
		/** Được tặng, không tốn Credit. */
		free?: boolean;
		/** Đang mở bảng xem chiêu của em này. */
		peeking: boolean;
		onBuy: () => void;
		onPeek: () => void;
	}
	let { unit, units, ready, short, holding, free = false, peeking, onBuy, onPeek }: Props = $props();
	const entry = $derived(unit && entryOf(unit.student.id));
	const rise = $derived(holding?.rise ?? 0);
	const groups = $derived(unit ? groupsOfUnit(unit.student.id) : []);
	/** Đã gom được mấy bản trên số cần để lên sao kế tiếp; đủ 3 sao thì thôi. */
	const count = $derived(holding && holding.star < 3 ? `${holding.copies}/${holding.star === 1 ? 3 : 9}` : null);

	/** Vì sao em này được đánh dấu, đọc cho người dùng trình đọc màn hình. */
	const note = $derived(
		!holding ? '' : rise ? t(`, tuyển là lên ${rise} sao`, `、募集すると星${rise}`) : holding.fielded ? t(`, đang trong đội, ${holding.star} sao`, `、編成中、星${holding.star}`) : t(`, đang ở phòng trực, ${holding.star} sao`, `、当番中、星${holding.star}`)
	);
	/** Hạt sáng bay lên quanh thẻ sắp lên sao: vị trí ngang, độ trễ, cỡ. */
	const SPARKS = [[8, 0, 11], [88, 0.5, 13], [24, 1.1, 9], [72, 1.5, 10], [50, 0.8, 8], [94, 1.8, 9], [4, 1.4, 12], [62, 0.3, 9], [36, 1.9, 12]] as const;
</script>

{#snippet star()}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.8 3.1 6.5 7.1 1-5.2 4.9 1.3 7.1L12 17.8l-6.3 3.5L7 14.2 1.8 9.3l7.1-1z" /></svg>{/snippet}

{#if unit && entry}
	{@const s = unit.student}
	<div class="wrap" class:used={holding} class:benched={holding && !holding.fielded} class:rise class:three={rise === 3} class:off={!ready} class:dual={groups.length > 2} style:--cost={COST_COLOR[entry.cost]}>
		<button type="button" class="card lg-press" onclick={onBuy} aria-label={free ? t(`Chọn ${s.name}, giá ${entry.cost}${note}`, `${s.name}を選ぶ、募集費用${entry.cost}${note}`) : t(`Tuyển ${s.name}, ${entry.cost} Credit${note}`, `${s.name}を${entry.cost}クレジットで募集${note}`)}>
			{#if rise}<i class="aura"></i>{/if}
			<span class="frame">
				{#if rise}<i class="spin"></i>{/if}
				<span class="face">
					<img src={getStudentCollectionUrl(s.id)} alt="" draggable="false" />
					{#if rise}
						<i class="sweep"></i>
						{#each SPARKS.slice(0, rise === 3 ? 9 : 4) as [x, delay, size], i (i)}<i class="spark" style:left="{x}%" style:width="{size}px" style:animation-delay="{delay}s"></i>{/each}
					{/if}
					<span class="types"><TypeIcon kind="bullet" value={s.bulletType} size={20} /><TypeIcon kind="armor" value={s.armorType} size={20} />{#if entry.line}<i title={tx(LINE_NAME[entry.line])}><LineMap line={entry.line} small /></i>{/if}</span>
					<span class="traits">{#each groups as group (group.key)}<i><TraitIcon rule={group} /><span>{groupName(group, units)}</span></i>{/each}</span>
					<span class="foot"><b>{s.baseName}</b><em class:short>{entry.cost}</em></span>
				</span>
			</span>
			{#if rise}
				<span class="stars">{#each { length: rise }, i (i)}<i style:--i={i}>{@render star()}</i>{/each}</span>
				<span class="mark up">{t(`Lên ${rise} sao`, `星${rise}にUP`)}</span>
			{:else if holding}
				<span class="mark"><Check size={14} strokeWidth={3.5} /><span class="word">{holding.fielded ? t('Trong đội', '編成中') : t('Phòng trực', '当番中')}</span><b class="count">{count ?? '3★'}</b></span>
				<span class="have" class:two={holding.star === 2} class:max={holding.star === 3}>
					{#each { length: holding.star }, i (i)}{@render star()}{/each}{#if count}<b>{count}</b>{/if}
				</span>
			{/if}
		</button>
		<button type="button" class="peek" aria-pressed={peeking} aria-label={t(`Xem chiêu của ${s.name}`, `${s.name}のスキルを見る`)} title={t('Xem chiêu EX', 'EXスキルを見る')} onclick={onPeek}><Info size={18} /></button>
	</div>
{:else}
	<div class="sold"><Check size={20} strokeWidth={3} /><span>{t('Đã tuyển', '募集済み')}</span></div>
{/if}

<style>
	.wrap {
		--edge: color-mix(in srgb, var(--cost) 62%, #2a1748);
		container-type: inline-size;
		position: relative;
		height: 100%;
		transition: translate 320ms var(--lg-spring-smooth);
	}
	.card {
		position: relative;
		isolation: isolate;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 16px;
		color: #fff;
		text-align: left;
		cursor: pointer;
	}
	.card:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}
	.frame {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: inherit;
		background: var(--edge);
	}
	.face {
		position: absolute;
		inset: 2px;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		overflow: hidden;
		border-radius: 14px;
		background: #1c0d34;
	}
	/* Gương mặt nằm giữa ảnh thẻ: kéo ảnh lên để mặt hở ra trên các hàng Trường - Khoa */
	.face img {
		--lift: 19px;
		position: absolute;
		inset: calc(var(--lift) * -1) 0 auto;
		width: 100%;
		min-height: calc(100% - 29px + var(--lift));
		object-fit: cover;
		transition: scale 500ms var(--lg-spring-smooth), filter 200ms;
	}
	/* Ba hàng Trường - Khoa thì chiếm chỗ hơn */
	.dual img {
		--lift: 27px;
	}
	.face::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(80deg, rgb(20 8 38 / 0.84) 6%, rgb(20 8 38 / 0.4) 44%, transparent 72%);
		mask: linear-gradient(transparent 34%, #000 66%);
	}
	@media (hover: hover) {
		.wrap:hover {
			translate: 0 -3px;
		}
		.wrap:hover img {
			scale: 1.06;
		}
	}
	.off img {
		filter: grayscale(0.7) brightness(0.62);
	}
	.off.rise img {
		filter: brightness(0.8);
	}
	.types {
		position: absolute;
		top: 6px;
		right: 6px;
		display: grid;
		gap: 3px;
	}
	.traits {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1px;
		padding: 0 6px 4px 7px;
		font-size: 14px;
		font-weight: 700;
		line-height: 1.25;
		text-shadow: 0 0 4px #14082a, 0 1px 3px #14082a;
	}
	.traits i {
		--hex: 19px;
		display: flex;
		align-items: center;
		gap: 5px;
		font-style: normal;
	}
	.traits i span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Chân thẻ: tên trên nền tối nhuộm màu giá, giá nằm trên mảnh vát chéo cùng màu */
	.foot {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: stretch;
		height: 29px;
		background: linear-gradient(90deg, color-mix(in srgb, var(--cost) 20%, #180a2e), color-mix(in srgb, var(--cost) 46%, #180a2e));
	}
	.foot b {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		padding-left: 9px;
		font-size: 16px;
		line-height: 28px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.foot em {
		display: grid;
		place-items: center;
		min-width: 38px;
		padding-left: 7px;
		background: var(--cost);
		clip-path: polygon(11px 0, 100% 0, 100% 100%, 0 100%);
		color: #1a0914;
		font-size: 18px;
		font-style: normal;
		font-weight: 900;
	}
	.foot .short {
		background: #6d5a80;
		color: #ffd0d8;
	}

	/* Em đang được dùng: khung đổi sang xanh bạc hà, em còn ở phòng trực thì tím nhạt */
	.used {
		--edge: #74e6ae;
		--tag: #74e6ae;
	}
	.benched {
		--edge: #cdbcff;
		--tag: #cdbcff;
	}
	.used .frame {
		box-shadow: 0 0 14px -2px color-mix(in srgb, var(--tag) 60%, transparent);
	}
	.mark {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 0 10px 0 8px;
		border-radius: 16px 0 12px;
		background: var(--tag);
		color: #14082a;
		font-size: 14px;
		font-weight: 800;
		line-height: 24px;
		white-space: nowrap;
	}
	.count {
		display: none;
	}
	.have {
		position: absolute;
		top: 28px;
		left: 6px;
		display: flex;
		align-items: center;
		gap: 1px;
		padding: 0 7px 0 5px;
		border-radius: 99px;
		background: rgb(20 8 38 / 0.78);
		color: #e8d9e6;
		font-size: 14px;
		line-height: 21px;
	}
	.have b {
		margin-left: 3px;
		color: #fff;
	}
	.have svg {
		width: 13px;
		height: 13px;
		fill: currentColor;
	}
	.have.two {
		color: #8fd3ff;
	}
	.have.max {
		color: #ffd45e;
	}

	/* Tuyển là lên sao. 2 sao: bạc xanh, êm. 3 sao: vàng óng viền cầu vồng, nhiều hạt sáng và thẻ nhấp nhô */
	.rise {
		--glow: #7cc8ff;
		--tag: linear-gradient(90deg, #d9f1ff, #8fd3ff);
		--turn: conic-gradient(#3d7bff, #dff4ff 12%, #8fd3ff 25%, #3d7bff 50%, #dff4ff 62%, #8fd3ff 75%, #3d7bff);
	}
	.three {
		--glow: #ffcf4a;
		--tag: linear-gradient(90deg, #fff3b8, #ffc93d);
		--turn: conic-gradient(#ffd45e, #fffbe0 9%, #ff8dc7 25%, #b08bff 42%, #6fe3ff 58%, #8dffc1 74%, #fffbe0 90%, #ffd45e);
	}
	.rise .face {
		inset: 3.5px;
		border-radius: 12.5px;
	}
	.aura {
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: inherit;
		box-shadow: 0 0 18px 4px var(--glow);
		animation: breathe 1.1s ease-in-out infinite alternate;
	}
	.three .aura {
		box-shadow: 0 0 16px 4px var(--glow), 0 0 34px 6px rgb(255 141 199 / 0.6);
		animation-duration: 0.8s;
	}
	.spin {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 260px;
		height: 260px;
		margin: -130px;
		background: var(--turn);
		animation: turn 3.6s linear infinite;
	}
	.three .spin {
		animation-duration: 2.4s;
	}
	.three .card {
		animation: hop 1.6s ease-in-out infinite;
	}
	.sweep {
		position: absolute;
		inset: -10% auto -10% 0;
		z-index: 1;
		width: 46%;
		background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.62), transparent);
		mix-blend-mode: soft-light;
		transform: translateX(-160%) skewX(-18deg);
		animation: sweep 2.6s ease-in-out infinite;
	}
	.three .sweep {
		mix-blend-mode: overlay;
		animation-duration: 1.9s;
	}
	.spark {
		position: absolute;
		bottom: 26px;
		z-index: 1;
		aspect-ratio: 1;
		margin-left: -5px;
		background: #fff;
		clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%);
		opacity: 0;
		animation: float 2.2s ease-in infinite;
	}
	.three .spark:nth-child(odd) {
		background: #ffe48a;
	}
	.stars {
		position: absolute;
		top: -13px;
		right: 0;
		left: 0;
		display: flex;
		justify-content: center;
		pointer-events: none;
	}
	.stars i {
		width: 27px;
		margin: 0 -1px;
		animation: pop 620ms calc(120ms + var(--i) * 130ms) var(--lg-spring-bouncy) both, beat 1.6s calc(1s + var(--i) * 160ms) ease-in-out infinite;
	}
	/* Ngôi giữa của ba sao to và cao hơn, như một chiếc vương miện */
	.three .stars i:nth-child(2) {
		width: 33px;
		margin-top: -5px;
	}
	.stars svg {
		display: block;
		overflow: visible;
		fill: #a9ddff;
		stroke: #12305e;
		stroke-width: 2;
		stroke-linejoin: round;
		paint-order: stroke;
	}
	.three .stars svg {
		fill: #ffd84f;
		stroke: #6b2c00;
	}
	.mark.up {
		top: 17px;
		left: 0;
		padding: 0 11px 0 9px;
		border-radius: 0 99px 99px 0;
		box-shadow: 0 2px 8px rgb(20 8 38 / 0.5);
	}
	.rise .foot {
		background: linear-gradient(90deg, #17305c, #3f7fc4);
	}
	.three .foot {
		background: linear-gradient(90deg, #5a2a10, #c07a18);
	}
	.off .mark.up {
		opacity: 0.92;
	}

	@keyframes breathe {
		from {
			opacity: 0.35;
		}
	}
	@keyframes turn {
		to {
			transform: rotate(1turn);
		}
	}
	@keyframes hop {
		50% {
			transform: translateY(-3px);
		}
	}
	@keyframes sweep {
		55%,
		to {
			transform: translateX(330%) skewX(-18deg);
		}
	}
	@keyframes float {
		20% {
			opacity: 1;
		}
		to {
			opacity: 0;
			transform: translateY(-92px) rotate(90deg) scale(0.5);
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0) rotate(-70deg);
		}
	}
	@keyframes beat {
		50% {
			scale: 1.16;
		}
	}

	/* Nút xem chiêu: máy có chuột thì rê vào thẻ mới hiện, cho ảnh thoáng */
	.peek {
		position: absolute;
		top: 53px;
		right: 5px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: rgb(20 8 38 / 0.8);
		color: #ffe3f1;
		cursor: pointer;
		transition: opacity 160ms;
	}
	.peek:hover,
	.peek[aria-pressed='true'] {
		background: #2f9be8;
		color: #fff;
	}
	.peek:focus-visible {
		outline: 2px solid #fff;
	}
	@media (hover: hover) {
		.wrap:not(:hover, :focus-within) .peek:not([aria-pressed='true']) {
			opacity: 0;
		}
	}

	.sold {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 4px;
		height: 100%;
		border-radius: 16px;
		background: rgb(255 224 242 / 0.04);
		box-shadow: inset 0 0 0 1.5px rgb(255 224 242 / 0.1);
		color: rgb(255 224 242 / 0.42);
		font-size: 14px;
		font-weight: 600;
		text-align: center;
	}

	/* Thẻ hẹp trên màn hình vừa: nhường chỗ cho tên, biểu tượng đạn - giáp né dấu "đang dùng" */
	@media (min-width: 768px) {
		@container (max-width: 126px) {
			.foot b {
				padding-left: 7px;
				font-size: 15px;
			}
			.foot em {
				min-width: 33px;
				font-size: 17px;
			}
			.traits {
				padding: 0 4px 4px 5px;
			}
			.traits i {
				--hex: 17px;
				gap: 4px;
			}
			.used .types {
				top: 30px;
			}
			.used .peek {
				top: 78px;
			}
		}
	}
	@media (max-width: 767px) {
		.card,
		.sold {
			border-radius: 12px;
		}
		.face {
			border-radius: 10px;
		}
		.rise .face {
			inset: 3px;
			border-radius: 9px;
		}
		.face img {
			--lift: 5px !important;
			min-height: calc(100% - 21px + var(--lift));
		}
		.face::after,
		.traits,
		.types {
			display: none;
		}
		/* Ô chỉ rộng chừng 60 điểm ảnh: tên chiếm trọn hàng dưới, giá nằm trên góc ảnh */
		.foot {
			height: 21px;
		}
		.foot b {
			padding: 0 1px;
			font-size: 13px;
			letter-spacing: -0.03em;
			line-height: 20px;
			text-align: center;
		}
		.foot em {
			position: absolute;
			right: 0;
			bottom: 100%;
			min-width: 27px;
			height: 20px;
			padding-left: 6px;
			clip-path: polygon(8px 0, 100% 0, 100% 100%, 0 100%);
			font-size: 15px;
		}
		/* Dấu "đang dùng" thu lại còn số bản đã gom, màu khung nói phần còn lại */
		.word,
		.mark > :global(svg),
		.have {
			display: none;
		}
		.count {
			display: inline;
		}
		.mark {
			padding: 0 5px;
			border-radius: 12px 0 9px;
			line-height: 20px;
		}
		.stars {
			top: -9px;
		}
		.stars i {
			width: 18px;
		}
		.three .stars i:nth-child(2) {
			width: 22px;
			margin-top: -3px;
		}
		.mark.up {
			display: none;
		}
		.peek {
			top: auto;
			bottom: 24px;
			left: 3px;
			width: 24px;
			height: 24px;
		}
		.sold {
			font-size: 13px;
			line-height: 1.2;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wrap,
		.face img {
			transition: none;
		}
		.wrap :is(.aura, .spin, .card, .stars i) {
			animation: none;
		}
		.sweep,
		.spark {
			display: none;
		}
	}
</style>
