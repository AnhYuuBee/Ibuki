import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import { GROUPS, PERSON, SHIFTERS, type Group } from './groups';
import skills from './skills.json' with { type: 'json' };
import students from './students.json' with { type: 'json' };

export type Cost = 1 | 2 | 3 | 4 | 5;
export type Star = 1 | 2 | 3;
export type JobKey = 'tank' | 'raider' | 'assault' | 'heavy' | 'sniper' | 'support' | 'intel';
/** Kiểu chiêu EX: đánh vào đâu, hoặc giúp ai. */
export type SkillKind =
	| 'snipe' | 'blast' | 'cone' | 'line' | 'volley' | 'bounce' | 'barrage' | 'slam' | 'dash'
	| 'frenzy' | 'rally' | 'cheer' | 'charge' | 'guard' | 'shield' | 'heal' | 'tend' | 'rest'
	| 'grow' | 'stance';
/** Phần thêm vào chiêu EX, lấy từ mô tả kỹ năng thật của từng em. */
export type Rider = 'stun' | 'mark' | 'burn' | 'weak' | 'pierce' | 'crit' | 'giant' | 'push' | 'haste' | 'mend' | 'ward' | 'again';

export interface Entry {
	readonly id: number;
	readonly cost: Cost;
	/** Cách đánh: quyết định máu, tầm bắn và chỗ đứng. */
	readonly job: JobKey;
	readonly school: string;
	/** Trường và các khoa được tính khi gom nhóm. */
	readonly groups: readonly string[];
	readonly skill: SkillKind;
	readonly riders: readonly Rider[];
	/** Mô hình của dạng thứ hai, với quân biến hình. */
	readonly form?: number;
	/** Hai bản của cùng một người không cùng xuất hiện trong một ván. */
	readonly person: string;
}
const SKILL_OF = new Map(skills.map(({ id, skill }) => [id, skill.split('+')]));
/** Mọi Striker có thể ra sân; mỗi ván chỉ rút một phần, xem `draft` ở game.ts. */
export const ROSTER: readonly Entry[] = students
	.filter((it) => it.squad === 'striker')
	.map(({ id, name, cost, job, school, khoa, form }) => {
		const [skill, ...riders] = SKILL_OF.get(id)!;
		return {
			id, cost: cost as Cost, job: job as JobKey, school, groups: [school, ...khoa],
			skill: skill as SkillKind, riders: riders as Rider[], form, person: PERSON[id] ?? name.replace(/ \(.*/, '')
		};
	});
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
	tank: { hp: 760, atk: 42, rate: 0.6, range: 1, armor: 45 },
	raider: { hp: 680, atk: 56, rate: 0.8, range: 2, armor: 32 },
	assault: { hp: 540, atk: 47, rate: 0.8, range: 4, armor: 20 },
	heavy: { hp: 540, atk: 53, rate: 0.65, range: 4, armor: 20 },
	sniper: { hp: 480, atk: 66, rate: 0.55, range: 6, armor: 15 },
	support: { hp: 560, atk: 38, rate: 0.65, range: 4, armor: 22 },
	intel: { hp: 540, atk: 44, rate: 0.7, range: 4, armor: 20 }
};
const COST_POWER: Readonly<Record<Cost, number>> = { 1: 1, 2: 1.12, 3: 1.28, 4: 1.5, 5: 1.8 };

/** Chỉ số gốc theo giá và sao, chưa tính Trường - Khoa. */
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

interface SkillRule {
	readonly mana: number;
	/** Hệ số nhân với sức tấn công, hoặc với sức hồi máu ở các chiêu hồi và khiên. */
	readonly power: number;
	readonly text: (n: string) => Text;
}
const x = (vi: string, ja: string): Text => ({ vi, ja });
const formText = (id: number) => () => SHIFTERS.find((it) => it.id === id)!.how;
export const SKILLS: Readonly<Record<SkillKind, SkillRule>> = {
	snipe: { mana: 90, power: 5, text: (n) => x(`Một phát dồn lực vào mục tiêu, gây ${n} sát thương.`, `対象に渾身の一撃で${n}ダメージ。`) },
	blast: { mana: 80, power: 3, text: (n) => x(`Nổ quanh mục tiêu, gây ${n} sát thương ở tâm và một nửa cho địch kế bên.`, `対象に${n}ダメージ、隣接する敵にその半分のダメージ。`) },
	cone: { mana: 80, power: 2.8, text: (n) => x(`Quét đạn hình quạt, gây ${n} sát thương cho mọi địch phía trước.`, `前方扇形範囲の敵全員に${n}ダメージ。`) },
	line: { mana: 90, power: 3.2, text: (n) => x(`Bắn xuyên một đường thẳng, gây ${n} sát thương cho mọi địch trúng đạn.`, `直線上の敵全員を貫き${n}ダメージ。`) },
	volley: { mana: 80, power: 1.9, text: (n) => x(`Bắn 5 phát vào các địch gần nhất, mỗi phát ${n} sát thương.`, `近くの敵に5発撃ち、1発ごとに${n}ダメージ。`) },
	bounce: { mana: 80, power: 2.6, text: (n) => x(`Trúng mục tiêu rồi nảy sang địch gần nhất, tối đa 5 em; phát đầu ${n} sát thương, mỗi lần nảy giảm 10%.`, `命中後、近くの敵へ最大5人まで跳ね返る。初撃${n}ダメージ、跳ねるたびに10%減少。`) },
	barrage: { mana: 100, power: 1.6, text: (n) => x(`Dội 8 đợt hỏa lực vào địch ngẫu nhiên, mỗi đợt ${n} sát thương lan.`, `ランダムな敵へ8回砲撃し、着弾ごとに${n}範囲ダメージ。`) },
	slam: { mana: 90, power: 2, text: (n) => x(`Nhận khiên bằng 18% HP rồi gây ${n} sát thương và choáng 1,2 giây cho địch quanh mình.`, `最大HP18%のシールドを得て、周囲の敵に${n}ダメージと1.2秒気絶。`) },
	dash: { mana: 70, power: 3.2, text: (n) => x(`Lao tới địch ở xa nhất, gây ${n} sát thương lan và né thêm 35% trong 3 giây.`, `最も遠い敵へ飛び込み${n}範囲ダメージ。3秒間、回避率35%上昇。`) },
	frenzy: { mana: 60, power: 0, text: () => x('Tăng gấp đôi tốc độ bắn trong 5 giây.', '5秒間、攻撃速度が2倍になる。') },
	rally: { mana: 80, power: 0, text: () => x('Đồng đội trong 2 ô tăng 40% tốc độ bắn và 25% sát thương trong 5 giây.', '2マス以内の味方の攻撃速度40%、与ダメージ25%上昇（5秒間）。') },
	cheer: { mana: 75, power: 0, text: () => x('Tiếp sức cho đồng đội mạnh nhất: bắn nhanh hơn 80% và gây thêm 40% sát thương trong 6 giây.', '最も強い味方1人の攻撃速度80%、与ダメージ40%上昇（6秒間）。') },
	charge: { mana: 80, power: 0, text: () => x('Nạp 40 năng lượng cho 3 đồng đội gần nhất, để các em tung EX sớm hơn.', '近くの味方3人のEXゲージを40上昇させる。') },
	guard: { mana: 80, power: 1.3, text: (n) => x(`Tạo khiên ${n} cho 3 đồng đội yếu máu nhất trong 5 giây.`, `HPの低い味方3人に${n}のシールド（5秒間）。`) },
	shield: { mana: 80, power: 0, text: () => x('Nhận khiên bằng 32% HP và kéo hỏa lực của địch trong 2 ô về phía mình.', '最大HP32%のシールドを得て、2マス以内の敵の狙いを自分に向ける。') },
	heal: { mana: 80, power: 1.8, text: (n) => x(`Hồi ${n} HP cho 2 đồng đội yếu máu nhất.`, `HPの低い味方2人を${n}回復。`) },
	tend: { mana: 85, power: 1.5, text: (n) => x(`Đồng đội trong 2 ô hồi dần ${n} HP trong 5 giây.`, `2マス以内の味方のHPを5秒かけて${n}回復。`) },
	rest: { mana: 80, power: 0, text: () => x('Hồi 35% HP trong 3 giây, trong lúc đó giảm 25% sát thương nhận vào.', '3秒かけてHPを35%回復し、その間の被ダメージを25%軽減。') },
	grow: { mana: 80, power: 4.5, text: formText(10144) },
	stance: { mana: 80, power: 3.8, text: formText(10098) }
};
/** Chiêu tính theo sức hồi máu thay vì sức tấn công. */
export const CARE_SKILLS: ReadonlySet<SkillKind> = new Set(['guard', 'heal', 'tend']);

/** Phần thêm nào mạnh thì đòn chính nhẹ đi một chút, để không em nào chỉ có lợi. */
const RIDERS: Readonly<Record<Rider, { readonly toll: number; readonly text: Text }>> = {
	stun: { toll: 0.72, text: x('Địch trúng đòn bị choáng 1,3 giây.', '命中した敵は1.3秒気絶。') },
	mark: { toll: 0.85, text: x('Địch trúng đòn chịu thêm 25% sát thương trong 6 giây.', '命中した敵の被ダメージが6秒間25%増加。') },
	burn: { toll: 0.8, text: x('Để lại vết cháy, gây thêm nửa sát thương đó trong 5 giây.', 'さらに5秒かけてその半分の持続ダメージ。') },
	weak: { toll: 0.92, text: x('Địch trúng đòn gây ít sát thương hơn 30% trong 6 giây.', '命中した敵の与ダメージが6秒間30%低下。') },
	pierce: { toll: 0.88, text: x('Bỏ qua hoàn toàn giáp của địch.', '敵の防御力を無視する。') },
	crit: { toll: 0.75, text: x('Chắc chắn chí mạng, gây 170% sát thương.', '必ず会心が発生し、ダメージが170%になる。') },
	giant: { toll: 0.72, text: x('Địch còn càng nhiều máu càng đau, tối đa gấp đôi.', '敵の残りHPが多いほど威力が上がり、最大2倍。') },
	push: { toll: 0.88, text: x('Đẩy lùi địch 1 ô.', '敵を1マス押し戻す。') },
	haste: { toll: 0.86, text: x('Sau đó tự bắn nhanh hơn 50% trong 5 giây.', 'その後5秒間、自身の攻撃速度が50%上昇。') },
	mend: { toll: 0.86, text: x('Tự hồi 18% HP.', '自身のHPを18%回復。') },
	ward: { toll: 0.86, text: x('Kèm khiên bằng 15% HP trong 5 giây.', 'さらに最大HP15%のシールド（5秒間）。') },
	again: { toll: 0.78, text: x('Lấy lại ngay 45% năng lượng.', 'EXゲージが即座に45%戻る。') }
};
/** Chiêu tự hồi không trúng ai, nên đánh dấu những địch đang đứng sát. */
const MARK_NEARBY = x('Địch đứng sát bên chịu thêm 25% sát thương trong 6 giây.', '隣接する敵の被ダメージが6秒間25%増加。');
/** Hệ số chiêu của một em, đã trừ phần bù cho các hiệu ứng kèm theo. */
export const skillPower = ({ skill, riders }: Entry) => riders.reduce((power, it) => power * RIDERS[it].toll, SKILLS[skill].power);

/** Lời mô tả chiêu EX của một em ở mức sao này; `write` viết số theo ngôn ngữ đang dùng. */
export function skillText(entry: Entry, star: Star, write: (n: number) => string): Text {
	const { atk, care } = baseStats(entry, star);
	const rule = SKILLS[entry.skill];
	const parts = [rule.text(write(Math.round(skillPower(entry) * (CARE_SKILLS.has(entry.skill) ? care : atk)))), ...entry.riders.map((it) => (it === 'mark' && entry.skill === 'rest' ? MARK_NEARBY : RIDERS[it].text))];
	return x(parts.map((it) => it.vi).join(' '), parts.map((it) => it.ja).join(''));
}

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
