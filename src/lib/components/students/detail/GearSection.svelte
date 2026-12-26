<script lang="ts">
	import { getEquipmentIconUrl, getGearIconUrl, getWeaponIconUrl } from '#lib/core/assets';
	import { EQUIPMENT_META, TERRAIN_META } from '#lib/core/combat-meta';
	import { MAX_STAR, weaponLevelOf, weaponStats } from '#lib/core/stat-calculator';
	import type { StudentDetail } from '#lib/core/types';
	import { num, t, tx } from '#lib/i18n';

	let { student, color }: { student: StudentDetail; color: string } = $props();

	const weapon = $derived(student.weapon);
	const topLevel = weaponLevelOf(MAX_STAR);
	const bonuses = $derived.by(() => {
		if (!student.trainee.weapon) return [];
		const best = weaponStats(student.trainee.weapon, topLevel);
		return [
			{ label: t('HP', '最大HP'), value: best.MaxHP },
			{ label: t('Tấn công', '攻撃力'), value: best.AttackPower },
			{ label: t('Hồi phục', '治癒力'), value: best.HealPower }
		].filter((b) => b.value > 0);
	});
</script>

{#if weapon}
	<section class="weapon" style:--c={color}>
		<img src={getWeaponIconUrl(weapon.weaponImg)} alt="" />
		<h3>{weapon.name}</h3>
		<p class="sub">{t(`Vũ khí đặc trưng, loại ${weapon.weaponType}`, `固有武器・${weapon.weaponType}`)}</p>
		<dl>
			{#each bonuses as b (b.label)}
				<div><dt>{t(`${b.label} ở cấp ${topLevel}`, `${b.label}（Lv.${topLevel}）`)}</dt><dd>+{num(b.value)}</dd></div>
			{/each}
			{#if weapon.adaptationType}
				<div><dt>{t('Địa hình ở cấp 50', '地形適応（Lv.50）')}</dt><dd>{tx(TERRAIN_META[weapon.adaptationType].label)} +{weapon.adaptationValue}</dd></div>
			{/if}
		</dl>
		{#if weapon.desc}<p class="desc">{weapon.desc}</p>{/if}
	</section>
{/if}

{#if student.equipment.length > 0}
	<h3>{t('Ba ô trang bị', '装備')}</h3>
	<ul>
		{#each student.equipment as eq, i (i)}
			<li>
				<img src={getEquipmentIconUrl(eq)} alt="" width="76" height="76" />
				<b>{EQUIPMENT_META[eq] ? tx(EQUIPMENT_META[eq].label) : eq}</b>
			</li>
		{/each}
	</ul>
{/if}

{#if student.gear}
	<h3>{t('Món đồ yêu thích', '愛用品')}</h3>
	<div class="gear">
		<img src={getGearIconUrl(student.id)} alt="" width="84" height="84" />
		<div>
			<h4>{student.gear.name}</h4>
			{#each student.gear.statSummary as line (line)}<p class="plus">{line}</p>{/each}
			<p class="desc">{student.gear.desc}</p>
		</div>
	</div>
{/if}

<style>
	.weapon > img {
		display: block;
		width: min(100%, 420px);
		height: 150px;
		margin: 0 auto 14px;
		object-fit: contain;
		filter: drop-shadow(0 0 26px color-mix(in srgb, var(--c) 70%, transparent)) drop-shadow(0 14px 16px rgb(8 2 16 / 0.5));
	}
	.weapon h3 {
		margin: 0;
		font-size: 26px;
		font-weight: 800;
		letter-spacing: -0.025em;
	}
	.sub {
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 30px;
		margin: 16px 0;
	}
	dt {
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	dd {
		font-size: 22px;
		font-weight: 800;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.desc {
		color: rgb(255 238 247 / 0.88);
		font-size: 16px;
		line-height: 1.65;
		white-space: pre-line;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
	}
	li {
		display: grid;
		justify-items: center;
	}
	li img {
		width: 76px;
		height: 76px;
		object-fit: contain;
	}
	li b {
		font-size: 16px;
	}
	.gear {
		display: flex;
		gap: 18px;
	}
	.gear img {
		flex: none;
		width: 84px;
		height: 84px;
		object-fit: contain;
	}
	h4 {
		font-size: 19px;
		font-weight: 750;
	}
	.plus {
		color: #ffb3d6;
		font-size: 16px;
		font-weight: 700;
	}
</style>
