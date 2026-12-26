<!--
  Chỉ số tính theo đúng cách trò chơi cộng: cấp, 9 bậc sao, vũ khí, trang bị, thân mật, tiềm năng.
  Đổi bất cứ thứ gì thì mọi con số, hạng và bảng từng bậc sao đổi theo.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { Building2, House, Star, Trees } from 'lucide-svelte';
	import { droplet } from '#lib/actions/droplet';
	import { loadRoster, type Roster } from '#lib/client/roster';
	import { getTerrainGrade, TERRAIN_META } from '#lib/core/combat-meta';
	import {
		blueStars,
		calculateStats,
		FULL_STAR_BUILD,
		GOLD_STARS,
		MAIN_STATS,
		MAX_BUILD,
		MAX_LEVEL,
		MAX_STAR,
		NEW_BUILD,
		type Build,
		type MainStat
	} from '#lib/core/stat-calculator';
	import type { StudentDetail, TerrainGrade, TerrainKey } from '#lib/core/types';
	import BuildEditor from './BuildEditor.svelte';
	import StarRank from './StarRank.svelte';
	import StatFieldChart, { type StatField, type StatRow } from './StatField.svelte';
	import { statLabel, statText } from './stat-labels';
	import { lang, num, t, tx } from '#lib/i18n';

	let { student, color }: { student: StudentDetail; color: string } = $props();

	let picked = $state.raw<Build>(FULL_STAR_BUILD);
	/** Sao không thấp hơn độ hiếm gốc, kể cả khi vừa chuyển sang học sinh khác. */
	const build = $derived<Build>({ ...picked, star: Math.max(student.starGrade, picked.star) });
	const change = (patch: Partial<Build>) => (picked = { ...picked, ...patch });

	const presets = $derived([
		{ label: t('Mới nhận', '加入時'), build: NEW_BUILD },
		{ label: t('Đủ sao, đủ đồ', '★と装備が最大'), build: FULL_STAR_BUILD },
		{ label: t('Tối đa', 'すべて最大'), build: MAX_BUILD }
	]);

	const at = (b: Build) => calculateStats(student.trainee, b, student.equipmentTable);
	const now = $derived(at(build));
	const before = $derived(build.star > student.starGrade ? at({ ...build, star: build.star - 1 }) : now);
	const best = $derived(at(MAX_BUILD));
	const rows = $derived<StatRow[]>(
		MAIN_STATS.map((key) => ({ key, label: statLabel(key), value: now[key], gain: now[key] - before[key], ceiling: best[key] }))
	);

	let roster = $state.raw<Roster | null>(null);
	onMount(() => {
		// Không tải được thì vẫn xem chỉ số bình thường, chỉ thiếu phần so hạng
		loadRoster().then((data) => (roster = data), () => {});
	});
	const byStat = <T,>(pick: (stat: MainStat) => T) => Object.fromEntries(MAIN_STATS.map((s) => [s, pick(s)])) as Record<MainStat, T>;
	const ceilings = $derived.by(() => {
		if (!roster) return null;
		const { trainees, equipment } = roster;
		const all = trainees.map((who) => calculateStats(who, MAX_BUILD, equipment));
		return byStat((stat) => Math.max(...all.map((s) => s[stat])));
	});
	const field = $derived.by<StatField | null>(() => {
		if (!roster || !ceilings) return null;
		const { names, trainees, equipment } = roster;
		const all = trainees.map((who) => calculateStats(who, build, equipment));
		return { names: names.map((n) => n[lang()]), values: byStat((stat) => all.map((s) => s[stat])), max: ceilings };
	});

	const ladder = $derived(
		Array.from({ length: (student.weapon ? MAX_STAR : GOLD_STARS) - student.starGrade + 1 }, (_, i) => {
			const star = student.starGrade + i;
			return { star, stats: at({ ...build, star }) };
		})
	);
	const LADDER_STATS = ['MaxHP', 'AttackPower', 'HealPower'] as const;

	const ALWAYS = [
		'AccuracyPoint', 'DodgePoint', 'CriticalPoint', 'CriticalDamageRate', 'StabilityPoint', 'Range',
		'OppressionPower', 'OppressionResist', 'AttackSpeed', 'MoveSpeed', 'RegenCost'
	];
	/** Chỉ hiện khi khác mức chung của mọi học sinh. */
	const NOTABLE: Readonly<Record<string, number>> = {
		CriticalChanceResistPoint: 100, CriticalDamageResistRate: 5000, HealEffectivenessRate: 10000, HealRate: 10000,
		DefensePenetration: 0, EnhanceExplosionRate: 10000, EnhanceMysticRate: 10000
	};
	const extras = $derived(
		[...ALWAYS, ...Object.keys(NOTABLE).filter((stat) => now[stat] !== NOTABLE[stat])].map((stat) => ({
			stat,
			value: now[stat],
			added: now[stat] - student.trainee.flat[stat]
		}))
	);

	const ICONS = { Street: Building2, Outdoor: Trees, Indoor: House } as const;
	const GRADE_COLOR: Record<TerrainGrade, string> = { SS: '#f0abfc', S: '#6ee7b7', A: '#7dd3fc', B: '#fcd34d', C: '#fdba74', D: '#fda4af' };
	const terrains = $derived(
		(
			[
				['Street', student.streetAdaptation],
				['Outdoor', student.outdoorAdaptation],
				['Indoor', student.indoorAdaptation]
			] as [TerrainKey, number][]
		).map(([key, base]) => {
			const boosted = blueStars(build.star) >= 3 && student.weapon?.adaptationType === key;
			return { key, grade: getTerrainGrade(base + (boosted ? (student.weapon?.adaptationValue ?? 0) : 0)), boosted };
		})
	);
</script>

<div class="presets" role="group" aria-label={t('Mức nuôi', '育成状況')} use:droplet>
	{#each presets as preset (preset.label)}
		<button type="button" aria-pressed={picked === preset.build} onclick={() => (picked = preset.build)}>{preset.label}</button>
	{/each}
</div>

<StarRank {student} star={build.star} onpick={(star) => change({ star })} />

<label class="level">
	<span>{t('Cấp', 'Lv.')} <b>{build.level}</b></span>
	<input
		type="range"
		min="1"
		max={MAX_LEVEL}
		value={build.level}
		class="lg-slider"
		style:--at="{((build.level - 1) / (MAX_LEVEL - 1)) * 100}%"
		oninput={(e) => change({ level: e.currentTarget.valueAsNumber })}
	/>
</label>

<StatFieldChart {rows} {field} name={student.name} {color} />

<BuildEditor {student} {build} onchange={change} />

<h3>{t('Chỉ số qua từng bậc sao', '★ごとのステータス')}</h3>
<table>
	<thead>
		<tr>
			<th scope="col">{t('Sao', '★')}</th>
			{#each LADDER_STATS as stat (stat)}<th scope="col">{statLabel(stat)}</th>{/each}
		</tr>
	</thead>
	<tbody>
		{#each ladder as step (step.star)}
			{@const blue = blueStars(step.star)}
			<tr class:here={step.star === build.star}>
				<th scope="row">
					<button type="button" class:blue={blue > 0} aria-label={blue ? t(`Chọn sao xanh thứ ${blue}`, `固有武器★${blue}を選ぶ`) : t(`Chọn ${step.star} sao vàng`, `★${step.star}を選ぶ`)} onclick={() => change({ star: step.star })}>
						<Star size={19} fill="currentColor" strokeWidth={0} />{blue || step.star}
					</button>
				</th>
				{#each LADDER_STATS as stat (stat)}<td>{num(step.stats[stat])}</td>{/each}
			</tr>
		{/each}
	</tbody>
</table>

<h3>{t('Địa hình', '地形適応')}</h3>
<ul class="terrains">
	{#each terrains as terrain (terrain.key)}
		{@const Icon = ICONS[terrain.key]}
		<li>
			<b style:color={GRADE_COLOR[terrain.grade]}>{terrain.grade}</b>
			<span><Icon size={17} />{tx(TERRAIN_META[terrain.key].label)}</span>
			{#if terrain.boosted}<small>{t('nhờ sao xanh thứ 3', '固有武器★3で上昇')}</small>{/if}
		</li>
	{/each}
</ul>

<h3>{t('Chỉ số khác', 'その他のステータス')}</h3>
<dl>
	{#each extras as { stat, value, added } (stat)}
		<div>
			<dt>{statLabel(stat)}</dt>
			<dd>{#if added > 0}<small>+{statText(stat, added)}</small>{/if}{statText(stat, value)}</dd>
		</div>
	{/each}
	<div>
		<dt>{t('Đạn', '装弾数')}</dt>
		<dd>{t(`${student.ammoCount}, tốn ${student.ammoCost} mỗi lượt`, `${student.ammoCount}（1回に${student.ammoCost}消費）`)}</dd>
	</div>
</dl>

<style>
	.presets {
		display: flex;
		width: fit-content;
		max-width: 100%;
		margin-bottom: 10px;
		padding: 4px;
		border-radius: 999px;
		background: var(--lg-inset-bg);
	}
	.presets button {
		height: 38px;
		padding: 0 16px;
		border-radius: 999px;
		color: var(--lg-ink-2);
		font-size: 15px;
		font-weight: 650;
		white-space: nowrap;
		cursor: pointer;
	}
	.presets [aria-pressed='true'] {
		color: #fff;
	}
	.level {
		display: flex;
		align-items: center;
		gap: 18px;
		margin-bottom: 8px;
	}
	.level span {
		width: 74px;
		color: var(--lg-ink-2);
		font-size: 16px;
	}
	.level b {
		color: #fff;
		font-size: 22px;
		font-variant-numeric: tabular-nums;
	}
	.level input {
		flex: 1;
		min-width: 0;
	}
	.level input:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 6px;
	}
	button:focus-visible {
		outline: 2px solid #ffa9cf;
		border-radius: 999px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 0 0 0 12px;
		font-size: 17px;
		font-weight: 700;
		text-align: right;
	}
	thead th {
		padding-bottom: 6px;
		color: var(--lg-ink-2);
		font-size: 15px;
		font-weight: 600;
	}
	tr > :first-child {
		padding-left: 0;
		text-align: left;
	}
	tbody tr {
		border-top: 1px solid var(--border);
		color: var(--lg-ink-2);
	}
	.here {
		color: #fff;
		background: linear-gradient(90deg, transparent, rgb(255 169 207 / 0.16) 12% 88%, transparent);
	}
	tbody button {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 64px;
		height: 44px;
		cursor: pointer;
	}
	tbody button :global(svg) {
		color: #ffd166;
	}
	tbody .blue :global(svg) {
		color: #74d4ff;
	}
	.terrains {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
	}
	.terrains li {
		text-align: center;
	}
	.terrains li + li {
		border-left: 1px solid var(--border);
	}
	.terrains b {
		display: block;
		font-size: 40px;
		font-weight: 850;
		line-height: 1.1;
		letter-spacing: -0.04em;
	}
	.terrains span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 15px;
	}
	.terrains small {
		display: block;
		color: #ffb3d6;
		font-size: 14px;
	}
	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 32px;
	}
	dl div {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 0;
		border-top: 1px solid var(--border);
	}
	dt {
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	dd {
		font-size: 17px;
		font-weight: 700;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	dd small {
		margin-right: 8px;
		color: #ffb3d6;
		font-size: 14px;
		font-weight: 600;
	}
	@media (max-width: 560px) {
		thead th {
			font-size: 14px;
			white-space: nowrap;
		}
		dl {
			grid-template-columns: 1fr;
		}
		.presets button {
			padding: 0 12px;
			font-size: 14px;
		}
	}
</style>
