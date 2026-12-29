/**
 * Cấp độ, EXP, vàng, lợi tức và máu: chép theo Đấu Trường Chân Lý mùa 19 (bản 19.2, tháng 12/2026).
 * Muốn chỉnh nhịp chơi thì chỉ cần sửa ở đây; bảng số trong trang cũng đọc từ tệp này.
 * Trên màn hình các thứ này mang tên trong Blue Archive: vàng là Credit, lợi tức là doanh thu Cafe,
 * chuỗi là dấu của Arona, máu là AP của Sensei, vòng là nhiệm vụ, chặng là khu vực. Bảng đủ ở thiet-ke/loi-choi.md.
 */
import type { Cost } from './rules';

/* ---------- Chặng và vòng ---------- */

/** Chặng 1 là ba trận khởi động: không mất máu, chưa tính chuỗi. */
export const WARM_UP = 3;
/** Từ chặng 2, mỗi chặng có bấy nhiêu vòng. */
export const STAGE_ROUNDS = 7;

export interface Moment {
	readonly stage: number;
	readonly step: number;
}
export const momentOf = (round: number): Moment =>
	round <= WARM_UP ? { stage: 1, step: round } : { stage: 2 + Math.floor((round - WARM_UP - 1) / STAGE_ROUNDS), step: 1 + ((round - WARM_UP - 1) % STAGE_ROUNDS) };
/** Tên vòng kiểu "3-2": chặng 3, vòng 2. */
export function roundName(round: number): string {
	const { stage, step } = momentOf(round);
	return `${stage}-${step}`;
}
export const isWarmUp = (round: number) => round <= WARM_UP;

/* ---------- Cấp độ ---------- */

export const START_LEVEL = 2;
export const MAX_LEVEL = 10;
/** EXP cần để từ cấp này lên cấp kế tiếp. */
export const XP_NEED: Readonly<Record<number, number>> = { 2: 2, 3: 6, 4: 10, 5: 20, 6: 36, 7: 60, 8: 68, 9: 68 };
/** EXP tự nhận sau mỗi vòng. */
export const XP_ROUND = 2;
export const XP_COST = 4;
export const XP_GAIN = 4;

/** Tỉ lệ (%) ra quân giá 1–5 theo cấp. */
export const ODDS: Readonly<Record<number, readonly number[]>> = {
	2: [100, 0, 0, 0, 0],
	3: [75, 25, 0, 0, 0],
	4: [55, 30, 15, 0, 0],
	5: [45, 33, 20, 2, 0],
	6: [30, 40, 25, 5, 0],
	7: [16, 30, 43, 10, 1],
	8: [15, 20, 32, 30, 3],
	9: [10, 17, 25, 33, 15],
	10: [5, 10, 20, 40, 25]
};
/** Số bản của mỗi học sinh trong kho chung của tám người chơi. */
export const POOL: Readonly<Record<Cost, number>> = { 1: 30, 2: 25, 3: 18, 4: 10, 5: 9 };

/* ---------- Vàng ---------- */

export const START_GOLD = 5;
export const REROLL_COST = 2;
/** Vàng cơ bản nhận khi bước vào vòng 1-2, 1-3 và 2-1; từ vòng 2-2 trở đi luôn là `FULL_INCOME`. */
const EARLY_INCOME = [2, 3, 4] as const;
export const FULL_INCOME = 5;
export const baseIncome = (round: number) => EARLY_INCOME[round - 2] ?? FULL_INCOME;
export const WIN_GOLD = 1;

/** Cứ giữ đủ bấy nhiêu vàng thì được 1 vàng lợi tức, tối đa `INTEREST_MAX`. */
export const INTEREST_STEP = 10;
export const INTEREST_MAX = 5;
export const interest = (gold: number) => Math.min(INTEREST_MAX, Math.floor(gold / INTEREST_STEP));

/** Thắng liên tiếp hay thua liên tiếp đều được thưởng như nhau: [số trận, vàng]. */
export const STREAKS = [[3, 1], [5, 2], [6, 3]] as const;
export const streakGold = (streak: number) => STREAKS.findLast(([wins]) => Math.abs(streak) >= wins)?.[1] ?? 0;

export interface Income {
	readonly base: number;
	readonly interest: number;
	readonly streak: number;
	readonly win: number;
}
/** Chuỗi sau một trận: thắng thì dương, thua hoặc hòa thì âm; chặng khởi động không tính. */
export const nextStreak = (round: number, streak: number, won: boolean) => (isWarmUp(round) ? 0 : won ? Math.max(0, streak) + 1 : Math.min(0, streak) - 1);
/** Vàng nhận sau trận của vòng `round`; `gold` là số đang giữ, `streak` là chuỗi đã tính cả trận này. */
export const incomeOf = (round: number, gold: number, streak: number, won: boolean): Income => ({
	base: baseIncome(round + 1), interest: interest(gold), streak: streakGold(streak), win: won && !isWarmUp(round) ? WIN_GOLD : 0
});
export const total = (it: Income) => it.base + it.interest + it.streak + it.win;

/* ---------- Máu ---------- */

export const START_HP = 100;
/** Máu mất khi thua theo chặng, cộng thêm 1 cho mỗi Striker địch còn đứng; từ chặng 8 thì thua là hết. */
export const STAGE_DAMAGE: Readonly<Record<number, number>> = { 1: 0, 2: 2, 3: 6, 4: 7, 5: 10, 6: 12, 7: 17, 8: 150 };
export const hpLoss = (round: number, survivors: number) => (isWarmUp(round) ? 0 : STAGE_DAMAGE[Math.min(8, momentOf(round).stage)] + survivors);
