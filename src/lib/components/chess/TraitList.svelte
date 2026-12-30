<!--
	Trường - Khoa đang có trên bàn, trình bày theo lối các cờ tự động quen thuộc: nhóm đã kích hoạt có huy hiệu kim loại,
	số em và các mốc; nhóm chưa đủ người thì nhỏ và mờ, ghi còn thiếu mấy em. Rê chuột hoặc bấm vào thì hiện bảng giải thích.
	Màn hẹp thu lại thành một hàng cuộn ngang.
-->
<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getStudentIconUrl } from '#lib/core/assets';
	import { COST_COLOR, ENTRY, type GroupCount } from '#lib/core/chess/rules';
	import { t, tx } from '#lib/i18n';
	import StepTable from './StepTable.svelte';
	import TraitIcon from './TraitIcon.svelte';
	import { groupName, groupTitle, type Units } from './unit-info';

	interface Props {
		traits: readonly GroupCount[];
		units: Units;
		/** Học sinh có mặt trong ván; những em đang ở trên bàn; những em đang có, kể cả ở hàng chờ. */
		roster: readonly number[];
		placed: ReadonlySet<number>;
		owned: ReadonlySet<number>;
		/** Tiến độ của những nhóm thay đổi qua các vòng: nợ của Abydos, món trong ngày, Hội Trưởng… */
		progress: (key: string, full?: boolean) => string | null;
		/** Lúc giao chiến: chỉ còn huy hiệu và số em của các nhóm đã kích hoạt, nhường chỗ cho bảng sát thương. */
		compact?: boolean;
	}
	let { traits, units, roster, placed, owned, progress, compact = false }: Props = $props();

	/** Màu của huy hiệu qua từng mốc, để mốc cuối của nhóm nào cũng là màu quý nhất nhóm đó có. */
	const METALS: Readonly<Record<number, readonly string[]>> = {
		2: ['bronze', 'gold'],
		3: ['bronze', 'silver', 'gold'],
		4: ['bronze', 'silver', 'gold', 'prism'],
		5: ['bronze', 'silver', 'gold', 'mint', 'prism']
	};
	const metal = ({ group, tier }: GroupCount) => (tier ? METALS[group.steps.length][tier - 1] : '');

	/** Cả cột chỉ hiện chừng này nhóm, còn lại nằm sau nút "nhóm khác"; nhóm đã kích hoạt thì luôn hiện. */
	const ROOM = 8;
	let all = $state(false);
	const active = $derived(traits.filter((it) => it.tier));
	const waiting = $derived(traits.filter((it) => !it.tier).sort((a, b) => a.group.steps[0] - a.count - (b.group.steps[0] - b.count)));
	const room = $derived(Math.max(2, ROOM - active.length));
	/** Chỉ thừa một nhóm thì hiện luôn, nút bấm cũng tốn chỗ bằng chừng ấy. */
	const extra = $derived(waiting.length > room + 1 ? waiting.length - room : 0);

	/* ---------- Bảng giải thích ---------- */
	let hovered = $state<string | null>(null);
	let pinned = $state<string | null>(null);
	let list = $state<HTMLElement>();
	let tip = $state<HTMLElement>();
	const shown = $derived(traits.find((it) => it.group.key === (hovered ?? pinned)));
	const members = $derived(shown ? roster.map((id) => ENTRY.get(id)!).filter((it) => it.groups.includes(shown.group.key)).sort((a, b) => a.cost - b.cost) : []);

	const GAP = 10;
	const between = (low: number, n: number, high: number) => Math.max(low, Math.min(n, high));
	/** Bảng nằm bên phải cả cột, ngang với dòng đang xem; màn hẹp thì nằm ngay dưới hàng nhóm. */
	$effect(() => {
		const row = shown && list?.querySelector(`[data-key="${shown.group.key}"]`);
		if (!list || !row || !tip) return;
		if (!tip.matches(':popover-open')) tip.showPopover();
		const box = row.getBoundingClientRect();
		const edge = list.getBoundingClientRect().right + GAP;
		const beside = edge + tip.offsetWidth < innerWidth;
		const left = beside ? edge : between(GAP, box.left, innerWidth - tip.offsetWidth - GAP);
		const top = beside ? box.top - GAP : box.bottom + GAP;
		tip.style.left = `${left}px`;
		tip.style.top = `${between(GAP, top, innerHeight - tip.offsetHeight - GAP)}px`;
	});
	const dismiss = (event: PointerEvent) => {
		const at = event.target as Node;
		if (pinned && !list?.contains(at) && !tip?.contains(at)) pinned = null;
	};
</script>

<svelte:window onpointerdown={dismiss} onkeydown={(event) => event.key === 'Escape' && (pinned = hovered = null)} onresize={() => (pinned = hovered = null)} />

{#snippet row(it: GroupCount, spare = false)}
	{@const { group, count, tier } = it}
	{@const note = tier ? progress(group.key) : null}
	<li class={metal(it)} class:on={tier > 0} class:spare data-key={group.key}>
		<button
			type="button"
			aria-expanded={shown === it}
			onclick={() => (pinned = pinned === group.key ? null : group.key)}
			onpointerenter={(event) => event.pointerType === 'mouse' && (hovered = group.key)}
			onpointerleave={() => (hovered = null)}
		>
			{#key tier}<span class="emblem"><TraitIcon rule={group} on={tier > 0} /></span>{/key}
			{#if tier}
				<b class="count">{count}</b>
				<span class="text">
					<b>{groupName(group, units)}</b>
					<small>{#each group.steps as step, i (step)}{#if i}<u aria-hidden="true">›</u>{/if}<i class:now={tier === i + 1}>{step}</i>{/each}</small>
					{#if note}<em>{note}</em>{/if}
				</span>
			{:else}
				<span class="text">{groupName(group, units)}</span>
				<b class="need">{count}<u>/{group.steps[0]}</u></b>
			{/if}
		</button>
	</li>
{/snippet}

<ul class="traits" class:compact bind:this={list} aria-label={t('Trường - Khoa trên bàn', '配置中の学園と学科')}>
	{#each active as it (it.group.key)}{@render row(it)}{/each}
	{#each waiting as it, i (it.group.key)}{@render row(it, extra > 0 && !all && i >= room)}{/each}
	{#if extra}
		<li class="rest"><button type="button" aria-expanded={all} onclick={() => (all = !all)}>{all ? t('Thu gọn', '閉じる') : t(`+${extra} nhóm khác`, `ほか${extra}件`)}</button></li>
	{/if}
	{#if !traits.length}
		<li class="none">{t('Đưa học sinh lên bàn để kích hoạt Trường - Khoa.', '生徒を配置すると学園・学科の効果が発動します。')}</li>
	{/if}
</ul>

{#if shown}
	{@const { group, tier } = shown}
	{@const note = tier ? progress(group.key, true) : null}
	<div class="tip {metal(shown)}" class:pinned popover="manual" bind:this={tip}>
		<header>
			<span class="emblem"><TraitIcon rule={group} on={tier > 0} /></span>
			<div>
				<h3>{groupTitle(group, units)}</h3>
				<p>{tier ? t(`Đang đạt mốc ${group.steps[tier - 1]}`, `${group.steps[tier - 1]}人の効果が発動中`) : t(`Thêm ${group.steps[0] - shown.count} em nữa để kích hoạt`, `あと${group.steps[0] - shown.count}人で発動`)}</p>
			</div>
		</header>
		<p>{tx(group.how)}</p>
		{#if note}<p class="note">{note}</p>{/if}
		<StepTable {group} {tier} />
		<ul class="members">
			{#each members as { id, cost } (id)}
				<li class:have={owned.has(id)} style:--cost={COST_COLOR[cost]}>
					<span class="face"><img src={getStudentIconUrl(id)} alt="" />{#if placed.has(id)}<i><Check size={13} strokeWidth={4} /></i>{/if}</span>
					<span class="name">{units.get(id)?.student.baseName}</span>
				</li>
			{/each}
		</ul>
	</div>
{/if}

<style>
	.bronze {
		--tier: #f0b184;
		--metal: linear-gradient(155deg, #ffd2ae, #c67f4d 48%, #8d4d29);
	}
	.silver {
		--tier: #dbe6fa;
		--metal: linear-gradient(155deg, #ffffff, #b3c1da 48%, #7787a6);
	}
	.gold {
		--tier: #ffd75e;
		--metal: linear-gradient(155deg, #fff3b4, #f4bf3c 48%, #c07f17);
	}
	.mint {
		--tier: #86efcf;
		--metal: linear-gradient(155deg, #e2fff5, #6fdcba 48%, #2c9a82);
	}
	.prism {
		--tier: #e3c8ff;
		--metal: linear-gradient(140deg, #ffd0ea, #cdb4ff 32%, #9fe0ff 62%, #fff1a8);
	}

	.traits {
		display: grid;
		gap: 4px;
		align-content: start;
		padding: 2px 0 2px 2px;
	}
	button {
		display: flex;
		align-items: center;
		width: 100%;
		text-align: left;
		cursor: pointer;
	}
	/* Viền sẫm quanh huy hiệu để nổi trên mọi sân đấu */
	.emblem {
		position: relative;
		display: grid;
		flex: none;
		filter: drop-shadow(0 2px 4px rgb(10 4 26 / 0.5));
	}
	.emblem::before {
		position: absolute;
		inset: -3px;
		background: #160c2e;
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
		content: '';
	}
	.emblem > :global(*) {
		position: relative;
	}

	/* Nhóm đã kích hoạt */
	.on {
		--hex: 42px;
	}
	.on button {
		position: relative;
		min-height: 50px;
		padding: 0 6px 0 1px;
	}
	/* Nền bắt đầu từ giữa huy hiệu, để huy hiệu nhô ra ngoài */
	.on button::before {
		position: absolute;
		inset: 2px 0 2px 21px;
		z-index: -1;
		border-radius: 10px 14px 14px 10px;
		background: linear-gradient(90deg, color-mix(in srgb, var(--tier) 30%, #160c2e), rgb(22 12 46 / 0.93) 45%, rgb(22 12 46 / 0.8));
		content: '';
	}
	li {
		position: relative;
		z-index: 0;
	}
	.on .emblem {
		animation: earn 460ms cubic-bezier(0.2, 1.3, 0.4, 1);
	}
	@keyframes earn {
		from {
			filter: brightness(2.2);
			transform: scale(0.72);
		}
	}
	.count {
		display: grid;
		place-items: center;
		flex: none;
		width: 30px;
		height: 32px;
		margin: 0 9px 0 4px;
		border-radius: 8px;
		background: rgb(6 2 18 / 0.62);
		color: #fff;
		font-size: 20px;
		font-weight: 800;
		line-height: 1;
	}
	.text {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		line-height: 1.25;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.on .text {
		display: grid;
		padding: 5px 0;
		color: #fff;
	}
	.text b {
		overflow: hidden;
		font-size: 15px;
		font-weight: 800;
		text-overflow: ellipsis;
	}
	u {
		text-decoration: none;
	}
	small {
		display: flex;
		align-items: baseline;
		gap: 5px;
		color: rgb(255 235 246 / 0.6);
		font-size: 14px;
		font-weight: 700;
	}
	small u {
		opacity: 0.7;
	}
	small i {
		font-style: normal;
	}
	small .now {
		color: var(--tier);
		font-size: 16px;
		font-weight: 900;
	}
	.text em {
		overflow: hidden;
		color: #ffe6a3;
		font-size: 14px;
		font-style: normal;
		font-weight: 600;
		text-overflow: ellipsis;
	}

	/* Nhóm chưa đủ người: nhỏ hơn, thụt vào cho thẳng tâm với huy hiệu ở trên */
	li:not(.on, .none, .rest) {
		--hex: 28px;
		--plate: #35284f;
	}
	li:not(.on, .none, .rest) button {
		position: relative;
		gap: 9px;
		min-height: 34px;
		padding: 0 12px 0 8px;
		color: rgb(255 238 248 / 0.84);
		font-size: 14px;
		font-weight: 600;
	}
	li:not(.on, .none, .rest) button::before {
		position: absolute;
		inset: 2px 0 2px 21px;
		z-index: -1;
		border-radius: 4px 12px 12px 4px;
		background: rgb(22 12 46 / 0.72);
		content: '';
	}
	.need {
		color: #fff;
		font-size: 15px;
		font-weight: 800;
	}
	.need u {
		color: rgb(255 235 246 / 0.66);
		font-weight: 600;
	}
	.spare {
		display: none;
	}
	.rest button {
		justify-content: center;
		width: auto;
		margin-left: 21px;
		padding: 4px 12px;
		border-radius: 12px;
		background: rgb(22 12 46 / 0.72);
		color: #ffd0e6;
		font-size: 14px;
		font-weight: 700;
	}
	.none {
		padding: 10px 12px;
		border-radius: 14px;
		background: rgb(22 12 46 / 0.8);
		color: rgb(255 238 248 / 0.88);
		font-size: 14px;
	}
	button:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 1px;
		border-radius: 12px;
	}
	@media (hover: hover) {
		li:not(.none, .rest) button:hover::before {
			box-shadow: inset 0 0 0 1.5px rgb(255 224 242 / 0.5);
		}
		.rest button:hover {
			background: rgb(60 34 92 / 0.9);
		}
	}

	@media (min-width: 1100px) {
		.compact {
			display: flex;
			flex-wrap: wrap;
			gap: 5px 6px;
		}
		.compact li:not(.on),
		.compact .text {
			display: none;
		}
		.compact .on {
			--hex: 32px;
		}
		.compact .on button {
			min-height: 40px;
			padding-right: 2px;
		}
		.compact .on button::before {
			inset: 2px 0 2px 16px;
		}
		.compact .count {
			width: 25px;
			height: 28px;
			margin: 0 1px 0 4px;
			background: none;
			font-size: 18px;
		}
	}

	/* Bảng giải thích, nằm trên mọi lớp khác của trang */
	.tip {
		--hex: 46px;
		--plate: #35284f;
		position: fixed;
		inset: auto;
		width: min(424px, calc(100vw - 20px));
		max-height: calc(100dvh - 20px);
		margin: 0;
		padding: 15px 17px 16px;
		overflow-y: auto;
		border: 1px solid rgb(255 224 242 / 0.2);
		border-radius: 20px;
		background: rgb(24 13 50 / 0.96);
		box-shadow: 0 18px 50px rgb(8 2 24 / 0.55);
		color: #fff3f9;
		font-size: 15px;
		line-height: 1.5;
		pointer-events: none;
		scrollbar-width: thin;
		animation: show 140ms ease-out;
	}
	.tip:popover-open {
		display: grid;
		gap: 10px;
	}
	.tip.pinned {
		pointer-events: auto;
	}
	@keyframes show {
		from {
			opacity: 0;
			transform: translateX(-6px);
		}
	}
	header {
		display: flex;
		align-items: center;
		gap: 13px;
		padding-left: 3px;
	}
	h3 {
		font-size: 19px;
		font-weight: 800;
		line-height: 1.25;
	}
	header p {
		color: var(--tier, rgb(255 235 246 / 0.76));
		font-size: 14px;
		font-weight: 700;
		line-height: 1.35;
	}
	.note {
		color: #ffe6a3;
		font-weight: 700;
	}
	.members {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
		gap: 8px 4px;
		padding-top: 11px;
		border-top: 1px solid rgb(255 224 242 / 0.16);
	}
	.members li {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 4px;
		min-width: 0;
		color: rgb(255 235 246 / 0.66);
		font-size: 14px;
		line-height: 1.2;
	}
	.face {
		position: relative;
	}
	.face img {
		width: 42px;
		height: 42px;
		border-radius: 12px;
		box-shadow: 0 0 0 2px var(--cost);
		object-fit: cover;
	}
	/* Em chưa có thì mờ đi, em đang ở trên bàn có dấu tích */
	.members li:not(.have) .face {
		filter: grayscale(0.75) brightness(0.62);
	}
	.members .have {
		color: #fff;
		font-weight: 700;
	}
	.face i {
		position: absolute;
		right: -6px;
		bottom: -4px;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #7ef0a8;
		box-shadow: 0 0 0 2px #180d32;
		color: #0b3420;
	}
	.name {
		max-width: 100%;
		overflow-wrap: anywhere;
		text-align: center;
	}

	@media (max-width: 1099px) {
		.traits {
			display: flex;
			gap: 5px;
			align-items: center;
			padding: 3px;
			overflow-x: auto;
			scrollbar-width: none;
		}
		li {
			flex: none;
		}
		.on {
			--hex: 30px;
		}
		.on button {
			min-height: 38px;
		}
		.on button::before,
		li:not(.on, .none, .rest) button::before {
			inset: 1px 0 1px 15px;
		}
		.count {
			width: 24px;
			height: 26px;
			margin: 0 6px 0 3px;
			font-size: 17px;
		}
		.on .text {
			padding: 0;
		}
		small,
		.text em,
		li:not(.on) .text,
		.rest {
			display: none;
		}
		.spare {
			display: block;
		}
		li:not(.on, .none, .rest) {
			--hex: 24px;
		}
		li:not(.on, .none, .rest) button {
			gap: 7px;
			padding: 0 9px 0 3px;
		}
		.none {
			padding: 7px 12px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.on .emblem,
		.tip {
			animation: none;
		}
	}
</style>
