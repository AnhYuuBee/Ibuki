import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import roster from './roster.json' with { type: 'json' };

export type Cost = 1 | 2 | 3 | 4 | 5;
export type Star = 1 | 2 | 3;
export type JobKey = 'tank' | 'raider' | 'assault' | 'heavy' | 'sniper' | 'support';
export type SkillKind =
	| 'frenzy' | 'cone' | 'volley' | 'slam' | 'barrage' | 'line' | 'rally' | 'blast'
	| 'panic' | 'guard' | 'shield' | 'mark' | 'snipe' | 'rest' | 'heal' | 'dash';

export interface Entry {
	readonly id: number;
	readonly cost: Cost;
	readonly job: JobKey;
	readonly skill: SkillKind;
}
export const ROSTER = roster as readonly Entry[];
export const ENTRY: ReadonlyMap<number, Entry> = new Map(ROSTER.map((it) => [it.id, it]));

/** Phần của hồ sơ học sinh mà luật chơi cần tới. */
export interface UnitFacts {
	readonly school: string;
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
	tank: { hp: 760, atk: 42, rate: 0.6, range: 1, armor: 45 },
	raider: { hp: 680, atk: 56, rate: 0.8, range: 2, armor: 32 },
	assault: { hp: 540, atk: 47, rate: 0.8, range: 4, armor: 20 },
	heavy: { hp: 540, atk: 53, rate: 0.65, range: 4, armor: 20 },
	sniper: { hp: 480, atk: 66, rate: 0.55, range: 6, armor: 15 },
	support: { hp: 560, atk: 38, rate: 0.65, range: 4, armor: 22 }
};
const COST_POWER: Readonly<Record<Cost, number>> = { 1: 1, 2: 1.12, 3: 1.28, 4: 1.5, 5: 1.8 };

/** Chỉ số gốc theo giá và sao, chưa tính hệ. */
export function baseStats({ job, cost }: Entry, star: Star) {
	const base = JOB_STATS[job];
	const power = COST_POWER[cost];
	return {
		hp: Math.round(base.hp * power * 1.8 ** (star - 1)),
		atk: Math.round(base.atk * power * 1.5 ** (star - 1)),
		rate: base.rate,
		range: base.range,
		armor: base.armor,
		/** Sức hồi máu và tạo khiên. */
		care: Math.round(170 * power * 1.55 ** (star - 1))
	};
}

/* ---------- Kỹ năng EX ---------- */

export interface SkillRule {
	readonly mana: number;
	/** Hệ số nhân với sức tấn công, hoặc với sức hồi máu ở các kỹ năng hồi và khiên. */
	readonly power: number;
	readonly text: (n: (scaled: number) => string) => Text;
}
export const SKILLS: Readonly<Record<SkillKind, SkillRule>> = {
	frenzy: { mana: 60, power: 0, text: () => ({ vi: 'Tăng gấp đôi tốc độ bắn trong 5 giây.', ja: '5秒間、攻撃速度が2倍になる。' }) },
	cone: { mana: 80, power: 2.8, text: (n) => ({ vi: `Quét đạn hình quạt, gây ${n(2.8)} sát thương cho mọi địch phía trước.`, ja: `前方扇形範囲の敵全員に${n(2.8)}ダメージ。` }) },
	volley: { mana: 80, power: 2, text: (n) => ({ vi: `Bắn 5 phát vào các địch gần nhất, mỗi phát ${n(2)} sát thương.`, ja: `近くの敵に5発撃ち、1発ごとに${n(2)}ダメージ。` }) },
	slam: { mana: 90, power: 2, text: (n) => ({ vi: `Gây ${n(2)} sát thương và choáng 1,2 giây cho địch quanh mình, nhận khiên bằng 18% HP.`, ja: `周囲の敵に${n(2)}ダメージと1.2秒気絶。最大HP18%のシールドを得る。` }) },
	barrage: { mana: 100, power: 1.7, text: (n) => ({ vi: `Dội 8 đợt hỏa lực vào địch ngẫu nhiên, mỗi đợt ${n(1.7)} sát thương lan.`, ja: `ランダムな敵へ8回砲撃し、着弾ごとに${n(1.7)}範囲ダメージ。` }) },
	line: { mana: 90, power: 3.2, text: (n) => ({ vi: `Bắn xuyên một đường thẳng, gây ${n(3.2)} sát thương cho mọi địch trúng đạn.`, ja: `直線上の敵全員を貫き${n(3.2)}ダメージ。` }) },
	rally: { mana: 80, power: 0, text: () => ({ vi: 'Đồng đội trong 2 ô tăng 40% tốc độ bắn và 25% sát thương trong 5 giây.', ja: '2マス以内の味方の攻撃速度40%、与ダメージ25%上昇（5秒間）。' }) },
	blast: { mana: 80, power: 3, text: (n) => ({ vi: `Nổ quanh mục tiêu, gây ${n(3)} sát thương ở tâm và một nửa cho địch kế bên.`, ja: `対象に${n(3)}ダメージ、隣接する敵にその半分のダメージ。` }) },
	panic: { mana: 95, power: 1.6, text: (n) => ({ vi: `Gây ${n(1.6)} sát thương và choáng 1,5 giây cho mục tiêu và địch kế bên.`, ja: `対象と隣接する敵に${n(1.6)}ダメージと1.5秒気絶。` }) },
	guard: { mana: 80, power: 1.3, text: (n) => ({ vi: `Tạo khiên ${n(1.3)} cho 3 đồng đội yếu máu nhất trong 5 giây.`, ja: `HPの低い味方3人に${n(1.3)}のシールド（5秒間）。` }) },
	shield: { mana: 80, power: 0, text: () => ({ vi: 'Nhận khiên bằng 32% HP và kéo hỏa lực của địch trong 2 ô về phía mình.', ja: '最大HP32%のシールドを得て、2マス以内の敵の狙いを自分に向ける。' }) },
	mark: { mana: 75, power: 2.4, text: (n) => ({ vi: `Gây ${n(2.4)} sát thương và đánh dấu: mục tiêu chịu thêm 30% sát thương trong 6 giây.`, ja: `${n(2.4)}ダメージを与え、対象の被ダメージを6秒間30%増加。` }) },
	snipe: { mana: 90, power: 5, text: (n) => ({ vi: `Một phát dồn lực vào mục tiêu, gây ${n(5)} sát thương.`, ja: `対象に渾身の一撃で${n(5)}ダメージ。` }) },
	rest: { mana: 80, power: 0, text: () => ({ vi: 'Hồi 35% HP trong 3 giây, trong lúc đó giảm 25% sát thương nhận vào.', ja: '3秒かけてHPを35%回復し、その間の被ダメージを25%軽減。' }) },
	heal: { mana: 80, power: 1.6, text: (n) => ({ vi: `Hồi ${n(1.6)} HP cho 2 đồng đội yếu máu nhất.`, ja: `HPの低い味方2人を${n(1.6)}回復。` }) },
	dash: { mana: 70, power: 3.2, text: (n) => ({ vi: `Lao tới địch ở xa nhất, gây ${n(3.2)} sát thương lan và né thêm 35% trong 3 giây.`, ja: `最も遠い敵へ飛び込み${n(3.2)}範囲ダメージ。3秒間、回避率35%上昇。` }) }
};
export const CARE_SKILLS: ReadonlySet<SkillKind> = new Set(['guard', 'heal']);

/* ---------- Hệ: trường và vai trò ---------- */

export interface TraitRule {
	readonly key: string;
	readonly kind: 'school' | 'job';
	/** Trường thì để trống, giao diện lấy tên từ hồ sơ. */
	readonly label?: Text;
	readonly steps: readonly number[];
	readonly values: readonly number[];
	/** `{}` là chỗ điền giá trị của từng mốc. */
	readonly text: Text;
}
const pct = (vi: string, ja: string): Text => ({ vi, ja });

export const TRAITS: readonly TraitRule[] = [
	{ key: 'Gehenna', kind: 'school', steps: [2, 4, 6], values: [12, 28, 50], text: pct('Gehenna gây thêm {}% sát thương.', 'ゲヘナ生の与ダメージが{}%増加。') },
	{ key: 'Millennium', kind: 'school', steps: [2, 4, 6], values: [15, 30, 50], text: pct('Millennium vào trận với sẵn {}% năng lượng và kỹ năng mạnh thêm {}%.', 'ミレニアム生は開始時EXゲージ{}%、スキル威力も{}%増加。') },
	{ key: 'Trinity', kind: 'school', steps: [2, 4, 6], values: [12, 22, 36], text: pct('Đầu trận cả đội nhận khiên bằng {}% HP trong 10 giây.', '開始時、味方全員に最大HP{}%のシールド（10秒間）。') },
	{ key: 'Abydos', kind: 'school', steps: [2, 3, 5], values: [18, 30, 48], text: pct('Abydos hồi HP bằng {}% sát thương gây ra.', 'アビドス生は与ダメージの{}%分HPを回復。') },
	{ key: 'Hyakkiyako', kind: 'school', steps: [2, 4, 6], values: [15, 28, 42], text: pct('Hyakkiyako có {}% cơ hội né đòn.', '百鬼夜行生は{}%の確率で攻撃を回避。') },
	{ key: 'RedWinter', kind: 'school', steps: [2, 4, 6], values: [15, 28, 42], text: pct('Đòn đánh của Red Winter làm địch bắn chậm {}% trong 2 giây.', 'レッドウィンター生の攻撃は敵の攻撃速度を2秒間{}%低下。') },
	{ key: 'SRT', kind: 'school', steps: [2, 4, 5], values: [20, 40, 60], text: pct('SRT có {}% cơ hội chí mạng (170% sát thương).', 'SRT生は{}%の確率で会心（170%ダメージ）。') },
	{ key: 'Arius', kind: 'school', steps: [2, 3, 4], values: [30, 55, 90], text: pct('Đòn đánh của Arius bỏ qua {}% giáp.', 'アリウス生の攻撃は防御力を{}%無視。') },
	{ key: 'Shanhaijing', kind: 'school', steps: [2, 3, 5], values: [1.2, 2, 3.5], text: pct('Cả đội hồi {}% HP mỗi giây.', '味方全員が毎秒HPを{}%回復。') },
	{ key: 'tank', kind: 'job', label: pct('Chống chịu', 'タンク'), steps: [2, 4, 6], values: [14, 26, 40], text: pct('Chống chịu giảm {}% sát thương nhận vào.', 'タンクの被ダメージを{}%軽減。') },
	{ key: 'raider', kind: 'job', label: pct('Xung phong', '突撃'), steps: [2, 4, 5], values: [25, 50, 80], text: pct('Xung phong tăng {}% HP.', '突撃役の最大HPが{}%増加。') },
	{ key: 'assault', kind: 'job', label: pct('Tấn công', 'アサルト'), steps: [2, 4, 6], values: [15, 32, 55], text: pct('Tấn công tăng {}% tốc độ bắn.', 'アサルトの攻撃速度が{}%増加。') },
	{ key: 'heavy', kind: 'job', label: pct('Hỏa lực', '重火器'), steps: [2, 4, 6], values: [20, 40, 65], text: pct('Đòn thường của Hỏa lực lan {}% sát thương sang ô kế bên.', '重火器の通常攻撃が隣接する敵にも{}%のダメージ。') },
	{ key: 'sniper', kind: 'job', label: pct('Bắn tỉa', 'スナイパー'), steps: [2, 4], values: [4, 9], text: pct('Bắn tỉa gây thêm {}% sát thương cho mỗi ô khoảng cách.', 'スナイパーは対象との距離1マスごとに与ダメージ{}%増加。') },
	{ key: 'support', kind: 'job', label: pct('Hậu cần', 'サポート'), steps: [2, 4, 6], values: [15, 30, 50], text: pct('Cả đội nạp năng lượng nhanh hơn {}%.', '味方全員のEXゲージ上昇量が{}%増加。') }
];
export const TRAIT: ReadonlyMap<string, TraitRule> = new Map(TRAITS.map((it) => [it.key, it]));

export interface TraitCount {
	readonly rule: TraitRule;
	readonly count: number;
	/** 0 là chưa kích hoạt. */
	readonly tier: number;
}

/** Hai bản của cùng một em chỉ tính một lần. */
export function countTraits(ids: Iterable<number>, facts: Facts): readonly TraitCount[] {
	const counts = new Map<string, number>();
	for (const id of new Set(ids)) {
		const entry = ENTRY.get(id);
		const fact = facts.get(id);
		if (!entry || !fact) continue;
		for (const key of [fact.school, entry.job]) counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return TRAITS.flatMap((rule) => {
		const count = counts.get(rule.key) ?? 0;
		return count ? [{ rule, count, tier: rule.steps.filter((step) => count >= step).length }] : [];
	}).sort((a, b) => b.tier - a.tier || b.count - a.count);
}

/** Khắc hệ như trong trò chơi nhưng nhẹ tay hơn, để đội hình còn quan trọng hơn may rủi khắc hệ. */
export const softMatchup = (factor: number) => (factor >= 2 ? 1.35 : factor > 1 ? 1.18 : factor < 1 ? 0.72 : 1);

/** Bộ sinh số ngẫu nhiên có trạng thái là một số nguyên, nên lưu lại và phát lại được. */
export function nextRandom(state: { seed: number }): number {
	state.seed = (state.seed + 0x6d2b79f5) | 0;
	let t = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
