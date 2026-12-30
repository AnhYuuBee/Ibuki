<!--
	Bảng thông tin của học sinh đang chọn: ảnh lớn kèm Trường - Khoa, tuyến hợp nhất, HP và năng lượng, chỉ số, chiêu EX, nút cho về trường.
	Hiệu quả của Trường - Khoa và của từng dạng biến hình chỉ hiện khi rê chuột hoặc bấm vào tên, để cả bảng xem hết trong một lần nhìn.
-->
<script lang="ts">
	import { Crown, Heart, School } from 'lucide-svelte';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { getSkillIconUrl, getStudentCollectionUrl, getStudentIconUrl } from '#lib/core/assets';
	import { ARMOR_META, BULLET_META } from '#lib/core/combat-meta';
	import { energyOf, wingRhythm } from '#lib/core/chess/battle';
	import type { Spot } from '#lib/core/chess/grid';
	import { SHIFTERS } from '#lib/core/chess/groups';
	import { baseStats, COST_COLOR, sellPrice, skillText, type Star } from '#lib/core/chess/rules';
	import { num, t, tx } from '#lib/i18n';
	import CardHead from './CardHead.svelte';
	import GaugeBar from './GaugeBar.svelte';
	import ItemIcon from './ItemIcon.svelte';
	import LineMap from './LineMap.svelte';
	import StatGrid from './StatGrid.svelte';
	import TraitIcon from './TraitIcon.svelte';
	import { entryOf, groupName, groupsOfUnit, groupTitle, LINE_COLOR, LINE_NAME, LINE_NOTE, type Gauge, type UnitInfo, type Units } from './unit-info';

	interface Props {
		unit: UnitInfo;
		units: Units;
		star: Star;
		/** Thường ngày: số trái tim đã gom. */
		hearts: number;
		mine: boolean;
		sellable: boolean;
		/** Ô đang đứng trên nửa bàn của mình. */
		at?: Spot | null;
		/** HP và năng lượng ngay lúc này, khi đang giao chiến. */
		live?: Gauge | null;
		/** Red Winter: đang làm Hội Trưởng; `onCrown` chỉ có khi em này được phong. */
		chief?: boolean;
		onCrown?: () => void;
		onSell: () => void;
		onClose: () => void;
	}
	let { unit, units, star, hearts, mine, sellable, at = null, live = null, chief = false, onCrown, onSell, onClose }: Props = $props();

	const entry = $derived(entryOf(unit.student.id));
	const { bulletType, armorType } = $derived(unit.student);
	const stats = $derived(baseStats(entry, star));
	const energy = $derived(energyOf(entry));
	/** Special không đứng trên bàn nên chỉ có nhịp tung EX, không có máu, sức bắn hay tầm. */
	const rhythm = $derived(entry.squad === 'special' ? wingRhythm(entry, star) : null);
	const shifter = $derived(SHIFTERS.find((it) => it.id === unit.student.id));
	const groups = $derived(groupsOfUnit(unit.student.id));

	/** Lời giải thích của từng nhóm và từng dạng biến hình, theo khóa của nút. */
	const tips = $derived(
		new Map([
			...groups.map((it) => [it.key, { title: groupTitle(it, units), text: tx(it.how) }] as const),
			...(shifter?.forms ?? []).map((it) => [String(it.id), { title: tx(it.label), text: tx(it.text) }] as const)
		])
	);
	/** Đang xem lời giải thích nào: rê chuột thì xem tạm, bấm thì giữ lại. */
	let hovered = $state<string | null>(null);
	let pinned = $state<string | null>(null);
	const shown = $derived(hovered ?? pinned);
	const explain = (key: string) => ({
		type: 'button' as const,
		'data-tip': key,
		'aria-expanded': shown === key,
		onpointerenter: (event: PointerEvent) => event.pointerType === 'mouse' && (hovered = key),
		onpointerleave: () => (hovered = null),
		onclick: () => (pinned = pinned === key ? null : key)
	});
	const release = (event: PointerEvent) => {
		if (pinned && !(event.target as Element).closest('[data-tip]')) pinned = null;
	};
</script>

{#snippet mana()}<GaugeBar kind="mana" label={t('Năng lượng', 'エネルギー')} full={live?.maxMana ?? energy.full} now={live?.mana ?? energy.opening} />{/snippet}

<svelte:window onpointerdown={release} />

<section class="unit lg-pane" style:--cost={COST_COLOR[entry.cost]} aria-label={unit.student.name}>
	<CardHead art={getStudentCollectionUrl(unit.student.id)} tint={COST_COLOR[entry.cost]} {onClose}>
		<ul class="groups">
			{#each groups as group (group.key)}<li><button {...explain(group.key)}><TraitIcon rule={group} />{groupName(group, units)}</button></li>{/each}
		</ul>
		<h2>
			{unit.student.baseName}
			<span class="stars" role="img" aria-label={t(`${star} sao`, `星${star}`)}>{'★'.repeat(star)}</span>
			{#if hearts}<span class="hearts" aria-label={t(`${hearts} trái tim`, `ハート${hearts}個`)}><Heart size={14} fill="currentColor" />{hearts}</span>{/if}
		</h2>
		<p class="types">
			<TypeIcon kind="bullet" value={bulletType} size={20} />{tx(BULLET_META[bulletType].label)}
			<TypeIcon kind="armor" value={armorType} size={20} />{tx(ARMOR_META[armorType].label)}
		</p>
		<span class="price" role="img" aria-label={t(`Giá ${entry.cost} Credit`, `募集費用${entry.cost}クレジット`)}>{entry.cost}<ItemIcon name="credit" size={24} /></span>
	</CardHead>

	<div class="vitals">
		{#if shown && tips.has(shown)}
			{@const { title, text } = tips.get(shown)!}
			<p class="tip" role="status"><b>{title}</b>{text}</p>
		{/if}
		{#if entry.line}
			<div class="line" style:--line={LINE_COLOR[entry.line]}>
				<LineMap line={entry.line} {at} />
				<b>{tx(LINE_NAME[entry.line])}</b>
			</div>
			<div class="bars">
				<GaugeBar kind="hp" label="HP" full={live?.maxHp ?? stats.hp} now={live?.hp} />
				{@render mana()}
				<span class="note">{tx(LINE_NOTE[entry.line])}</span>
			</div>
		{:else if rhythm}
			<div class="line wing"><b>Special</b><span>{t('Ngoài bàn', '盤の外')}</span></div>
			<div class="bars">
				{@render mana()}
				<span class="note">{t(`EX lần đầu sau ${num(Math.round(rhythm.first))} giây, rồi cứ ${num(Math.round(rhythm.every))} giây một lần. Không trúng đòn.`, `最初のEXは${num(Math.round(rhythm.first))}秒後、以降は${num(Math.round(rhythm.every))}秒ごと。攻撃を受けない。`)}</span>
			</div>
		{/if}
	</div>

	{#if !rhythm}<StatGrid {stats} />{/if}

	<div class="skill">
		{#if unit.exIcon}<img src={getSkillIconUrl(unit.exIcon)} alt="" style:background={BULLET_META[bulletType].solid} />{/if}
		<h3>{unit.ex} <span class="ex-cost">{entry.ex.cost} Cost</span></h3>
		<p>{tx(skillText(entry, star, num))}</p>
	</div>

	{#if shifter}
		<ul class="forms">
			{#each shifter.forms as form (form.id)}<li><button {...explain(String(form.id))}><img src={getStudentIconUrl(form.id)} alt="" />{tx(form.label)}</button></li>{/each}
		</ul>
	{/if}

	{#if mine}
		<div class="acts" class:pair={chief || onCrown}>
			{#if chief}
				<p><Crown size={17} /> {t('Hội Trưởng', '現在の会長')}</p>
			{:else if onCrown}
				<button type="button" class="crown lg-press" onclick={onCrown}><Crown size={17} /> {t('Phong Hội Trưởng', '会長に任命')}</button>
			{/if}
			<button type="button" class="lg-press" disabled={!sellable} onclick={onSell}>{#if chief || onCrown}{t('Về trường', '帰す')}{:else}<School size={17} /> {t('Cho về trường', '学園に帰す')}{/if} <span class="back">+{sellPrice(entry.cost, star)} <ItemIcon name="credit" size={28} /></span></button>
		</div>
	{/if}
</section>

<style>
	.unit {
		--pad: 12px;
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 10px;
		padding: 0 var(--pad) var(--pad);
		border-radius: 22px;
		color: #fff3f9;
		font-size: 14px;
		line-height: 1.45;
	}
	button:focus-visible {
		outline: 2px solid #ffa9cf;
	}

	/* ---------- Trên ảnh ---------- */
	.groups {
		--hex: 24px;
		--plate: rgb(20 8 38 / 0.62);
		display: grid;
		justify-items: start;
		gap: 2px;
		margin-bottom: auto;
	}
	.groups button {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 1px 9px 1px 2px;
		border-radius: 99px;
		font-size: 15px;
		font-weight: 700;
		line-height: 1.3;
		text-shadow: inherit;
		cursor: help;
		transition: background 160ms;
	}
	.groups button:hover,
	.groups button[aria-expanded='true'] {
		background: rgb(20 8 38 / 0.72);
	}
	h2 {
		display: flex;
		align-items: baseline;
		gap: 7px;
		margin-top: 5px;
		font-size: 21px;
		font-weight: 900;
		line-height: 1.25;
	}
	.stars {
		color: #ffd45e;
		font-size: 17px;
		letter-spacing: -1px;
	}
	.hearts {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: #ff9fb6;
		font-size: 15px;
	}
	.types {
		display: flex;
		align-items: center;
		gap: 5px;
		font-weight: 600;
	}
	.types > :global(:nth-child(2)) {
		margin-left: 5px;
	}
	/* Giá tuyển nằm trên mảnh vát chéo, giống thẻ trong cửa hàng */
	.price {
		position: absolute;
		right: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		gap: 3px;
		height: 30px;
		padding: 0 9px 0 19px;
		background: var(--cost);
		clip-path: polygon(12px 0, 100% 0, 100% 100%, 0 100%);
		color: #1a0914;
		font-size: 18px;
		font-weight: 900;
		text-shadow: none;
	}
	/* Lời giải thích phủ lên phần dưới ảnh, không đẩy bảng dài ra */
	.tip {
		position: absolute;
		z-index: 2;
		inset: -5px -4px auto;
		padding: 11px 13px;
		border-radius: 14px;
		background: #1f1038;
		box-shadow: 0 0 0 1px rgb(255 196 224 / 0.4), 0 12px 30px rgb(10 2 24 / 0.7);
	}
	.tip b {
		display: block;
		color: #ffc4e0;
		font-size: 15px;
	}

	/* ---------- Tuyến, HP, năng lượng ---------- */
	.vitals {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 104px minmax(0, 1fr);
		gap: 10px;
	}
	.line {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 3px;
		padding: 7px 10px 4px;
		border-radius: 12px;
		background: rgb(255 224 242 / 0.08);
		line-height: 1.3;
	}
	.line b {
		color: var(--line);
		font-size: 15px;
		font-weight: 800;
	}
	.wing b {
		padding: 1px 11px;
		border-radius: 99px;
		background: #2f86d6;
		color: #fff;
	}
	.bars {
		display: grid;
		align-content: space-between;
		gap: 5px;
	}
	.note {
		color: rgb(255 235 246 / 0.84);
		line-height: 1.35;
	}

	/* ---------- Chiêu EX ---------- */
	.skill {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 6px 10px;
	}
	.skill img {
		width: 40px;
		height: 40px;
		border-radius: 11px;
	}
	h3 {
		font-size: 15px;
		font-weight: 800;
		line-height: 1.3;
	}
	.ex-cost {
		display: inline-block;
		margin-left: 3px;
		padding: 0 9px;
		border-radius: 99px;
		background: #2f9be8;
		color: #fff;
		font-size: 14px;
		line-height: 1.5;
		white-space: nowrap;
		vertical-align: 1px;
	}
	.skill p {
		grid-column: 1 / -1;
		color: rgb(255 240 249 / 0.94);
	}
	.forms {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 7px;
	}
	.forms button {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 5px;
		border-radius: 13px;
		background: rgb(255 224 242 / 0.08);
		font-weight: 700;
		line-height: 1.25;
		text-align: left;
		cursor: help;
		transition: background 160ms;
	}
	.forms button:hover,
	.forms button[aria-expanded='true'] {
		background: rgb(255 224 242 / 0.2);
	}
	.forms img {
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 10px;
	}

	/* Các nút luôn nằm ở mép dưới, kể cả khi phần chữ dài phải cuộn */
	.acts {
		position: sticky;
		bottom: 0;
		z-index: 1;
		display: flex;
		gap: 8px;
		margin: -10px calc(-1 * var(--pad)) calc(-1 * var(--pad));
		padding: 12px var(--pad);
		border-radius: 0 0 22px 22px;
		background: linear-gradient(transparent, #37205a 22%);
	}
	.acts button {
		display: inline-flex;
		flex: 1 0 auto;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 40px;
		padding-inline: 12px;
		border-radius: 99px;
		background: rgb(255 212 94 / 0.18);
		box-shadow: inset 0 0 0 1px rgb(255 212 94 / 0.5);
		color: #ffe6a3;
		font-size: 15px;
		font-weight: 800;
		cursor: pointer;
	}
	/* Hai nút chung một hàng thì chữ nhỏ lại chút ít */
	.pair button,
	.pair p {
		padding-inline: 8px;
		font-size: 14px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
	.acts .crown {
		background: rgb(255 122 122 / 0.2);
		box-shadow: inset 0 0 0 1px rgb(255 143 143 / 0.55);
		color: #ffc9c4;
	}
	.acts p {
		display: flex;
		flex: 1 0 auto;
		align-items: center;
		justify-content: center;
		gap: 6px;
		color: #ffb3ab;
		font-size: 15px;
		font-weight: 800;
	}
	.acts button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	/* Không có nút thì mép dưới mờ dần, để biết phía dưới còn chữ */
	.unit:not(:has(.acts))::after {
		content: '';
		position: sticky;
		bottom: 0;
		height: 16px;
		margin: -14px calc(-1 * var(--pad)) calc(-1 * var(--pad));
		border-radius: 0 0 21px 21px;
		background: linear-gradient(transparent, #37205a);
		pointer-events: none;
	}
	@media (max-height: 859px) {
		.unit {
			gap: 8px;
		}
		.groups {
			gap: 0;
		}
		.line {
			padding-block: 5px 2px;
		}
		.acts {
			padding-block: 9px;
		}
	}
</style>
