import { TYPE_CHART } from '../type-chart';
import {
	amount, baseStats, COLS, countGroups, ENTRY, nextRandom, ROWS, skillPower, SKILLS, softMatchup, tierOf,
	type Entry, type Facts, type GroupCount, type Rider, type Star, type UnitFacts
} from './rules';

/** Trận đấu chạy theo nhịp cố định; cùng đội hình và cùng `seed` thì luôn ra cùng một kết quả. */
export const TICK = 0.05;
/** Thường ngày: số trái tim tối đa của một em; đủ thì mở kỷ niệm. */
export const MAX_HEARTS = 10;
/** Từ lúc bắt đầu tung EX tới lúc chiêu trúng, và tới lúc đánh tiếp được. */
export const CAST_HIT = 1;
export const CAST_TIME = 1.9;
const STEP_TIME = 0.42;
const OVERTIME = 28;
/** Tấn công: một băng đạn có mấy phát; phát cuối băng thì xả ra cả loạt. */
const MAGAZINE = 12;
/** Hậu cần: đủ chừng này Cost thì thả một thùng tiếp tế. */
export const FULL_COST = 10;
/** Tình báo: bao lâu quét một lần. Dạ hội, Phục vụ: bao lâu một điệu nhảy, một lượt bưng món. */
const SCAN_EVERY = 6;
const WALTZ_EVERY = 5;
const SERVE_EVERY = 5;
/** Phục vụ: số lần được phục vụ tối đa còn tính. */
const MAX_SERVED = 5;
/** Đồ bơi: bị ướt trong bao lâu. */
const WET_TIME = 4;
/** Vừa tan băng thì chưa bị đóng băng lại ngay. */
const THAW = 3;
const TIME_LIMIT = 45;
const FIELD_ROWS = ROWS * 2;
/** Red Winter: trúng đủ số đòn này thì đóng băng. */
const CHILL_HITS = 5;
/** Abydos: số lần cộng dồn tối đa khi đồng đội gục. */
const MAX_BOND = 3;
/** Wild Hunt: số nét vẽ để xong một kiệt tác, và nét giữ được bao lâu. */
export const MAX_INK = 5;
const INK_TIME = 6;
/** Gehenna: Cháy Nổ kéo dài bao lâu và làm giảm hồi máu bao nhiêu. */
const BLAZE_TIME = 4;
const BLAZE_WOUND = 0.35;
/** Đòn của Toramaru, laser Avant-Garde: tính theo sức tấn công trung bình của các em trong trường. */
const SHELL_POWER = 1.4;
const LASER_POWER = 1.4;
const ARIUS_VOID = 7;
const AMBUSH = 2.5;
/** Liên Tuyến: mỗi em thuộc toa nào của chuyến tàu. */
const HIGHLANDER: readonly number[] = [10117, 10118, 16017];
const ODYSSEY: readonly number[] = [10149, 10150];
export const wagonOf = (id: number): Wagon => (HIGHLANDER.includes(id) ? 'highlander' : ODYSSEY.includes(id) ? 'odyssey' : 'guest');
const WAGONS: readonly Wagon[] = ['highlander', 'odyssey', 'guest'];
/** Giáp cộng thêm khi khiên lớn của dạng đỡ đòn còn đứng. */
const WALL_ARMOR = 40;

export interface Spot {
	readonly c: number;
	readonly r: number;
}
export interface Recruit extends Spot {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	/** Thường ngày: số trái tim đã gom. */
	readonly hearts?: number;
}
/** Một đội ra trận, kèm những thứ tích lũy được từ các vòng trước. */
export interface Team {
	readonly units: readonly Recruit[];
	/** Red Winter: em được phong Hội Trưởng; để trống thì em mạnh nhất nhận chức. */
	readonly chief?: number | null;
	/** Hyakkiyako: các ô treo Đèn Lồng, theo thứ tự sáng dần khi lên mốc. */
	readonly lanterns?: readonly Spot[];
	/** Shanhaijing: trận này mở Đại Tiệc, dọn cả ba món. */
	readonly feast?: boolean;
	/** Sân khấu: các ô có sân khấu, tính theo nửa bàn của đội đó. */
	readonly podium?: readonly Spot[];
}
/** Món trong ngày của Shanhaijing: mì cay, trà thảo mộc của Saya, bánh bao hoàng kim. */
export type Dish = 0 | 1 | 2;

/** Ô của một quân trên bàn chung 7×8; bên 1 là hình quay ngược của bên 0. */
export const fieldSpot = ({ c, r }: Spot, side: 0 | 1): Spot => (side === 0 ? { c, r: ROWS + r } : { c: COLS - 1 - c, r: ROWS - 1 - r });

export function distance(a: Spot, b: Spot): number {
	const ax = a.c - (a.r - (a.r & 1)) / 2;
	const bx = b.c - (b.r - (b.r & 1)) / 2;
	const dx = ax - bx;
	const dz = a.r - b.r;
	return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2;
}
/** Vị trí thật trên mặt bàn, một đơn vị là bề ngang một ô. */
export const place = ({ c, r }: Spot) => ({ x: c + (r & 1) * 0.5 - (COLS - 0.5) / 2, z: (r - (FIELD_ROWS - 1) / 2) * 0.866 });

function around({ c, r }: Spot): Spot[] {
	const odd = r & 1;
	return [
		{ c: c - 1, r }, { c: c + 1, r },
		{ c: c - 1 + odd, r: r - 1 }, { c: c + odd, r: r - 1 },
		{ c: c - 1 + odd, r: r + 1 }, { c: c + odd, r: r + 1 }
	].filter((s) => s.c >= 0 && s.c < COLS && s.r >= 0 && s.r < FIELD_ROWS);
}
const cell = ({ c, r }: Spot) => r * COLS + c;

type Wagon = 'highlander' | 'odyssey' | 'guest';
type Shape = 'ring' | 'line' | 'cone' | 'shot' | 'aura' | 'shell' | 'firework' | 'laser' | 'train' | 'blaze' | 'supply' | 'scan' | 'serve' | 'waltz';
/** Điều vừa xảy ra với một em, để hiện chữ ngay trên đầu. */
export type Note =
	| 'chief' | 'revolution' | 'baton' | 'cuffed' | 'battle' | 'hymn' | 'backup' | 'focus'
	| 'decoy' | 'masterpiece' | 'void' | 'ambush' | 'donut' | 'stand' | Wagon
	| 'rush' | 'magazine' | 'supply' | 'memory';
export type BattleEvent =
	| { readonly kind: 'shoot'; readonly from: Fighter; readonly to: Fighter; readonly period: number }
	| { readonly kind: 'cast'; readonly from: Fighter; readonly to: Fighter | null }
	| { readonly kind: 'effect'; readonly shape: Shape; readonly from: Fighter; readonly at: Spot; readonly size: number }
	| { readonly kind: 'damage'; readonly to: Fighter; readonly from: Fighter; readonly amount: number; readonly crit: boolean; readonly factor: number; readonly skill: boolean }
	| { readonly kind: 'dodge'; readonly to: Fighter }
	| { readonly kind: 'heal'; readonly to: Fighter; readonly amount: number }
	| { readonly kind: 'death'; readonly to: Fighter }
	| { readonly kind: 'note'; readonly to: Fighter; readonly what: Note }
	/** Quân biến hình đổi sang mô hình khác. */
	| { readonly kind: 'form'; readonly to: Fighter }
	/** Arius: một địch vừa gục đứng dậy đánh cho phe kia. */
	| { readonly kind: 'rise'; readonly to: Fighter }
	/** Đồ bơi: sóng tràn từ phía đội này. */
	| { readonly kind: 'wave'; readonly side: 0 | 1 }
	/** Phòng thủ: vật che chắn vừa dựng lên hoặc vừa vỡ. */
	| { readonly kind: 'cover'; readonly cover: Cover; readonly up: boolean };

/** Phòng thủ: vật che chắn đứng yên tại chỗ, đỡ đạn cho cả những em đứng sát nó. */
export interface Cover {
	readonly side: 0 | 1;
	readonly spot: Spot;
	readonly max: number;
	left: number;
}

interface Shield {
	left: number;
	until: number;
}
/** Sức mạnh nhận từ Trường - Khoa; 0 là không có. Phần trăm đã đổi ra số lẻ. */
const TRAITS = [
	'ex', 'blaze', 'backup', 'hymn', 'firework', 'decoy', 'slow', 'freeze', 'bond', 'zeal', 'stand', 'regen', 'crit', 'ink', 'finale', 'hunt', 'reload',
	'leech', 'void', 'hollow', 'husk', 'raise', 'guard', 'charge',
	'wall', 'rush', 'close', 'chase', 'pace', 'spray', 'splash', 'breach', 'reach', 'finish', 'follow', 'supply', 'scan', 'battle', 'full', 'encore', 'serve'
] as const;
type Trait = Record<(typeof TRAITS)[number], number>;

export interface Fighter {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	side: 0 | 1;
	readonly entry: Entry;
	readonly facts: UnitFacts;
	maxHp: number;
	readonly care: number;
	armor: number;
	range: number;
	readonly atk: number;
	readonly rate: number;
	readonly maxMana: number;
	hp: number;
	mana: number;
	spot: Spot;
	/** Ô vừa rời đi và thời điểm bắt đầu bước, để vẽ trượt giữa hai ô. */
	from: Spot;
	moveStart: number;
	moveEnd: number;
	target: Fighter | null;
	readonly shields: Shield[];
	readyAt: number;
	hitAt: number;
	castAt: number;
	stunUntil: number;
	slowUntil: number;
	slow: number;
	frenzyUntil: number;
	rallyUntil: number;
	cheerUntil: number;
	hasteUntil: number;
	markUntil: number;
	weakUntil: number;
	restUntil: number;
	dodgeUntil: number;
	/** Vết cháy và phần hồi dần, tính theo mỗi giây. */
	burn: { from: Fighter; each: number; until: number } | null;
	tend: { from: Fighter; each: number; until: number } | null;
	readonly trait: Trait;
	/** Cộng thêm vào sát thương và tốc độ bắn từ mọi nguồn cố định. */
	might: number;
	tempo: number;
	/** Số lần cộng dồn trong trận của Abydos; số phát đã bắn, dùng cho băng đạn của khoa Tấn công. */
	bond: number;
	shots: number;
	/** Phòng thủ: còn dựng được mấy vật che chắn, và cái đang đứng. Xung kích: còn mấy lượt xung phong. */
	builds: number;
	cover: Cover | null;
	rushes: number;
	/** Hậu cần: đã nhận mấy thùng tiếp tế. Phục vụ: đã được phục vụ mấy lần. */
	supplied: number;
	served: number;
	/** Đã dùng hiệu quả chỉ có một lần: Hư Vô, thế thân, tung lại EX. */
	voided: boolean;
	decoyed: boolean;
	backed: boolean;
	/** Arius: đang ở trạng thái Hư Vô tới lúc này. */
	voidUntil: number;
	/** SRT mai phục: địch chưa để ý tới. Hyakkiyako thế thân: biến mất hẳn, không trúng đòn. */
	hiddenUntil: number;
	goneUntil: number;
	/** Gehenna: đang cháy, mất máu theo % HP mỗi giây. */
	blaze: { from: Fighter; each: number; until: number } | null;
	/** Wild Hunt: số nét vẽ trên người và mỗi nét làm đau thêm bao nhiêu. */
	ink: number;
	inkEach: number;
	inkUntil: number;
	/** Valkyrie: bị còng từ đầu trận. */
	cuffed: boolean;
	/** Red Winter: số đòn lạnh đã trúng, và lúc hết đóng băng. */
	chill: number;
	frozenUntil: number;
	/** Đang cháy nên khó hồi máu. */
	wound: number;
	woundUntil: number;
	/** Tình báo: đang lộ điểm yếu, loại đạn nào bắn vào cũng khắc giáp. Đồ bơi: đang ướt sũng nên bắn chậm. */
	scannedUntil: number;
	wetUntil: number;
	/** Khiên lớn của dạng đỡ đòn (Hoshino); vỡ thì đổi dạng. */
	wall: Shield | null;
	/** Red Winter: đang là Hội Trưởng. Thể thao: đang cầm gậy, giá trị là độ mạnh của gậy. */
	chief: boolean;
	holding: number;
	/** Lâm chiến: đã khai hỏa toàn phần. */
	roused: boolean;
	/** Dạ hội: bạn nhảy. */
	partner: Fighter | null;
	/** Mô hình đang hiện, và dạng thứ mấy với quân biến hình. */
	look: number;
	form: 0 | 1;
	formAt: number;
	turning: { form: 0 | 1; at: number } | null;
	uses: number;
	/** Mimesis: chỉ tồn tại tới lúc này; quân thật thì là vô hạn. */
	fadeAt: number;
	/** Tổng kết sau trận. */
	dealt: number;
	taken: number;
	healed: number;
}

export const shieldOf = (it: Fighter) => it.shields.reduce((sum, s) => sum + s.left, 0);
export const isGhost = (it: Fighter) => it.fadeAt !== Infinity;

interface Side {
	readonly counts: readonly GroupCount[];
	/** Con số của một nhóm ở mốc đang đạt. */
	readonly value: (key: string, row?: number) => number;
	readonly tier: (key: string) => number;
	readonly podium: ReadonlySet<number>;
	/** Hyakkiyako: các ô Đèn Lồng đang sáng. */
	readonly lanterns: ReadonlySet<number>;
	focus: Fighter | null;
	passes: number;
	/** Hậu cần: Cost đang có của cả đội. */
	cost: number;
	/** Lần kế tiếp của những việc lặp lại cả trận. */
	readonly next: { wave: number; shell: number; laser: number; tea: number; train: number; scan: number; waltz: number; serve: number };
	/** Liên Tuyến: các toa đang có, và đã chạy bao nhiêu toa. */
	readonly wagons: readonly Wagon[];
	trains: number;
	mourned: boolean;
	/** Để tính phần thưởng sau trận: địch do Abydos hạ. */
	kills: number;
}
interface Barrage {
	readonly from: Fighter;
	readonly factor: number;
	left: number;
	next: number;
}

export class Battle {
	readonly fighters: Fighter[];
	time = 0;
	/** 0 hoặc 1 là bên thắng, null là hòa. */
	winner: 0 | 1 | null = null;
	over = false;
	readonly sides: readonly [Side, Side];
	readonly #rng: { seed: number };
	readonly #chiefs: readonly (number | null | undefined)[];
	readonly #hearts: ReadonlyMap<number, number>;
	readonly #barrages: Barrage[] = [];
	readonly #echoes: { readonly from: Fighter; readonly at: number }[] = [];
	/** Bắn tỉa: phát bắn nối sau khi vừa hạ một địch. */
	readonly #follows: { readonly from: Fighter; readonly at: number }[] = [];
	readonly covers: Cover[] = [];
	#events: BattleEvent[] = [];
	#nextSecond = 1;
	#nextTick = 0.5;

	constructor(home: Team, away: Team, facts: Facts, seed: number, dish: Dish = 0) {
		this.#rng = { seed };
		this.#chiefs = [home.chief, away.chief];
		this.#hearts = new Map([...home.units, ...away.units].map((it) => [it.uid, it.hearts ?? 0]));
		this.sides = [this.#side(home, 0), this.#side(away, 1)];
		this.fighters = [...this.#muster(home, 0, facts, dish), ...this.#muster(away, 1, facts, dish)];
		for (const side of [0, 1] as const) this.#open(side);
	}

	#side(team: Team, side: 0 | 1): Side {
		const counts = countGroups(team.units.map((it) => it.id));
		const tier = (key: string) => tierOf(counts, key);
		const value = (key: string, row = 0) => {
			const found = counts.find((it) => it.group.key === key);
			return found ? amount(found, row) : 0;
		};
		return {
			counts, tier, value,
			podium: new Set(tier('stage') ? (team.podium ?? []).map((it) => cell(fieldSpot(it, side))) : []),
			lanterns: new Set((team.lanterns ?? []).slice(0, value('Hyakkiyako')).map((it) => cell(fieldSpot(it, side)))),
			focus: null, passes: 0, cost: 0,
			next: { wave: 4, shell: value('Gehenna', 2), laser: value('Millennium', 4), tea: 3, train: 3, scan: 1.5, waltz: WALTZ_EVERY, serve: 3 },
			wagons: tier('Exchange') ? WAGONS.filter((wagon) => team.units.some((it) => ENTRY.get(it.id)?.school === 'Exchange' && wagonOf(it.id) === wagon)) : [],
			trains: 0, mourned: false, kills: 0
		};
	}

	#muster(team: Team, side: 0 | 1, facts: Facts, dish: Dish): Fighter[] {
		const { value, tier, podium, lanterns } = this.sides[side];
		const served = (plate: Dish) => team.feast || dish === plate;
		return team.units.flatMap((it) => {
			const entry = ENTRY.get(it.id);
			const fact = facts.get(it.id);
			if (!entry || !fact) return [];
			const base = baseStats(entry, it.star);
			const mine = (key: string) => entry.groups.includes(key);
			/** `own` chỉ cho học sinh thuộc nhóm đó, `all` cho cả đội; đổi phần trăm ra số lẻ. */
			const own = (key: string, row = 0) => (mine(key) ? value(key, row) / 100 : 0);
			const all = (key: string, row = 0) => value(key, row) / 100;
			/** Hiệu quả chỉ có từ mốc thứ `step` trở lên. */
			const from = (key: string, step: number) => Number(mine(key) && tier(key) >= step);
			const spot = fieldSpot(it, side);
			// Đứng ở ô Đèn Lồng: học sinh Hyakkiyako hưởng gấp đôi
			const glow = lanterns.has(cell(spot)) ? (mine('Hyakkiyako') ? 2 : 1) : 0;
			// Mod của Millennium tùy theo cách đánh
			const mod = ['tank', 'raider'].includes(entry.job) ? 'armor' : ['support', 'intel'].includes(entry.job) ? 'chip' : 'cooler';
			const hearts = it.hearts ?? 0;
			const grown = own('daily') * hearts;
			const maxHp = Math.round(base.hp * (1 + grown + glow * all('Hyakkiyako', 1)));
			const maxMana = SKILLS[entry.skill].mana;
			const trait: Trait = {
				ex: (mod === 'chip' ? own('Millennium', 3) : 0) + (hearts >= MAX_HEARTS ? own('daily', 1) : 0), blaze: own('Gehenna', 1), backup: from('Millennium', 4), hymn: from('Trinity', 3),
				firework: own('Hyakkiyako', 3), decoy: from('Hyakkiyako', 3),
				slow: own('RedWinter', 1), freeze: own('RedWinter', 3) * 100,
				bond: own('Abydos'), zeal: own('Abydos', 1), stand: from('Abydos', 3), regen: served(1) ? all('Shanhaijing', 1) : 0,
				crit: own('WildHunt'), ink: own('WildHunt', 1), finale: own('WildHunt', 2),
				hunt: own('SRT'), reload: own('SRT', 1) * 100,
				leech: own('Arius'), void: own('Arius', 1), hollow: own('Arius', 2), husk: own('Arius', 3), raise: from('Arius', 2),
				guard: mod === 'armor' ? own('Millennium', 1) : 0, charge: own('Millennium'),
				wall: own('tank'), rush: own('raider'), close: own('raider', 1), chase: from('raider', 3),
				pace: own('assault'), spray: own('assault', 1), splash: own('heavy'), breach: own('heavy', 1),
				reach: own('sniper'), finish: own('sniper', 1), follow: from('sniper', 3), supply: from('support', 1), scan: from('intel', 1),
				battle: own('battle'), full: from('battle', 3), encore: own('stage', 2) * 100, serve: from('service', 1)
			};
			return [{
				uid: it.uid, id: it.id, star: it.star, side, entry, facts: fact,
				maxHp, care: base.care, armor: base.armor + own('Trinity') * 100, range: base.range, atk: base.atk, rate: base.rate, maxMana,
				hp: maxHp,
				// Quân đỡ đòn phải kịp dùng kỹ năng trước khi gục
				mana: Math.min(maxMana, maxMana * (entry.job === 'tank' ? 0.4 : 0.15)),
				spot, from: spot, moveStart: 0, moveEnd: 0,
				target: null,
				shields: [],
				readyAt: 0.25 + nextRandom(this.#rng) * 0.35,
				hitAt: 0, castAt: 0, stunUntil: 0,
				// Tác dụng phụ của trà Saya: chóng mặt lúc mới vào trận
				slowUntil: trait.regen ? 4 : 0, slow: trait.regen ? 0.2 : 0, frenzyUntil: 0, rallyUntil: 0, cheerUntil: 0, hasteUntil: 0,
				markUntil: 0, weakUntil: 0, restUntil: 0, dodgeUntil: 0, burn: null, tend: null,
				trait, might: grown + own('Gehenna') + (served(0) ? all('Shanhaijing') : 0),
				tempo: (podium.has(cell(spot)) ? all('stage', 1) : 0) + glow * all('Hyakkiyako', 2) + (mod === 'cooler' ? own('Millennium', 2) : 0) + (served(2) ? all('Shanhaijing', 2) : 0),
				bond: 0, shots: 0, builds: trait.wall ? (tier('tank') === 3 ? 2 : 1) : 0, cover: null, rushes: trait.rush ? 1 : 0, supplied: 0, served: 0,
				voided: false, decoyed: false, backed: false, voidUntil: 0, goneUntil: 0,
				hiddenUntil: from('SRT', 2) ? AMBUSH : 0, blaze: null, ink: 0, inkEach: 0, inkUntil: 0, cuffed: false, chill: 0, frozenUntil: 0,
				wound: 0, woundUntil: 0, scannedUntil: 0, wetUntil: 0, wall: null, chief: false, holding: 0, roused: false, partner: null,
				look: it.id, form: 0, formAt: 0, turning: null, uses: 0, fadeAt: Infinity,
				dealt: 0, taken: 0, healed: 0
			}];
		});
	}

	/** Những hiệu quả xảy ra ngay lúc vào trận. */
	#open(side: 0 | 1): void {
		const { value, tier } = this.sides[side];
		const allies = this.alive(side);
		if (tier('RedWinter')) this.#crown(side, false);
		for (const it of allies) if (it.hiddenUntil) this.#note(it, 'ambush');
		if (tier('sport')) this.#pass(side);
		if (tier('Valkyrie')) {
			const rich = this.alive(side === 0 ? 1 : 0).sort((a, b) => b.entry.cost * b.star - a.entry.cost * a.star || b.maxHp - a.maxHp);
			for (const foe of rich.slice(0, value('Valkyrie', 1))) {
				foe.stunUntil = value('Valkyrie');
				foe.cuffed = true;
				foe.armor *= 1 - value('Valkyrie', 2) / 100;
				this.#note(foe, 'cuffed');
			}
		}
		if (tier('dress')) this.#invite(allies);
		if (tier('daily')) for (const it of allies) if (it.entry.groups.includes('daily') && this.#hearts.get(it.uid)! >= MAX_HEARTS) this.#note(it, 'memory');
		for (const it of allies) if (it.entry.skill === 'grow') for (const ally of allies) this.#charge(ally, 2 * allies.length);
	}
	#note(to: Fighter, what: Note): void {
		this.#events.push({ kind: 'note', to, what });
	}
	/** Red Winter lập Hội Trưởng: đầu trận là em được phong, sau cách mạng là một em ngẫu nhiên. */
	#crown(side: 0 | 1, revolution: boolean): void {
		const list = this.alive(side).filter((it) => it.entry.school === 'RedWinter' && !isGhost(it));
		if (!list.length) return;
		const chosen = this.#chiefs[side];
		const power = (it: Fighter) => it.maxHp * it.atk * it.rate;
		const chief = revolution
			? list[Math.floor(nextRandom(this.#rng) * list.length)]
			: (list.find((it) => it.uid === chosen) ?? list.reduce((best, it) => (power(it) > power(best) ? it : best)));
		const extra = Math.round((chief.maxHp * this.sides[side].value('RedWinter')) / 100);
		chief.chief = true;
		chief.might += this.sides[side].value('RedWinter') / 100;
		chief.maxHp += extra;
		chief.hp += extra;
		if (revolution) this.#heal(chief, chief.maxHp * 0.25, chief);
		this.#note(chief, revolution ? 'revolution' : 'chief');
	}
	/** Thể thao chuyền gậy cho em kế tiếp trong khoa; từ mốc cao nhất thì chuyền cho em bắn mạnh nhất đội. */
	#pass(side: 0 | 1, by?: Fighter): void {
		const { tier, value } = this.sides[side];
		const open = tier('sport') === 3;
		const team = this.fighters.filter((it) => it.side === side && !isGhost(it) && (open || it.entry.groups.includes('sport')));
		if (by) by.holding = 0;
		const start = by ? team.indexOf(by) + 1 : 0;
		const line = team.map((_, i) => team[(start + i) % team.length]);
		if (open) line.sort((a, b) => b.atk * b.rate - a.atk * a.rate);
		const next = line.find((it) => it.hp > 0 && it !== by) ?? (by && by.hp > 0 ? by : undefined);
		if (!next) return;
		next.holding = (value('sport') / 100) * (1 + 0.1 * this.sides[side].passes++);
		this.#note(next, 'baton');
	}
	/** Dạ hội: em nào chưa có bạn nhảy thì mời một đồng đội đứng cạnh, ưu tiên bạn khác khoa để càng nhiều em được nhảy. */
	#invite(allies: readonly Fighter[]): void {
		const alone = (it: Fighter) => !it.partner || it.partner.hp <= 0;
		for (const it of allies) {
			if (!it.entry.groups.includes('dress') || isGhost(it) || !alone(it)) continue;
			const near = allies.filter((o) => o !== it && alone(o) && !isGhost(o) && distance(o.spot, it.spot) === 1);
			const partner = near.find((o) => !o.entry.groups.includes('dress')) ?? near[0];
			if (partner) [it.partner, partner.partner] = [partner, it];
		}
	}
	/** Hậu cần thả thùng tiếp tế cho em mạnh nhất, luân phiên để ai cũng có phần: đầy năng lượng và hồi máu. */
	#supply(side: 0 | 1): void {
		const list = this.alive(side).filter((it) => !isGhost(it) && !it.castAt && !it.wall && it.mana < it.maxMana && !(it.entry.skill === 'grow' && it.form));
		if (!list.length) return;
		const worth = (it: Fighter) => it.entry.cost * it.star - it.supplied * 6;
		const to = list.reduce((best, it) => (worth(it) > worth(best) ? it : best));
		to.supplied++;
		to.mana = to.maxMana;
		this.#events.push({ kind: 'effect', shape: 'supply', from: to, at: to.spot, size: 1 });
		this.#note(to, 'supply');
		this.#heal(to, (to.maxHp * this.sides[side].value('support', 1)) / 100, to);
	}
	/** Phục vụ: mỗi em bưng một món tới cho đồng đội yếu máu nhất chưa có phần trong lượt này. */
	#serve(side: 0 | 1, plates = Infinity): void {
		const { value } = this.sides[side];
		const waiting = this.alive(side).filter((it) => !isGhost(it)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
		for (const by of this.alive(side)) {
			if (!by.trait.serve || plates-- <= 0) continue;
			const i = waiting.findIndex((it) => it !== by);
			if (i < 0) return;
			const [guest] = waiting.splice(i, 1);
			guest.served = Math.min(MAX_SERVED, guest.served + 1);
			this.#events.push({ kind: 'effect', shape: 'serve', from: by, at: guest.spot, size: 1 });
			this.#heal(guest, (guest.maxHp * value('service')) / 100, by);
			this.#charge(guest, value('service', 1));
		}
	}

	alive(side: 0 | 1): Fighter[] {
		return this.fighters.filter((it) => it.side === side && it.hp > 0);
	}
	#foes(of: Fighter): Fighter[] {
		return this.alive(of.side === 0 ? 1 : 0);
	}
	#near(at: Spot, list: readonly Fighter[], radius: number): Fighter[] {
		return list.filter((it) => distance(at, it.spot) <= radius);
	}

	/** Chạy một nhịp và trả về những gì vừa xảy ra để vẽ. */
	step(): readonly BattleEvent[] {
		// Nhịp đầu tiên mang theo những gì xảy ra lúc vào trận
		if (this.time > 0) this.#events = [];
		if (this.over) return this.#events;
		this.time += TICK;
		const now = this.time;
		if (now >= this.#nextSecond) {
			this.#nextSecond += 1;
			for (const it of this.fighters) if (it.hp > 0 && it.trait.regen) this.#heal(it, it.maxHp * it.trait.regen, it);
		}
		if (now >= this.#nextTick) {
			this.#nextTick += 0.5;
			for (const it of this.fighters) {
				if (it.hp > 0 && it.tend && it.tend.until >= now) this.#heal(it, it.tend.each / 2, it.tend.from);
				if (it.hp > 0 && it.burn && it.burn.until >= now) this.#lose(it.burn.from, it, it.burn.each / 2, false, 1, true);
				if (it.hp > 0 && it.blaze && it.blaze.until >= now) this.#lose(it.blaze.from, it, (it.maxHp * it.blaze.each) / 2, false, 1, true, true);
			}
		}
		for (const side of [0, 1] as const) this.#sidework(side, now);
		for (const it of this.fighters) {
			if (it.hp <= 0) continue;
			if (it.fadeAt <= now) {
				it.hp = 0;
				this.#events.push({ kind: 'death', to: it });
				continue;
			}
			if (it.restUntil > now) this.#heal(it, (it.maxHp * 0.35 * TICK) / 3, it, true);
			for (let i = it.shields.length - 1; i >= 0; i--) if (it.shields[i].until <= now || it.shields[i].left <= 0) it.shields.splice(i, 1);
			if (it.wall && (it.wall.left <= 0 || it.wall.until <= now)) {
				// Khiên lớn vỡ hoặc hết giờ: chuyển sang dạng tấn công
				it.wall = null;
				it.armor -= WALL_ARMOR;
				it.turning = { form: 1, at: now };
			}
			this.#act(it, now);
		}
		for (const echo of this.#echoes) if (echo.from.hp > 0 && Math.abs(echo.at - now) < TICK / 2) this.#cast(echo.from, now, 0.5);
		for (const shot of this.#follows) {
			if (shot.from.hp <= 0 || Math.abs(shot.at - now) >= TICK / 2) continue;
			const foes = this.#foes(shot.from);
			if (!foes.length) continue;
			const to = foes.reduce((best, foe) => (foe.hp / foe.maxHp < best.hp / best.maxHp ? foe : best));
			this.#events.push({ kind: 'effect', shape: 'shot', from: shot.from, at: to.spot, size: 0.8 });
			this.#hurt(shot.from, to, shot.from.atk * 1.5, false);
		}
		for (const wave of this.#barrages) {
			if (wave.left <= 0 || wave.next > now) continue;
			wave.left--;
			wave.next = now + 0.28;
			const foes = this.#foes(wave.from);
			if (foes.length) this.#burst(wave.from, foes[Math.floor(nextRandom(this.#rng) * foes.length)].spot, wave.factor, 1);
		}
		const home = this.alive(0).some((it) => !isGhost(it));
		const away = this.alive(1).some((it) => !isGhost(it));
		if (!home || !away || now >= TIME_LIMIT) {
			this.over = true;
			this.winner = home && !away ? 0 : away && !home ? 1 : null;
		}
		return this.#events;
	}

	/** Chạy tới hết, dùng cho các trận không ai xem. */
	finish(): this {
		while (!this.over) this.step();
		return this;
	}

	/** Những việc của cả đội: sóng biển, pháo, laser, chuyến tàu, Lâm chiến, khóa mục tiêu. */
	#sidework(side: 0 | 1, now: number): void {
		const team = this.sides[side];
		const allies = this.alive(side);
		const foes = this.alive(side === 0 ? 1 : 0);
		if (!allies.length || !foes.length) return;

		if (team.tier('swimsuit') && now >= team.next.wave) {
			team.next.wave += team.value('swimsuit');
			this.#events.push({ kind: 'wave', side });
			const from = this.fighters.find((it) => it.side === side && it.entry.groups.includes('swimsuit'))!;
			if (team.tier('swimsuit') === 3) {
				// Sóng thần cuốn sạch khiên và vật che chắn
				for (const foe of foes) for (const shield of foe.shields) shield.left = 0;
				for (const cover of this.covers) if (cover.side !== side) this.#crack(cover, cover.left);
			}
			// Hàng xa nhất lùi trước để nhường chỗ cho hàng sau
			for (const foe of foes.sort((a, b) => (side === 0 ? a.spot.r - b.spot.r : b.spot.r - a.spot.r))) {
				this.#lose(from, foe, (foe.maxHp * team.value('swimsuit', 1)) / 100, false, 1, true);
				if (foe.hp <= 0) continue;
				foe.wetUntil = now + WET_TIME;
				this.#push(foe, side === 0 ? -1 : 1, now);
			}
			for (const it of allies) if (it.entry.groups.includes('swimsuit')) this.#heal(it, (it.maxHp * team.value('swimsuit', 3)) / 100, it);
		}
		if (team.tier('support')) {
			team.cost += team.value('support') * TICK;
			if (team.cost >= FULL_COST) {
				team.cost -= FULL_COST;
				for (let i = 0; i < (team.tier('support') === 3 ? 2 : 1); i++) this.#supply(side);
			}
		}
		if (team.tier('intel') && now >= team.next.scan) {
			team.next.scan += SCAN_EVERY;
			// Quét những địch đang bị nhiều em nhắm bắn nhất
			const aimed = (foe: Fighter) => allies.filter((it) => it.target === foe).length;
			for (const foe of this.alive(side === 0 ? 1 : 0).sort((a, b) => aimed(b) - aimed(a) || b.maxHp - a.maxHp).slice(0, team.value('intel'))) this.#scan(foe, team.value('intel', 1));
		}
		if (team.tier('dress') && now >= team.next.waltz) {
			team.next.waltz += WALTZ_EVERY;
			this.#invite(allies);
			for (const it of allies) {
				if (it.hp <= 0 || !it.partner || it.partner.hp <= 0) continue;
				this.#events.push({ kind: 'effect', shape: 'waltz', from: it, at: it.spot, size: 0.6 });
				this.#heal(it, (it.maxHp * team.value('dress', 1)) / 100, it);
			}
		}
		if (team.tier('service') && now >= team.next.serve) {
			team.next.serve += SERVE_EVERY;
			this.#serve(side);
		}
		this.#artillery(side, now);
		if (team.tier('battle') && now >= 7) this.#rouse(side);
		if (team.tier('SRT') && (!team.focus || team.focus.hp <= 0)) {
			const squad = allies.filter((it) => it.trait.hunt);
			const threat = (it: Fighter) => it.atk * it.rate * (1 + it.might) * (1 + it.tempo);
			const near = foes.filter((foe) => squad.some((it) => distance(it.spot, foe.spot) <= it.range));
			team.focus = near.length ? near.reduce((best, foe) => (threat(foe) > threat(best) ? foe : best)) : null;
			if (team.focus) this.#note(team.focus, 'focus');
		}
	}
	/** Hỏa lực gọi từ ngoài bàn: Toramaru, laser Avant-Garde, pháo Tea Party và chuyến tàu liên trường. */
	#artillery(side: 0 | 1, now: number): void {
		const team = this.sides[side];
		const foes = () => this.alive(side === 0 ? 1 : 0);
		const crowd = (at: Fighter, radius: number) => this.#near(at.spot, foes(), radius).length;
		const densest = (radius: number) => foes().reduce((best, foe) => (crowd(foe, radius) > crowd(best, radius) ? foe : best));
		const crewOf = (school: string) => {
			const crew = this.alive(side).filter((it) => it.entry.school === school && !isGhost(it));
			return crew.length ? { by: crew[0], crew, atk: crew.reduce((sum, it) => sum + it.atk, 0) / crew.length } : null;
		};
		const every = team.value('Gehenna', 2);
		if (every && now >= team.next.shell) {
			team.next.shell += every;
			const gun = crewOf('Gehenna');
			for (let i = 0; gun && i < (team.tier('Gehenna') === 5 ? 3 : 1) && foes().length; i++) {
				const all = foes();
				const at = (i ? all[Math.floor(nextRandom(this.#rng) * all.length)] : densest(1)).spot;
				this.#events.push({ kind: 'effect', shape: 'shell', from: gun.by, at, size: 1 });
				for (const foe of this.#near(at, all, 1)) {
					this.#hurt(gun.by, foe, gun.atk * SHELL_POWER, false);
					this.#ignite(gun.by, foe);
				}
			}
		}
		const pulse = team.value('Millennium', 4);
		if (pulse && now >= team.next.laser && foes().length) {
			team.next.laser += pulse;
			const robot = crewOf('Millennium');
			if (robot) {
				// Quét dọc bàn, chọn đường trúng nhiều địch nhất
				const wide = team.tier('Millennium') === 5 ? 1.1 : 0.55;
				const lane = (at: Fighter) => foes().filter((it) => Math.abs(place(it.spot).x - place(at.spot).x) <= wide);
				const best = foes().reduce((a, b) => (lane(b).length > lane(a).length ? b : a));
				this.#events.push({ kind: 'effect', shape: 'laser', from: robot.by, at: best.spot, size: wide });
				for (const foe of lane(best)) this.#hurt(robot.by, foe, robot.atk * LASER_POWER, false, { pierce: true });
			}
		}
		if (team.tier('Trinity') && now >= team.next.tea && foes().length) {
			const grand = team.tier('Trinity') === 5;
			team.next.tea += grand ? 4 : 5;
			const party = crewOf('Trinity');
			if (party) {
				const hits = grand ? foes() : this.#near(densest(1).spot, foes(), 1);
				for (const at of grand ? hits.slice(0, 4) : [densest(1)]) this.#events.push({ kind: 'effect', shape: 'shell', from: party.by, at: at.spot, size: 1 });
				for (const foe of hits) {
					this.#hurt(party.by, foe, (party.atk * team.value('Trinity', 1)) / 100, false);
					if (team.tier('Trinity') >= 4) this.#stun(foe, 0.7);
				}
				const hungry = this.alive(side).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2);
				for (const it of hungry) this.#heal(it, (it.maxHp * team.value('Trinity', 2)) / 100, party.by);
			}
		}
		if (team.wagons.length && now >= team.next.train && foes().length) {
			team.next.train += team.value('Exchange');
			const train = crewOf('Exchange');
			if (!train) return;
			const wagon = team.wagons[team.trains++ % team.wagons.length];
			this.#note(train.crew.find((it) => wagonOf(it.id) === wagon) ?? train.by, wagon);
			if (wagon === 'highlander') {
				const row = (at: Fighter) => foes().filter((it) => it.spot.r === at.spot.r);
				const best = foes().reduce((a, b) => (row(b).length > row(a).length ? b : a));
				this.#events.push({ kind: 'effect', shape: 'train', from: train.by, at: best.spot, size: 1 });
				for (const foe of row(best)) {
					this.#hurt(train.by, foe, (train.atk * team.value('Exchange', 1)) / 100, false);
					this.#stun(foe, 0.8);
				}
			} else if (wagon === 'odyssey') {
				for (const it of this.alive(side)) this.#heal(it, (it.maxHp * team.value('Exchange', 2)) / 100, train.by);
			} else {
				const target = foes().reduce((a, b) => (b.hp > a.hp ? b : a));
				this.#events.push({ kind: 'effect', shape: 'shot', from: train.crew.find((it) => wagonOf(it.id) === 'guest') ?? train.by, at: target.spot, size: 1.6 });
				this.#lose(train.by, target, (target.maxHp * team.value('Exchange', 3)) / 100, false, 1, true);
			}
		}
	}
	/** Gehenna châm Cháy Nổ; đang cháy thì chỉ cháy lại từ đầu chứ không cộng dồn. */
	#ignite(from: Fighter, foe: Fighter, each = from.trait.blaze / BLAZE_TIME): void {
		if (foe.hp <= 0 || !each) return;
		foe.blaze = { from, each: Math.max(each, foe.blaze && foe.blaze.until > this.time ? foe.blaze.each : 0), until: this.time + BLAZE_TIME };
		foe.wound = BLAZE_WOUND;
		foe.woundUntil = this.time + BLAZE_TIME;
	}
	#scan(foe: Fighter, seconds: number): void {
		if (foe.scannedUntil <= this.time) this.#events.push({ kind: 'effect', shape: 'scan', from: foe, at: foe.spot, size: 0.6 });
		foe.scannedUntil = Math.max(foe.scannedUntil, this.time + seconds);
	}
	/** Vật che chắn chịu đòn; trả về phần sát thương nó đã đỡ. */
	#crack(cover: Cover, amount: number): number {
		if (cover.left <= 0) return 0;
		const soaked = Math.min(cover.left, amount);
		cover.left -= soaked;
		if (cover.left <= 0) this.#events.push({ kind: 'cover', cover, up: false });
		return soaked;
	}
	#rouse(side: 0 | 1): void {
		for (const it of this.alive(side)) {
			if (!it.trait.battle || it.roused) continue;
			it.roused = true;
			it.stunUntil = 0;
			it.might += it.trait.battle;
			if (it.trait.full) it.mana = it.maxMana;
			this.#note(it, 'battle');
		}
	}

	#act(it: Fighter, now: number): void {
		if (it.stunUntil > now) {
			// Bị ngắt giữa chừng thì chưa mất năng lượng, hết choáng sẽ tung lại
			if (it.castAt) it.mana = it.maxMana;
			it.hitAt = it.castAt = 0;
			return;
		}
		if (it.castAt) {
			if (it.castAt > now) return;
			it.castAt = 0;
			this.#cast(it, now, 1);
			if (it.trait.backup && !it.backed) {
				it.backed = true;
				this.#echoes.push({ from: it, at: now + 0.6 });
				this.#note(it, 'backup');
			}
			return;
		}
		if (it.hitAt) {
			if (it.hitAt > now) return;
			it.hitAt = 0;
			if (it.target && it.target.hp > 0) this.#attack(it, it.target);
			return;
		}
		if (it.moveEnd > now || it.readyAt > now) return;
		if (it.turning && it.turning.at <= now) {
			this.#turn(it, it.turning.form, now);
			return;
		}

		const everyone = this.#foes(it);
		if (!everyone.length) return;
		// Địch đang mai phục hoặc vừa thế thân thì không ngắm tới, trừ khi chẳng còn ai khác
		const seen = everyone.filter((foe) => foe.hiddenUntil <= now && foe.goneUntil <= now);
		const foes = seen.length ? seen : everyone;
		const focus = it.trait.hunt ? this.sides[it.side].focus : null;
		if (focus && foes.includes(focus) && distance(it.spot, focus.spot) <= it.range) it.target = focus;
		const held = it.target && foes.includes(it.target) && distance(it.spot, it.target.spot) <= it.range;
		if (!held) {
			// Gần nhất trước; bằng nhau thì chọn em yếu máu hơn
			it.target = foes.reduce((best, foe) => {
				const d = distance(it.spot, foe.spot) - distance(it.spot, best.spot);
				return d < 0 || (d === 0 && foe.hp < best.hp) ? foe : best;
			});
		}
		if (it.rushes > 0 && this.#rush(it, foes, now)) return;
		const target = it.target!;
		if (distance(it.spot, target.spot) > it.range) {
			if (!this.#walk(it, foes, now)) it.readyAt = now + 0.25;
			return;
		}
		if (it.builds > 0 && !(it.cover && it.cover.left > 0)) {
			// Vừa vào giao chiến thì dựng vật che chắn ngay chỗ đang đứng
			it.builds--;
			const max = Math.round(it.maxHp * it.trait.wall);
			it.cover = { side: it.side, spot: it.spot, max, left: max };
			this.covers.push(it.cover);
			this.#events.push({ kind: 'cover', cover: it.cover, up: true });
		}
		if (this.#charged(it, now)) {
			it.mana = 0;
			it.castAt = now + CAST_HIT;
			it.readyAt = now + CAST_TIME;
			this.#events.push({ kind: 'cast', from: it, to: target });
			return;
		}
		const { trait } = it;
		const boost =
			1 + it.tempo + it.holding + trait.pace * Math.min(MAGAZINE, it.shots) + trait.zeal * it.bond + (it.voidUntil > now ? trait.void : 0) + it.served * this.#share(it, 'service', 2) +
			(it.partner && it.partner.hp > 0 ? this.#share(it, 'dress') : 0) + (it.frenzyUntil > now ? 1 : 0) + (it.rallyUntil > now ? 0.4 : 0) + (it.cheerUntil > now ? 0.8 : 0) + (it.hasteUntil > now ? 0.5 : 0);
		const wet = it.wetUntil > now ? this.sides[it.side === 0 ? 1 : 0].value('swimsuit', 2) / 100 : 0;
		const period = 1 / (it.rate * boost * (1 - Math.max(wet, it.slowUntil > now ? it.slow : 0)));
		it.readyAt = now + period;
		it.hitAt = now + Math.min(0.2, period * 0.35);
		this.#events.push({ kind: 'shoot', from: it, to: target, period });
	}
	/** Con số của một nhóm bên đội em này, đổi ra số lẻ. */
	#share(it: Fighter, key: string, row = 0): number {
		return this.sides[it.side].value(key, row) / 100;
	}
	/** Xung kích lao tới sát địch gần nhất và nhận khiên; không có chỗ đáp thì để lượt sau. */
	#rush(it: Fighter, foes: readonly Fighter[], now: number): boolean {
		const foe = foes.reduce((best, o) => (distance(it.spot, o.spot) < distance(it.spot, best.spot) ? o : best));
		const near = distance(it.spot, foe.spot) <= 1;
		if (!near) {
			const taken = new Set(this.fighters.filter((o) => o.hp > 0).map((o) => cell(o.spot)));
			const landing = around(foe.spot).filter((s) => !taken.has(cell(s))).sort((a, b) => distance(it.spot, a) - distance(it.spot, b))[0];
			if (!landing) return false;
			this.#moveTo(it, landing, now, 0.35);
		}
		it.rushes--;
		it.target = foe;
		this.#ward(it, it.maxHp * it.trait.rush, 6, it);
		this.#note(it, 'rush');
		return !near;
	}
	/** Đủ năng lượng để tung EX chưa; quân biến hình có luật riêng cho dạng thứ hai. */
	#charged(it: Fighter, now: number): boolean {
		if (it.entry.skill === 'grow' && it.form) return now - it.formAt >= 9;
		return it.mana >= it.maxMana && !it.wall;
	}

	/** Bước một ô theo đường ngắn nhất tới chỗ bắn được một địch bất kỳ; trả về có bước được không. */
	#walk(it: Fighter, foes: readonly Fighter[], now: number): boolean {
		const blocked = new Set(this.fighters.filter((o) => o.hp > 0 && o !== it).map((o) => cell(o.spot)));
		const first = new Map<number, Spot | null>([[cell(it.spot), null]]);
		const queue: Spot[] = [it.spot];
		while (queue.length) {
			const at = queue.shift()!;
			for (const next of around(at)) {
				const key = cell(next);
				if (first.has(key) || blocked.has(key)) continue;
				first.set(key, first.get(cell(at)) ?? next);
				if (foes.some((foe) => distance(next, foe.spot) <= it.range)) {
					this.#moveTo(it, first.get(key)!, now, STEP_TIME);
					return true;
				}
				queue.push(next);
			}
		}
		return false;
	}
	#moveTo(it: Fighter, spot: Spot, now: number, seconds: number): void {
		it.from = it.spot;
		it.spot = spot;
		it.moveStart = now;
		it.moveEnd = now + seconds;
	}
	/** Đẩy lùi một ô theo hướng `dr`; vướng người hoặc hết bàn thì đứng yên. */
	#push(it: Fighter, dr: -1 | 1, now: number): void {
		const taken = new Set(this.fighters.filter((o) => o.hp > 0).map((o) => cell(o.spot)));
		const spot = around(it.spot).find((s) => s.r === it.spot.r + dr && !taken.has(cell(s)));
		if (!spot) return;
		this.#moveTo(it, spot, now, 0.25);
		it.hitAt = 0;
	}

	#attack(it: Fighter, target: Fighter): void {
		this.#charge(it, 10);
		it.shots++;
		if (target.goneUntil > this.time || (target.dodgeUntil > this.time && nextRandom(this.#rng) < 0.35)) {
			this.#events.push({ kind: 'dodge', to: target });
			return;
		}
		const power = it.atk;
		this.#hurt(it, target, power, false);
		if (it.trait.slow && target.hp > 0) {
			target.slow = it.trait.slow;
			target.slowUntil = this.time + 2;
			if (it.trait.freeze && target.frozenUntil + THAW <= this.time && ++target.chill >= CHILL_HITS) {
				target.chill = 0;
				if (this.#stun(target, it.trait.freeze)) target.frozenUntil = this.time + it.trait.freeze;
			}
		}
		if (it.trait.spray && it.shots % MAGAZINE === 0) {
			this.#note(it, 'magazine');
			for (const foe of this.#foes(it).sort((a, b) => distance(it.spot, a.spot) - distance(it.spot, b.spot)).slice(0, 4)) {
				this.#events.push({ kind: 'effect', shape: 'shot', from: it, at: foe.spot, size: 0.5 });
				this.#hurt(it, foe, power * it.trait.spray, false);
			}
		}
		if (it.trait.splash) for (const foe of this.#near(target.spot, this.#foes(it), 1)) if (foe !== target) this.#hurt(it, foe, power * it.trait.splash, false);
	}
	#charge(it: Fighter, amount: number): void {
		// Dạng lớn của Shunling không nạp năng lượng
		if (it.entry.skill === 'grow' && it.form) return;
		it.mana = Math.min(it.maxMana, it.mana + amount * (1 + it.trait.charge));
	}
	#stun(foe: Fighter, seconds: number): boolean {
		if (foe.hp <= 0 || foe.roused) return false;
		foe.stunUntil = Math.max(foe.stunUntil, this.time + seconds);
		return true;
	}

	#hurt(from: Fighter, to: Fighter, raw: number, skill: boolean, { pierce = false, crit = false } = {}): void {
		if (to.hp <= 0) return;
		const now = this.time;
		// Tình báo đã quét ra điểm yếu thì đạn loại nào cũng khắc giáp
		const factor = softMatchup(to.scannedUntil > now ? 2 : TYPE_CHART[from.facts.bulletType][to.facts.armorType]);
		if (from.trait.crit && !crit) crit = nextRandom(this.#rng) < from.trait.crit;
		let amount = raw * factor * (crit ? 1.7 : 1);
		amount *= 1 + from.might + from.trait.bond * from.bond + (from.rallyUntil > now ? 0.25 : 0) + (from.cheerUntil > now ? 0.4 : 0) + this.#formMight(from, now);
		if (skill) amount *= 1 + from.trait.ex;
		if (from.trait.reach) amount *= 1 + from.trait.reach * distance(from.spot, to.spot);
		if (from.trait.close) {
			const gap = distance(from.spot, to.spot);
			if (gap <= 2) amount *= 1 + from.trait.close / Math.max(1, gap);
		}
		if (from.weakUntil > now) amount *= 0.7;
		// Mọi hiệu quả "địch nhận thêm sát thương" cộng vào nhau rồi mới nhân, để ghép nhiều nhóm không bị vọt quá xa
		if (from.trait.ink) this.#sketch(from, to);
		const hunted = from.trait.hunt && this.sides[from.side].focus === to ? from.trait.hunt : 0;
		amount *= 1 + (to.markUntil > now ? 0.25 : 0) + (to.inkUntil > now ? to.ink * to.inkEach : 0) + hunted;
		if (to.restUntil > now) amount *= 0.75;
		if (now > OVERTIME) amount *= 1 + (now - OVERTIME) * 0.25;
		const through = pierce ? 1 : Math.min(0.9, (from.voidUntil > now ? from.trait.hollow : 0) + (from.entry.skill === 'stance' && from.form ? 0.6 : 0));
		amount *= (1 - to.trait.guard) * (100 / (100 + to.armor * (1 - through)));
		const cover = this.covers.find((it) => it.left > 0 && it.side === to.side && distance(it.spot, to.spot) <= 1);
		if (cover) {
			// Hỏa lực phá vật che chắn nhanh hơn
			const force = 1 + from.trait.breach;
			const soaked = this.#crack(cover, amount * force) / force;
			from.dealt += soaked;
			amount -= soaked;
			if (amount <= 0) return;
		}
		if (to.partner && to.partner.hp > 0) {
			amount /= 2;
			this.#lose(from, to.partner, amount, false, factor, skill);
		}
		this.#lose(from, to, amount, crit, factor, skill);
		if (from.trait.finale && to.hp > 0 && to.ink >= MAX_INK) {
			to.ink = 0;
			this.#note(to, 'masterpiece');
			this.#events.push({ kind: 'effect', shape: 'ring', from, at: to.spot, size: 0.6 });
			this.#lose(from, to, to.maxHp * from.trait.finale, false, 1, true);
		}
	}
	/** Wild Hunt vẽ thêm một nét lên người địch. */
	#sketch(from: Fighter, to: Fighter): void {
		to.ink = Math.min(MAX_INK, (to.inkUntil > this.time ? to.ink : 0) + 1);
		to.inkEach = from.trait.ink;
		to.inkUntil = this.time + INK_TIME;
	}
	/** Shunling dạng lớn mạnh dần mỗi 3 giây; Hoshino dạng tấn công đánh mạnh hơn hẳn. */
	#formMight(it: Fighter, now: number): number {
		if (!it.form) return 0;
		return it.entry.skill === 'grow' ? 0.3 * Math.min(3, Math.floor((now - it.formAt) / 3)) : 0.45;
	}

	/** Trừ máu sau khi đã tính xong mọi hệ số. */
	#lose(from: Fighter, to: Fighter, amount: number, crit: boolean, factor: number, skill: boolean, quiet = false): void {
		const now = this.time;
		if (to.hp <= 0 || to.goneUntil > now) return;
		let left = amount;
		for (const shield of to.shields) {
			const force = 1 + from.trait.breach;
			const soaked = Math.min(shield.left, left * force);
			shield.left -= soaked;
			left -= soaked / force;
		}
		to.hp -= left;
		// Bắn tỉa kết liễu địch chỉ còn chút máu
		if (to.hp > 0 && to.hp < to.maxHp * from.trait.finish) {
			amount += to.hp;
			to.hp = 0;
		}
		from.dealt += amount;
		to.taken += amount;
		this.#charge(to, Math.min(12, (amount / to.maxHp) * 55));
		if (!quiet) this.#events.push({ kind: 'damage', to, from, amount, crit, factor, skill });
		if (from.trait.leech && from.hp > 0) this.#heal(from, amount * from.trait.leech, from, true);
		if (to.hp <= 0) {
			to.hp = 0;
			this.#events.push({ kind: 'death', to });
			this.#fallen(from, to);
			return;
		}
		if (to.trait.void && !to.voided && to.hp < to.maxHp / 2) {
			// Hư Vô: gạt bỏ mọi hiệu ứng xấu rồi đánh dữ hơn
			to.voided = true;
			to.voidUntil = now + ARIUS_VOID;
			to.stunUntil = to.slowUntil = to.markUntil = to.weakUntil = to.woundUntil = to.scannedUntil = to.wetUntil = to.inkUntil = 0;
			to.burn = to.blaze = null;
			this.#ward(to, to.maxHp * to.trait.husk, ARIUS_VOID, to);
			this.#note(to, 'void');
		}
		if (to.trait.decoy && !to.decoyed && to.hp < to.maxHp * 0.3) {
			to.decoyed = true;
			to.goneUntil = now + 1.5;
			this.#push(to, to.side === 0 ? 1 : -1, now);
			this.#note(to, 'decoy');
		}
	}
	/** Một em vừa gục: mọi hiệu quả chờ khoảnh khắc này. */
	#fallen(from: Fighter, to: Fighter): void {
		if (isGhost(to)) return;
		const mine = this.sides[to.side];
		if (from.entry.school === 'Abydos') this.sides[from.side].kills++;
		if (mine.tier('Abydos')) {
			const rest = this.alive(to.side).filter((it) => it.trait.bond);
			for (const it of rest) {
				it.bond = Math.min(MAX_BOND, it.bond + 1);
				this.#charge(it, 10);
			}
			if (to.trait.stand && rest.length === 1) {
				this.#ward(rest[0], rest[0].maxHp * 0.25, 12, rest[0]);
				this.#note(rest[0], 'stand');
			}
		}
		if (to.blaze && to.blaze.until >= this.time && this.sides[to.blaze.from.side].tier('Gehenna') >= 2) {
			// Nổ dây chuyền: lửa lan sang những địch đứng cạnh
			this.#events.push({ kind: 'effect', shape: 'blaze', from: to.blaze.from, at: to.spot, size: 1 });
			for (const it of this.#near(to.spot, this.alive(to.side), 1)) this.#ignite(to.blaze.from, it, to.blaze.each);
		}
		if (from.trait.firework && from.side !== to.side) {
			this.#events.push({ kind: 'effect', shape: 'firework', from, at: to.spot, size: 1.3 });
			for (const it of this.#near(to.spot, this.alive(to.side), 1)) this.#hurt(from, it, from.atk * from.trait.firework, false);
		}
		if (to.cuffed) {
			const donut = this.sides[to.side === 0 ? 1 : 0].value('Valkyrie', 3) / 100;
			for (const it of this.#foes(to)) {
				if (it.entry.school !== 'Valkyrie' || isGhost(it)) continue;
				this.#heal(it, it.maxHp * donut, it);
				this.#note(it, 'donut');
			}
		}
		if (to.trait.hymn && !mine.mourned) {
			mine.mourned = true;
			for (const it of this.alive(to.side)) {
				if (!it.trait.hymn) continue;
				this.#heal(it, it.maxHp * 0.2, it);
				this.#note(it, 'hymn');
			}
		}
		if (from.side !== to.side) {
			if (from.trait.chase) from.rushes = 1;
			if (from.trait.follow) this.#follows.push({ from, at: this.time + 7 * TICK });
			if (this.sides[from.side].tier('service') === 3) this.#serve(from.side, 1);
		}
		if (to.chief) this.#crown(to.side, true);
		if (to.holding) this.#pass(to.side, to);
		if (mine.tier('battle')) this.#rouse(to.side);
		const hunters = this.sides[from.side === to.side ? (to.side === 0 ? 1 : 0) : from.side];
		if (hunters.focus === to) for (const it of this.#foes(to)) if (it.trait.reload) this.#charge(it, it.trait.reload);
		if (from.trait.raise && from.side !== to.side) this.#raise(from, to);
	}
	/** Mimesis: địch vừa gục đứng dậy đánh cho phe Arius thêm 6 giây. */
	#raise(by: Fighter, dead: Fighter): void {
		const maxHp = Math.round(dead.maxHp * 0.35);
		const ghost: Fighter = {
			...dead, uid: -dead.uid, side: by.side, atk: dead.atk * 0.35, maxHp, hp: maxHp, mana: 0, from: dead.spot, moveStart: 0, moveEnd: 0,
			target: null, shields: [], readyAt: this.time + 0.9, hitAt: 0, castAt: 0, stunUntil: 0, burn: null, blaze: null, tend: null, markUntil: 0, scannedUntil: 0, wetUntil: 0, inkUntil: 0, builds: 0, cover: null, rushes: 0, served: 0, cuffed: false, goneUntil: 0, hiddenUntil: 0, voidUntil: 0,
			trait: Object.fromEntries(TRAITS.map((key) => [key, 0])) as Trait,
			might: 0, tempo: 0, wall: null, chief: false, holding: 0, partner: null, turning: null, fadeAt: this.time + 6, dealt: 0, taken: 0, healed: 0
		};
		this.fighters.push(ghost);
		this.#events.push({ kind: 'rise', to: ghost });
	}

	#heal(to: Fighter, amount: number, by: Fighter, quiet = false): void {
		if (this.time > OVERTIME) amount *= 0.4;
		if (to.woundUntil > this.time) amount *= 1 - to.wound;
		const real = Math.min(amount, to.maxHp - to.hp);
		if (real <= 0) return;
		to.hp += real;
		by.healed += real;
		if (!quiet) this.#events.push({ kind: 'heal', to, amount: real });
	}
	#ward(to: Fighter, amount: number, seconds: number, by: Fighter): Shield {
		const shield = { left: amount, until: this.time + seconds };
		to.shields.push(shield);
		by.healed += amount;
		return shield;
	}

	/** Một đòn của chiêu EX, kèm các hiệu ứng riêng của em đó. */
	#strike(from: Fighter, foe: Fighter, power: number): void {
		if (foe.hp <= 0) return;
		const has = (rider: Rider) => from.entry.riders.includes(rider);
		const now = this.time;
		const raw = from.atk * power * (has('giant') ? 1 + foe.hp / foe.maxHp : 1);
		this.#hurt(from, foe, raw, true, { pierce: has('pierce'), crit: has('crit') });
		if (foe.hp <= 0) return;
		if (has('stun')) this.#stun(foe, 1.3);
		if (has('mark')) foe.markUntil = now + 6;
		if (has('weak')) foe.weakUntil = now + 6;
		if (has('burn')) foe.burn = { from, each: (raw * 0.5) / 5, until: now + 5 };
		this.#ignite(from, foe);
		if (has('push')) this.#push(foe, from.side === 0 ? -1 : 1, now);
		if (from.trait.scan) this.#scan(foe, this.sides[from.side].value('intel', 1));
	}
	#burst(from: Fighter, at: Spot, power: number, outer: number, radius = 1): void {
		this.#events.push({ kind: 'effect', shape: 'ring', from, at, size: radius });
		for (const foe of this.#near(at, this.#foes(from), radius)) this.#strike(from, foe, power * (distance(at, foe.spot) === 0 ? 1 : outer));
	}

	/** Đổi dạng của quân biến hình. */
	#turn(it: Fighter, form: 0 | 1, now: number): void {
		it.turning = null;
		if (it.form === form) return;
		it.form = form;
		it.formAt = now;
		it.look = form ? it.entry.form! : it.id;
		it.mana = 0;
		if (it.entry.skill === 'stance') it.range = form ? 2 : 1;
		this.#events.push({ kind: 'form', to: it });
	}

	#cast(it: Fighter, now: number, share: number): void {
		const foes = this.#foes(it);
		const allies = this.alive(it.side);
		if (!foes.length) return;
		if (!it.target || it.target.hp <= 0 || it.target.side === it.side) it.target = foes.reduce((a, b) => (distance(it.spot, b.spot) < distance(it.spot, a.spot) ? b : a));
		const target = it.target;
		const { entry } = it;
		const power = skillPower(entry) * share;
		const team = this.sides[it.side];
		if (share === 1) {
			const chief = entry.school === 'RedWinter' && allies.find((ally) => ally.chief);
			if (chief) this.#heal(chief, (chief.maxHp * team.value('RedWinter', 2)) / 100, it);
			if (it.trait.supply) team.cost++;
			if (it.trait.encore) for (const ally of allies) if (team.podium.has(cell(ally.spot))) this.#charge(ally, it.trait.encore);
			if (it.holding) this.#pass(it.side, it);
		}
		const boost = (1 + it.trait.ex) * share;
		const care = it.care * (1 + it.trait.ex);
		const aura = (to: Fighter, size = 0.5) => this.#events.push({ kind: 'effect', shape: 'aura', from: it, at: to.spot, size });
		const shot = (to: Fighter, size: number) => this.#events.push({ kind: 'effect', shape: 'shot', from: it, at: to.spot, size });
		const weakest = (count: number) => [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, count);
		const closest = (list: readonly Fighter[]) => [...list].sort((a, b) => distance(it.spot, a.spot) - distance(it.spot, b.spot));
		switch (entry.skill) {
			case 'frenzy':
				it.frenzyUntil = now + 5 * share;
				aura(it);
				break;
			case 'rally':
				for (const ally of this.#near(it.spot, allies, 2)) ally.rallyUntil = Math.max(ally.rallyUntil, now + 5 * boost);
				aura(it, 2);
				break;
			case 'cheer': {
				const ace = allies.filter((o) => o !== it).sort((a, b) => b.atk * b.rate - a.atk * a.rate)[0] ?? it;
				ace.cheerUntil = Math.max(ace.cheerUntil, now + 6 * boost);
				aura(ace);
				break;
			}
			case 'charge':
				for (const ally of closest(allies.filter((o) => o !== it && o.entry.skill !== 'charge')).slice(0, 3)) {
					this.#charge(ally, 40 * boost);
					aura(ally);
				}
				break;
			case 'snipe':
				shot(target, 1);
				this.#strike(it, target, power);
				break;
			case 'blast':
				this.#burst(it, target.spot, power, 0.5);
				break;
			case 'slam':
				this.#ward(it, it.maxHp * 0.18 * boost, 5, it);
				for (const foe of this.#near(it.spot, foes, 1)) this.#stun(foe, 1.2);
				this.#burst(it, it.spot, power, 1);
				break;
			case 'barrage':
				this.#barrages.push({ from: it, factor: power, left: 8, next: now });
				break;
			case 'volley': {
				const near = closest(foes).slice(0, 5);
				for (let i = 0; i < 5; i++) {
					shot(near[i % near.length], 0.6);
					this.#strike(it, near[i % near.length], power);
				}
				break;
			}
			case 'bounce': {
				const left = new Set(foes);
				let at: Fighter | undefined = target;
				for (let i = 0; i < 5 && at; i++) {
					left.delete(at);
					shot(at, 0.7);
					this.#strike(it, at, power * 0.9 ** i);
					const { spot }: Fighter = at;
					at = [...left].filter((o) => o.hp > 0).sort((a, b) => distance(spot, a.spot) - distance(spot, b.spot))[0];
				}
				break;
			}
			case 'cone':
			case 'line': {
				const wide = entry.skill === 'cone';
				const [a, b] = [place(it.spot), place(target.spot)];
				const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
				const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
				const reach = wide ? 4.2 : 9;
				this.#events.push({ kind: 'effect', shape: entry.skill as 'cone' | 'line', from: it, at: target.spot, size: reach });
				for (const foe of foes) {
					const p = place(foe.spot);
					const along = (p.x - a.x) * ux + (p.z - a.z) * uz;
					const off = Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux);
					// Góc quạt chừng 60 độ, mở thêm một chút quanh mục tiêu
					if (along > 0 && along <= reach && off <= (wide ? 0.35 + along * 0.58 : 0.62)) this.#strike(it, foe, power);
				}
				break;
			}
			case 'guard':
				for (const ally of weakest(3)) {
					this.#ward(ally, care * power, 5, it);
					aura(ally);
				}
				break;
			case 'heal':
				for (const ally of weakest(2)) {
					this.#heal(ally, care * power, it);
					aura(ally);
				}
				break;
			case 'tend':
				for (const ally of this.#near(it.spot, allies, 2)) ally.tend = { from: it, each: (care * power) / 5, until: now + 5 };
				aura(it, 2);
				break;
			case 'shield':
				this.#ward(it, it.maxHp * 0.32 * boost, 5, it);
				for (const foe of this.#near(it.spot, foes, 2)) if (distance(foe.spot, it.spot) <= foe.range) foe.target = it;
				aura(it, 1.2);
				break;
			case 'rest':
				it.restUntil = now + 3 * boost;
				aura(it);
				break;
			case 'dash': {
				const taken = new Set(this.fighters.filter((o) => o.hp > 0).map((o) => cell(o.spot)));
				for (const foe of closest(foes).reverse()) {
					const landing = around(foe.spot).find((s) => !taken.has(cell(s)));
					if (!landing) continue;
					this.#moveTo(it, landing, now, 0.3);
					it.target = foe;
					it.dodgeUntil = now + 3;
					this.#burst(it, foe.spot, power, 0.5);
					break;
				}
				break;
			}
			case 'grow':
				// Dạng nhỏ bắn yếu dần sau mỗi lần dùng; dạng lớn dồn hết sức vào một phát rồi nhỏ lại
				shot(target, it.form ? 1.6 : 1);
				this.#strike(it, target, it.form ? power * 1.5 : power * (1 - 0.12 * Math.min(3, it.uses++)));
				it.turning = { form: it.form ? 0 : 1, at: now + CAST_TIME - CAST_HIT };
				break;
			case 'stance':
				if (it.form) {
					this.#burst(it, target.spot, power, 0.45);
					it.turning = { form: 0, at: now + CAST_TIME - CAST_HIT };
				} else {
					it.wall = this.#ward(it, it.maxHp * 0.4 * boost, 8, it);
					it.armor += WALL_ARMOR;
					aura(it, 0.8);
				}
		}

		for (const rider of entry.riders) {
			if (rider === 'haste') it.hasteUntil = now + 5;
			else if (rider === 'mend') this.#heal(it, it.maxHp * 0.18 * share, it);
			else if (rider === 'ward') this.#ward(it, it.maxHp * 0.15 * share, 5, it);
			else if (rider === 'again' && share === 1) it.mana = it.maxMana * 0.45;
			// Chiêu không nhắm vào địch thì các địch đang đứng sát mình bị đánh dấu
			else if (rider === 'mark' && entry.skill === 'rest') {
				for (const foe of this.#near(it.spot, foes, 1)) {
					foe.markUntil = now + 6;
					if (it.trait.scan) this.#scan(foe, team.value('intel', 1));
				}
			}
		}
	}
}
