import { ARMOR_META, BULLET_META } from '../combat-meta';
import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import rows from './ex.json' with { type: 'json' };

/**
 * Chiêu EX của từng em. `ex.json` giữ đúng số liệu trong trò chơi ở cấp 5: Cost, phần trăm, số giây, tầm và góc quét.
 * Ở đây quy đổi những con số đó sang nhịp của bàn cờ và viết thành lời; cách chạy từng phần nằm ở cast.ts.
 */

/** Chỉ số có thể tăng giảm tạm thời; các loại đạn là "sát thương đạn đó". */
export type Stat =
	| 'atk' | 'spd' | 'def' | 'crit' | 'cdmg' | 'ex' | 'basic' | 'hit' | 'dodge' | 'range' | 'rapid' | 'pen'
	| 'heal' | 'resist' | 'frail' | 'dot' | 'weak' | BulletType;
export type Stats = Partial<Record<Stat, number>>;
export type Control = 'stun' | 'fear' | 'confuse' | 'taunt';
export type Ailment = 'burn' | 'chill' | 'poison' | 'cheer';

/**
 * Điều xảy ra với địch trúng đòn. `cell` là phần cộng thêm cho mỗi nấc pin, `light` là số dùng khi gặp Giáp nhẹ,
 * `only` là chỉ tác dụng lên loại giáp đó, `kin` là số dùng khi đội có từ ba học sinh cùng trường, `odds` là cơ hội xảy ra (%).
 */
export type Fx =
	| { readonly stats: Stats; readonly s: number; readonly light?: number; readonly only?: ArmorType; readonly kin?: number }
	| { readonly cc: Control; readonly s: number; readonly cell?: number; readonly only?: ArmorType; readonly odds?: number }
	| { readonly dot: Ailment; readonly pct: number; readonly s: number }
	| { readonly push: number }
	| { readonly pull: number }
	| { readonly focus: number }
	| { readonly brand: number; readonly s: number }
	| { readonly bomb: 'vali' | 'store'; readonly cap: number; readonly s: number; readonly rate?: number };

/** Một đòn: vùng trúng, số phát và các điều kiện riêng làm nó mạnh lên. */
export interface Hit {
	readonly op: 'hit';
	readonly pct: number;
	readonly area?: 'circle' | 'around' | 'fan' | 'behind' | 'arc' | 'line' | 'band' | 'cross';
	/** Bán kính hoặc tầm với, tính bằng ô; `w` là nửa bề ngang, `deg` là góc mở. */
	readonly r?: number;
	readonly w?: number;
	readonly deg?: number;
	/** Phần trăm sát thương còn lại ở rìa vòng tròn nhỏ. */
	readonly out?: number;
	/** Mục tiêu chính nhận riêng con số này. */
	readonly main?: number;
	readonly mainFx?: readonly Fx[];
	readonly shots?: number;
	readonly max?: number;
	readonly ignore?: number;
	readonly crit?: 'sure' | 'no' | 'sneak';
	/** Yếu đi bao nhiêu phần trăm sau mỗi địch bị xuyên qua, thấp nhất còn `floor`. */
	readonly drop?: number;
	readonly floor?: number;
	/** Địch còn đầy máu thì nhân tới bao nhiêu lần. */
	readonly hp?: number;
	/** Từ bấy nhiêu địch trong vùng trở lên thì dùng con số thứ hai. */
	readonly crowd?: readonly [number, number];
	readonly cell?: readonly number[];
	readonly rage?: number;
	readonly shell?: readonly [number, number];
	readonly spend?: number;
	readonly medal?: readonly [number, number];
	readonly kills?: readonly [number, number];
	readonly wane?: readonly [number, number];
	/** Hiệu ứng chỉ có khi bạn này cùng đội. */
	readonly pal?: readonly [string, Fx];
	readonly fx?: readonly Fx[];
	/** Hiệu ứng gây ra trước khi tính sát thương. */
	readonly pre?: readonly Fx[];
	/** Địch càng yếu máu càng đau, tối đa bấy nhiêu lần; khi đó nhắm địch yếu máu nhất. */
	readonly low?: number;
	/** Nhắm địch nhiều máu nhất. */
	readonly top?: number;
	/** Trúng từ bấy nhiêu địch thì dùng con số tương ứng; `sick` thì đếm số hiệu ứng xấu trên từng địch. */
	readonly tiers?: readonly (readonly [number, number])[];
	readonly sick?: readonly (readonly [number, number])[];
	/** Sát thương đi thẳng qua khiên. */
	readonly bare?: number;
	/** Cơ hội (%) gây thêm bấy nhiêu phần trăm. */
	readonly luck?: readonly [number, number];
	/** Gây thêm cho xe cộ và vật triệu hồi. */
	readonly big?: number;
	/** Bắn đúng mục tiêu của phần trước. */
	readonly same?: number;
}
/**
 * Ai được nhận: `ally` là đồng đội hợp nhất, `ace` là chính em vừa nhận phần trước, `rear` là những em đứng sau cùng,
 * `weak` là những em yếu máu nhất, `crew` là những em vừa được đưa đi. Special đứng ngoài bàn nên `r` tính từ chỗ đông đồng đội nhất.
 */
export interface Reach {
	readonly to: 'self' | 'ally' | 'ace' | 'others' | 'allies' | 'near' | 'rear' | 'weak' | 'crew';
	readonly r?: number;
	readonly count?: number;
	readonly self?: number;
}
export interface Mode {
	readonly op: 'mode';
	/** Đòn đánh thường đổi thành bấy nhiêu phần trăm, hoặc cộng thêm. */
	readonly set?: number;
	readonly add?: number;
	readonly s?: number;
	readonly shots?: number;
	readonly pile?: number;
	readonly stats?: Stats;
	readonly fan?: readonly [number, number];
	readonly nth?: readonly [number, number];
	readonly heal?: number;
	readonly range?: number;
	readonly burst?: number;
	readonly third?: number;
	readonly hunt?: number;
	readonly drone?: number;
	readonly do?: readonly Op[];
}
/** Xe hoặc vật triệu hồi lái vào sân: HP, sức bắn, sức hồi máu tính theo phần trăm của em gọi ra. Các nhịp `every` là số giây thật. */
export interface Ride {
	readonly op: 'ride';
	readonly hp: number;
	readonly atk: number;
	readonly care?: number;
	readonly range: number;
	/** Số phát mỗi giây; 0 là không bắn thường. */
	readonly rate: number;
	readonly s: number;
	readonly last?: number;
	/** Chỉ số riêng cộng thêm cho xe. */
	readonly stats?: Stats;
	/** Đứng yên một chỗ. */
	readonly still?: number;
	/** Đứng ở hàng đầu thay vì giữa đám đông. */
	readonly lead?: number;
	/** Có từ lúc vào trận, không phải do chiêu gọi ra. */
	readonly start?: number;
	/** Đòn riêng: mấy giây một lần, hoặc cứ mấy phát bắn thường; `mend` là phần tự hồi sau mỗi đòn. */
	readonly gun?: { readonly every?: number; readonly shots?: number; readonly mend?: number; readonly do: Op };
	readonly aura?: { readonly stats: Stats; readonly r: number };
	/** Hồi máu đều đặn cho phe mình đứng gần; nhiều con số thì mỗi lần ra một số ngẫu nhiên và chỉ cho em yếu máu nhất. */
	readonly pulse?: { readonly pct: readonly number[]; readonly every: number; readonly r: number };
	/** Tiếp sức cho một đồng đội theo nhịp. */
	readonly boost?: { readonly stats: Stats; readonly every: number; readonly s: number };
}
export type Op =
	| Hit
	| Ride
	| Mode
	| (Reach & { readonly op: 'buff'; readonly stats: Stats; readonly s: number; readonly plan?: number; readonly last?: number })
	| (Reach & { readonly op: 'heal'; readonly pct: number; readonly over?: number; readonly clean?: number })
	| (Reach & { readonly op: 'shield'; readonly pct: number; readonly s: number })
	| (Reach & { readonly op: 'regen'; readonly pct: number; readonly every: number; readonly s: number; readonly lost?: number; readonly grow?: number })
	| (Reach & { readonly op: 'clean' })
	| (Reach & { readonly op: 'cut'; readonly amount: number })
	| { readonly op: 'curse'; readonly area?: 'around'; readonly r?: number; readonly fx: readonly Fx[] }
	| { readonly op: 'hop'; readonly pct: number; readonly hops: number; readonly drop?: number; readonly fx?: readonly Fx[] }
	| { readonly op: 'salvo'; readonly pct: number; readonly count: number; readonly splash?: number; readonly r?: number; readonly burst?: number; readonly held?: readonly [number, number]; readonly pal?: readonly [string, Fx]; readonly fx?: readonly Fx[] }
	| { readonly op: 'rain'; readonly pct: number; readonly spots: number }
	| { readonly op: 'series'; readonly steps: readonly Hit[] }
	| { readonly op: 'random'; readonly of: readonly Hit[] }
	| { readonly op: 'every'; readonly n: number; readonly do: readonly Op[] }
	| { readonly op: 'refund'; readonly each: number }
	| { readonly op: 'stack'; readonly stat: 'atk'; readonly each: number; readonly max: number; readonly r: number }
	| { readonly op: 'gift'; readonly stat: BulletType; readonly each: number; readonly max: number; readonly s: number; readonly r: number }
	| { readonly op: 'recon'; readonly each: number; readonly max: number; readonly s: number; readonly r: number; readonly last?: number }
	| { readonly op: 'pay'; readonly pct: number; readonly current?: number }
	| { readonly op: 'leap'; readonly to: 'foe' | 'weak' | 'front' }
	| { readonly op: 'gather'; readonly count: number }
	| { readonly op: 'cost'; readonly amount: number }
	| { readonly op: 'half'; readonly uses: number }
	| { readonly op: 'freight'; readonly amount: number }
	| { readonly op: 'encore'; readonly times: number; readonly amount: number }
	| { readonly op: 'duel'; readonly pct: number; readonly each: number; readonly duel: number; readonly max: number }
	| { readonly op: 'battery'; readonly main: Hit; readonly side: number; readonly times: readonly number[]; readonly w: number; readonly r: number }
	| { readonly op: 'device'; readonly stats: Stats; readonly r: number; readonly s: number; readonly pct: number; readonly store: number; readonly cap: number }
	| { readonly op: 'suit'; readonly stats: Stats; readonly uses: number; readonly do: readonly Hit[]; readonly bonus: readonly number[] }
	| { readonly op: 'steps'; readonly costs: readonly number[]; readonly do: readonly Hit[] }
	| { readonly op: 'aid'; readonly foe: Hit; readonly ally: Op }
	| { readonly op: 'bless'; readonly heal: number; readonly pct: number }
	| { readonly op: 'feed'; readonly pcts: readonly number[] }
	| { readonly op: 'pray'; readonly pct: number }
	| { readonly op: 'cover'; readonly hp: number }
	| { readonly op: 'mend'; readonly pct: number; readonly s: number; readonly max: number }
	| { readonly op: 'zone'; readonly pct?: number; readonly care?: number; readonly every?: number; readonly stats?: Stats; readonly s: number; readonly r: number; readonly smoke?: number; readonly lane?: number; readonly look?: 'gas' | 'ice' }
	| { readonly op: 'mine'; readonly pct: number; readonly r: number; readonly s: number }
	| { readonly op: 'aura'; readonly stats: Stats; readonly r: number; readonly s: number; readonly last?: number }
	/** Special bước vào sân cổ vũ: tới nơi thì hồi máu, đứng đó thì cả đội quanh mình mạnh lên. `cheer` là phần tiếp sức lặp lại. */
	| { readonly op: 'visit'; readonly heal: number; readonly stats: Stats; readonly r: number; readonly s: number; readonly last?: number; readonly cheer?: { readonly stats: Stats; readonly every: number; readonly s: number } }
	| { readonly op: 'carry'; readonly count: number }
	| { readonly op: 'herd'; readonly count: number; readonly fx: readonly Fx[] }
	| { readonly op: 'copy' }
	| { readonly op: 'loan'; readonly amount: number; readonly s: number }
	| { readonly op: 'perk'; readonly stats: Stats; readonly uses: number; readonly s: number }
	| { readonly op: 'purge'; readonly stats: Stats; readonly times: number; readonly s: number; readonly last?: number }
	| { readonly op: 'fans'; readonly stats: Stats; readonly plan: number; readonly help: number; readonly count: number; readonly need: number; readonly s: number; readonly last?: number }
	| { readonly op: 'wall'; readonly hp: number; readonly atk: number; readonly s: number }
	| { readonly op: 'summon'; readonly what: 'peroro' | 'launcher' | 'gang'; readonly hp?: number; readonly s: number; readonly max?: number; readonly taunt?: number }
	| { readonly op: 'tactical'; readonly pct: number; readonly s: number; readonly mend: number; readonly max: number; readonly back: number; readonly stun: number; readonly atk: number; readonly for: number }
	| { readonly op: 'fires'; readonly pct: number; readonly spots: number; readonly every: number; readonly s: number }
	| { readonly op: 'swap'; readonly a: Op; readonly b: Op }
	| { readonly op: 'charge'; readonly pct: number };

/** Thứ em ấy gom trong trận: nấc pin, Việc ác, Huân chương, Cầu nguyện… */
export interface Token {
	/** Gom khi địch gục, khi chính mình hạ địch, khi đồng đội tung EX, theo Cost đồng đội đã dùng, hoặc khi bạn được chọn tung EX. */
	readonly on?: 'kill' | 'own-kill' | 'ally' | 'ally-cost' | 'fan';
	readonly each?: number;
	/** Bao nhiêu lần (hoặc bao nhiêu giây) thì được một. */
	readonly every?: number;
	readonly start?: number;
	readonly max: number;
}
export interface Ex {
	readonly id: number;
	/** Cost thật của chiêu. */
	readonly cost: number;
	/** Sức tấn công, sức hồi máu thật so với mức trung bình; tỉ lệ chí mạng thật (%). */
	readonly atk: number;
	readonly care: number;
	readonly crit: number;
	/** Độ dài động tác, 30 khung là một giây. */
	readonly frames: number;
	readonly ops: readonly Op[];
	readonly token?: Token;
	/** Cost của các lần sau khi đã đổi trạng thái (Neru đấu tay đôi, Toki mặc Abi-Eshuh). */
	readonly next?: number;
	/** Cứ lần thứ mấy thì dùng một chiêu khác: Cost, chiêu, số lần của một vòng. */
	readonly third?: readonly [number, readonly Op[], number?];
	/** Vật triệu hồi có sẵn từ đầu trận, và chiêu dùng khi nó còn đứng. */
	readonly pet?: Ride;
	readonly pack?: readonly Op[];
	/** Chiêu của dạng thứ hai. */
	readonly form?: readonly [number, readonly Op[]];
	readonly shift?: 'grow' | 'stance';
	/** Dồn thêm được mấy Cost, mỗi Cost mạnh thêm bao nhiêu phần trăm. */
	readonly over?: readonly [number, number];
	/** Bắn xong nạp đạn ngay. */
	readonly reload?: number;
	/** Còn token thì được hoàn một phần năng lượng. */
	readonly again?: number;
	/** Đủ một nấc thì nhận chỉ số này. */
	readonly gauge?: { readonly atk: number; readonly s: number };
	/** Nổi giận theo chu kỳ: bao lâu một lần, kéo dài bao lâu. */
	readonly rage?: readonly [number, number];
	readonly dodge?: number;
	/** Kỹ năng phụ thật của Special 5 vàng: cả đội được cộng suốt trận; `regen` là tốc độ nạp năng lượng. */
	readonly sub?: { readonly atk?: number; readonly cdmg?: number; readonly regen?: number };
	/**
	 * Chỉnh cho hợp với giá tiền: `tune` nhân vào sức của chiêu, `body` nhân vào HP và sức bắn. Phần trăm trong mô tả vẫn là số thật.
	 * Special không bắn thường nên `body` nhân vào tốc độ nạp năng lượng, còn HP của xe và vật che chắn đi theo `tune`.
	 */
	readonly tune?: number;
	readonly body?: number;
}
/** Các phần trăm tăng giảm giữ đúng số thật ở 1 sao, lên sao thì mạnh thêm bấy nhiêu lần. */
export const SWELL: Readonly<Record<1 | 2 | 3, number>> = { 1: 1, 2: 1.2, 3: 1.5 };
export const swell = (stats: Stats, star: 1 | 2 | 3): Stats => Object.fromEntries(Object.entries(stats).map(([stat, value]) => [stat, stat === 'range' ? value : value * SWELL[star]]));
export const EX: ReadonlyMap<number, Ex> = new Map((rows as unknown as readonly Ex[]).map((it) => [it.id, it]));

/* ---------- Đổi số thật sang nhịp bàn cờ ---------- */

/** Một Cost cần bấy nhiêu năng lượng; mỗi phát bắn được 10. */
export const COST_MANA = 14;
/** Một trận cờ dài chừng 20 giây còn một trận thật dài gấp năm, nên hiệu ứng cũng ngắn lại theo. */
const between = (low: number, n: number, high: number) => Math.round(Math.min(high, Math.max(low, n)) * 10) / 10;
export const lasting = (s: number) => between(3, s * 0.25, 12);
/** Chiêu chỉ tăng chỉ số thì không có sát thương để chỉnh cho hợp giá, nên chỉnh bằng thời gian kéo dài (`last`). */
export const boonTime = ({ s, last = 1 }: { readonly s: number; readonly last?: number }) => Math.round(lasting(s) * last * 10) / 10;
/** Nhịp của xe và vật triệu hồi, cũng ngắn lại như mọi hiệu ứng khác. */
export const beat = (s: number) => between(0.8, s * 0.25, 12);
export const holding = (s: number) => between(0.7, s * 0.33, 2.4);
/** Dấu ấn và quả bom phải nằm lại đủ lâu mới gom được sát thương. */
export const brewing = (s: number) => between(4, s * 0.25, 7);
/** Phần của một chiêu ứng với 100% sức tấn công, hoặc 100% sức hồi máu, ở quân giá 1 sao 1. */
export const EX_BASE = 17;
export const CARE_BASE = 40;
export const WARD_BASE = 70;
/** Tăng "khắc hệ" cộng vào hệ số 200% có sẵn, nên phần lợi thật bằng một nửa; trên bàn cờ thì đạn khác loại cũng được chia một phần. */
export const BULLET_GAIN = 0.5;
export const BULLET_OTHER = 0.5;
/** Bắn chính xác hơn thì ít trượt, và ít viên đi chệch nên đòn đánh thường cũng mạnh thêm chừng này. */
export const HIT_GAIN = 0.4;
/** Mỗi phát trên bàn cờ thay cho một loạt nhiều viên trong trò chơi. */
export const VOLLEY = 4;
/** 100% phòng thủ ứng với bấy nhiêu điểm giáp: bị phá thì thấm hơn, tăng thêm thì vững hơn. */
export const armorOf = (pct: number) => pct * (pct < 0 ? 0.6 : 1);
export const rangeStep = (pct: number) => Math.round(pct / 30);
/** Thời gian tung một chiêu, và lúc chiêu trúng, theo độ dài động tác thật. */
export const castTime = ({ frames }: Ex, prep = false) => between(prep ? 0.7 : 1.1, (0.9 + frames / 150) * (prep ? 0.5 : 1), 2.4);
export const HIT_AT = 0.55;
/** Số giây giữa các phát của chiêu bắn nhiều nhịp. */
export const SERIES_GAP = 0.8;
/** Tổng phần trăm của hiệu ứng kéo dài: trong trò chơi cứ 4 giây tính một lần. */
export const dotTotal = ({ pct, s }: { readonly pct: number; readonly s: number }) => pct * (s / 4);
export const regenTotal = ({ pct, s, every }: { readonly pct: number; readonly s: number; readonly every: number }) => pct * Math.floor(s / every);

/* ---------- Viết thành lời ---------- */

type Write = (n: number) => string;
const x = (vi: string, ja: string): Text => ({ vi, ja });
const join = (parts: readonly Text[], vi: string, ja: string): Text => x(parts.map((it) => it.vi).join(vi), parts.map((it) => it.ja).join(ja));
const round = (n: number) => Math.round(n * 10) / 10;
const p = (n: number): Text => x(`${String(round(Math.abs(n))).replace('.', ',')}%`, `${round(Math.abs(n))}%`);
const sec = (n: number): Text => x(`${String(round(n)).replace('.', ',')} giây`, `${round(n)}秒`);

const STAT_NAME: Readonly<Record<Exclude<Stat, BulletType | 'resist' | 'frail' | 'pen' | 'rapid' | 'range' | 'dot' | 'weak'>, Text>> = {
	atk: x('sức tấn công', '攻撃力'), spd: x('tốc độ bắn', '攻撃速度'), def: x('phòng thủ', '防御力'), crit: x('tỉ lệ chí mạng', '会心率'),
	cdmg: x('sát thương chí mạng', '会心ダメージ'), ex: x('sát thương EX', 'EXダメージ'), basic: x('sát thương đòn đánh thường', '通常攻撃ダメージ'),
	hit: x('độ chính xác', '命中率'), dodge: x('né tránh', '回避率'), heal: x('máu được hồi', '被回復量')
};
/** "+20% sức tấn công" với phe mình, "giảm 20% sức tấn công" với địch. */
function statText(stat: Stat, value: number): Text {
	const n = p(value);
	if (stat === 'rapid') return x(`+${n.vi} tốc độ bắn (bắn liền không nghỉ)`, `攻撃速度+${n.ja}（間隔なしの連射）`);
	if (stat === 'pen') return x(`đòn đánh bỏ qua ${n.vi} giáp`, `防御力を${n.ja}無視`);
	if (stat === 'range') return x(`${value > 0 ? '+' : '−'}${Math.abs(rangeStep(value))} ô tầm bắn`, `射程${value > 0 ? '+' : '−'}${Math.abs(rangeStep(value))}マス`);
	if (stat === 'resist') return x(`dễ bị chí mạng thêm ${n.vi}`, `会心を受ける確率+${n.ja}`);
	if (stat === 'frail') return x(`chịu thêm ${n.vi} sát thương chí mạng`, `被会心ダメージ+${n.ja}`);
	if (stat === 'weak') return x(`chịu thêm ${p(value * BULLET_GAIN).vi} sát thương từ đạn khắc giáp`, `弱点属性の被ダメージ+${p(value * BULLET_GAIN).ja}`);
	if (stat === 'hit' && value > 0) return x(`+${n.vi} độ chính xác (đòn đánh thường mạnh thêm ${p(value * HIT_GAIN).vi})`, `命中率+${n.ja}（通常攻撃ダメージも+${p(value * HIT_GAIN).ja}）`);
	if (stat === 'dot') return x(`chịu thêm ${n.vi} sát thương từ cháy, ớn lạnh và độc`, `受ける持続ダメージ+${n.ja}`);
	const name = stat in STAT_NAME ? STAT_NAME[stat as keyof typeof STAT_NAME] : null;
	if (!name) {
		const bullet = BULLET_META[stat as BulletType].label;
		const gain = p(value * BULLET_GAIN);
		return x(`+${gain.vi} sát thương đạn ${bullet.vi}`, `${bullet.ja}弾ダメージ+${gain.ja}`);
	}
	return value < 0 ? x(`giảm ${n.vi} ${name.vi}`, `${name.ja}−${n.ja}`) : x(`+${n.vi} ${name.vi}`, `${name.ja}+${n.ja}`);
}
const statsText = ({ spd, rapid, ...rest }: Stats): Text => {
	// Bắn liền không nghỉ cũng là bắn nhanh hơn, nên gộp làm một con số
	const all: Stats = { ...rest, ...(rapid ? { rapid: rapid + (spd ?? 0) } : spd ? { spd } : {}) };
	return join((Object.entries(all) as [Stat, number][]).map(([stat, value]) => statText(stat, value)), ', ', '、');
};

const CONTROL: Readonly<Record<Control, (s: Text) => Text>> = {
	stun: (s) => x(`choáng ${s.vi}`, `${s.ja}気絶`),
	fear: (s) => x(`hoảng sợ ${s.vi}, không làm gì được`, `${s.ja}恐怖で行動不能`),
	confuse: (s) => x(`lú lẫn ${s.vi}, quay súng bắn phe mình`, `${s.ja}混乱して味方を攻撃`),
	taunt: (s) => x(`bị khiêu khích, chỉ đánh em này trong ${s.vi}`, `${s.ja}挑発されて自身だけを狙う`)
};
const AILMENT: Readonly<Record<Ailment, Text>> = { burn: x('cháy', '火傷'), chill: x('ớn lạnh', '悪寒'), poison: x('trúng độc', '中毒'), cheer: x('choáng váng vì tiếng cổ vũ', '応援') };

interface Pen {
	/** Đổi phần trăm sức tấn công ra số sát thương, và phần trăm sức hồi máu ra số máu, khiên. */
	readonly dmg: (pct: number) => string;
	readonly care: (pct: number) => string;
	readonly ward: (pct: number) => string;
	readonly shot: (pct: number) => string;
	/** Phần trăm HP của em ấy, dùng cho xe và vật che chắn. */
	readonly body: (pct: number) => string;
	readonly id: number;
	/** Special đứng ngoài bàn nên phạm vi tính từ chỗ đông đồng đội nhất, hoặc từ vật che chắn vừa dựng. */
	readonly wing: boolean;
	readonly cover: boolean;
}
const onlyText = (armor: ArmorType | undefined, text: Text): Text => (armor ? x(`nếu mặc ${ARMOR_META[armor].label.vi} thì ${text.vi}`, `${ARMOR_META[armor].label.ja}なら${text.ja}`) : text);
function fxText(fx: Fx, pen: Pen): Text {
	if ('stats' in fx) {
		const base = onlyText(fx.only, x(`${statsText(fx.stats).vi} trong ${sec(lasting(fx.s)).vi}`, `${sec(lasting(fx.s)).ja}間${statsText(fx.stats).ja}`));
		if (fx.kin) return x(`${base.vi} (đội có từ ba học sinh Arius thì ${p(fx.kin).vi})`, `${base.ja}（アリウス生が3人以上なら${p(fx.kin).ja}）`);
		return fx.light ? x(`${base.vi} (Giáp nhẹ thì giảm tới ${p(fx.light).vi})`, `${base.ja}（軽装備には−${p(fx.light).ja}）`) : base;
	}
	if ('cc' in fx) {
		const hold = CONTROL[fx.cc](sec(holding(fx.s)));
		const base = onlyText(fx.only, fx.odds ? x(`${p(fx.odds).vi} cơ hội bị ${hold.vi}`, `${p(fx.odds).ja}の確率で${hold.ja}`) : hold);
		return fx.cell ? x(`${base.vi}, mỗi nấc pin thêm ${sec(fx.cell * 0.33).vi}`, `${base.ja}（バッテリー1段階ごとに+${sec(fx.cell * 0.33).ja}）`) : base;
	}
	if ('dot' in fx) return x(`${AILMENT[fx.dot].vi}, mất thêm ${pen.dmg(dotTotal(fx))} HP trong ${sec(lasting(fx.s)).vi}`, `${sec(lasting(fx.s)).ja}かけて${pen.dmg(dotTotal(fx))}の${AILMENT[fx.dot].ja}ダメージ`);
	if ('push' in fx) return x(`bị đẩy lùi ${fx.push} ô`, `${fx.push}マス後退`);
	if ('pull' in fx) return x('bị kéo lại gần', '引き寄せられる');
	if ('focus' in fx) return x(`bị cả đội dồn hỏa lực trong ${sec(lasting(fx.focus)).vi}`, `${sec(lasting(fx.focus)).ja}間、味方全員に集中攻撃される`);
	if ('brand' in fx) return x(`cứ mỗi phát trúng người lại chịu thêm ${pen.dmg(fx.brand * VOLLEY)} sát thương trong ${sec(brewing(fx.s)).vi}`, `${sec(brewing(fx.s)).ja}間、攻撃を受けるたびに${pen.dmg(fx.brand * VOLLEY)}の追加ダメージ`);
	if (fx.bomb === 'vali') return x('', '');
	return x(`tích lại ${fx.rate ? `${fx.rate}% ` : ''}sát thương đồng đội gây ra trong ${sec(brewing(fx.s)).vi} rồi nổ, tối đa ${pen.dmg(fx.cap)} (gục trước thì nổ sang địch gần nhất)`, `${sec(brewing(fx.s)).ja}間、味方が与えたダメージ${fx.rate ? `の${fx.rate}%` : ''}を蓄積して爆発（最大${pen.dmg(fx.cap)}、先に倒れると最も近い敵へ）`);
}
function fxLine(list: readonly Fx[] | undefined, pen: Pen, who = x('Địch trúng đòn', '命中した敵')): Text[] {
	const parts = (list ?? []).filter((fx) => !('bomb' in fx && fx.bomb === 'vali'));
	if (!parts.length) return [];
	const line = join(parts.map((fx) => fxText(fx, pen)), '; ', '、');
	return [x(`${who.vi} ${line.vi}.`, `${who.ja}：${line.ja}。`)];
}

function zoneText(it: Hit): Text {
	switch (it.area) {
		case 'circle': return it.r === 1 ? x('mục tiêu và địch đứng sát', '対象と隣接する敵') : it.r! >= 5 ? x('gần như cả đội địch', 'ほぼ全ての敵') : x(`mọi địch trong ${it.r} ô quanh mục tiêu`, `対象から${it.r}マス以内の敵全員`);
		case 'around': return it.r === 1 ? x('mọi địch đứng sát mình', '自身に隣接する敵全員') : x(`mọi địch trong ${it.r} ô quanh mình`, `自身から${it.r}マス以内の敵全員`);
		case 'fan': {
			const near = it.r! < 4;
			const some = it.max ? x(`tối đa ${it.max} địch`, `敵最大${it.max}人`) : x('mọi địch', '敵全員');
			return near ? x(`${some.vi} trong hình quạt ngay trước mặt`, `目の前の扇形範囲の${some.ja}`) : x(`${some.vi} trong hình quạt phía trước`, `前方扇形範囲の${some.ja}`);
		}
		case 'behind': return x('mục tiêu và địch ngay phía sau', '対象とその後方の敵');
		case 'arc': return x('mọi địch trong vòng cung ngang tầm mục tiêu', '対象と同じ距離の弧状範囲にいる敵全員');
		case 'line': return x('mọi địch trên một đường thẳng', '直線上の敵全員');
		case 'band': return x('mọi địch trong dải ngang quanh mục tiêu', '対象を中心とした横長の範囲の敵全員');
		case 'cross': return x('mọi địch trong hình chữ thập quanh mục tiêu', '対象を中心とした十字範囲の敵全員');
		default: return x('mục tiêu', '対象');
	}
}
function hitText(it: Hit, pen: Pen): Text[] {
	const n = pen.dmg(it.pct);
	const zone = zoneText(it);
	let text: Text;
	if (it.main) {
		const rest = it.area === 'circle' ? x('các địch đứng sát', '隣接する敵') : it.area === 'line' ? x('các địch khác trên đường đạn', '直線上の他の敵') : x('các địch khác trong hình quạt', '扇形範囲の他の敵');
		text = x(`Gây ${pen.dmg(it.main)} sát thương cho mục tiêu và ${n} cho ${rest.vi}`, `対象に${pen.dmg(it.main)}ダメージ、${rest.ja}に${n}ダメージ`);
	} else if (it.shots) text = x(`Bắn ${it.shots} phát, mỗi phát gây ${n} sát thương cho ${zone.vi}`, `${it.shots}発撃ち、1発ごとに${zone.ja}へ${n}ダメージ`);
	else if (it.out) text = x(`Gây ${n} sát thương cho mục tiêu, địch đứng sát chịu một nửa`, `対象に${n}ダメージ、隣接する敵にその半分のダメージ`);
	else if (it.low) text = x(`Gây ${n} sát thương cho địch yếu máu nhất`, `HPが最も低い敵に${n}ダメージ`);
	else if (it.top) text = x(`Gây ${n} sát thương cho địch nhiều HP nhất`, `HPが最も高い敵に${n}ダメージ`);
	else if (it.same) text = x(`Gây thêm ${n} sát thương cho ${zone.vi}`, `さらに${zone.ja}に${n}ダメージ`);
	else text = x(`Gây ${n} sát thương cho ${zone.vi}`, `${zone.ja}に${n}ダメージ`);
	const tail: Text[] = [];
	if (it.bare) tail.push(x('xuyên qua khiên', 'シールド貫通'));
	if (it.max && it.area === 'circle') tail.push(x(`tối đa ${it.max} địch`, `最大${it.max}人`));
	if (it.ignore) tail.push(x(`bỏ qua ${p(it.ignore).vi} giáp`, `防御力${p(it.ignore).ja}無視`));
	if (it.crit === 'sure') tail.push(x('chắc chắn chí mạng', '確定会心'));
	if (it.crit === 'no') tail.push(x('không thể chí mạng', '会心なし'));
	const out = [x([text.vi, ...tail.map((t) => t.vi)].join(', ') + '.', text.ja + (tail.length ? `（${tail.map((t) => t.ja).join('、')}）` : '') + '。')];
	const more = (vi: string, ja: string) => out.push(x(vi, ja));
	out.unshift(...fxLine(it.pre, pen, x('Trước khi trúng đòn,', '命中前')));
	const ladder = (list: readonly (readonly [number, number])[]) => list.slice(1);
	if (it.tiers) more(`Trúng ${ladder(it.tiers).map(([n, pct]) => `từ ${n} địch thì ${pen.dmg(pct)}`).join(', ')}.`, `命中した敵が${ladder(it.tiers).map(([n, pct]) => `${n}人以上なら${pen.dmg(pct)}`).join('、')}。`);
	if (it.sick) more(`Địch đang mang ${ladder(it.sick).map(([n, pct]) => `từ ${n} hiệu ứng xấu thì chịu ${pen.dmg(pct)}`).join(', ')}.`, `弱体状態が${ladder(it.sick).map(([n, pct]) => `${n}個以上の敵には${pen.dmg(pct)}`).join('、')}。`);
	if (it.low) more(`Mục tiêu càng yếu máu càng đau, tối đa gấp ${String(it.low).replace('.', ',')} lần.`, `対象のHPが少ないほど威力が上がる（最大${it.low}倍）。`);
	if (it.luck) more(`${it.luck[0]}% cơ hội gây thêm ${pen.dmg(it.luck[1])}.`, `${it.luck[0]}%の確率で${pen.dmg(it.luck[1])}の追加ダメージ。`);
	if (it.big) more(`Bắn trúng xe hoặc vật triệu hồi thì thêm ${pen.dmg(it.big)}.`, `乗り物や召喚物には${pen.dmg(it.big)}の追加ダメージ。`);
	if (it.hp) more(`Địch còn càng nhiều máu càng đau, tối đa ${it.hp === 2 ? 'gấp đôi' : 'gấp ba'}.`, `敵の残りHPが多いほど威力が上がる（最大${it.hp}倍）。`);
	if (it.drop) more(`Cứ xuyên qua một địch thì yếu đi ${p(it.drop).vi}, thấp nhất còn ${p(it.floor!).vi}.`, `敵を1人貫くごとに威力が${p(it.drop).ja}下がる（最低${p(it.floor!).ja}）。`);
	if (it.crowd) more(`Trong vùng có từ ${it.crowd[0]} địch trở lên thì tăng thành ${pen.dmg(it.crowd[1])}.`, `範囲内に敵が${it.crowd[0]}人以上いると${pen.dmg(it.crowd[1])}に上昇。`);
	if (it.crit === 'sneak') more('Nếu 2 giây vừa rồi không bị ai bắn trúng thì em đang “thâm nhập”: phát này chắc chắn chí mạng và đau thêm 63,8%.', '2秒間攻撃を受けていないと「潜入」状態になり、この一撃が確定会心、会心ダメージ+63.8%。');
	if (it.cell) more(`Mỗi nấc pin làm chiêu mạnh hơn: ${it.cell.slice(1).map((n) => String(n).replace('.', ',')).join(' lần, rồi ')} lần. Vào trận có sẵn 1 nấc, cứ 5 giây nạp thêm 1.`, `バッテリーの段階に応じて威力が${it.cell.slice(1).join('倍→')}倍。開始時に1段階、5秒ごとに1段階チャージ（最大2）。`);
	if (it.rage) more(`Đang nổi giận thì gây gấp ${String(it.rage).replace('.', ',')} lần; cứ 6 giây em lại nổi giận 4 giây và né giỏi hơn.`, `「怒り」中は${it.rage}倍。6秒ごとに4秒間「怒り」状態になり、回避率も上がる。`);
	if (it.shell) more(`Mỗi lần đồng đội tung EX em nhận 1 Hơi nóng đường đua (tối đa 4). Mỗi cái bắn thêm một quả đạn bằng nửa chiêu này, đủ 4 cái thì cả chiêu mạnh thêm 20%.`, '味方がEXを使うたびに「レースの熱気」を1個獲得（最大4個）。1個ごとに半分の威力の砲弾を追加し、4個なら全体の威力が20%上がる。');
	if (it.spend) more(`Có Áp lực nước thì dùng 1 cái để gây thêm ${pen.dmg(it.spend)}. Vào trận có sẵn 2, cứ 8 giây thêm 1.`, `「水圧」があれば1個使って${pen.dmg(it.spend)}の追加ダメージ。開始時に2個、8秒ごとに1個獲得。`);
	if (it.medal) more(`Mỗi địch gục cho em 1 Huân chương: +${p(it.medal[1]).vi} sát thương, tối đa ${it.medal[0]}. Đủ ${it.medal[0]} thì chiêu chắc chắn chí mạng.`, `敵が倒れるたびに「勲章」を1個獲得し、与ダメージ+${p(it.medal[1]).ja}（最大${it.medal[0]}個）。${it.medal[0]}個でこの攻撃が確定会心。`);
	if (it.kills) more(`Tự hạ đủ ${it.kills[0]} địch thì phát kế tiếp mạnh thêm ${p(it.kills[1]).vi}.`, `自身が敵を${it.kills[0]}人倒すと、次の一撃の威力が${p(it.kills[1]).ja}上がる。`);
	if (it.wane) more(`Mỗi lần dùng lại yếu đi ${pen.dmg(it.wane[0])}, tối đa ${it.wane[1]} lần.`, `使うたびに威力が${pen.dmg(it.wane[0])}下がる（最大${it.wane[1]}回）。`);
	out.push(...fxLine(it.fx, pen), ...fxLine(it.mainFx, pen, x('Mục tiêu', '対象')));
	if (it.pal) out.push(...fxLine([it.pal[1]], pen, x(`Có ${it.pal[0]} cùng đội thì địch trúng đòn`, `${PAL[it.pal[0]]}が味方にいると命中した敵`)));
	return out;
}
const PAL: Readonly<Record<string, string>> = { Momoi: 'モモイ', Midori: 'ミドリ' };

const STRONG = x('đồng đội mạnh nhất', '最も強い味方1人');
const HURT = x('đồng đội yếu máu nhất', 'HPが最も低い味方1人');
function whoText({ to, r, count = 0, self }: Reach, care = false, wing = false, cover = false): Text {
	if (cover && r) return x(`đồng đội trong ${r} ô quanh đó`, `そこから${r}マス以内の味方`);
	if (wing && r && (to === 'others' || to === 'allies')) return care
		? x(`cụm đồng đội đang mất nhiều máu nhất (trong ${r} ô)`, `HPを最も失っている味方と、その${r}マス以内の味方`)
		: x(`cụm đồng đội đông nhất (trong ${r} ô)`, `味方が最も多い場所から${r}マス以内の味方`);
	switch (to) {
		case 'weak': return x(`${count} đồng đội yếu máu nhất`, `HPが最も低い味方${count}人`);
		case 'crew': return x('các em vừa được đưa đi', '移動させた味方');
		case 'self': return x('bản thân', '自身');
		case 'ally': return care ? HURT : STRONG;
		case 'ace': return x('em đó', 'その味方');
		case 'others': return r ? x(`đồng đội trong ${r} ô`, `${r}マス以内の味方`) : x('mọi đồng đội', '自身以外の味方全員');
		case 'allies': return r ? x(`cả phe mình trong ${r} ô`, `自身と${r}マス以内の味方`) : x('cả đội', '味方全員');
		case 'near': return self ? x(`bản thân và ${count} đồng đội gần nhất`, `自身と最も近い味方${count}人`) : x(`${count} đồng đội gần nhất`, `最も近い味方${count}人`);
		case 'rear': return self ? x(`bản thân và ${count} đồng đội đứng sau cùng`, `自身と最後列の味方${count}人`) : x(`${count} đồng đội đứng sau cùng`, `最後列の味方${count}人`);
	}
}
const cap = (text: string) => text[0].toUpperCase() + text.slice(1);
const bulletNote = (stats: Stats): Text[] => (Object.keys(stats).some((key) => key in BULLET_META) ? [x('Đạn loại khác được một nửa.', '他の属性の弾は半分の効果。')] : []);

function opText(it: Op, pen: Pen): Text[] {
	switch (it.op) {
		case 'hit': return hitText(it, pen);
		case 'series': return [
			x(`Vào thế ngắm bắn rồi nã liên tiếp ba phát xuyên cả hàng: ${it.steps.map((s) => pen.dmg(s.pct)).join(', ')} sát thương.`, `射撃体勢に入り、直線上の敵を貫く3連射：${it.steps.map((s) => pen.dmg(s.pct)).join('、')}ダメージ。`),
			x(`Cứ xuyên qua một địch thì đạn yếu đi ${p(it.steps[0].drop!).vi}. Bị khống chế giữa chừng thì mất những phát còn lại.`, `敵を1人貫くごとに威力が${p(it.steps[0].drop!).ja}下がる。途中で行動不能になると残りの射撃は失われる。`)
		];
		case 'random': return [
			x(`Ném một quả bom ngẫu nhiên trong ba loại vào mọi địch trong ${it.of[0].r} ô quanh mục tiêu: đạn bi ${pen.dmg(it.of[0].pct)}, điện ${pen.dmg(it.of[1].pct)} hoặc lửa ${pen.dmg(it.of[2].pct)} sát thương.`, `対象から${it.of[0].r}マス以内の敵へ、3種類のうちランダムな爆弾を投げる：銃弾${pen.dmg(it.of[0].pct)}、電界${pen.dmg(it.of[1].pct)}、爆炎${pen.dmg(it.of[2].pct)}ダメージ。`)
		];
		case 'hop': return [
			x(`Gây ${pen.dmg(it.pct)} sát thương rồi nảy sang địch gần đó chưa bị trúng, tối đa ${it.hops} lần${it.drop ? `, mỗi lần nảy yếu đi ${p(it.drop).vi}` : ''}.`, `${pen.dmg(it.pct)}ダメージを与え、近くのまだ当たっていない敵へ最大${it.hops}回跳ね返る${it.drop ? `（跳ねるたびに${p(it.drop).ja}減少）` : ''}。`),
			...fxLine(it.fx, pen)
		];
		case 'salvo': {
			const lines = [
				it.burst
					? x(`Phóng lựu lần lượt vào ${it.count} địch gần nhất, mỗi quả gây ${pen.dmg(it.pct)} sát thương lan.`, `近くの敵${it.count}人へ順に榴弾を撃ち、それぞれ${pen.dmg(it.pct)}範囲ダメージ。`)
					: x(`Lần lượt bắn tối đa ${it.count} địch gần nhất, mỗi em chịu ${pen.dmg(it.pct)} sát thương${it.splash ? `, địch đứng sát chịu ${pen.dmg(it.splash)}` : ''}.`, `近くの敵最大${it.count}人を順に撃ち、それぞれ${pen.dmg(it.pct)}ダメージ${it.splash ? `、隣接する敵に${pen.dmg(it.splash)}ダメージ` : ''}。`),
				...fxLine(it.fx, pen)
			];
			if (it.held) lines.push(x(`Địch đang bị khống chế thì chịu ${pen.dmg(it.held[0])} và choáng ${sec(holding(it.held[1])).vi}.`, `すでに行動不能の敵には${pen.dmg(it.held[0])}ダメージと${sec(holding(it.held[1])).ja}気絶。`));
			if (it.pal) lines.push(...fxLine([it.pal[1]], pen, x(`Có ${it.pal[0]} cùng đội thì địch trúng đòn`, `${PAL[it.pal[0]]}が味方にいると命中した敵`)));
			return lines;
		}
		case 'rain': return [x(`Dội ${it.spots} vùng nổ lên đội địch, mỗi vùng gây ${pen.dmg(it.pct)} sát thương, địch đứng sát chịu một nửa.`, `敵の上に${it.spots}か所の爆発を起こし、それぞれ${pen.dmg(it.pct)}ダメージ、隣接する敵にその半分のダメージ。`)];
		case 'curse': {
			const who = it.area ? x(`Mọi địch trong ${it.r} ô quanh mình`, `自身から${it.r}マス以内の敵全員`) : x('Mục tiêu', '対象');
			return fxLine(it.fx, pen, who);
		}
		case 'buff': {
			const who = whoText(it, false, pen.wing, pen.cover);
			const lines = [x(`${cap(who.vi)}: ${statsText(it.stats).vi} trong ${sec(boonTime(it)).vi}.`, `${who.ja}：${sec(boonTime(it)).ja}間、${statsText(it.stats).ja}。`), ...bulletNote(it.stats)];
			if (it.plan && it.to === 'near') lines.push(x(`Lần thứ ba, sáu… mạnh hơn: +${p(it.plan).vi}.`, `3回目ごとに強化され、+${p(it.plan).ja}になる。`));
			return lines;
		}
		case 'heal': {
			const who = whoText(it, true, pen.wing);
			const lines = [x(`Hồi ${pen.care(it.pct)} HP cho ${who.vi}${it.clean ? ' và xóa hiệu ứng xấu' : ''}.`, `${who.ja}のHPを${pen.care(it.pct)}回復${it.clean ? 'し、弱体状態を解除' : ''}。`)];
			if (it.over) lines.push(x(`Phần hồi dư biến thành khiên, tối đa ${p(it.over).vi} HP.`, `超過した回復量はシールドになる（最大HPの${p(it.over).ja}まで）。`));
			return lines;
		}
		case 'shield': {
			const who = whoText(it, it.to === 'ally', pen.wing);
			return [x(`${cap(who.vi)} nhận khiên ${pen.ward(it.pct)} trong ${sec(lasting(it.s)).vi}.`, `${who.ja}に${sec(lasting(it.s)).ja}間、${pen.ward(it.pct)}のシールド。`)];
		}
		case 'regen': {
			const who = whoText(it, pen.wing, pen.wing);
			const lines = [x(
				`${cap(who.vi)} hồi dần ${pen.care(regenTotal(it))} HP trong ${sec(lasting(it.s)).vi}${it.lost ? ', càng mất nhiều máu hồi càng nhanh' : ''}.`,
				`${who.ja}のHPを${sec(lasting(it.s)).ja}かけて${pen.care(regenTotal(it))}回復${it.lost ? '（失ったHPが多いほど回復量が増える）' : ''}。`
			)];
			if (it.grow) lines.push(x(`Mỗi lần tung lại, lượng hồi tăng thêm ${pen.care(it.grow * Math.floor(it.s / it.every))}.`, `使うたびに回復量が${pen.care(it.grow * Math.floor(it.s / it.every))}増える。`));
			return lines;
		}
		case 'clean': return [x(`Xóa hiệu ứng xấu cho ${it.to === 'self' ? 'bản thân' : 'một đồng đội'}.`, `${it.to === 'self' ? '自身' : '味方1人'}の弱体状態を解除。`)];
		case 'cut': return [x(`EX kế tiếp của ${whoText(it).vi} bớt ${it.amount} Cost.`, `${whoText(it).ja}の次のEXのコスト−${it.amount}。`)];
		case 'every': return [x(`Cứ ${it.n} lần tung EX: `, `EXを${it.n}回使うごとに：`), ...it.do.flatMap((op) => opText(op, pen))];
		case 'refund': return [x(`Đội mình cứ hạ 2 địch thì em có 1 Việc ác (tối đa 6); mỗi cái hoàn lại ${String(it.each).replace('.', ',')} Cost.`, `味方が敵を2人倒すたびに「悪行」を1個獲得（最大6個）。1個につき${it.each}コストが戻る。`)];
		case 'stack': return [x(`Mỗi đồng đội được tiếp sức cho em thêm ${p(it.each).vi} sức tấn công tới hết trận, tối đa ${it.max} lần.`, `強化した味方1人につき、自身の攻撃力が戦闘終了まで+${p(it.each).ja}（最大${it.max}回）。`)];
		case 'gift': {
			const bullet = BULLET_META[it.stat].label;
			return [x(`Kèm Phước lành đêm thánh: +${p(it.each * BULLET_GAIN).vi} sát thương đạn ${bullet.vi}, mỗi lần nhận lại cộng dồn (tối đa ${it.max}).`, `さらに「聖夜の祝福」：${bullet.ja}弾ダメージ+${p(it.each * BULLET_GAIN).ja}、受けるたびに重複（最大${it.max}個）。`)];
		}
		case 'recon': return [x(`Cứ mỗi em bắn chính nhận được lại cộng thêm ${p(it.each).vi} sát thương EX cho cả nhóm, tối đa ${it.max} em.`, `受けたアタッカー1人につき、全員のEXダメージがさらに+${p(it.each).ja}（最大${it.max}人）。`)];
		case 'pay': return [it.current ? x(`Đổi lại mất ${p(it.pct).vi} HP đang có.`, `代わりに現在のHPを${p(it.pct).ja}失う。`) : x(`Đổi lại mất ${p(it.pct).vi} HP tối đa, nhưng không vì thế mà gục.`, `代わりに最大HPの${p(it.pct).ja}を失う（これで倒れることはない）。`)];
		case 'leap': return [it.to === 'weak' ? x('Lao tới cạnh địch yếu máu nhất.', 'HPが最も低い敵の隣へ飛び込む。') : x('Lao tới sát địch.', '敵の目の前へ移動。')];
		case 'gather': return [x(`Kéo tối đa ${it.count} đồng đội chưa có địch trong tầm tới cạnh mình.`, `射程内に敵がいない味方を最大${it.count}人、自身の隣へ移動させる。`)];
		case 'cost': return [x(`Cộng ${String(it.amount).replace('.', ',')} Cost cho đồng đội sắp tung được EX.`, `次にEXを使える味方に${it.amount}コストを渡す。`)];
		case 'half': return [x(`Đồng đội có EX mạnh nhất được giảm nửa Cost cho ${it.uses} lần EX kế tiếp.`, `EXが最も強い味方の、次の${it.uses}回分のEXコストを半減。`)];
		case 'freight': return [x(`Nếu em đó dồn thêm Cost được (Nozomi, Hasumi Đồ thể dục) thì cho luôn ${it.amount} Cost.`, `その味方が追加コストを使えるなら（ノゾミなど）${it.amount}コストを渡す。`)];
		case 'encore': return [x(`Sau đó tập thêm ${it.times} lượt thể dục không tốn Cost, mỗi lượt cộng ${String(it.amount).replace('.', ',')} Cost cho đồng đội sắp tung được EX.`, `その後コスト0で「ばんざい体操」を${it.times}回行い、毎回${it.amount}コストを味方に渡す。`)];
		case 'duel': return [
			x('Lần đầu chỉ tốn 1 Cost: thách đấu tay đôi với mục tiêu. Còn đấu thì chỉ nhắm em đó và chiêu tốn 4 Cost.', '最初は1コストで対象に決闘を挑む。決闘中はその敵だけを狙い、EXは4コストになる。'),
			x(`Mỗi lần tung nhận 1 Bá khí (tối đa ${it.max}) rồi gây ${pen.dmg(it.pct)} sát thương; mỗi Bá khí mạnh thêm ${p(it.each).vi}, đánh địch đang đấu mạnh thêm ${p(it.duel).vi}. Hạ xong thì tìm đối thủ mới.`, `使うたびに「気迫」を1個獲得（最大${it.max}個）し${pen.dmg(it.pct)}ダメージ。気迫1個ごとに+${p(it.each).ja}、決闘相手には+${p(it.duel).ja}。倒すと新しい相手を探す。`)
		];
		case 'battery': return [
			x(`Vào trận có sẵn 1 nấc pin. Siêu tân tinh gây ${pen.dmg(it.main.pct)} sát thương cho mục tiêu và ${pen.dmg(it.side)} cho địch trên đường thẳng, 1 nấc thì gấp đôi, 2 nấc thì gấp ba.`, `開始時にバッテリー1段階。「スーパーノヴァ」は対象に${pen.dmg(it.main.pct)}ダメージ、直線上の敵に${pen.dmg(it.side)}ダメージ。1段階で2倍、2段階で3倍になる。`),
			x('Bắn xong hết pin. Lần sau tung Thanh gươm ánh sáng để nạp 1 nấc và lấy lại ngay một nửa năng lượng.', '撃つとバッテリーは空になり、次は「光の剣」で1段階チャージしてEXゲージの半分が戻る。')
		];
		case 'device': return [
			x(`Đặt máy khuếch đại ở chỗ đông đồng đội nhất trong ${sec(lasting(it.s)).vi}, phe mình trong ${it.r} ô được: ${statsText(it.stats).vi}.`, `味方が最も多い場所に増幅装置を${sec(lasting(it.s)).ja}間設置し、${it.r}マス以内の味方：${statsText(it.stats).ja}。`),
			...bulletNote(it.stats),
			x(`Hết giờ, máy nã vào một địch ${pen.dmg(it.pct)} sát thương cộng ${it.store}% tổng sát thương đồng đội đã gây ra trong vùng.`, `終了時、敵1人に${pen.dmg(it.pct)}ダメージに加え、範囲内の味方が与えたダメージの${it.store}%を撃ち込む。`)
		];
		case 'suit': {
			const [one, , last] = it.do;
			return [
				x(`Lần đầu tốn 2 Cost để mặc Abi-Eshuh: ${statsText(it.stats).vi}.`, `最初は2コストで「アビ・エシュフ」を装着：${statsText(it.stats).ja}。`),
				x(`Trong giáp, EX tốn 5 Cost: hai phát xuyên hàng ${pen.dmg(one.pct)} sát thương, rồi một phát ${pen.dmg(last.main!)} vào mục tiêu và ${pen.dmg(last.pct)} vào địch trên đường đạn, bỏ qua ${p(last.ignore!).vi} giáp. Mỗi lần một mạnh hơn; bắn ${it.uses} lần thì cởi giáp.`, `装着中のEXは5コスト：直線上に${pen.dmg(one.pct)}ダメージを2回、続けて対象に${pen.dmg(last.main!)}、直線上の敵に${pen.dmg(last.pct)}ダメージ（防御力${p(last.ignore!).ja}無視）。使うほど強くなり、${it.uses}回で解除。`)
			];
		}
		case 'steps': return [
			x('Lần đầu tốn 2 Cost để vào thế bắn liên tục.', '最初は2コストで「連射態勢」に入る。'),
			x(`Sau đó mỗi EX gây ${pen.dmg(it.do[0].pct)} sát thương cho mục tiêu, chắc chắn chí mạng, tốn lần lượt ${it.costs.join(', ')} Cost rồi trở lại từ đầu.`, `その後のEXは対象に${pen.dmg(it.do[0].pct)}ダメージ（確定会心）。コストは${it.costs.join('→')}と変わり、最初に戻る。`)
		];
		case 'aid': return [
			x('Đội có em nguy kịch (dưới 40% HP) thì cứu em đó: ', 'HP40%未満の味方がいれば救護：'), ...opText(it.ally, pen),
			x('Còn không thì bắn địch: ', 'いなければ敵を攻撃：'), ...hitText(it.foe, pen),
			x('Cứ 8 giây nạp 1 nấc pin, tối đa 2.', '8秒ごとにバッテリーを1段階チャージ（最大2）。')
		];
		case 'bless': return [x(`Thả một quả lựu đạn thánh: phe mình đứng cạnh nhau được hồi ${pen.care(it.heal)} HP, còn địch ở trong đó chịu ${pen.dmg(it.pct)} sát thương.`, `聖なる手榴弾を投げ、範囲内の味方を${pen.care(it.heal)}回復し、敵には${pen.dmg(it.pct)}ダメージ。`)];
		case 'feed': return [x(`Đưa cơm chiên cho đồng đội yếu máu nhất rồi truyền tay tối đa ${it.pcts.length} em: hồi ${it.pcts.map(pen.care).join(', ')} HP. Em đầu và em cuối được xóa hiệu ứng xấu.`, `HPが最も低い味方にチャーハンを渡し、最大${it.pcts.length}人まで回していく：${it.pcts.map(pen.care).join('、')}回復。最初と最後の味方は弱体状態も解除。`)];
		case 'pray': return [x(`Cứ 10 điểm Cầu nguyện thì gây thêm ${pen.dmg(it.pct)} sát thương chắc chắn chí mạng, tối đa 5 lần. Vào trận có 20 điểm, đồng đội tung EX bao nhiêu Cost thì cộng bấy nhiêu điểm.`, `「祈り」10個ごとに${pen.dmg(it.pct)}の確定会心ダメージを追加（最大5回）。開始時に20個、味方がEXで使ったコスト分だけ増える。`)];
		case 'cover': return pen.wing ? [x(`Dựng vật che chắn ${pen.body(it.hp)} HP trước em đang bị nhắm nhiều nhất, đỡ đạn cho cả các em đứng sát.`, `最も狙われている味方の前に耐久${pen.body(it.hp)}の遮蔽物を設置し、隣の味方も守る。`)] : [x(`Dựng vật che chắn bền bằng ${p(it.hp).vi} HP tối đa ngay chỗ mình, đỡ đạn cho cả em đứng sát.`, `最大HPの${p(it.hp).ja}の耐久を持つ遮蔽物をその場に設置し、隣の味方も守る。`)];
		case 'mend': return [x(`Trong ${sec(lasting(it.s)).vi}, mỗi lần trúng đòn lại hồi ${pen.care(it.pct * VOLLEY)} HP.`, `${sec(lasting(it.s)).ja}間、攻撃を受けるたびにHPを${pen.care(it.pct * VOLLEY)}回復。`)];
		case 'zone': return [it.care
			? x(`Mở một vùng hồi máu ở chỗ đồng đội đang mất nhiều máu nhất: ai đứng trong ${it.r} ô được hồi tổng cộng ${pen.care(it.care * Math.floor(it.s / it.every!))} HP trong ${sec(lasting(it.s)).vi}.`, `味方がHPを最も失っている場所に回復エリアを設置：${it.r}マス以内の味方を${sec(lasting(it.s)).ja}かけて合計${pen.care(it.care * Math.floor(it.s / it.every!))}回復。`)
			: it.lane
			? x(`Phủ một vệt dài năm ô ngang chân đội địch trong ${sec(lasting(it.s)).vi}, địch đứng yên trong đó chịu tổng cộng ${pen.dmg(it.pct! * (it.s / it.every!))} sát thương.`, `敵の足元に横5マスの帯状エリアを${sec(lasting(it.s)).ja}間残し、中に居続けると合計${pen.dmg(it.pct! * (it.s / it.every!))}ダメージ。`)
			: it.look === 'ice'
			? x(`Vùng đó còn lại ${sec(lasting(it.s)).vi}: địch đứng trong đó ${statsText(it.stats!).vi}.`, `その範囲は${sec(lasting(it.s)).ja}間残り、中にいる敵は${statsText(it.stats!).ja}。`)
			: it.look === 'gas'
			? x(`Thả một đám khói thuốc xuống chỗ đông địch trong ${sec(lasting(it.s)).vi}, địch đứng yên trong ${it.r} ô chịu tổng cộng ${pen.dmg(it.pct! * (it.s / it.every!))} sát thương.`, `敵が多い場所に${sec(lasting(it.s)).ja}間薬品の煙を広げ、${it.r}マス以内に居続けると合計${pen.dmg(it.pct! * (it.s / it.every!))}ダメージ。`)
			: it.smoke
			? x(`Để lại màn khói ${sec(lasting(it.s)).vi}: địch đứng trong đó ${statsText(it.stats!).vi}.`, `${sec(lasting(it.s)).ja}間の煙幕を残し、中にいる敵は${statsText(it.stats!).ja}。`)
			: x(`Gọi mưa pháo xuống vùng quanh mục tiêu trong ${sec(lasting(it.s)).vi}, tổng cộng ${pen.dmg(it.pct! * (it.s / it.every!))} sát thương cho địch đứng yên trong đó.`, `対象の周囲に${sec(lasting(it.s)).ja}間攻撃を降らせ、範囲内の敵に合計${pen.dmg(it.pct! * (it.s / it.every!))}ダメージ。`)];
		case 'aura': {
			const time = sec(boonTime(it));
			return [pen.wing
				? pen.cover ? x(`Trong ${time.vi}, đồng đội đứng trong ${it.r} ô quanh đó được: ${statsText(it.stats).vi}.`, `${time.ja}間、そこから${it.r}マス以内の味方：${statsText(it.stats).ja}。`)
				: x(`Tạo một vùng ở chỗ đông đồng đội nhất trong ${time.vi}, ai đứng trong ${it.r} ô được: ${statsText(it.stats).vi}.`, `味方が最も多い場所に${time.ja}間エリアを設置し、${it.r}マス以内の味方：${statsText(it.stats).ja}。`)
				: x(`Trong ${time.vi}, phe mình đứng trong ${it.r} ô quanh em được: ${statsText(it.stats).vi}.`, `${time.ja}間、自身から${it.r}マス以内の味方：${statsText(it.stats).ja}。`), ...bulletNote(it.stats)];
		}
		case 'visit': return [
			x(`Bước vào sân ở chỗ đông đồng đội nhất, hồi ${pen.care(it.heal)} HP cho phe mình trong ${it.r} ô. Trong ${sec(boonTime(it)).vi}, ai đứng trong vùng đó được: ${statsText(it.stats).vi}.`, `味方が最も多い場所に登場し、${it.r}マス以内の味方を${pen.care(it.heal)}回復。${sec(boonTime(it)).ja}間、その範囲の味方：${statsText(it.stats).ja}。`),
			...(it.cheer ? [x(`Các em ấy còn được: ${statsText(it.cheer.stats).vi}.`, `さらに${statsText(it.cheer.stats).ja}。`), ...bulletNote(it.cheer.stats)] : [])
		];
		case 'ride': return rideText(it, pen);
		case 'mine': return [x(`Đặt một quả mìn ngay trước chỗ đông địch nhất. Địch tới gần thì mìn nổ, gây ${pen.dmg(it.pct)} sát thương cho mọi địch trong ${it.r} ô.`, `敵が最も多い場所の目の前に地雷を設置。敵が近づくと爆発し、${it.r}マス以内の敵全員に${pen.dmg(it.pct)}ダメージ。`)];
		case 'carry': return [it.count > 1
			? x(`Đưa tối đa ${it.count} đồng đội yếu máu nhất lùi ra xa địch, tới chỗ vẫn bắn được.`, `HPが低い順に味方最大${it.count}人を、射程を保てる範囲で敵から遠ざける。`)
			: x('Đưa đồng đội yếu máu nhất lùi ra xa địch, tới chỗ vẫn bắn được.', 'HPが最も低い味方1人を、射程を保てる範囲で敵から遠ざける。')];
		case 'herd': return [x(`Dồn tối đa ${it.count} địch lại một chỗ.`, `敵最大${it.count}人を1か所に集める。`), ...fxLine(it.fx, pen, x('Các địch đó', '集めた敵'))];
		case 'copy': return [x('Nhân bản thẻ EX của em ấy: lần tung kế tiếp được tung liền hai lần.', 'その味方のEXカードを複製：次のEXが2回連続で発動する。')];
		case 'loan': return [x(`Trong ${sec(lasting(it.s)).vi}, em ấy được vay trước tối đa ${it.amount} Cost để tung EX sớm, trả lại vào lần nạp sau. Có đồng đội gục thì hết được vay.`, `${sec(lasting(it.s)).ja}間、その味方は最大${it.amount}コストを前借りしてEXを早く使える（後のゲージから返済）。味方が倒れると前借りできなくなる。`)];
		case 'perk': return [x(`Mỗi lần dùng EX giảm giá đó, em ấy còn được: ${statsText(it.stats).vi} trong ${sec(lasting(it.s)).vi}.`, `そのEXを使うたびに、その味方：${sec(lasting(it.s)).ja}間${statsText(it.stats).ja}。`)];
		case 'purge': return [x(`Xóa hiệu ứng xấu cho một đồng đội, rồi cả đội ${statsText(it.stats).vi} trong ${sec(boonTime(it)).vi}. Nếu vừa xóa được thì phần tăng gấp ${it.times} lần.`, `味方1人の弱体状態を解除し、味方全員に${sec(boonTime(it)).ja}間${statsText(it.stats).ja}。解除に成功すると効果が${it.times}倍。`)];
		case 'fans': return [
			x(`Vào trận, em chọn ${it.count} đồng đội bắn mạnh nhất làm bạn. EX cho hai bạn ấy ${statsText(it.stats).vi} trong ${sec(boonTime(it)).vi}.`, `戦闘開始時に最も強いアタッカー${it.count}人を「お友達」に選ぶ。EXでお友達に${sec(boonTime(it)).ja}間${statsText(it.stats).ja}。`),
			x(`Mỗi lần một bạn tung EX, em gom 3 điểm; đủ ${it.need} điểm thì từ đó về sau sát thương chí mạng tăng thành ${p(it.plan).vi}.`, `お友達がEXを使うたびに3ポイント獲得し、${it.need}ポイントで以降の会心ダメージが${p(it.plan).ja}に強化される。`),
			x(`“Ibuki cũng giúp!”: thêm ${p(it.help).vi} sát thương chí mạng nữa, hai bạn cùng khoa thì thêm ${p(it.help * 2).vi}.`, `「イブキも手伝う！」：会心ダメージさらに+${p(it.help).ja}、2人のクラスが同じなら+${p(it.help * 2).ja}。`)
		];
		case 'wall': return [x(`Dựng khiên lớn bằng ${p(it.hp).vi} HP tối đa cộng ${pen.dmg(it.atk)} trong ${sec(WALL_TIME).vi}, phòng thủ cũng tăng.`, `${sec(WALL_TIME).ja}間、最大HPの${p(it.hp).ja}+${pen.dmg(it.atk)}の大盾を構え、防御力も上がる。`)];
		case 'summon': {
			const s = sec(lasting(it.s));
			if (it.what === 'peroro') return [x(`Búp bê Peroro xuất hiện trong ${s.vi} với HP bằng ${p(it.hp!).vi} HP của em và khiêu khích địch xung quanh.`, `最大HPの${p(it.hp!).ja}のHPを持つペロロ人形が${s.ja}間出現し、周囲の敵を挑発する。`)];
			if (it.what === 'launcher') return [
				x(`Dựng một bệ pháo hoa trong ${s.vi} (tối đa ${it.max} bệ), HP bằng ${p(it.hp!).vi} HP của em.`, `最大HPの${p(it.hp!).ja}のHPを持つ花火発射台を${s.ja}間設置（最大${it.max}個）。`),
				x(`Em bắn đủ ${LAUNCH_SHOTS} phát thì mọi bệ cùng phóng, mỗi quả gây ${pen.dmg(LAUNCH)} sát thương.`, `${LAUNCH_SHOTS}回攻撃するたびに全ての発射台が花火を打ち上げ、1発${pen.dmg(LAUNCH)}ダメージ。`)
			];
			return [x(`Gọi một thành viên băng Helmet vào đánh cùng trong ${s.vi} (tối đa ${it.max}): lần lượt súng săn, súng trường, súng ngắm.`, `ヘルメット団を${s.ja}間1人呼び出す（最大${it.max}人）：SG、AR、SRの順。`)];
		}
		case 'tactical': return [
			x(`Giơ khiên chiến thuật ${pen.ward(it.pct)} trong ${sec(TACTICAL).vi}. Khi đó em không bắn, nhưng mỗi lần trúng đòn khiên lại đầy thêm ${pen.ward(it.mend * TACTICAL_MEND)}.`, `${sec(TACTICAL).ja}間、${pen.ward(it.pct)}の戦術盾を構える。その間は攻撃しないが、攻撃を受けるたびに盾が${pen.ward(it.mend * TACTICAL_MEND)}回復する。`),
			x(`Hạ khiên xuống thì hồi máu bằng nửa phần khiên còn lại và làm một địch choáng ${sec(holding(it.stun)).vi}. Giữ được khiên tới cùng thì cả đội +${p(it.atk).vi} sức tấn công trong ${sec(lasting(it.for)).vi}.`, `盾を下ろすと残量の半分だけHPを回復し、敵1人を${sec(holding(it.stun)).ja}気絶させる。最後まで盾を保てば味方全員の攻撃力+${p(it.atk).ja}（${sec(lasting(it.for)).ja}間）。`)
		];
		case 'fires': return [x(`Rải ${it.spots} đám cháy dưới chân đội địch trong ${sec(lasting(it.s)).vi}; đứng yên trong một đám thì chịu tổng cộng ${pen.dmg(it.pct * (it.s / it.every))} sát thương. Tung lần nữa thì các đám cũ tắt.`, `敵の足元に${it.spots}か所の炎を${sec(lasting(it.s)).ja}間残し、中に居続けると合計${pen.dmg(it.pct * (it.s / it.every))}ダメージ。再使用すると前の炎は消える。`)];
		case 'swap': return [...opText(it.a, pen), x('Lần sau đổi lại: ', '次は切り替わって：'), ...opText(it.b, pen), x('Cứ thế luân phiên.', '以降は交互に切り替わる。')];
		case 'charge': return [x(`Lao tới, húc văng địch trên đường và gây ${pen.dmg(it.pct)} sát thương.`, `前進し、ぶつかった敵を押し戻して${pen.dmg(it.pct)}ダメージ。`)];
		case 'mode': return modeText(it, pen);
	}
}
/** Tên xe và vật triệu hồi như trong trò chơi. */
const RIDE_NAME: Readonly<Record<number, Text>> = {
	20005: x('Xe tăng Crusader', '「クルセイダーちゃん」'), 20016: x('Xe tăng Toramaru', '「虎丸」'), 20009: x('Xe tăng Thanh Trừng số 1', '「粛清君1号」'),
	20012: x('Xe cấp cứu số 11', '「緊急車両11号」'), 20034: x('Xe đẩy cơm trường', '「給食推進車両」'), 20054: x('Xe lăn dã ngoại', '「屋外用車椅子」'),
	26007: x('Trực thăng Amagumo', '「雨雲号」'), 23004: x('Tháp pháo Rai-chan', '「雷ちゃん」'), 20047: x('Kikyou nằm võng', '「ハンモック」のキキョウ'),
	20010: x('Nodoka', 'ノドカ'), 20051: x('Thermite Pink', '「テルミットピンク」'), 26017: x('Xe Koinu', '「子犬号」')
};
function rideText(it: Ride, pen: Pen): Text[] {
	const name = RIDE_NAME[pen.id];
	const { gun, aura, pulse, boost } = it;
	const time = sec(boonTime(it));
	const shot = it.rate ? x(`, mỗi phát bắn ${pen.dmg(it.atk)}`, `、通常攻撃${pen.dmg(it.atk)}ダメージ`) : x('', '');
	const out = [x(`${name.vi} ${it.start ? 'có mặt từ đầu trận và ở lại' : 'vào sân'} trong ${time.vi} với ${pen.body(it.hp)} HP${shot.vi}${it.stats ? `, ${statsText(it.stats).vi}` : ''}.`, `${name.ja}が${it.start ? '戦闘開始時に' : ''}${time.ja}間出撃（HP${pen.body(it.hp)}${shot.ja}${it.stats ? `、${statsText(it.stats).ja}` : ''}）。`)];
	if (gun) {
		// Sát thương của xe tính theo sức của xe
		const lines = opText(gun.do, { ...pen, dmg: (pct) => pen.dmg((pct * it.atk) / 100) });
		const when = gun.every ? x(`Cứ ${sec(beat(gun.every)).vi} một lần: `, `${sec(beat(gun.every)).ja}ごとに：`) : x(`Cứ ${gun.shots} phát bắn thường thì khai hỏa: `, `通常攻撃${gun.shots}回ごとに：`);
		out.push(when, ...lines);
		if (gun.mend) out.push(x(`Mỗi đòn tự hồi ${pen.care((gun.mend * (it.care ?? 100)) / 100)} HP.`, `そのたびに自身のHPを${pen.care((gun.mend * (it.care ?? 100)) / 100)}回復。`));
	}
	if (aura) out.push(x(`Phe mình đứng trong ${aura.r} ô quanh đó được: ${statsText(aura.stats).vi}.`, `周囲${aura.r}マス以内の味方：${statsText(aura.stats).ja}。`), ...bulletNote(aura.stats));
	if (pulse) {
		const doses = pulse.pct.map((pct) => pen.care((pct * (it.care ?? 100)) / 100));
		out.push(doses.length > 1
			? x(`Cứ ${sec(beat(pulse.every)).vi} lại ném một món quà vặt cho đồng đội yếu máu nhất trong ${pulse.r} ô, hồi ${doses.slice(0, -1).join(', ')} hoặc ${doses.at(-1)} HP.`, `${sec(beat(pulse.every)).ja}ごとに、${pulse.r}マス以内でHPが最も低い味方へおやつを投げて${doses.join('・')}のいずれかを回復。`)
			: x(`Cứ ${sec(beat(pulse.every)).vi} hồi ${doses[0]} HP cho phe mình trong ${pulse.r} ô.`, `${sec(beat(pulse.every)).ja}ごとに${pulse.r}マス以内の味方を${doses[0]}回復。`));
	}
	if (boost) out.push(x(`Cứ ${sec(beat(boost.every)).vi} cho đồng đội hợp nhất: ${statsText(boost.stats).vi} trong ${sec(lasting(boost.s)).vi}.`, `${sec(beat(boost.every)).ja}ごとに最も適した味方1人：${sec(lasting(boost.s)).ja}間${statsText(boost.stats).ja}。`), ...bulletNote(boost.stats));
	return out;
}
function modeText(it: Mode, pen: Pen): Text[] {
	const time = it.shots ? x(`${it.shots} phát kế tiếp`, `次の${it.shots}発`) : x(`Trong ${sec(it.burst ? BURST : lasting(it.s!)).vi}`, `${sec(it.burst ? BURST : lasting(it.s!)).ja}間`);
	const parts: Text[] = [];
	if (it.set) parts.push(it.burst
		? x(`chuyển sang bắn tự động, mỗi phát ${pen.shot(it.set)} sát thương`, `フルオート射撃になり1発${pen.shot(it.set)}ダメージ`)
		: x(`mỗi phát gây ${pen.shot(it.set)} sát thương${it.fan ? ' cho mọi địch trong hình quạt trước mặt' : ''}`, `1発ごとに${it.fan ? '目の前の扇形範囲の敵全員へ' : ''}${pen.shot(it.set)}ダメージ`));
	if (it.add) parts.push(x(`mỗi phát thêm ${pen.shot(it.add)} sát thương`, `1発ごとに${pen.shot(it.add)}の追加ダメージ`));
	if (it.heal) parts.push(x(`mỗi phát tự hồi ${pen.care(it.heal)} HP`, `1発ごとにHPを${pen.care(it.heal)}回復`));
	if (it.stats) parts.push(statsText(it.stats));
	if (it.range) parts.push(x(`+${rangeStep(it.range)} ô tầm bắn`, `射程+${rangeStep(it.range)}マス`));
	const body = join(parts, ', ', '、');
	const out = [x(`${time.vi}, ${body.vi}.`, `${time.ja}、${body.ja}。`)];
	if (it.hunt) out.push(x('Trong lúc đó chỉ nhắm địch có sức tấn công cao nhất.', 'その間、攻撃力が最も高い敵を狙う。'));
	if (it.nth) out.push(x(`Cứ ${it.nth[0]} phát, tháp pháo bắn thêm một phát ${pen.dmg(it.nth[1])} sát thương.`, `${it.nth[0]}発ごとにターレットが${pen.dmg(it.nth[1])}ダメージの一撃を放つ。`));
	if (it.pile) out.push(x(`Chưa bắn hết mà tung tiếp thì cộng dồn, tối đa ${it.pile} phát.`, `撃ち切る前に再使用すると重複（最大${it.pile}発）。`));
	if (it.third) out.push(x(`Lần thứ tư thì phát nào cũng chí mạng và chí mạng đau thêm ${p(it.third).vi}.`, `4回目は全弾が確定会心になり、会心ダメージ+${p(it.third).ja}。`));
	if (it.do) out.push(x('Bắn xong thì kết bằng một phát: ', '撃ち切ると締めの一撃：'), ...it.do.flatMap((op) => opText(op, pen)));
	return out;
}
/** Các con số chỉ dùng cho chiêu của một em. */
export const WALL_TIME = 8;
export const GROWN = 9;
export const LAUNCH_SHOTS = 4;
export const LAUNCH = 520;
export const BURST = 4;
export const TACTICAL = 4;
export const TACTICAL_MEND = 1;
/** Băng Helmet: súng săn, súng trường, súng ngắm; phần trăm HP và sức bắn của Rabu, tầm bắn, số phát mỗi giây. */
export const GANG = [
	{ look: 90003, hp: 54.7, atk: 14.6, range: 1, rate: 0.8 },
	{ look: 90004, hp: 32.8, atk: 32.1, range: 3, rate: 1.1 },
	{ look: 90005, hp: 21.8, atk: 61.2, range: 5, rate: 0.7 }
] as const;
export const LOOK = { peroro: 90001, launcher: 90002, abi: 90062, drone: 90100, panchan: 90114, amplifier: 90135, suitcase: 90148 } as const;
/** Các mô hình phụ mà chiêu của em này cần tới, để tải sẵn từ đầu trận. */
export function looksOf({ id, ops, pet }: Ex): readonly number[] {
	if (id === PANCHAN_BY) return [LOOK.panchan];
	if (pet || COVER_LOOKS.has(id) || ops.some((op) => op.op === 'ride')) return [rideLook(id)];
	return ops.flatMap((op) => {
		if (op.op === 'suit') return [LOOK.abi];
		if (op.op === 'mode' && op.drone) return [LOOK.drone];
		if (op.op === 'device') return [LOOK.amplifier];
		if (op.op === 'summon') return op.what === 'gang' ? GANG.map((it) => it.look) : [LOOK[op.what]];
		return op.op === 'hit' && op.fx?.some((fx) => 'bomb' in fx && fx.bomb === 'vali') ? [LOOK.suitcase] : [];
	});
}
/** Mô hình xe hoặc vật triệu hồi của một Special. */
export const rideLook = (id: number) => 100000 + id;
/** Mimori và Kirino (Đồ bơi) dựng vật che chắn có mô hình riêng. */
export const COVER_LOOKS: ReadonlySet<number> = new Set([20029, 26012]);
/** Mô hình này có chính học sinh ngồi trên đó; ngoại trừ tháp pháo của Utaha và bộ ghế ô của Mimori. */
export const aboard = (look: number) => look > 100000 && look !== rideLook(23004) && look !== rideLook(20029);
/** Juri (Làm thêm) thả Panchan vào địch. */
export const PANCHAN_BY = 10114;

/** Lời mô tả chiêu của một em với các chỉ số đã tính theo giá và sao. */
export function exText(ex: Ex, { hp, atk, exAtk, care }: { readonly hp: number; readonly atk: number; readonly exAtk: number; readonly care: number }, write: Write, wing = false): Text {
	const out = (n: number) => write(Math.max(1, Math.round(n)));
	const pen: Pen = {
		dmg: (pct) => out((pct / 100) * exAtk),
		care: (pct) => out((pct / 100) * care),
		ward: (pct) => out(((pct / 100) * care * WARD_BASE) / CARE_BASE),
		shot: (pct) => out((pct / 100) * atk),
		body: (pct) => out((pct / 100) * hp),
		id: ex.id,
		wing,
		cover: wing && ex.ops.some((op) => op.op === 'cover')
	};
	const lines: Text[] = [];
	const bomb = ex.ops.flatMap((op) => ('fx' in op ? (op.fx ?? []) : [])).find((fx) => 'bomb' in fx && fx.bomb === 'vali');
	const { sub } = ex;
	if (sub?.regen) lines.push(x(`Kỹ năng phụ: cả đội nạp năng lượng nhanh hơn ${p(sub.regen).vi} suốt trận.`, `サブスキル：戦闘中、味方全員のEXゲージの溜まる速さ+${p(sub.regen).ja}。`));
	else if (sub) lines.push(x(`Kỹ năng phụ: cả đội ${statsText(sub).vi} suốt trận.`, `サブスキル：戦闘中、味方全員の${statsText(sub).ja}。`));
	if (ex.reload) lines.push(x('Nạp đạn ngay để bắn tiếp không phải chờ.', '即座にリロード。'));
	if (ex.shift === 'stance') lines.push(x('Dạng đỡ đòn: ', '防御の姿：'));
	if (ex.pet) lines.push(...rideText(ex.pet, pen), x('Còn trên sân: ', '出撃中：'), ...ex.pack!.flatMap((op) => opText(op, { ...pen, dmg: (pct) => pen.dmg((pct * ex.pet!.atk) / 100) })), x('Không còn thì: ', 'いなければ：'));
	lines.push(...ex.ops.flatMap((op) => opText(op, pen)));
	if (ex.form) {
		const [cost, ops] = ex.form;
		lines.push(
			ex.shift === 'grow'
				? x(`Bắn xong thì lớn lên và mạnh dần trong ${sec(GROWN).vi}, hết giờ thì dồn sức vào một phát rồi nhỏ lại: `, `撃つと大きい姿になって${sec(GROWN).ja}間強くなり続け、最後に全力の一撃を放って元に戻る：`)
				: x(`Khiên vỡ hoặc hết giờ thì chuyển sang dạng tấn công, tung EX (${cost} Cost) xong lại về đỡ đòn: `, `盾が壊れるか時間切れで攻撃の姿になり、EX（${cost}コスト）を使うと防御の姿に戻る：`),
			...ops.flatMap((op) => opText(op, pen))
		);
	}
	if (bomb && 'bomb' in bomb) lines.push(
		x(`Gắn Vali lên mục tiêu ${sec(brewing(bomb.s)).vi}: sát thương em và bạn đồng hành (đồng đội bắn mạnh nhất) gây ra được cất vào Vali với hệ số 1,5.`, `対象に「スーツケース」を${sec(brewing(bomb.s)).ja}間付与し、自身と同行者（最も強いアタッカー）が与えたダメージを1.5倍で保存する。`),
		x(`Hết giờ hoặc khi tung EX lần nữa, Vali nổ và gây lại đúng phần đã cất, tối đa ${p(bomb.cap).vi} sát thương lúc gắn; mục tiêu gục sớm thì Vali lăn sang địch gần nhất.`, `時間切れか次のEXで爆発し、保存した分の固定ダメージを与える（付与時のダメージの${p(bomb.cap).ja}まで）。対象が先に倒れると近くの敵に移る。`)
	);
	if (ex.third) lines.push(x(`Lần thứ ${ex.third[2] ?? 3} thì đổi chiêu (${ex.third[0]} Cost): `, `${ex.third[2] ?? 3}回目はスキルが変わる（${ex.third[0]}コスト）：`), ...ex.third[1].flatMap((op) => opText(op, pen)));
	if (ex.over) lines.push(x(`Đợi được thì dồn thêm tối đa ${ex.over[0]} Cost, mỗi Cost mạnh thêm ${p(ex.over[1]).vi}.`, `最大${ex.over[0]}コストまで追加で溜め、1コストごとに威力+${p(ex.over[1]).ja}。`));
	if (ex.again) lines.push(ex.gauge
		? x(`Mỗi lần đồng đội tung EX, bình nước đầy thêm 40%. Đầy một bình thì +${p(ex.gauge.atk).vi} sức tấn công; tung EX sẽ dùng một bình để lấy lại ngay 40% năng lượng.`, `味方がEXを使うたびに水ゲージが40%溜まる。1本溜まるごとに攻撃力+${p(ex.gauge.atk).ja}、EX使用時に1本使ってEXゲージが40%戻る。`)
		: x('Cứ 9 giây đầy một bình sạc; tung EX sẽ dùng bình đó để lấy lại ngay 40% năng lượng.', '9秒ごとに充電ゲージが溜まり、EX使用時に使ってEXゲージが40%戻る。'));
	return x(lines.map((it) => it.vi.trim()).join(' '), lines.map((it) => it.ja).join(''));
}
