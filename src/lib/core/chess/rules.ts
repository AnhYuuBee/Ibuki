import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import { CARE_BASE, EX, EX_BASE, exText, type Ex } from './ex';
import { GROUPS, PERSON, type Group } from './groups';
import students from './students.json' with { type: 'json' };

export type Cost = 1 | 2 | 3 | 4 | 5;
export type Star = 1 | 2 | 3;
export type JobKey = 'tank' | 'raider' | 'assault' | 'heavy' | 'sniper' | 'support' | 'intel';

export interface Entry {
	readonly id: number;
	/** Giá vàng; Cost của chiêu EX nằm trong `ex`. */
	readonly cost: Cost;
	/** Cách đánh: quyết định máu, tầm bắn và chỗ đứng. */
	readonly job: JobKey;
	readonly school: string;
	/** Trường và các khoa được tính khi gom nhóm. */
	readonly groups: readonly string[];
	/** Chiêu EX của riêng em ấy. */
	readonly ex: Ex;
	/** Mô hình của dạng thứ hai, với quân biến hình. */
	readonly form?: number;
	/** Hai bản của cùng một người không cùng xuất hiện trong một ván. */
	readonly person: string;
}
/** Mọi Striker có thể ra sân; mỗi ván chỉ rút một phần, xem `draft` ở game.ts. */
export const ROSTER: readonly Entry[] = students
	.filter((it) => it.squad === 'striker')
	.map(({ id, name, cost, job, school, khoa, form }) => ({
		id, cost: cost as Cost, job: job as JobKey, school, groups: [school, ...khoa], ex: EX.get(id)!, form, person: PERSON[id] ?? name.replace(/ \(.*/, '')
	}));
export const ENTRY: ReadonlyMap<number, Entry> = new Map(ROSTER.map((it) => [it.id, it]));

/** Phần của hồ sơ học sinh mà luật chơi cần tới. */
export interface UnitFacts {
	readonly bulletType: BulletType;
	readonly armorType: ArmorType;
}
export type Facts = ReadonlyMap<number, UnitFacts>;

export const COLS = 7;
/** Mỗi bên bốn hàng; hàng 0 là hàng sát đối thủ. */
export const ROWS = 4;
export const BENCH = 9;
export const PLAYERS = 8;
export const MAX_LEVEL = 9;
export const START_HP = 100;
export const REROLL_COST = 2;
export const XP_COST = 4;
export const XP_GAIN = 4;

/** Kinh nghiệm cần để lên cấp kế tiếp. */
export const XP_NEED: Readonly<Record<number, number>> = { 2: 2, 3: 6, 4: 10, 5: 18, 6: 28, 7: 40, 8: 56 };
export const POOL: Readonly<Record<Cost, number>> = { 1: 20, 2: 18, 3: 15, 4: 10, 5: 9 };
/** Tỉ lệ (%) ra quân giá 1–5 theo cấp. */
export const ODDS: Readonly<Record<number, readonly number[]>> = {
	2: [100, 0, 0, 0, 0],
	3: [75, 25, 0, 0, 0],
	4: [55, 30, 15, 0, 0],
	5: [42, 33, 22, 3, 0],
	6: [28, 38, 27, 7, 0],
	7: [18, 28, 38, 15, 1],
	8: [15, 22, 32, 26, 5],
	9: [10, 17, 25, 33, 15]
};
export const COST_COLOR: Readonly<Record<Cost, string>> = { 1: '#a9b0c8', 2: '#5fd6a0', 3: '#5cb8ff', 4: '#d582ff', 5: '#ffcf5a' };

export const copiesIn = (star: Star) => 3 ** (star - 1);
export const sellPrice = (cost: Cost, star: Star) => cost * copiesIn(star) - (star > 1 && cost > 1 ? 1 : 0);

/* ---------- Chỉ số ---------- */

interface JobStats {
	readonly hp: number;
	readonly atk: number;
	/** Số phát mỗi giây. */
	readonly rate: number;
	readonly range: number;
	readonly armor: number;
}
export const JOB_STATS: Readonly<Record<JobKey, JobStats>> = {
	tank: { hp: 720, atk: 38, rate: 0.6, range: 1, armor: 45 },
	raider: { hp: 770, atk: 53, rate: 0.8, range: 2, armor: 34 },
	assault: { hp: 540, atk: 42, rate: 0.8, range: 4, armor: 20 },
	heavy: { hp: 540, atk: 48, rate: 0.65, range: 4, armor: 20 },
	sniper: { hp: 480, atk: 59, rate: 0.55, range: 6, armor: 15 },
	support: { hp: 560, atk: 34, rate: 0.65, range: 4, armor: 22 },
	intel: { hp: 540, atk: 40, rate: 0.7, range: 4, armor: 20 }
};
const COST_POWER: Readonly<Record<Cost, number>> = { 1: 1, 2: 1.12, 3: 1.28, 4: 1.5, 5: 1.8 };

/** Chỉ số gốc theo giá và sao, chưa tính Trường - Khoa. */
export function baseStats({ job, cost, ex }: Entry, star: Star) {
	const base = JOB_STATS[job];
	const power = COST_POWER[cost];
	const { tune = 1, body = 1 } = ex;
	// Em đứng trước được bù bằng máu, em đứng sau được bù bằng sức bắn
	const front = job === 'tank' || job === 'raider';
	return {
		hp: Math.round(base.hp * power * (front ? body : body ** 0.5) * 1.8 ** (star - 1)),
		atk: Math.round(base.atk * power * (front ? body : body ** 1.5) * 1.5 ** (star - 1)),
		rate: base.rate,
		range: base.range,
		armor: base.armor,
		/** Sức của 100% trong mô tả EX, khi gây sát thương và khi hồi máu; giữ đúng hơn kém thật giữa các em. */
		exAtk: EX_BASE * power * 1.5 ** (star - 1) * ex.atk * tune,
		care: CARE_BASE * power * 1.55 ** (star - 1) * ex.care * tune
	};
}

/** Lời mô tả chiêu EX của một em ở mức sao này; `write` viết số theo ngôn ngữ đang dùng. */
export const skillText = (entry: Entry, star: Star, write: (n: number) => string): Text => exText(entry.ex, baseStats(entry, star), write);

/* ---------- Trường và Khoa ---------- */

export const GROUP: ReadonlyMap<string, Group> = new Map(GROUPS.map((it) => [it.key, it]));
/**
 * Mốc cao nhất với tới được lúc này: không quá cấp cao nhất và không quá số học sinh Striker của nhóm.
 * Các mốc cao hơn chờ khu Special mở thêm chỗ.
 */
export const TOP_STEP: ReadonlyMap<string, number> = new Map(
	GROUPS.map(({ key, steps }) => {
		const most = Math.min(MAX_LEVEL, new Set(ROSTER.filter((it) => it.groups.includes(key)).map((it) => it.person)).size);
		return [key, Math.max(...steps.filter((step) => step <= most))];
	})
);

export interface GroupCount {
	readonly group: Group;
	readonly count: number;
	/** 0 là chưa kích hoạt. */
	readonly tier: number;
}
/** Con số ở dòng thứ `row` của nhóm tại mốc đang đạt; chưa đạt thì là 0. */
export const amount = ({ group, tier }: GroupCount, row = 0): number => (tier ? (group.rows[row]?.nums[tier - 1] ?? 0) : 0);

/** Hai bản của cùng một em chỉ tính một lần. */
export function countGroups(ids: Iterable<number>): readonly GroupCount[] {
	const counts = new Map<string, number>();
	for (const id of new Set(ids)) for (const key of ENTRY.get(id)?.groups ?? []) counts.set(key, (counts.get(key) ?? 0) + 1);
	return GROUPS.flatMap((group) => {
		const count = counts.get(group.key) ?? 0;
		return count ? [{ group, count, tier: group.steps.filter((step) => count >= step).length }] : [];
	}).sort((a, b) => b.tier - a.tier || b.count - a.count);
}
/** Mốc đang đạt của một nhóm, 0 nếu chưa kích hoạt. */
export const tierOf = (counts: readonly GroupCount[], key: string) => counts.find((it) => it.group.key === key)?.tier ?? 0;

/** Khắc hệ như trong trò chơi nhưng nhẹ tay hơn, để đội hình còn quan trọng hơn may rủi khắc hệ. */
export const softMatchup = (factor: number) => (factor >= 2 ? 1.35 : factor > 1 ? 1.18 : factor < 1 ? 0.72 : 1);

/** Bộ sinh số ngẫu nhiên có trạng thái là một số nguyên, nên lưu lại và phát lại được. */
export function nextRandom(state: { seed: number }): number {
	state.seed = (state.seed + 0x6d2b79f5) | 0;
	let t = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
