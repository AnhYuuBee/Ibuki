import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import { MAX_LEVEL } from './economy';
import { CARE_BASE, EX, EX_BASE, exText, type Ex } from './ex';
import { GROUPS, PERSON, type Group } from './groups';
import students from './students.json' with { type: 'json' };

export type Cost = 1 | 2 | 3 | 4 | 5;
export type Star = 1 | 2 | 3;
export type JobKey = 'tank' | 'raider' | 'assault' | 'heavy' | 'sniper' | 'support' | 'intel';

/** Tuyến trên là hai hàng sát đối thủ, tuyến dưới là hai hàng sau. */
export type Line = 'front' | 'back';

/** Striker đứng trên bàn; Special đứng ngoài bàn, không trúng đòn và chỉ tung EX. */
export type Squad = 'striker' | 'special';

export interface Entry {
	readonly id: number;
	readonly squad: Squad;
	/** Giá vàng; Cost của chiêu EX nằm trong `ex`. */
	readonly cost: Cost;
	/** Cách đánh: quyết định máu, sức bắn và tầm bắn. */
	readonly job: JobKey;
	/** Tuyến hợp với em ấy; Special đứng ngoài bàn nên không có. */
	readonly line: Line | null;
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
const ALL: readonly Entry[] = students.map(({ id, name, squad, cost, job, line, school, khoa, form }) => ({
	id, squad: squad as Squad, cost: cost as Cost, job: job as JobKey, line: (line ?? null) as Line | null, school, groups: [school, ...khoa], ex: EX.get(id)!, form, person: PERSON[id] ?? name.replace(/ \(.*/, '')
}));
/** Mọi Striker và Special có thể ra sân; mỗi ván chỉ rút một phần, xem draft.ts. */
export const ROSTER: readonly Entry[] = ALL.filter((it) => it.squad === 'striker');
export const SPECIALS: readonly Entry[] = ALL.filter((it) => it.squad === 'special');
export const ENTRY: ReadonlyMap<number, Entry> = new Map(ALL.map((it) => [it.id, it]));
export const isSpecial = (id: number) => ENTRY.get(id)?.squad === 'special';

/** Phần của hồ sơ học sinh mà luật chơi cần tới. */
export interface UnitFacts {
	readonly bulletType: BulletType;
	readonly armorType: ArmorType;
	readonly weaponType: string;
}
export type Facts = ReadonlyMap<number, UnitFacts>;

export const COLS = 7;
/** Mỗi bên bốn hàng; hàng 0 là hàng sát đối thủ. */
export const ROWS = 4;
export const LINE_ROWS: Readonly<Record<Line, readonly number[]>> = { front: [0, 1], back: [2, 3] };
export const BENCH = 9;
export const PLAYERS = 8;
/** Hai chỗ Special mở ở các cấp này; ô Special trong cửa hàng mở cùng lúc với chỗ đầu tiên. */
export const WING_LEVELS = [4, 7] as const;
export const wingsAt = (level: number) => WING_LEVELS.filter((it) => level >= it).length;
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
/** Em không thuộc Phòng thủ hay Xung kích mà vẫn đứng tuyến trên: dày máu, dày giáp hơn, đổi lại phải đánh gần hơn. */
const FRONT_HP = 1.3;
const FRONT_ARMOR = 12;
const FRONT_RANGE = 3;
/** Special không đứng trên bàn: HP chỉ dùng để tính cho xe và vật che chắn gọi ra, còn `rate` là nhịp nạp năng lượng. */
const WING_STATS: JobStats = { hp: 620, atk: 45, rate: 0.65, range: 6, armor: 20 };
const COST_POWER: Readonly<Record<Cost, number>> = { 1: 1, 2: 1.12, 3: 1.28, 4: 1.5, 5: 1.8 };

/** Chỉ số gốc theo giá và sao, chưa tính Trường - Khoa. */
export function baseStats({ job, line, squad, cost, ex }: Entry, star: Star) {
	const wing = squad === 'special';
	const base = wing ? WING_STATS : JOB_STATS[job];
	const power = COST_POWER[cost];
	const { tune = 1, body = 1 } = ex;
	// Em tuyến trên được bù bằng máu, em tuyến dưới được bù bằng sức bắn
	const front = line === 'front';
	const close = front && job !== 'tank' && job !== 'raider';
	return {
		hp: Math.round(base.hp * (close ? FRONT_HP : 1) * power * (wing ? tune : front ? body : body ** 0.5) * 1.8 ** (star - 1)),
		atk: Math.round(base.atk * power * (front ? body : body ** 1.5) * 1.5 ** (star - 1)),
		rate: wing ? base.rate * body : base.rate,
		range: close ? FRONT_RANGE : base.range,
		armor: base.armor + (close ? FRONT_ARMOR : 0),
		/** Sức của 100% trong mô tả EX, khi gây sát thương và khi hồi máu; giữ đúng hơn kém thật giữa các em. */
		exAtk: EX_BASE * power * 1.5 ** (star - 1) * ex.atk * tune,
		care: CARE_BASE * power * 1.55 ** (star - 1) * ex.care * tune
	};
}

/** Lời mô tả chiêu EX của một em ở mức sao này; `write` viết số theo ngôn ngữ đang dùng. */
export const skillText = (entry: Entry, star: Star, write: (n: number) => string): Text => exText(entry.ex, baseStats(entry, star), write, entry.squad === 'special');

/* ---------- Trường và Khoa ---------- */

export const GROUP: ReadonlyMap<string, Group> = new Map(GROUPS.map((it) => [it.key, it]));
/**
 * Mốc cao nhất với tới được: không quá số chỗ trên bàn cộng số chỗ Special ở cấp cao nhất, và không quá số học sinh của nhóm.
 */
export const TOP_STEP: ReadonlyMap<string, number> = new Map(
	GROUPS.map(({ key, steps }) => {
		const people = (list: readonly Entry[]) => new Set(list.filter((it) => it.groups.includes(key)).map((it) => it.person)).size;
		// Có em vừa là Striker vừa là Special, chỉ tính một lần
		const most = Math.min(Math.min(MAX_LEVEL, people(ROSTER)) + Math.min(WING_LEVELS.length, people(SPECIALS)), people(ALL));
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
