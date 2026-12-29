<!-- Bảng thông tin của học sinh đang chọn: chỉ số, kỹ năng EX, trường, khoa và nút cho về trường. -->
<script lang="ts">
	import { Crown, Heart, School, X } from 'lucide-svelte';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { getSkillIconUrl, getStudentIconUrl } from '#lib/core/assets';
	import { ARMOR_META, BULLET_META } from '#lib/core/combat-meta';
	import { wingRhythm } from '#lib/core/chess/battle';
	import { SHIFTERS } from '#lib/core/chess/groups';
	import { baseStats, COST_COLOR, sellPrice, skillText, type Star } from '#lib/core/chess/rules';
	import { num, t, tx } from '#lib/i18n';
	import ItemIcon from './ItemIcon.svelte';
	import TraitIcon from './TraitIcon.svelte';
	import { entryOf, groupsOfUnit, groupTitle, type UnitInfo, type Units } from './unit-info';

	interface Props {
		unit: UnitInfo;
		units: Units;
		star: Star;
		/** Thường ngày: số trái tim đã gom. */
		hearts: number;
		mine: boolean;
		sellable: boolean;
		/** Red Winter: đang làm Hội Trưởng; `onCrown` chỉ có khi em này được phong. */
		chief?: boolean;
		onCrown?: () => void;
		onSell: () => void;
		onClose: () => void;
	}
	let { unit, units, star, hearts, mine, sellable, chief = false, onCrown, onSell, onClose }: Props = $props();

	const entry = $derived(entryOf(unit.student.id));
	const stats = $derived(baseStats(entry, star));
	/** Special không đứng trên bàn nên chỉ có nhịp tung EX, không có máu, sức bắn hay tầm. */
	const rhythm = $derived(entry.squad === 'special' ? wingRhythm(entry, star) : null);
	const shifter = $derived(SHIFTERS.find((it) => it.id === unit.student.id));
</script>

<section class="unit lg-pane" style:--cost={COST_COLOR[entry.cost]} aria-label={unit.student.name}>
	<header>
		<img src={getStudentIconUrl(unit.student.id)} alt="" />
		<div>
			<h2>{unit.student.baseName} <span class="stars" aria-label={t(`${star} sao`, `星${star}`)}>{'★'.repeat(star)}</span>{#if hearts}<span class="hearts" aria-label={t(`${hearts} trái tim`, `ハート${hearts}個`)}><Heart size={14} fill="currentColor" />{hearts}</span>{/if}</h2>
			<p>
				<TypeIcon kind="bullet" value={unit.student.bulletType} size={20} />{tx(BULLET_META[unit.student.bulletType].label)}
				<TypeIcon kind="armor" value={unit.student.armorType} size={20} />{tx(ARMOR_META[unit.student.armorType].label)}
			</p>
		</div>
		<button type="button" class="close" onclick={onClose} aria-label={t('Đóng', '閉じる')}><X size={18} /></button>
	</header>
	{#if rhythm}
		<p class="wing"><b>Special</b> {t('Đứng ngoài bàn, không trúng đòn, chỉ tung EX.', '盤の外で戦い、攻撃を受けません。使うのはEXスキルだけです。')}</p>
		<dl class="two">
			<div><dt>{t('EX đầu trận', '最初のEX')}</dt><dd>{num(Math.round(rhythm.first))} {t('giây', '秒')}</dd></div>
			<div><dt>{t('Các lần sau cách nhau', '2回目以降の間隔')}</dt><dd>{num(Math.round(rhythm.every))} {t('giây', '秒')}</dd></div>
		</dl>
	{:else}
		<dl>
			<div><dt>HP</dt><dd>{num(stats.hp)}</dd></div>
			<div><dt>{t('Sức bắn', '攻撃力')}</dt><dd>{num(stats.atk)}</dd></div>
			<div><dt>{t('Phát/giây', '発/秒')}</dt><dd>{num(stats.rate)}</dd></div>
			<div><dt>{t('Tầm', '射程')}</dt><dd>{stats.range}</dd></div>
		</dl>
	{/if}
	<div class="skill">
		{#if unit.exIcon}<img src={getSkillIconUrl(unit.exIcon)} alt="" style:background={BULLET_META[unit.student.bulletType].solid} />{/if}
		<div>
			<h3>{unit.ex} <span class="ex-cost">{entry.ex.cost} Cost</span></h3>
			<p>{tx(skillText(entry, star, num))}</p>
		</div>
	</div>
	<ul>
		{#each groupsOfUnit(unit.student.id) as group (group.key)}
			<li><TraitIcon rule={group} /><p><b>{groupTitle(group, units)}</b> {tx(group.how)}</p></li>
		{/each}
	</ul>
	{#if shifter}
		<ul class="forms">
			{#each shifter.forms as form (form.id)}
				<li><img src={getStudentIconUrl(form.id)} alt="" /><p><b>{tx(form.label)}</b> {tx(form.text)}</p></li>
			{/each}
		</ul>
	{/if}
	{#if mine}
		<div class="acts">
			{#if chief}
				<p><Crown size={17} /> {t('Hội Trưởng', '現在の会長')}</p>
			{:else if onCrown}
				<button type="button" class="crown lg-press" onclick={onCrown}><Crown size={17} /> {t('Phong Hội Trưởng', '会長に任命')}</button>
			{/if}
			<button type="button" class="lg-press" disabled={!sellable} onclick={onSell}><School size={17} /> {t('Cho về trường', '学園に帰す')} <span class="back">+{sellPrice(entry.cost, star)} <ItemIcon name="credit" size={28} /></span></button>
		</div>
	{/if}
</section>

<style>
	.unit {
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 10px;
		padding: 14px;
		border-radius: 22px;
		color: #fff3f9;
		font-size: 14px;
		line-height: 1.45;
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	header > img {
		width: 54px;
		height: 54px;
		border-radius: 14px;
		box-shadow: 0 0 0 2px var(--cost);
		object-fit: cover;
	}
	header div {
		flex: 1;
		min-width: 0;
	}
	h2 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.25;
	}
	.stars {
		color: #ffd45e;
		font-size: 15px;
		letter-spacing: -1px;
	}
	header p {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 5px;
		margin-top: 3px;
		color: rgb(255 235 246 / 0.86);
	}
	.close {
		align-self: flex-start;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.12);
		cursor: pointer;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 6px;
	}
	.two {
		grid-template-columns: repeat(2, 1fr);
	}
	.wing b {
		margin-right: 3px;
		padding: 1px 9px;
		border-radius: 99px;
		background: #2f86d6;
		color: #fff;
	}
	dl div {
		padding: 5px 4px;
		border-radius: 10px;
		background: rgb(255 224 242 / 0.08);
		text-align: center;
	}
	dt {
		color: rgb(255 235 246 / 0.72);
		font-size: 13px;
		white-space: nowrap;
	}
	dd {
		font-size: 16px;
		font-weight: 800;
	}
	.skill {
		display: flex;
		gap: 10px;
	}
	.skill img {
		width: 42px;
		height: 42px;
		border-radius: 11px;
	}
	h3 {
		font-size: 15px;
		font-weight: 800;
		line-height: 1.3;
	}
	.ex-cost {
		display: inline-block;
		margin-left: 4px;
		padding: 0 8px;
		border-radius: 99px;
		background: #2f9be8;
		color: #fff;
		font-size: 14px;
		line-height: 1.5;
		white-space: nowrap;
		vertical-align: 1px;
	}
	.hearts {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		margin-left: 4px;
		color: #ff9fb6;
		font-size: 15px;
		vertical-align: 1px;
	}
	ul {
		--hex: 28px;
		display: grid;
		gap: 7px;
	}
	li {
		display: flex;
		align-items: flex-start;
		gap: 9px;
		color: rgb(255 235 246 / 0.86);
	}
	.forms img {
		flex: none;
		width: 40px;
		height: 40px;
		border-radius: 11px;
	}
	li b {
		color: #ffc4e0;
	}
	/* Các nút luôn nằm ở mép dưới, kể cả khi phần chữ dài phải cuộn */
	.acts {
		position: sticky;
		bottom: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: -8px -14px -14px;
		padding: 18px 14px 14px;
		border-radius: 0 0 22px 22px;
		background: linear-gradient(transparent, #37205a 34%);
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
</style>
