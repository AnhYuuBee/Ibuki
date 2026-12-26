<!-- Bảng thông tin của quân đang chọn: chỉ số, kỹ năng EX, hệ và nút bán. -->
<script lang="ts">
	import { Coins, X } from 'lucide-svelte';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { getSkillIconUrl, getStudentIconUrl } from '#lib/core/assets';
	import { ARMOR_META, BULLET_META } from '#lib/core/combat-meta';
	import { baseStats, CARE_SKILLS, COST_COLOR, sellPrice, SKILLS, TRAIT, type Star } from '#lib/core/chess/rules';
	import { num, t, tx } from '#lib/i18n';
	import { entryOf, traitName, traitText, type UnitInfo, type Units } from './unit-info';

	interface Props {
		unit: UnitInfo;
		units: Units;
		star: Star;
		mine: boolean;
		sellable: boolean;
		onSell: () => void;
		onClose: () => void;
	}
	let { unit, units, star, mine, sellable, onSell, onClose }: Props = $props();

	const entry = $derived(entryOf(unit.student.id));
	const stats = $derived(baseStats(entry, star));
	const skill = $derived(SKILLS[entry.skill]);
	const scaled = (k: number) => num(Math.round(k * (CARE_SKILLS.has(entry.skill) ? stats.care : stats.atk)));
	const traits = $derived([unit.student.school, entry.job].map((key) => TRAIT.get(key)!));
</script>

<section class="unit lg-pane" style:--cost={COST_COLOR[entry.cost]} aria-label={unit.student.name}>
	<header>
		<img src={getStudentIconUrl(unit.student.id)} alt="" />
		<div>
			<h2>{unit.student.baseName} <span class="stars" aria-label={t(`${star} sao`, `星${star}`)}>{'★'.repeat(star)}</span></h2>
			<p>
				<TypeIcon kind="bullet" value={unit.student.bulletType} size={20} />{tx(BULLET_META[unit.student.bulletType].label)}
				<TypeIcon kind="armor" value={unit.student.armorType} size={20} />{tx(ARMOR_META[unit.student.armorType].label)}
			</p>
		</div>
		<button type="button" class="close" onclick={onClose} aria-label={t('Đóng', '閉じる')}><X size={18} /></button>
	</header>
	<dl>
		<div><dt>HP</dt><dd>{num(stats.hp)}</dd></div>
		<div><dt>{t('Sức bắn', '攻撃力')}</dt><dd>{num(stats.atk)}</dd></div>
		<div><dt>{t('Phát/giây', '発/秒')}</dt><dd>{num(stats.rate)}</dd></div>
		<div><dt>{t('Tầm', '射程')}</dt><dd>{stats.range}</dd></div>
	</dl>
	<div class="skill">
		{#if unit.exIcon}<img src={getSkillIconUrl(unit.exIcon)} alt="" style:background={BULLET_META[unit.student.bulletType].solid} />{/if}
		<div>
			<h3>{unit.ex}</h3>
			<p>{tx(skill.text(scaled))}</p>
		</div>
	</div>
	<ul>
		{#each traits as rule (rule.key)}
			<li><b>{traitName(rule, units)}</b> {traitText(rule)}</li>
		{/each}
	</ul>
	{#if mine}
		<button type="button" class="sell lg-press" disabled={!sellable} onclick={onSell}><Coins size={17} /> {t('Bán lấy', '売却')} {sellPrice(entry.cost, star)}</button>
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
	li {
		color: rgb(255 235 246 / 0.86);
	}
	li + li {
		margin-top: 3px;
	}
	li b {
		color: #ffc4e0;
	}
	.sell {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 40px;
		border-radius: 99px;
		background: rgb(255 212 94 / 0.18);
		box-shadow: inset 0 0 0 1px rgb(255 212 94 / 0.5);
		color: #ffe6a3;
		font-size: 15px;
		font-weight: 800;
		cursor: pointer;
	}
	.sell:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
</style>
