import type { Text } from '../lang';
import { BOSSES } from './bosses';
import { exForce } from './cast';
import { COST_MANA } from './ex';
import { fieldSpot, place, type Spot } from './grid';
import { CLANS, MOBS, type Clan, type ClanKey } from './mobs';
import type { Npc } from './npc-kit';
import { COLS, nextRandom, type Cost } from './rules';

/** Quái, boss, quà rơi và những lần chọn quà của từng nhiệm vụ. Muốn chỉnh khó dễ hay phần thưởng thì sửa ở đây. */

/* ---------- Rút quái ---------- */

/** Một con quái: mã, chỗ đứng trên nửa bàn của nó (hàng 0 sát học sinh), và những hộp quà nó giữ. */
export interface Foe extends Spot {
	readonly id: number;
	readonly drops: readonly number[];
}
/** Đội quái của một nhiệm vụ, rút một lần lúc mở ván. */
export interface Wave {
	readonly clan: ClanKey;
	/** Nhân vào HP và sức bắn gốc trong mobs.ts. */
	readonly power: readonly [number, number];
	readonly foes: readonly Foe[];
}
type Range = readonly [least: number, most: number];
interface Plan {
	/** Mấy con quái to nhất, mấy quái trung và mấy quân thường. */
	readonly titans: Range;
	readonly leaders: Range;
	readonly soldiers: Range;
	/** Tổng sức chịu đòn và tổng sức bắn của cả đội: rút trúng con nào thì nhiệm vụ vẫn khó như nhau. */
	readonly total: readonly [body: number, force: number];
}
const NONE: Range = [0, 0];
export const PLANS: Readonly<Record<string, Plan>> = {
	'1-1': { titans: NONE, leaders: NONE, soldiers: [2, 2], total: [660, 33] },
	'1-2': { titans: NONE, leaders: NONE, soldiers: [3, 3], total: [1050, 60] },
	'1-3': { titans: NONE, leaders: NONE, soldiers: [3, 4], total: [2000, 75] },
	'2-9': { titans: NONE, leaders: [1, 1], soldiers: [3, 4], total: [11300, 352] },
	'3-9': { titans: NONE, leaders: [1, 2], soldiers: [4, 4], total: [27200, 725] },
	'4-9': { titans: [1, 1], leaders: [0, 1], soldiers: [4, 5], total: [52000, 1240] }
};
/** Phe hoặc boss chưa gặp lần nào trong những ván còn nhớ thì coi như đã vắng mặt bấy nhiêu ván. */
const LONG_AGO = 12;
/** Mỗi hàng đứng nhiều nhất bấy nhiêu con. */
const ROW_SEATS = 4;
/** Cách dàn hàng ngang theo số con; con to đứng gần giữa nhất. */
const LINES: Readonly<Record<number, readonly (readonly number[])[]>> = {
	1: [[3], [2], [4], [1], [5]],
	2: [[2, 4], [1, 5], [1, 4], [2, 5], [0, 6]],
	3: [[1, 3, 5], [0, 3, 6]],
	4: [[0, 2, 4, 6]]
};
/** Thử bấy nhiêu cách dàn quân rồi lấy cách thoáng nhất, để không con nào che mất con nào. */
const LAYOUTS = 24;

const CHEER = 12;

const mobs = new Map(MOBS.map((it) => [it.id, it]));
/** Sức chịu đòn và sức bắn ước chừng của một con: đòn thường cộng với chiêu chia đều theo thời gian gom Cost. */
function weigh({ hp, armor, atk, rate, mute, entry: { ex } }: Npc): readonly [number, number] {
	/** Tiếp sức cho cả phe thì cũng tính như tự mình bắn thêm. */
	const cheer = ex.ops.reduce((sum, op) => sum + (op.op === 'buff' ? ((op.stats.atk ?? 0) + (op.stats.spd ?? 0)) * CHEER : 0), 0);
	const pace = mute ? 0 : ((exForce(ex) + cheer) / 100) * ((20 * rate) / (ex.cost * COST_MANA));
	return [hp * (1 + armor / 100), atk * (rate + pace)];
}
const heft = (id: number) => mobs.get(id)!.hp;
/** Hàng đứng theo tầm bắn: áp sát thì lên trước, bắn xa thì lùi về sau. */
const rowOf = ({ range, fixed }: Npc) => (fixed ? 2 : range <= 1 ? 0 : range <= 3 ? 1 : range <= 5 ? 2 : 3);

type Dice = (n: number) => number;
const shuffle = <T>(dice: Dice, list: readonly T[]): T[] => list.map((it) => ({ it, key: dice(1e6) })).sort((a, b) => a.key - b.key).map(({ it }) => it);
const between = (dice: Dice, [least, most]: Range) => least + dice(most - least + 1);

/** Dàn đội hình rồi giao quà: con to giữ hộp đầu tiên. */
function lineUp(dice: Dice, ids: readonly number[], boxes: number): Foe[] {
	const rows: number[][] = [[], [], [], []];
	for (const id of [...ids].sort((a, b) => heft(b) - heft(a))) {
		let r = rowOf(mobs.get(id)!);
		while (rows[r].length >= ROW_SEATS) r = r ? r - 1 : 1;
		rows[r].push(id);
	}
	const middle = (COLS - 1) / 2;
	const layout = () =>
		rows.flatMap((row, r) => {
			if (!row.length) return [];
			const line = LINES[row.length][dice(LINES[row.length].length)];
			const seats = shuffle(dice, line).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
			return row.map((id, i) => ({ id, c: seats[i], r }));
		});
	const crowding = (list: ReturnType<typeof layout>) => {
		const spread = list.map((it) => ({ ...place(fieldSpot(it, 1)), wide: mobs.get(it.id)!.wide }));
		/** Con to mà đứng sát mép thì thò ra ngoài sân. */
		const edge = list.reduce((sum, { id, c }) => sum + (mobs.get(id)!.wide > 1 ? Math.max(0, Math.abs(c - middle) - 1) : 0), 0);
		return spread.reduce((sum, a, i) => sum + spread.slice(i + 1).reduce((more, b) => more + Math.max(0, 0.8 + (a.wide + b.wide) * 0.45 - Math.hypot(a.x - b.x, a.z - b.z)), 0), edge);
	};
	const spots = Array.from({ length: LAYOUTS }, layout).reduce((best, it) => (crowding(it) < crowding(best) - 1e-6 ? it : best));
	const order = shuffle(dice, spots).sort((a, b) => Number(heft(b.id) > 1000) - Number(heft(a.id) > 1000));
	return spots.map((it) => ({ ...it, drops: Array.from({ length: boxes }, (_, i) => i).filter((i) => order[i % order.length] === it) }));
}

/** Chọn quân thường trong phe: hai, ba loại lẫn vào nhau, không loại nào quá đông. */
function enlist(dice: Dice, { soldiers, solo }: Clan, many: number): number[] {
	const kinds = shuffle(dice, soldiers);
	if (solo) return kinds.slice(0, many);
	const some = kinds.slice(0, Math.min(kinds.length, many < 3 ? 1 + dice(2) : 2 + dice(2)));
	const most = Math.max(2, Math.ceil(many / some.length));
	const out = many >= some.length ? [...some] : some.slice(0, many);
	while (out.length < many) {
		const open = some.filter((id) => out.filter((o) => o === id).length < (mobs.get(id)!.fixed ? 1 : most));
		out.push((open.length ? open : some)[dice(open.length || some.length)]);
	}
	return out;
}

export interface Foes {
	/** Boss của từng khu vực, và đội quái của từng nhiệm vụ. */
	readonly bosses: Record<number, number>;
	readonly waves: Record<string, Wave>;
}
/**
 * Rút quái cho cả ván. Mỗi nhiệm vụ gặp một phe khác nhau; phe và boss của ván liền trước chắc chắn không trở lại,
 * còn lại thì càng vắng mặt lâu càng dễ được gọi. `past` là mã quái của những ván vừa chơi, ván mới nhất đứng đầu.
 */
export function drawFoes(state: { seed: number }, past: readonly (readonly number[])[] = []): Foes {
	const dice: Dice = (n) => Math.floor(nextRandom(state) * n);
	const seen = past.slice(0, LONG_AGO).map((it) => new Set(it));
	const away = (ids: readonly number[]) => {
		const at = seen.findIndex((game) => ids.some((id) => game.has(id)));
		return at < 0 ? LONG_AGO : at;
	};
	const pick = <T>(list: readonly T[], idsOf: (it: T) => readonly number[]): T => {
		const weights = list.map((it) => away(idsOf(it)) ** 2);
		const sum = weights.reduce((total, it) => total + it, 0);
		if (!sum) return list[dice(list.length)];
		let left = nextRandom(state) * sum;
		return list[Math.max(0, weights.findIndex((it) => (left -= it) < 0))];
	};
	const clans = new Map<string, readonly [ClanKey, Clan]>(Object.entries(CLANS).map(([key, clan]) => [key, [key as ClanKey, clan]]));
	const waves: Record<string, Wave> = {};
	// Nhiệm vụ kén phe nhất được chọn trước
	for (const [name, plan] of Object.entries(PLANS).reverse()) {
		const fit = [...clans.values()].filter(([, it]) => it.titans.length >= plan.titans[0] && it.leaders.length >= plan.leaders[0]);
		const [key, clan] = pick(fit, ([, it]) => [...it.soldiers, ...it.leaders, ...it.titans]);
		clans.delete(key);
		const ids = [
			...shuffle(dice, clan.titans).slice(0, between(dice, plan.titans)),
			...shuffle(dice, clan.leaders).slice(0, between(dice, plan.leaders)),
			...enlist(dice, clan, between(dice, plan.soldiers))
		];
		const [body, force] = ids.map((id) => weigh(mobs.get(id)!)).reduce(([hp, atk], [a, b]) => [hp + a, atk + b], [0, 0]);
		waves[name] = { clan: key, power: [plan.total[0] / body, plan.total[1] / force], foes: lineUp(dice, ids, LOOT[name].length) };
	}
	const bosses: Record<number, number> = {};
	for (const stage of Object.keys(BOSS_POWER)) bosses[Number(stage)] = pick(BOSSES.filter((it) => !Object.values(bosses).includes(it.id)), (it) => [it.id]).id;
	return { bosses, waves };
}
/** Mã của mọi quái và boss trong một ván. */
export const foeIds = ({ bosses, waves }: Foes): number[] => [...new Set([...Object.values(bosses), ...Object.values(waves).flatMap(({ foes }) => foes.map((it) => it.id))])];

/** Boss đứng giữa sân; HP và sức tấn công theo khu vực. */
export const BOSS_SPOT: Spot = { c: 3, r: 1 };
export const BOSS_POWER: Readonly<Record<number, readonly [number, number]>> = { 2: [12100, 242], 3: [25200, 460], 4: [49000, 553] };
/** Con nào cũng có thể gặp ở bất kỳ khu vực nào, nên chỉnh riêng ở đây cho chúng khó ngang nhau. */
export const BOSS_TUNE: Readonly<Record<number, readonly [number, number]>> = {
	701001: [1.21, 0.9], 701002: [1.03, 1.14], 701003: [1.11, 1.34],
	701011: [0.75, 0.52], 701012: [0.87, 0.91], 701013: [1, 0.99],
	701021: [0.91, 0.83], 701022: [0.95, 0.88], 701023: [0.9, 1.02],
	701031: [1.09, 1.09], 701032: [1.16, 1.14], 701033: [0.95, 0.95]
};

/* ---------- Quà ---------- */

export type Prize =
	| { readonly kind: 'gold' | 'xp' | 'rolls' | 'ap'; readonly n: number }
	| { readonly kind: 'unit'; readonly id: number };
/** Một món quà lúc chưa rút: số lượng từ–tới, học sinh giá mấy, hoặc thêm một bản của học sinh đang có. */
export type Pack =
	| { readonly kind: 'gold' | 'xp' | 'rolls' | 'ap'; readonly from: number; readonly to: number }
	| { readonly kind: 'unit'; readonly costs: readonly Cost[] }
	| { readonly kind: 'own' };
const some = (kind: 'gold' | 'xp' | 'rolls' | 'ap', from: number, to = from): Pack => ({ kind, from, to });
const student = (...costs: Cost[]): Pack => ({ kind: 'unit', costs });
const own: Pack = { kind: 'own' };

/** Hộp quà rơi ra theo từng nhiệm vụ: mỗi hộp rút một trong các món này, ai cũng nhận cùng loại. */
export const LOOT: Readonly<Record<string, readonly (readonly Pack[])[]>> = {
	'1-1': [[student(1), student(1), some('gold', 2)]],
	'1-2': [[some('gold', 2, 3), some('rolls', 1)], [student(1), student(2)]],
	'1-3': [[student(2), student(2), student(3)], [some('gold', 2, 4), some('rolls', 2), some('xp', 4)]],
	'2-9': [[student(3), own], [some('gold', 5, 7), some('rolls', 3), some('xp', 6)], [some('gold', 2, 3)]],
	'2-10': [[some('gold', 5, 7), some('xp', 6)], [student(3), student(4)], [own]],
	'3-9': [[student(4), own], [some('gold', 7, 10), some('rolls', 5), some('xp', 8)], [some('gold', 3, 4)]],
	'3-10': [[some('gold', 8, 10), some('xp', 10)], [student(4), student(5)], [own]],
	'4-9': [[student(5), own], [some('gold', 12, 15), some('rolls', 8)], [some('gold', 5, 6)]]
};

/** Chọn 1 trong 3 khi rút thẻ. Tạm thời là quà; khi làm hệ thống thẻ hiệu ứng thì thay ở đây. */
export const CARDS: Readonly<Record<number, readonly Pack[]>> = {
	2: [some('gold', 9, 10), some('xp', 10), some('rolls', 5), student(3)],
	3: [some('gold', 17, 18), some('xp', 18), some('rolls', 9), student(4)],
	4: [some('gold', 27, 30), some('xp', 28), some('rolls', 15), student(5)]
};
/** Chọn 1 trong 5 ở Điểm thưởng. Tạm thời là vật phẩm; khi làm trang bị thì thay ở đây. */
export const BONUS: Readonly<Record<number, readonly Pack[]>> = {
	2: [some('gold', 5, 6), some('xp', 6), some('rolls', 3), some('ap', 6), own],
	3: [some('gold', 9, 10), some('xp', 10), some('rolls', 5), some('ap', 8), own],
	4: [some('gold', 15, 16), some('xp', 15), some('rolls', 8), some('ap', 10), own]
};
/** Giá của năm học sinh ở lượt Chiêu mộ. */
export const RECRUITS: Readonly<Record<number, readonly Cost[]>> = { 2: [1, 2, 2, 3, 3], 3: [3, 3, 3, 4, 4], 4: [4, 4, 4, 5, 5] };

/* ---------- Tên gọi ---------- */

const x = (vi: string, ja: string): Text => ({ vi, ja });
export const PRIZE_NAME: Readonly<Record<'gold' | 'xp' | 'rolls' | 'ap', Text>> = {
	gold: x('Credit', 'クレジット'),
	xp: x('Báo cáo hoạt động', '活動レポート'),
	rolls: x('Vé tuyển học sinh', '生徒募集チケット'),
	ap: x('Nước tăng lực', 'エナジードリンク')
};
