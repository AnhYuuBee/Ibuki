import type { EquipmentType } from './types';

export type MainStat = 'MaxHP' | 'AttackPower' | 'DefensePower' | 'HealPower';
export const MAIN_STATS: readonly MainStat[] = ['MaxHP', 'AttackPower', 'DefensePower', 'HealPower'];

/** [giá trị ở cấp 1, giá trị ở cấp 100] */
type Growth = readonly [from: number, to: number];
/** Ví dụ ["AttackPower_Coefficient", 4600] là +46% tấn công. */
export type StatBonus = readonly [type: string, value: number];
/** Bậc T1–T10 của từng loại trang bị, ở cấp cao nhất của bậc. */
export type EquipmentTable = Readonly<Partial<Record<EquipmentType, readonly (readonly StatBonus[])[]>>>;

/** Mỗi cấp thân mật cộng thêm bao nhiêu cho hai chỉ số, chia thành 7 chặng. */
export interface BondCurve {
	readonly stats: readonly [string, string];
	readonly perLevel: readonly (readonly [number, number])[];
}

/** Mọi thứ cần để tính chỉ số của một học sinh ở bất kỳ mức nuôi nào. */
export interface Trainee {
	readonly starGrade: 1 | 2 | 3;
	readonly main: Readonly<Record<MainStat, Growth>>;
	/** Chỉ số không đổi theo cấp và sao. */
	readonly flat: Readonly<Record<string, number>>;
	readonly weapon: {
		readonly growth: string;
		readonly main: Readonly<Record<'MaxHP' | 'AttackPower' | 'HealPower', Growth>>;
	} | null;
	readonly equipment: readonly EquipmentType[];
	readonly gear: readonly StatBonus[];
	readonly bond: BondCurve;
	readonly altBonds: readonly BondCurve[];
}

export interface Build {
	readonly level: number;
	/** 1–5 là sao vàng, 6–9 là sao xanh thứ 1–4. */
	readonly star: number;
	/** Bậc của ba ô trang bị, 0 là để trống. */
	readonly equipment: readonly [number, number, number];
	readonly gear: boolean;
	readonly bond: number;
	/** Thân mật của các phiên bản khác cùng nhân vật cũng cộng vào người này. */
	readonly altBond: number;
	readonly potential: { readonly MaxHP: number; readonly AttackPower: number; readonly HealPower: number };
}

export const MAX_LEVEL = 90;
export const GOLD_STARS = 5;
export const MAX_STAR = 9;
export const MAX_TIER = 10;
export const MAX_BOND = 50;
export const MAX_POTENTIAL = 25;

/** Phần cộng dồn theo sao vàng, tính từ mốc 1★. */
const STAR_BONUS: Readonly<Record<MainStat, readonly number[]>> = {
	AttackPower: [0, 0.1, 0.22, 0.36, 0.53],
	MaxHP: [0, 0.05, 0.12, 0.21, 0.35],
	HealPower: [0, 0.075, 0.175, 0.295, 0.445],
	DefensePower: [0, 0, 0, 0, 0]
};
const NO_POTENTIAL = { MaxHP: 0, AttackPower: 0, HealPower: 0 };

export const blueStars = (star: number) => Math.max(0, star - GOLD_STARS);
/** Mỗi sao xanh nâng trần cấp vũ khí đặc trưng: 30, 40, 50, 60. */
export const weaponLevelOf = (star: number) => (star > GOLD_STARS ? 20 + blueStars(star) * 10 : 0);
export const canUsePotential = (build: Build) => build.level >= MAX_LEVEL && build.star >= GOLD_STARS;

/** Vừa nhận về: cấp 1, sao gốc, chưa có gì. */
export const NEW_BUILD: Build = { level: 1, star: 1, equipment: [0, 0, 0], gear: false, bond: 1, altBond: 1, potential: NO_POTENTIAL };
export const FULL_STAR_BUILD: Build = {
	level: MAX_LEVEL,
	star: MAX_STAR,
	equipment: [MAX_TIER, MAX_TIER, MAX_TIER],
	gear: true,
	bond: MAX_BOND,
	altBond: MAX_BOND,
	potential: NO_POTENTIAL
};
export const MAX_BUILD: Build = {
	...FULL_STAR_BUILD,
	potential: { MaxHP: MAX_POTENTIAL, AttackPower: MAX_POTENTIAL, HealPower: MAX_POTENTIAL }
};

/** Khử sai số dấu phẩy động trước khi làm tròn, như trò chơi làm. */
const exact = (n: number) => Number(n.toFixed(4));
const ceil = (n: number) => Math.ceil(exact(n));

function progress(level: number, growth: string): number {
	const at = (level - 1) / 99;
	if (growth === 'LateBloom') return Math.round(at * 15000) / 15000;
	if (growth === 'Premature') return Math.round(at * 5000) / 5000;
	return exact(at);
}
const lerp = ([from, to]: Growth, level: number, growth = 'Standard') => exact(from + (to - from) * progress(level, growth));

export function weaponStats(weapon: NonNullable<Trainee['weapon']>, level: number) {
	return {
		MaxHP: ceil(lerp(weapon.main.MaxHP, level, weapon.growth)),
		AttackPower: ceil(lerp(weapon.main.AttackPower, level, weapon.growth)),
		HealPower: ceil(lerp(weapon.main.HealPower, level, weapon.growth))
	};
}

export function bondBonus({ stats, perLevel }: BondCurve, level: number): StatBonus[] {
	const sum = [0, 0];
	for (let i = 1; i < Math.min(level, MAX_BOND); i++) {
		const step = perLevel[i < 20 ? Math.floor(i / 5) : 2 + Math.floor(i / 10)];
		sum[0] += step[0];
		sum[1] += step[1];
	}
	return stats.map((stat, i) => [`${stat}_Base`, sum[i]] as const);
}

function potentialBonus(growth: Growth, stat: keyof Build['potential'], level: number): number {
	const base = Math.round(lerp(growth, MAX_LEVEL));
	const star = base * STAR_BONUS[stat][GOLD_STARS - 1];
	return ceil(star + base * level * 0.002) - ceil(star);
}

export const equipmentBonus = (table: EquipmentTable, type: EquipmentType, tier: number): readonly StatBonus[] =>
	(tier > 0 && table[type]?.[tier - 1]) || [];

/** Chỉ số cuối cùng: (gốc theo cấp và sao + phần cộng thẳng) × (1 + phần trăm từ trang bị). */
export function calculateStats(who: Trainee, build: Build, table: EquipmentTable): Record<string, number> {
	const star = Math.max(who.starGrade, build.star);
	const gold = Math.min(GOLD_STARS, star) - 1;
	const totals: Record<string, { base: number; ratio: number }> = {};
	for (const stat of MAIN_STATS) {
		totals[stat] = { base: ceil(Math.round(lerp(who.main[stat], build.level)) * (1 + STAR_BONUS[stat][gold])), ratio: 1 };
	}
	for (const stat in who.flat) totals[stat] = { base: who.flat[stat], ratio: 1 };

	const add = ([type, value]: StatBonus) => {
		const [stat, kind] = type.split('_');
		const total = totals[stat];
		if (!total) return;
		if (kind === 'Coefficient') total.ratio += value / 10000;
		else total.base += value;
	};
	if (who.weapon && star > GOLD_STARS) {
		for (const [stat, value] of Object.entries(weaponStats(who.weapon, weaponLevelOf(star)))) add([`${stat}_Base`, value]);
	}
	who.equipment.forEach((type, slot) => equipmentBonus(table, type, build.equipment[slot]).forEach(add));
	if (build.gear) who.gear.forEach(add);
	bondBonus(who.bond, build.bond).forEach(add);
	for (const curve of who.altBonds) bondBonus(curve, build.altBond).forEach(add);
	if (canUsePotential({ ...build, star })) {
		for (const stat of ['MaxHP', 'AttackPower', 'HealPower'] as const) {
			add([`${stat}_Base`, potentialBonus(who.main[stat], stat, build.potential[stat])]);
		}
	}
	return Object.fromEntries(Object.entries(totals).map(([stat, { base, ratio }]) => [stat, ceil(base * ratio)]));
}
