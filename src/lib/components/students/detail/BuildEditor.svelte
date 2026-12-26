<!-- Phần nuôi dưỡng ngoài cấp và sao: ba ô trang bị, món đồ yêu thích, thân mật, tiềm năng. -->
<script lang="ts">
	import { Minus, Plus } from 'lucide-svelte';
	import { getEquipmentIconUrl, getGearIconUrl } from '#lib/core/assets';
	import { EQUIPMENT_META } from '#lib/core/combat-meta';
	import {
		bondBonus,
		canUsePotential,
		equipmentBonus,
		MAX_BOND,
		MAX_POTENTIAL,
		MAX_TIER,
		type Build,
		type StatBonus
	} from '#lib/core/stat-calculator';
	import type { StudentDetail } from '#lib/core/types';
	import { num, t, tx } from '#lib/i18n';
	import { bonusText } from './stat-labels';

	let { student, build, onchange }: { student: StudentDetail; build: Build; onchange: (patch: Partial<Build>) => void } = $props();

	const describe = (list: readonly StatBonus[]) => list.filter(([, value]) => value > 0).map(bonusText);

	function setTier(slot: number, tier: number): void {
		const [a, b, c] = build.equipment;
		const next: [number, number, number] = [a, b, c];
		next[slot] = Math.max(0, Math.min(MAX_TIER, tier));
		onchange({ equipment: next });
	}

	const unlocked = $derived(canUsePotential(build));
	const POTENTIALS = $derived([
		{ key: 'MaxHP', label: t('HP', '最大HP') },
		{ key: 'AttackPower', label: t('Tấn công', '攻撃力') },
		{ key: 'HealPower', label: t('Hồi phục', '治癒力') }
	] as const);
	const altBonus = $derived.by(() => {
		const sum = new Map<string, number>();
		for (const [type, value] of student.trainee.altBonds.flatMap((curve) => bondBonus(curve, build.altBond))) {
			sum.set(type, (sum.get(type) ?? 0) + value);
		}
		return [...sum];
	});
</script>

{#snippet slider(label: string, note: string, value: number, min: number, max: number, set: (n: number) => void, disabled = false)}
	<label class="slider" class:disabled>
		<span class="name">{label}<b>{num(value)}</b></span>
		<input
			type="range"
			class="lg-slider"
			{min}
			{max}
			{value}
			{disabled}
			style:--at="{((value - min) / (max - min)) * 100}%"
			oninput={(e) => set(e.currentTarget.valueAsNumber)}
		/>
		{#if note}<small>{note}</small>{/if}
	</label>
{/snippet}

<h3>{t('Trang bị', '装備')}</h3>
<ul class="slots">
	{#each student.equipment as type, slot (type)}
		{@const tier = build.equipment[slot]}
		{@const label = tx(EQUIPMENT_META[type].label)}
		<li>
			<img class:empty={tier === 0} src={getEquipmentIconUrl(type, tier || 1)} alt="" width="68" height="68" />
			<div class="info">
				<b>{label}</b>
				{#each describe(equipmentBonus(student.equipmentTable, type, tier)) as line (line)}<small>{line}</small>{/each}
			</div>
			<div class="stepper">
				<button type="button" class="lg-press" disabled={tier === 0} aria-label={t(`Giảm bậc ${label}`, `${label}のTierを下げる`)} onclick={() => setTier(slot, tier - 1)}><Minus size={18} /></button>
				<span aria-live="polite">{tier === 0 ? t('Trống', 'なし') : `T${tier}`}</span>
				<button type="button" class="lg-press" disabled={tier === MAX_TIER} aria-label={t(`Tăng bậc ${label}`, `${label}のTierを上げる`)} onclick={() => setTier(slot, tier + 1)}><Plus size={18} /></button>
			</div>
		</li>
	{/each}
</ul>

{#if student.gear}
	<label class="gear">
		<img src={getGearIconUrl(student.id)} alt="" width="52" height="52" />
		<span>
			<b>{student.gear.name}</b>
			<small>{t('Món đồ yêu thích', '愛用品')}: {describe(student.trainee.gear).join(', ')}</small>
		</span>
		<input type="checkbox" checked={build.gear} onchange={(e) => onchange({ gear: e.currentTarget.checked })} />
	</label>
{/if}

<h3>{t('Thân mật', '絆ランク')}</h3>
{@render slider(student.name, describe(bondBonus(student.trainee.bond, build.bond)).join(', '), build.bond, 1, MAX_BOND, (bond) => onchange({ bond }))}
{#if student.trainee.altBonds.length > 0}
	{@render slider(
		student.altVersions.map((s) => s.name).join(', '),
		describe(altBonus).join(', '),
		build.altBond,
		1,
		MAX_BOND,
		(altBond) => onchange({ altBond })
	)}
{/if}

<h3>{t('Tiềm năng', '能力解放')}</h3>
{#if !unlocked}<p class="locked">{t('Mở khi đạt cấp 90 và 5 sao vàng.', 'Lv.90・★5で解禁されます。')}</p>{/if}
{#each POTENTIALS as { key, label } (key)}
	{@render slider(label, '', build.potential[key], 0, MAX_POTENTIAL, (n) => onchange({ potential: { ...build.potential, [key]: n } }), !unlocked)}
{/each}

<style>
	.slots {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}
	.slots li {
		display: grid;
		grid-template-rows: auto 1fr auto;
		justify-items: center;
		text-align: center;
	}
	.slots img {
		width: 68px;
		height: 68px;
		object-fit: contain;
		transition: opacity 200ms;
	}
	.slots .empty {
		opacity: 0.28;
	}
	.info b,
	.info small {
		display: block;
	}
	.info b {
		font-size: 16px;
	}
	small {
		color: var(--lg-ink-2);
		font-size: 14px;
		line-height: 1.5;
	}
	.stepper {
		display: flex;
		align-items: center;
		margin-top: 8px;
		border-radius: 999px;
		background: var(--lg-inset-bg);
	}
	.stepper button {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		cursor: pointer;
	}
	.stepper button:disabled {
		opacity: 0.3;
		cursor: default;
	}
	.stepper span {
		min-width: 46px;
		font-size: 16px;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
	}
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 3px;
	}
	.gear {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-top: 16px;
		padding-top: 14px;
		border-top: 1px solid var(--border);
		cursor: pointer;
	}
	.gear img {
		flex: none;
		width: 52px;
		height: 52px;
		object-fit: contain;
	}
	.gear span {
		flex: 1;
		min-width: 0;
	}
	.gear b,
	.gear small {
		display: block;
	}
	.gear input {
		flex: none;
		position: relative;
		width: 52px;
		height: 32px;
		border-radius: 999px;
		appearance: none;
		background: var(--lg-inset-bg);
		cursor: pointer;
		transition: background 220ms;
	}
	.gear input::before {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: #fff;
		transition: transform var(--lg-snappy-ms) var(--lg-spring-snappy);
	}
	.gear input:checked {
		background: #f0609f;
	}
	.gear input:checked::before {
		transform: translateX(20px);
	}
	.slider {
		display: grid;
		grid-template-columns: 170px 1fr;
		align-items: center;
		column-gap: 18px;
		padding: 7px 0;
	}
	.slider .name {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		font-size: 16px;
	}
	.slider b {
		font-size: 19px;
		font-variant-numeric: tabular-nums;
	}
	.slider input {
		width: 100%;
		min-width: 0;
	}
	.slider small {
		grid-column: 2;
	}
	.disabled {
		opacity: 0.45;
	}
	.locked {
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	@media (max-width: 560px) {
		.slots {
			grid-template-columns: 1fr;
		}
		.slots li {
			grid-template-columns: 48px minmax(0, 1fr) auto;
			grid-template-rows: none;
			justify-items: start;
			align-items: center;
			column-gap: 12px;
			text-align: left;
		}
		.slots img {
			width: 48px;
			height: 48px;
		}
		/* Tên và nút cùng hàng, phần cộng thêm trải hết chiều ngang bên dưới */
		.info {
			display: contents;
		}
		.info small {
			grid-column: 2 / -1;
		}
		.stepper {
			grid-area: 1 / 3;
			margin: 0;
		}
		.stepper span {
			text-align: center;
		}
		.slider {
			grid-template-columns: 1fr;
			row-gap: 8px;
		}
		.slider small {
			grid-column: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gear input::before {
			transition: none;
		}
	}
</style>
