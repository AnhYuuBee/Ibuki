import { TYPE_CHART } from '../type-chart';
import { actOf, befriend, brief, bulletGain, castEx, caught, costOf, drive, finishMode, fireKit, gain, launch, lowerShield, prey, raging, ready, refit, runKit } from './cast';
import { armorOf, BULLET_GAIN, castTime, COST_MANA, COVER_LOOKS, GROWN, HIT_AT, HIT_GAIN, LAUNCH_SHOTS, LOOK, rideLook, SWELL, WALL_TIME, type Stats } from './ex';
import { addBoons, bulk, cleanse, gap, isGhost, modeOn, reachOf, rim, sumOf, TRAITS, type Bomb, type Cover, type Fighter, type Shield, type Trait } from './fighter';
import { around, cell, distance, FIELD, fieldSpot, inField, place, wingSpot, type Spot } from './grid';
import { npcStats } from './npc-kit';
import { NPC, type Look, type Move, type Npc } from './npc';
import { newRaid, openness, runRaid, shake, shakeByControl, shakeByEx, type Mark, type Placed } from './raid';
import { amount, baseStats, countGroups, ENTRY, nextRandom, softMatchup, tierOf, type Entry, type Facts, type GroupCount, type Star } from './rules';

export { isGhost, shieldOf, type Cover, type Fighter } from './fighter';
export { fieldSpot, place, wingSpot, type Spot } from './grid';

/** Trận đấu chạy theo nhịp cố định; cùng đội hình và cùng `seed` thì luôn ra cùng một kết quả. */
export const TICK = 0.05;
/** Thường ngày: số trái tim tối đa của một em; đủ thì mở kỷ niệm. */
export const MAX_HEARTS = 10;
const STEP_TIME = 0.42;
/** Chiêu tốn nhiều Cost thì vào trận đã nạp sẵn một phần, để em nào cũng kịp tung trước khi trận ngã ngũ. */
const HEAD_START = 75;
/** Một phát bắn thường được bấy nhiêu năng lượng; Special không bắn nên nạp đều đặn theo nhịp của mình. */
const SHOT_MANA = 10;
/** Special chờ hai bên chạm mặt rồi mới tung chiêu. */
const WING_WAIT = 1.4;
/** Bắn tỉa đứng ngoài bàn thì khoảng cách chỉ tính tới chừng này. */
const WING_REACH = 6;
/** Các vùng tiếp sức lặp lại sau bấy nhiêu giây. */
const PULSE = 0.5;
const OVERTIME = 28;
/** Chí mạng gây gấp bấy nhiêu lần. */
const CRIT = 1.7;
/** Bị phá giáp tới đâu cũng chỉ mỏng tới mức này. */
const THINNEST = -45;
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
/** Đánh boss thì không tăng sát thương về cuối; hết chừng này giây mà nó còn đứng là thua. */
export const RAID_TIME = 50;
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
/** Xe của Special mang theo những sức mạnh tấn công của em gọi ra. */
const RIDE_TRAITS: ReadonlySet<keyof Trait> = new Set(['ex', 'blaze', 'firework', 'slow', 'crit', 'ink', 'hunt', 'splash', 'breach', 'finish', 'scan']);
const WAGONS: readonly Wagon[] = ['highlander', 'odyssey', 'guest'];
/** Giáp cộng thêm khi khiên lớn của dạng đỡ đòn còn đứng. */
const WALL_ARMOR = 40;

export interface Recruit extends Spot {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	/** Thường ngày: số trái tim đã gom. */
	readonly hearts?: number;
	/** Quái và boss: HP và sức bắn nhân thêm bấy nhiêu, và các hộp quà nó giữ. */
	readonly power?: readonly [number, number];
	readonly drops?: readonly number[];
}
/** Một đội ra trận, kèm những thứ tích lũy được từ các vòng trước. */
export interface Team {
	readonly units: readonly Recruit[];
	/** Các Special ở khu ngoài bàn; `c` là chỗ thứ mấy. */
	readonly specials?: readonly Recruit[];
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

type Wagon = 'highlander' | 'odyssey' | 'guest';
export type Shape =
	| 'ring' | 'line' | 'cone' | 'arc' | 'band' | 'cross' | 'shot' | 'aura' | 'shell' | 'firework' | 'laser' | 'train' | 'blaze' | 'supply' | 'scan' | 'serve' | 'waltz';
/** Vùng tác dụng nằm lại trên bàn: mưa pháo, màn khói, đám cháy, hào quang, máy của Kei, khói thuốc, mặt băng, vùng hồi máu và mìn. */
export interface Zone {
	readonly kind: 'storm' | 'smoke' | 'fire' | 'aura' | 'device' | 'gas' | 'ice' | 'heal' | 'mine';
	readonly from: Fighter;
	spot: Spot;
	readonly r: number;
	until: number;
	readonly stats?: Stats;
	/** Chỉ số dành cho phe mình thay vì cho địch. */
	readonly friendly?: boolean;
	readonly follow?: boolean;
	/** Phần trăm sức tấn công mỗi lần, và mấy giây một lần. */
	readonly pct?: number;
	readonly gap?: number;
	/** Số máu hồi mỗi lần cho phe mình đứng trong vùng. */
	readonly care?: number;
	/** Vệt ngang: chỉ một hàng, dài sang mỗi bên bấy nhiêu ô. */
	readonly lane?: number;
	/** Mìn: từ lúc này có địch tới gần thì nổ và chạy `end`. */
	readonly arm?: number;
	/** Cất lại một phần sát thương đồng đội đứng trong vùng gây ra, hết giờ thì trút ra. */
	readonly store?: number;
	readonly cap?: number;
	readonly end?: (stored: number) => void;
}
interface ZoneNow extends Zone {
	stored: number;
	next: number;
}
/** Điều vừa xảy ra với một em, để hiện chữ ngay trên đầu. */
export type Note =
	| 'chief' | 'revolution' | 'baton' | 'cuffed' | 'battle' | 'hymn' | 'backup' | 'focus'
	| 'decoy' | 'masterpiece' | 'void' | 'ambush' | 'donut' | 'stand' | Wagon
	| 'rush' | 'magazine' | 'copy' | 'supply' | 'memory' | 'duel' | 'charge' | 'suit' | 'stance' | 'vali' | 'store'
	/** Boss: gục vì đầy thanh Choáng, nổi giận khi còn nửa HP, vỡ khiên. */
	| 'groggy' | 'rage' | 'broken';
export type BattleEvent =
	| { readonly kind: 'shoot'; readonly from: Fighter; readonly to: Fighter; readonly period: number }
	/** `act` là động tác EX thứ mấy, dành cho em có nhiều động tác. */
	| { readonly kind: 'cast'; readonly from: Fighter; readonly to: Fighter; readonly seconds: number; readonly act: number }
	/** Chiêu nã nhiều nhịp: đang ở nhịp thứ mấy. */
	| { readonly kind: 'pose'; readonly from: Fighter; readonly step: number }
	| { readonly kind: 'effect'; readonly shape: Shape; readonly from: Fighter; readonly at: Spot; readonly size: number; readonly deg?: number; readonly w?: number; readonly start?: Spot }
	| { readonly kind: 'damage'; readonly to: Fighter; readonly from: Fighter; readonly amount: number; readonly crit: boolean; readonly factor: number; readonly skill: boolean }
	| { readonly kind: 'dodge'; readonly to: Fighter }
	| { readonly kind: 'heal'; readonly to: Fighter; readonly amount: number }
	| { readonly kind: 'death'; readonly to: Fighter }
	| { readonly kind: 'note'; readonly to: Fighter; readonly what: Note }
	/** Quân biến hình đổi sang mô hình khác. */
	| { readonly kind: 'form'; readonly to: Fighter }
	/** Arius: một địch vừa gục đứng dậy đánh cho phe kia. Vật triệu hồi bằng EX cũng vào sân theo cách này. */
	| { readonly kind: 'rise'; readonly to: Fighter }
	/** Đồ bơi: sóng tràn từ phía đội này. */
	| { readonly kind: 'wave'; readonly side: 0 | 1 }
	/** Phòng thủ: vật che chắn vừa dựng lên hoặc vừa vỡ. */
	| { readonly kind: 'cover'; readonly cover: Cover; readonly up: boolean }
	| { readonly kind: 'zone'; readonly zone: Zone; readonly up: boolean }
	/** Boss sắp tung tuyệt kỹ: vùng đỏ hiện dưới sàn trong mấy giây. Bị choáng giữa chừng thì bỏ. */
	| { readonly kind: 'warn'; readonly from: Fighter; readonly move: Move; readonly hits: readonly Placed[]; readonly seconds: number }
	| { readonly kind: 'calm'; readonly from: Fighter }
	| { readonly kind: 'smite'; readonly from: Fighter; readonly look: Look; readonly mark: Mark; readonly safe: Mark | null; readonly beat: number }
	/** Một hộp quà vừa rơi ra. */
	| { readonly kind: 'drop'; readonly from: Fighter; readonly box: number }
	/** Vali hoặc quả bom vừa gắn lên người, hoặc vừa nổ. */
	| { readonly kind: 'bomb'; readonly to: Fighter; readonly bomb: Bomb; readonly up: boolean };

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
const fullMana = ({ ex }: Entry): number => (ex.cost + (ex.over?.[0] ?? 0)) * COST_MANA;
/** Đỡ đòn phải kịp dùng chiêu trước khi gục, Hỗ trợ phải kịp tiếp sức trước khi đồng đội tung EX. */
const openingMana = ({ job }: Entry, full: number): number => Math.max(full * (job === 'tank' ? 0.4 : job === 'support' ? 0.5 : 0.15), full - HEAD_START);
/** Năng lượng lúc vào trận và mức đầy để tung EX, chưa tính Trường - Khoa. */
export function energyOf(entry: Entry): { readonly opening: number; readonly full: number } {
	const full = fullMana(entry);
	return { opening: openingMana(entry, full), full };
}
/** Nhịp tung EX của một Special khi chưa ai giúp: số giây tới lần đầu và giữa hai lần. */
export function wingRhythm(entry: Entry, star: Star): { readonly first: number; readonly every: number } {
	const pace = SHOT_MANA * baseStats(entry, star).rate;
	const full = fullMana(entry);
	return { first: Math.max(WING_WAIT, (full - openingMana(entry, full)) / pace), every: full / pace };
}
export class Battle {
	readonly fighters: Fighter[];
	/** Special của cả hai bên: đứng ngoài bàn, không trúng đòn và không tính vào thắng thua. */
	readonly specials: readonly Fighter[];
	/** Boss của trận này, nếu có. */
	readonly raid: Fighter | null;
	/** Các hộp quà đã rơi. */
	readonly dropped: number[] = [];
	time = 0;
	/** 0 hoặc 1 là bên thắng, null là hòa. */
	winner: 0 | 1 | null = null;
	over = false;
	readonly sides: readonly [Side, Side];
	readonly #rng: { seed: number };
	readonly #chiefs: readonly (number | null | undefined)[];
	readonly #hearts: ReadonlyMap<number, number>;
	/** Những việc hẹn giờ: các phát nối tiếp, bản sao lưu của Millennium, phát bắn nối của Bắn tỉa. */
	#later: { readonly at: number; readonly run: () => void }[] = [];
	readonly covers: Cover[] = [];
	zones: ZoneNow[] = [];
	#calls = 0;
	#events: BattleEvent[] = [];
	#nextSecond = 1;
	#nextTick = 0.5;
	readonly #limit: number;
	readonly #overtime: number;
	/** Tổng HP của đội học sinh, để biết hồi bao nhiêu máu là nhiều. */
	readonly #body: number;

	constructor(home: Team, away: Team, facts: Facts, seed: number, dish: Dish = 0) {
		this.#rng = { seed };
		this.#chiefs = [home.chief, away.chief];
		this.#hearts = new Map([home, away].flatMap((it) => [...it.units, ...(it.specials ?? [])]).map((it) => [it.uid, it.hearts ?? 0]));
		this.sides = [this.#side(home, 0), this.#side(away, 1)];
		const all = [...this.#muster(home, 0, facts, dish), ...this.#muster(away, 1, facts, dish)];
		this.fighters = all.filter((it) => !it.wing);
		this.specials = all.filter((it) => it.wing);
		this.raid = this.fighters.find((it) => it.raid) ?? null;
		[this.#limit, this.#overtime] = this.raid ? [RAID_TIME, Infinity] : [TIME_LIMIT, OVERTIME];
		this.#body = this.fighters.reduce((sum, it) => sum + (it.side === 0 ? it.maxHp : 0), 0);
		for (const side of [0, 1] as const) this.#open(side);
	}

	#side(team: Team, side: 0 | 1): Side {
		const everyone = [...team.units, ...(team.specials ?? [])];
		const counts = countGroups(everyone.map((it) => it.id));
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
			wagons: tier('Exchange') ? WAGONS.filter((wagon) => everyone.some((it) => ENTRY.get(it.id)?.school === 'Exchange' && wagonOf(it.id) === wagon)) : [],
			trains: 0, mourned: false, kills: 0
		};
	}

	#muster(team: Team, side: 0 | 1, facts: Facts, dish: Dish): Fighter[] {
		const { value, tier, podium, lanterns } = this.sides[side];
		const served = (plate: Dish) => team.feast || dish === plate;
		return [...team.units, ...(team.specials ?? [])].flatMap((it) => {
			const npc = NPC.get(it.id) ?? null;
			const entry = npc?.entry ?? ENTRY.get(it.id);
			const fact = npc?.facts ?? facts.get(it.id);
			if (!entry || !fact) return [];
			const base = npc ? npcStats(npc, it.power) : baseStats(entry, it.star);
			const mine = (key: string) => entry.groups.includes(key);
			/** `own` chỉ cho học sinh thuộc nhóm đó, `all` cho cả đội; đổi phần trăm ra số lẻ. */
			const own = (key: string, row = 0) => (mine(key) ? value(key, row) / 100 : 0);
			const all = (key: string, row = 0) => value(key, row) / 100;
			/** Hiệu quả chỉ có từ mốc thứ `step` trở lên. */
			const from = (key: string, step: number) => Number(mine(key) && tier(key) >= step);
			const wing = entry.squad === 'special' ? wingSpot(it.c, side) : null;
			const spot = wing ?? fieldSpot(it, side);
			// Đứng ở ô Đèn Lồng: học sinh Hyakkiyako hưởng gấp đôi
			const glow = lanterns.has(cell(spot)) ? (mine('Hyakkiyako') ? 2 : 1) : 0;
			// Mod của Millennium tùy theo cách đánh
			const mod = ['tank', 'raider'].includes(entry.job) ? 'armor' : ['support', 'intel'].includes(entry.job) ? 'chip' : 'cooler';
			const hearts = it.hearts ?? 0;
			const grown = own('daily') * hearts;
			const maxHp = Math.round(base.hp * (1 + grown + glow * all('Hyakkiyako', 1)));
			const maxMana = npc?.mute ? 1 : fullMana(entry);
			const drops = [...(it.drops ?? [])];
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
				battle: own('battle'), full: from('battle', 3), encore: own('stage', 2) * 100, serve: from('service', 1), edge: 0
			};
			return [{
				uid: it.uid, id: it.id, star: it.star, side, entry, facts: fact,
				npc, raid: npc?.raid ? newRaid(npc.raid, drops.length) : null, girth: npc?.girth ?? 0, drops,
				maxHp, exAtk: base.exAtk, care: base.care, armor: base.armor + own('Trinity') * 100, range: base.range, atk: base.atk, rate: base.rate, maxMana,
				hp: maxHp,
				mana: npc ? 0 : openingMana(entry, maxMana),
				spot, from: spot, moveStart: 0, moveEnd: 0,
				target: null,
				shields: [],
				readyAt: (wing ? WING_WAIT : 0.25) + nextRandom(this.#rng) * 0.35,
				hitAt: 0, castAt: 0, stunUntil: 0,
				// Tác dụng phụ của trà Saya: chóng mặt lúc mới vào trận
				slowUntil: trait.regen ? 4 : 0, slow: trait.regen ? 0.2 : 0,
				boons: [], drips: [], mendings: [], brands: [], bombs: [], mend: null, mode: null,
				fearUntil: 0, confusedUntil: 0, taunt: null, calledUntil: 0, hurtAt: 0,
				uses: 0, spent: 0, stage: 0, tokens: entry.ex.token?.start ?? 0, last: null, halves: 0, encore: 0, duel: null, seriesUntil: 0, tactical: null, blessing: 0,
				trait, might: grown + own('Gehenna') + (served(0) ? all('Shanhaijing') : 0),
				tempo: (podium.has(cell(spot)) ? all('stage', 1) : 0) + glow * all('Hyakkiyako', 2) + (mod === 'cooler' ? own('Millennium', 2) : 0) + (served(2) ? all('Shanhaijing', 2) : 0),
				bond: 0, shots: 0, builds: trait.wall ? (tier('tank') === 3 ? 2 : 1) : 0, cover: null, rushes: trait.rush ? 1 : 0, supplied: 0, served: 0,
				voided: false, decoyed: false, backed: false, voidUntil: 0, goneUntil: 0,
				hiddenUntil: from('SRT', 2) ? AMBUSH : 0, blaze: null, ink: 0, inkEach: 0, inkUntil: 0, cuffed: false, chill: 0, frozenUntil: 0,
				wound: 0, woundUntil: 0, scannedUntil: 0, wetUntil: 0, wall: null, chief: false, holding: 0, roused: false, partner: null,
				look: it.id, form: 0, formAt: 0, turning: null, fadeAt: Infinity, owner: null, fixed: !!npc?.fixed, kit: null, wing, loan: null, copies: 0, perk: null, fans: [],
				dealt: 0, taken: 0, healed: 0
			}];
		});
	}

	/** Những hiệu quả xảy ra ngay lúc vào trận. */
	#open(side: 0 | 1): void {
		const { value, tier } = this.sides[side];
		const allies = this.alive(side);
		if (tier('RedWinter')) this.#crown(side, false);
		for (const it of allies) if (it.hiddenUntil) this.say(it, 'ambush');
		if (tier('sport')) this.#pass(side);
		if (tier('Valkyrie')) {
			const rich = this.alive(side === 0 ? 1 : 0).sort((a, b) => b.entry.cost * b.star - a.entry.cost * a.star || b.maxHp - a.maxHp);
			for (const foe of rich.slice(0, value('Valkyrie', 1))) {
				if (foe.raid) shake(this, foe, foe.raid.kit.shake.cc * 2);
				else foe.stunUntil = value('Valkyrie');
				foe.cuffed = true;
				foe.armor *= 1 - value('Valkyrie', 2) / 100;
				this.say(foe, 'cuffed');
			}
		}
		if (tier('dress')) this.#invite(allies);
		if (tier('daily')) for (const it of allies) if (it.entry.groups.includes('daily') && this.#hearts.get(it.uid)! >= MAX_HEARTS) this.say(it, 'memory');
		for (const it of allies) if (it.entry.ex.shift === 'grow') for (const ally of allies) this.charge(ally, 2 * allies.length);
		for (const it of this.wings(side)) {
			if (it.entry.ex.pet) drive(this, it, it.entry.ex.pet);
			const { sub } = it.entry.ex;
			const more = SWELL[it.star] / 100;
			if (sub) for (const ally of allies) {
				ally.might += (sub.atk ?? 0) * more;
				ally.trait.edge += (sub.cdmg ?? 0) * more;
				ally.trait.charge += (sub.regen ?? 0) * more;
			}
			for (const op of it.entry.ex.ops) if (op.op === 'fans') it.fans = befriend(this, it, op.count);
		}
	}
	say(to: Fighter, what: Note): void {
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
		if (revolution) this.heal(chief, chief.maxHp * 0.25, chief);
		this.say(chief, revolution ? 'revolution' : 'chief');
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
		this.say(next, 'baton');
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
		const list = this.alive(side).filter((it) => !isGhost(it) && !it.castAt && !it.wall && it.mana < it.maxMana && !(it.entry.ex.shift === 'grow' && it.form));
		if (!list.length) return;
		const worth = (it: Fighter) => it.entry.cost * it.star - it.supplied * 6;
		const to = list.reduce((best, it) => (worth(it) > worth(best) ? it : best));
		to.supplied++;
		to.mana = to.maxMana;
		this.#events.push({ kind: 'effect', shape: 'supply', from: to, at: to.spot, size: 1 });
		this.say(to, 'supply');
		this.heal(to, (to.maxHp * this.sides[side].value('support', 1)) / 100, to);
	}
	/** Phục vụ: mỗi em bưng một món tới cho đồng đội yếu máu nhất chưa có phần trong lượt này. */
	#serve(side: 0 | 1, plates = Infinity): void {
		const { value } = this.sides[side];
		const waiting = this.alive(side).filter((it) => !isGhost(it)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
		for (const by of this.crew(side)) {
			if (!by.trait.serve || plates-- <= 0) continue;
			const i = waiting.findIndex((it) => it !== by);
			if (i < 0) return;
			const [guest] = waiting.splice(i, 1);
			guest.served = Math.min(MAX_SERVED, guest.served + 1);
			this.#events.push({ kind: 'effect', shape: 'serve', from: by, at: guest.spot, size: 1 });
			this.heal(guest, (guest.maxHp * value('service')) / 100, by);
			this.charge(guest, value('service', 1));
		}
	}

	alive(side: 0 | 1): Fighter[] {
		return this.fighters.filter((it) => it.side === side && it.hp > 0);
	}
	foes(of: Fighter): Fighter[] {
		return this.alive(of.side === 0 ? 1 : 0);
	}
	/** Đồng đội thật còn đứng, kể cả chính em này; Mimesis và vật triệu hồi không được chăm sóc. */
	mates(of: Fighter): Fighter[] {
		return this.alive(of.side).filter((it) => !isGhost(it));
	}
	wings(side: 0 | 1): Fighter[] {
		return this.specials.filter((it) => it.side === side);
	}
	/** Cả đội còn đứng, tính luôn các Special ngoài bàn. */
	crew(side: 0 | 1): Fighter[] {
		return [...this.alive(side), ...this.wings(side)];
	}
	/** Các ô đang có người đứng, kể cả Special vừa bước vào sân. */
	#taken(but?: Fighter): Set<number> {
		const taken = new Set([...this.fighters.filter((it) => it.hp > 0 && it !== but), ...this.specials.filter((it) => inField(it.spot))].map((it) => cell(it.spot)));
		if (this.raid && this.raid.hp > 0 && this.raid !== but) for (const spot of FIELD) if (!gap(spot, this.raid)) taken.add(cell(spot));
		return taken;
	}
	/** Những ô chưa có ai đứng. */
	free(): (spot: Spot) => boolean {
		const taken = this.#taken();
		return (spot) => !taken.has(cell(spot));
	}
	random(): number {
		return nextRandom(this.#rng);
	}
	emit(event: BattleEvent): void {
		this.#events.push(event);
	}
	show(shape: Shape, from: Fighter, at: Spot, size: number, more: { readonly deg?: number; readonly w?: number; readonly from?: Spot } = {}): void {
		this.#events.push({ kind: 'effect', shape, from, at, size, deg: more.deg, w: more.w, start: more.from });
	}
	/** Xe diễn động tác riêng của nó. */
	rev(ride: Fighter): void {
		this.#events.push({ kind: 'cast', from: ride, to: ride.target ?? ride, seconds: 0.9, act: 0 });
	}
	/** Hẹn làm việc này sau bấy nhiêu giây. */
	after(seconds: number, run: () => void): void {
		if (seconds <= 0) run();
		else this.#later.push({ at: this.time + seconds, run });
	}
	#near(at: Spot, list: readonly Fighter[], radius: number): Fighter[] {
		// Nổ ngay trên người boss thì lan ra từ mép thân nó
		const more = this.raid && cell(this.raid.spot) === cell(at) ? this.raid.girth : 0;
		return list.filter((it) => gap(at, it) <= radius + more);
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
			for (const it of [...this.fighters, ...this.specials]) {
				if (it.hp <= 0) continue;
				if (it.trait.regen) this.heal(it, it.maxHp * it.trait.regen, it);
				const { token } = it.entry.ex;
				if (token?.every && !token.on && !isGhost(it)) gain(this, it, 1 / token.every);
			}
		}
		if (now >= this.#nextTick) {
			this.#nextTick += 0.5;
			for (const it of this.fighters) {
				for (const o of it.mendings) if (it.hp > 0 && o.until >= now) this.heal(it, (o.each + o.lost * (it.maxHp - it.hp)) / 2, o.from);
				for (const o of it.drips) if (it.hp > 0 && o.until >= now) this.lose(o.from, it, o.each / 2, false, 1, true);
				if (it.hp > 0 && it.blaze && it.blaze.until >= now) this.lose(it.blaze.from, it, (bulk(it) * it.blaze.each) / 2, false, 1, true, true);
			}
		}
		this.#simmer(now);
		for (const side of [0, 1] as const) this.#sidework(side, now);
		for (const it of this.fighters) {
			if (it.hp <= 0) continue;
			if (it.fadeAt <= now) {
				it.hp = 0;
				this.#events.push({ kind: 'death', to: it });
				continue;
			}
			for (const bomb of it.bombs) if (bomb.until <= now) this.blow(it, bomb);
			if (it.hp <= 0) continue;
			if (it.mode && (it.mode.until <= now || it.mode.shots <= 0)) finishMode(this, it);
			if (it.tactical && (it.tactical.until <= now || it.tactical.shield.left <= 0)) lowerShield(this, it);
			// Dạng lớn của Shunling: thanh năng lượng đếm tới lúc dồn sức
			if (it.form && it.entry.ex.shift === 'grow') it.mana = Math.min(1, (now - it.formAt) / GROWN) * it.maxMana;
			for (let i = it.shields.length - 1; i >= 0; i--) if (it.shields[i].until <= now || it.shields[i].left <= 0) it.shields.splice(i, 1);
			if (it.wall && (it.wall.left <= 0 || it.wall.until <= now)) {
				// Khiên lớn vỡ hoặc hết giờ: chuyển sang dạng tấn công
				it.wall = null;
				it.armor -= WALL_ARMOR;
				it.turning = { form: 1, at: now };
			}
			if (it.kit) runKit(this, it);
			if (it.raid) runRaid(this, it, TICK);
			// Vật đứng yên thì thôi, trừ tháp pháo biết bắn; boss đang tung tuyệt kỹ thì không bắn thường
			if (it.npc ? it.rate > 0 && !it.raid?.cast : !it.fixed || it.kit?.op.rate) this.#act(it, now);
		}
		for (const it of this.specials) this.#assist(it, now);
		const due = this.#later.filter((it) => it.at <= now);
		this.#later = this.#later.filter((it) => it.at > now);
		for (const { run } of due) run();
		const home = this.alive(0).some((it) => !isGhost(it));
		// Boss gục thì quân nó gọi ra cũng tan
		const away = this.raid ? this.raid.hp > 0 : this.alive(1).some((it) => !isGhost(it));
		if (!home || !away || now >= this.#limit) {
			this.over = true;
			this.winner = home && !away ? 0 : away && (!home || this.raid) ? 1 : null;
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
			const from = this.crew(side).find((it) => it.entry.groups.includes('swimsuit')) ?? allies[0];
			if (team.tier('swimsuit') === 3) {
				// Sóng thần cuốn sạch khiên và vật che chắn
				for (const foe of foes) for (const shield of foe.shields) shield.left = 0;
				for (const cover of this.covers) if (cover.side !== side) this.#crack(cover, cover.left);
			}
			// Hàng xa nhất lùi trước để nhường chỗ cho hàng sau
			for (const foe of foes.sort((a, b) => (side === 0 ? a.spot.r - b.spot.r : b.spot.r - a.spot.r))) {
				this.lose(from, foe, (bulk(foe) * team.value('swimsuit', 1)) / 100, false, 1, true);
				if (foe.hp <= 0) continue;
				foe.wetUntil = now + WET_TIME;
				this.push(foe, side === 0 ? -1 : 1);
			}
			for (const it of allies) if (it.entry.groups.includes('swimsuit')) this.heal(it, (it.maxHp * team.value('swimsuit', 3)) / 100, it);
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
				this.heal(it, (it.maxHp * team.value('dress', 1)) / 100, it);
			}
		}
		if (team.tier('service') && now >= team.next.serve) {
			team.next.serve += SERVE_EVERY;
			this.#serve(side);
		}
		this.#artillery(side, now);
		if (team.tier('battle') && now >= 7) this.#rouse(side);
		if (team.tier('SRT') && (!team.focus || team.focus.hp <= 0)) {
			const squad = this.crew(side).filter((it) => it.trait.hunt);
			const threat = (it: Fighter) => it.atk * it.rate * (1 + it.might) * (1 + it.tempo);
			const near = foes.filter((foe) => squad.some((it) => gap(it.spot, foe) <= it.range));
			team.focus = near.length ? near.reduce((best, foe) => (threat(foe) > threat(best) ? foe : best)) : null;
			if (team.focus) this.say(team.focus, 'focus');
		}
	}
	/** Hỏa lực gọi từ ngoài bàn: Toramaru, laser Avant-Garde, pháo Tea Party và chuyến tàu liên trường. */
	#artillery(side: 0 | 1, now: number): void {
		const team = this.sides[side];
		const foes = () => this.alive(side === 0 ? 1 : 0);
		const crowd = (at: Fighter, radius: number) => this.#near(at.spot, foes(), radius).length;
		const densest = (radius: number) => foes().reduce((best, foe) => (crowd(foe, radius) > crowd(best, radius) ? foe : best));
		const crewOf = (school: string) => {
			const crew = this.crew(side).filter((it) => it.entry.school === school && !isGhost(it));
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
					this.hurt(gun.by, foe, gun.atk * SHELL_POWER, false);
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
				const lane = (at: Fighter) => foes().filter((it) => Math.abs(place(it.spot).x - place(at.spot).x) <= wide + it.girth);
				const best = foes().reduce((a, b) => (lane(b).length > lane(a).length ? b : a));
				this.#events.push({ kind: 'effect', shape: 'laser', from: robot.by, at: best.spot, size: wide });
				for (const foe of lane(best)) this.hurt(robot.by, foe, robot.atk * LASER_POWER, false, { through: 1 });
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
					this.hurt(party.by, foe, (party.atk * team.value('Trinity', 1)) / 100, false);
					if (team.tier('Trinity') >= 4) this.stun(foe, 0.7);
				}
				const hungry = this.alive(side).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2);
				for (const it of hungry) this.heal(it, (it.maxHp * team.value('Trinity', 2)) / 100, party.by);
			}
		}
		if (team.wagons.length && now >= team.next.train && foes().length) {
			team.next.train += team.value('Exchange');
			const train = crewOf('Exchange');
			if (!train) return;
			const wagon = team.wagons[team.trains++ % team.wagons.length];
			this.say(train.crew.find((it) => wagonOf(it.id) === wagon) ?? train.by, wagon);
			if (wagon === 'highlander') {
				const row = (at: Fighter) => foes().filter((it) => Math.abs(it.spot.r - at.spot.r) <= it.girth);
				const best = foes().reduce((a, b) => (row(b).length > row(a).length ? b : a));
				this.#events.push({ kind: 'effect', shape: 'train', from: train.by, at: best.spot, size: 1 });
				for (const foe of row(best)) {
					this.hurt(train.by, foe, (train.atk * team.value('Exchange', 1)) / 100, false);
					this.stun(foe, 0.8);
				}
			} else if (wagon === 'odyssey') {
				for (const it of this.alive(side)) this.heal(it, (it.maxHp * team.value('Exchange', 2)) / 100, train.by);
			} else {
				const target = foes().reduce((a, b) => (b.hp > a.hp ? b : a));
				this.#events.push({ kind: 'effect', shape: 'shot', from: train.crew.find((it) => wagonOf(it.id) === 'guest') ?? train.by, at: target.spot, size: 1.6 });
				this.lose(train.by, target, (bulk(target) * team.value('Exchange', 3)) / 100, false, 1, true);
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
		for (const it of this.crew(side)) {
			if (!it.trait.battle || it.roused) continue;
			it.roused = true;
			it.stunUntil = 0;
			it.might += it.trait.battle;
			if (it.trait.full) it.mana = it.maxMana;
			this.say(it, 'battle');
		}
	}

	#act(it: Fighter, now: number): void {
		if (it.stunUntil > now) {
			// Bị ngắt giữa chừng thì chưa mất năng lượng, hết choáng sẽ tung lại
			if (it.castAt) it.mana = Math.min(it.maxMana, it.mana + it.spent);
			it.hitAt = it.castAt = 0;
			return;
		}
		if (it.tactical) return;
		if (it.castAt) {
			if (it.castAt > now) return;
			it.castAt = 0;
			this.#cast(it, now);
			return;
		}
		const confused = it.confusedUntil > now;
		if (it.hitAt) {
			if (it.hitAt > now) return;
			it.hitAt = 0;
			if (it.target && it.target.hp > 0 && confused === (it.target.side === it.side)) this.#attack(it, it.target);
			return;
		}
		if (it.moveEnd > now || it.readyAt > now) return;
		if (it.turning && it.turning.at <= now) {
			this.#turn(it, it.turning.form, now);
			return;
		}

		// Đang lú lẫn thì bắn nhầm phe mình
		const everyone = confused ? this.alive(it.side).filter((o) => o !== it) : this.foes(it);
		if (!everyone.length) return;
		// Địch đang mai phục hoặc vừa thế thân thì không ngắm tới, trừ khi chẳng còn ai khác
		const seen = everyone.filter((foe) => foe.hiddenUntil <= now && foe.goneUntil <= now);
		const foes = seen.length ? seen : everyone;
		const range = reachOf(it, now);
		const near = (foe: Fighter) => gap(it.spot, foe) <= range;
		if (!confused) {
			const rival = this.#rival(it, foes, near, now);
			if (rival && !near(rival) && !it.fixed && this.#walk(it, [rival], range)) {
				it.target = rival;
				return;
			}
			if (rival && near(rival)) it.target = rival;
		}
		if (!it.target || !foes.includes(it.target) || !near(it.target)) {
			// Gần nhất trước; bằng nhau thì chọn em yếu máu hơn
			it.target = foes.reduce((best, foe) => {
				const d = gap(it.spot, foe) - gap(it.spot, best);
				return d < 0 || (d === 0 && foe.hp < best.hp) ? foe : best;
			});
		}
		if (!confused && it.rushes > 0 && this.#rush(it, foes)) return;
		const { target } = it;
		if (!near(target)) {
			if (confused || it.fixed || !this.#walk(it, foes, range)) it.readyAt = now + 0.25;
			return;
		}
		if (it.builds > 0 && !(it.cover && it.cover.left > 0)) {
			// Vừa vào giao chiến thì dựng vật che chắn ngay chỗ đang đứng
			it.builds--;
			this.build(it, it.maxHp * it.trait.wall);
		}
		if (ready(this, it)) {
			this.#begin(it, target, now);
			return;
		}
		const { trait } = it;
		const boost =
			1 + it.tempo + it.holding + trait.pace * Math.min(MAGAZINE, it.shots) + trait.zeal * it.bond + (it.voidUntil > now ? trait.void : 0) + it.served * this.#share(it, 'service', 2) +
			(it.partner && it.partner.hp > 0 ? this.#share(it, 'dress') : 0) + (sumOf(it, 'spd', now) + sumOf(it, 'rapid', now)) / 100;
		const wet = it.wetUntil > now ? this.sides[it.side === 0 ? 1 : 0].value('swimsuit', 2) / 100 : 0;
		const period = 1 / (it.rate * Math.max(0.4, boost) * (1 - Math.max(wet, it.slowUntil > now ? it.slow : 0)));
		it.readyAt = now + period;
		it.hitAt = now + Math.min(0.2, period * 0.35);
		this.#events.push({ kind: 'shoot', from: it, to: target, period });
	}
	/** Bắt đầu động tác EX; năng lượng trừ ngay, chiêu trúng sau đó một chút. */
	#begin(it: Fighter, to: Fighter, now: number): void {
		const seconds = castTime(it.entry.ex, brief(it));
		// Đang vay Cost thì năng lượng có thể xuống dưới không
		it.spent = Math.max(it.mana, it.loan ? costOf(it) * COST_MANA : 0);
		it.mana -= it.spent;
		it.castAt = now + seconds * HIT_AT;
		it.readyAt = now + seconds;
		this.#events.push({ kind: 'cast', from: it, to, seconds, act: actOf(it) });
	}
	/** Special đứng ngoài bàn chỉ nạp năng lượng rồi tung EX. */
	#assist(it: Fighter, now: number): void {
		if (it.castAt) {
			if (it.castAt > now) return;
			it.castAt = 0;
			this.#cast(it, now);
			return;
		}
		const { trait } = it;
		const tempo = 1 + it.tempo + trait.zeal * it.bond + it.served * this.#share(it, 'service', 2) + trait.pace * Math.min(MAGAZINE, now * it.rate);
		this.charge(it, SHOT_MANA * it.rate * tempo * TICK);
		if (it.readyAt > now || it.moveEnd > now || !this.foes(it).length || !this.mates(it).length) return;
		it.target = prey(this, it);
		if (ready(this, it)) this.#begin(it, it.target, now);
	}
	/** Địch mà em này phải nhắm trước: kẻ đang khiêu khích, đối thủ tay đôi, địch mang Vali, rồi tới mục tiêu cả đội dồn vào. */
	#rival(it: Fighter, foes: readonly Fighter[], near: (foe: Fighter) => boolean, now: number): Fighter | undefined {
		if (it.taunt && it.taunt.until > now && foes.includes(it.taunt.by)) return it.taunt.by;
		if (it.duel && foes.includes(it.duel)) return it.duel;
		// Iroha và bạn đồng hành cùng bắn vào địch đang mang Vali
		const carrier = foes.find((foe) => near(foe) && foe.bombs.some((bomb) => bomb.kind === 'vali' && (bomb.from === it || bomb.mate === it)));
		if (carrier) return carrier;
		if (modeOn(it, now)?.op.hunt) return foes.filter(near).reduce<Fighter | undefined>((best, foe) => (!best || foe.atk > best.atk ? foe : best), undefined);
		const focus = it.trait.hunt ? this.sides[it.side].focus : null;
		if (focus && foes.includes(focus) && near(focus)) return focus;
		return foes.find((foe) => foe.calledUntil > now && near(foe));
	}
	#cast(it: Fighter, now: number): void {
		if (!this.foes(it).length) return;
		const team = this.sides[it.side];
		const allies = this.alive(it.side);
		const chief = it.entry.school === 'RedWinter' && allies.find((ally) => ally.chief);
		if (chief) this.heal(chief, (chief.maxHp * team.value('RedWinter', 2)) / 100, it);
		if (it.trait.supply) team.cost++;
		if (it.trait.encore) for (const ally of allies) if (team.podium.has(cell(ally.spot))) this.charge(ally, it.trait.encore);
		if (it.holding) this.#pass(it.side, it);
		if (it.loan && it.mana < 0) it.loan.left = Math.max(0, it.loan.left + it.mana / COST_MANA);
		const real = castEx(this, it);
		const { shift } = it.entry.ex;
		if (shift === 'grow' || (shift === 'stance' && it.form)) it.turning = { form: it.form ? 0 : 1, at: now + castTime(it.entry.ex) * (1 - HIT_AT) };
		if (real && it.trait.backup && !it.backed) {
			it.backed = true;
			this.after(0.6, () => it.hp > 0 && castEx(this, it, 0.5));
			this.say(it, 'backup');
		}
		if (real && it.copies > 0) {
			// Thẻ EX được Rio nhân bản: tung liền lần thứ hai
			it.copies--;
			this.after(Math.max(0.7, it.seriesUntil - now + 0.2), () => it.hp > 0 && castEx(this, it, 1, true));
			this.say(it, 'copy');
		}
	}
	/** Vật che chắn dựng ngay chỗ em này đang đứng. */
	build(it: Fighter, hp: number, spot = it.spot): void {
		for (const old of this.covers) if (old.side === it.side && old.left > 0 && cell(old.spot) === cell(spot)) this.#crack(old, old.left);
		const max = Math.round(hp);
		it.cover = { side: it.side, spot, max, left: max, by: it, look: COVER_LOOKS.has(it.id) ? rideLook(it.id) : null };
		this.covers.push(it.cover);
		this.#events.push({ kind: 'cover', cover: it.cover, up: true });
	}
	/** Khiên lớn của Hoshino dạng đỡ đòn. */
	raiseWall(it: Fighter, hp: number): void {
		it.wall = this.ward(it, hp, WALL_TIME, it);
		it.armor += WALL_ARMOR;
		this.show('aura', it, it.spot, 0.8);
	}
	zone(zone: Zone): void {
		const it: ZoneNow = { ...zone, stored: 0, next: this.time };
		this.zones.push(it);
		this.#events.push({ kind: 'zone', zone: it, up: true });
	}
	/** Các vùng còn nằm trên bàn: tiếp sức, thiêu đốt, hết giờ thì dọn. */
	#simmer(now: number): void {
		for (const zone of this.zones) {
			if (zone.follow) zone.spot = zone.from.spot;
			if (zone.until <= now || (zone.follow && zone.from.hp <= 0)) {
				zone.until = 0;
				this.#events.push({ kind: 'zone', zone, up: false });
				// Mìn không ai giẫm thì thôi
				if (!zone.arm) zone.end?.(zone.stored);
				continue;
			}
			const { side } = zone.from;
			const crowd = () => this.alive(zone.friendly ? side : side === 0 ? 1 : 0);
			if (zone.arm) {
				if (zone.arm > now || !this.#near(zone.spot, crowd(), zone.r).length) continue;
				zone.until = 0;
				this.#events.push({ kind: 'zone', zone, up: false });
				zone.end?.(0);
				continue;
			}
			if (zone.next > now) continue;
			zone.next = now + (zone.gap || PULSE);
			const { lane } = zone;
			for (const it of lane ? crowd().filter((o) => Math.abs(o.spot.r - zone.spot.r) <= o.girth && Math.abs(o.spot.c - zone.spot.c) <= lane + o.girth) : this.#near(zone.spot, crowd(), zone.r)) {
				if (zone.stats) addBoons(it, zone.stats, PULSE * 1.2, zone.from, now);
				if (zone.care) this.heal(it, zone.care, zone.from);
				if (zone.pct) this.hurt(zone.from, it, (zone.from.exAtk * zone.pct) / 100, true);
			}
		}
		this.zones = this.zones.filter((it) => it.until > now);
	}
	plant(to: Fighter, bomb: Bomb): void {
		to.bombs.push(bomb);
		this.#events.push({ kind: 'bomb', to, bomb, up: true });
	}
	/** Trút phần sát thương đã cất trong Vali hoặc quả bom. */
	blow(to: Fighter, bomb: Bomb): void {
		to.bombs = to.bombs.filter((it) => it !== bomb);
		this.#events.push({ kind: 'bomb', to, bomb, up: false });
		if (bomb.stored <= 0) return;
		this.say(to, bomb.kind);
		this.lose(bomb.from, to, Math.min(bomb.cap, bomb.stored), false, 1, true);
	}
	/** Đổi mô hình đang hiện: mặc Abi-Eshuh, gọi drone. */
	wear(it: Fighter, look: number): void {
		if (it.look === look) return;
		it.look = look;
		this.#events.push({ kind: 'form', to: it });
	}
	/** Em này tung EX trúng một địch: các hiệu quả của Trường - Khoa bám theo đòn EX. */
	mark(it: Fighter, foe: Fighter): void {
		this.#ignite(it, foe);
		if (it.trait.scan && foe.hp > 0) this.#scan(foe, this.sides[it.side].value('intel', 1));
	}
	/** Con số của một nhóm bên đội em này, đổi ra số lẻ. */
	#share(it: Fighter, key: string, row = 0): number {
		return this.sides[it.side].value(key, row) / 100;
	}
	/** Xung kích lao tới sát địch gần nhất và nhận khiên; không có chỗ đáp thì để lượt sau. */
	#rush(it: Fighter, foes: readonly Fighter[]): boolean {
		const foe = foes.reduce((best, o) => (gap(it.spot, o) < gap(it.spot, best) ? o : best));
		const near = gap(it.spot, foe) <= 1;
		if (!near) {
			const landing = rim(foe).filter(this.free()).sort((a, b) => distance(it.spot, a) - distance(it.spot, b))[0];
			if (!landing) return false;
			this.moveTo(it, landing, 0.35);
		}
		it.rushes--;
		it.target = foe;
		this.ward(it, it.maxHp * it.trait.rush, 6, it);
		this.say(it, 'rush');
		return !near;
	}
	/** Bước một ô theo đường ngắn nhất tới chỗ bắn được một địch bất kỳ; trả về có bước được không. */
	#walk(it: Fighter, foes: readonly Fighter[], range: number): boolean {
		const blocked = this.#taken(it);
		const first = new Map<number, Spot | null>([[cell(it.spot), null]]);
		const queue: Spot[] = [it.spot];
		while (queue.length) {
			const at = queue.shift()!;
			for (const next of around(at)) {
				const key = cell(next);
				if (first.has(key) || blocked.has(key)) continue;
				first.set(key, first.get(cell(at)) ?? next);
				if (foes.some((foe) => gap(next, foe) <= range)) {
					this.moveTo(it, first.get(key)!, STEP_TIME);
					return true;
				}
				queue.push(next);
			}
		}
		return false;
	}
	moveTo(it: Fighter, spot: Spot, seconds: number): void {
		const now = this.time;
		it.from = it.spot;
		it.spot = spot;
		it.moveStart = now;
		it.moveEnd = now + seconds;
	}
	/** Đẩy một ô theo hướng `dr`; vướng người hoặc hết bàn thì đứng yên. */
	push(it: Fighter, dr: -1 | 1): void {
		if (it.fixed) return;
		const free = this.free();
		const spot = around(it.spot).find((s) => s.r === it.spot.r + dr && free(s));
		if (!spot) return;
		this.moveTo(it, spot, 0.25);
		it.hitAt = 0;
	}

	#attack(it: Fighter, target: Fighter): void {
		const now = this.time;
		this.charge(it, SHOT_MANA);
		it.shots++;
		const mode = modeOn(it, now);
		const { set, add = 0, fan, nth, heal } = mode?.op ?? {};
		if (mode) {
			mode.shots--;
			mode.fired++;
		}
		const { gun } = it.kit?.op ?? {};
		if (gun?.shots && it.shots % gun.shots === 0) fireKit(this, it);
		if (it.shots % LAUNCH_SHOTS === 0 && this.fighters.some((o) => o.owner === it && o.look === LOOK.launcher)) launch(this, it);
		const through = Math.min(1, sumOf(it, 'pen', now) / 100);
		const power = it.atk * (set ? set / 100 : 1 + add / 100);
		if (heal) this.heal(it, (it.care * heal) / 100, it, true);
		// Súng săn của Tsurugi quét cả quạt trước mặt
		const line = fan ? caught(it, target.spot, { op: 'hit', pct: set!, area: 'fan', r: fan[0], deg: fan[1] }, this.foes(it)) : [target];
		for (const foe of line) this.#shoot(it, foe, power, through, mode?.sure);
		if (nth && mode!.fired % nth[0] === 0 && target.hp > 0) {
			this.show('shot', it, target.spot, 1.1);
			this.hurt(it, target, (it.exAtk * nth[1]) / 100, true);
		}
		if (it.trait.spray && it.shots % MAGAZINE === 0) {
			this.say(it, 'magazine');
			for (const foe of this.foes(it).sort((a, b) => gap(it.spot, a) - gap(it.spot, b)).slice(0, 4)) {
				this.show('shot', it, foe.spot, 0.5);
				this.hurt(it, foe, power * it.trait.spray, false);
			}
		}
		if (it.trait.splash) for (const foe of this.#near(target.spot, this.foes(it), 1)) if (foe !== target) this.hurt(it, foe, power * it.trait.splash, false);
	}
	/** Một phát đánh thường vào một địch, có thể bị né. */
	#shoot(it: Fighter, target: Fighter, power: number, through: number, sure = false): void {
		const now = this.time;
		const dodge = Math.max(0, sumOf(target, 'dodge', now)) + (raging(target, now) ? (target.entry.ex.dodge ?? 0) : 0);
		// Né tránh trong trò chơi còn phụ thuộc độ chính xác, nên chỉ tính sáu phần mười
		const miss = Math.min(0.6, (dodge * 0.6 - sumOf(it, 'hit', now)) / 100);
		if (target.goneUntil > now || (miss > 0 && this.random() < miss)) {
			this.#events.push({ kind: 'dodge', to: target });
			return;
		}
		this.hurt(it, target, power, false, { through, crit: sure ? 'sure' : undefined });
		if (it.trait.slow && target.hp > 0) {
			target.slow = it.trait.slow;
			target.slowUntil = now + 2;
			if (it.trait.freeze && target.frozenUntil + THAW <= now && ++target.chill >= CHILL_HITS) {
				target.chill = 0;
				if (this.stun(target, it.trait.freeze)) target.frozenUntil = now + it.trait.freeze;
			}
		}
	}
	charge(it: Fighter, amount: number): void {
		// Dạng lớn của Shunling không nạp năng lượng, quái không có chiêu EX cũng vậy
		if ((it.entry.ex.shift === 'grow' && it.form) || it.npc?.mute) return;
		it.mana = Math.min(it.maxMana, it.mana + amount * (1 + it.trait.charge));
	}
	stun(foe: Fighter, seconds: number): boolean {
		if (foe.hp <= 0 || foe.roused) return false;
		if (foe.raid) {
			shakeByControl(this, foe);
			return false;
		}
		foe.stunUntil = Math.max(foe.stunUntil, this.time + seconds);
		return true;
	}

	#factor(from: Fighter, to: Fighter): number {
		// Tình báo đã quét ra điểm yếu thì đạn loại nào cũng khắc giáp
		return softMatchup(this.#matchup(from, to));
	}
	#matchup(from: Fighter, to: Fighter): number {
		return to.scannedUntil > this.time ? 2 : TYPE_CHART[from.facts.bulletType][to.facts.armorType];
	}
	/** Sát thương sau khi tính khắc hệ, mọi phần tăng giảm và giáp, chưa kể chí mạng và vật che chắn. */
	measure(from: Fighter, to: Fighter, raw: number, skill: boolean, through: number): number {
		const now = this.time;
		let amount = raw * this.#factor(from, to);
		if (this.#matchup(from, to) > 1) amount *= 1 + (sumOf(to, 'weak', now) * BULLET_GAIN) / 100;
		amount *= 1 + from.might + from.trait.bond * from.bond + this.#formMight(from, now);
		amount *= Math.max(0.3, 1 + sumOf(from, 'atk', now) / 100) * (1 + bulletGain(from, now) + (skill ? sumOf(from, 'ex', now) : sumOf(from, 'basic', now) + Math.max(0, sumOf(from, 'hit', now)) * HIT_GAIN) / 100);
		if (skill) amount *= 1 + from.trait.ex;
		if (from.trait.reach) amount *= 1 + from.trait.reach * Math.min(from.wing ? WING_REACH : Infinity, gap(from.spot, to));
		if (from.trait.close) {
			const near = gap(from.spot, to);
			if (near <= 2) amount *= 1 + from.trait.close / Math.max(1, near);
		}
		// Mọi hiệu quả "địch nhận thêm sát thương" cộng vào nhau rồi mới nhân, để ghép nhiều nhóm không bị vọt quá xa
		const hunted = from.trait.hunt && this.sides[from.side].focus === to ? from.trait.hunt : 0;
		amount *= 1 + (to.inkUntil > now ? to.ink * to.inkEach : 0) + hunted;
		if (now > this.#overtime) amount *= 1 + (now - this.#overtime) * 0.25;
		if (to.raid) amount *= openness(this, to);
		through = Math.max(through, Math.min(0.9, (from.voidUntil > now ? from.trait.hollow : 0) + (from.entry.ex.shift === 'stance' && from.form ? 0.6 : 0)));
		const armor = Math.max(THINNEST, to.armor + armorOf(sumOf(to, 'def', now)));
		// Xuyên giáp chỉ bỏ qua phần giáp đang có, không làm giáp đã âm yếu thêm
		return amount * (1 - to.trait.guard) * (100 / (100 + (armor > 0 ? armor * (1 - through) : armor)));
	}
	/** Một đòn trúng người; trả về sát thương đã gây ra. */
	hurt(from: Fighter, to: Fighter, raw: number, skill: boolean, { through = 0, crit, cdmg = 0, bare = false }: { through?: number; crit?: 'sure' | 'no'; cdmg?: number; bare?: boolean } = {}): number {
		if (to.hp <= 0) return 0;
		const now = this.time;
		const chance = from.trait.crit + (from.entry.ex.crit + sumOf(from, 'crit', now) + sumOf(to, 'resist', now)) / 100;
		const lucky = crit === 'sure' || (crit !== 'no' && this.random() < chance);
		if (from.trait.ink) this.#sketch(from, to);
		let amount = this.measure(from, to, raw, skill, through);
		if (lucky) amount *= Math.max(1, CRIT + (from.trait.edge + (sumOf(from, 'cdmg', now) + sumOf(to, 'frail', now) + cdmg) / 100) * 0.85);
		const total = amount;
		const factor = this.#factor(from, to);
		to.hurtAt = now;
		const cover = this.covers.find((it) => it.left > 0 && it.side === to.side && distance(it.spot, to.spot) <= 1);
		if (cover) {
			// Hỏa lực phá vật che chắn nhanh hơn
			const force = 1 + from.trait.breach;
			const soaked = this.#crack(cover, amount * force) / force;
			from.dealt += soaked;
			amount -= soaked;
			if (amount <= 0) return total;
		}
		if (to.partner && to.partner.hp > 0) {
			amount /= 2;
			this.lose(from, to.partner, amount, false, factor, skill, false, bare);
		}
		this.lose(from, to, amount, lucky, factor, skill, false, bare);
		if (to.hp <= 0) return total;
		if (skill && to.raid) shakeByEx(this, to, amount);
		// Dấu ấn nổ theo từng phát, rồi tới những gì người trúng đòn nhận lại
		for (const brand of to.brands) if (brand.until > now && brand.from.side === from.side && to.hp > 0) this.lose(brand.from, to, this.measure(brand.from, to, brand.extra, true, 0), false, 1, true);
		if (from.trait.finale && to.hp > 0 && to.ink >= MAX_INK) {
			to.ink = 0;
			this.say(to, 'masterpiece');
			this.show('ring', from, to.spot, 0.6);
			this.lose(from, to, bulk(to) * from.trait.finale, false, 1, true);
		}
		if (to.hp > 0 && to.mend && to.mend.until > now && to.mend.left-- > 0) this.heal(to, to.mend.each, to);
		if (to.tactical && to.tactical.shield.left > 0 && to.tactical.left-- > 0) to.tactical.shield.left += to.tactical.each;
		return total;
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
		return it.entry.ex.shift === 'grow' ? 0.3 * Math.min(3, Math.floor((now - it.formAt) / 3)) : 0.45;
	}

	/** Trừ máu sau khi đã tính xong mọi hệ số. */
	lose(from: Fighter, to: Fighter, amount: number, crit: boolean, factor: number, skill: boolean, quiet = false, bare = false): void {
		const now = this.time;
		if (to.hp <= 0 || to.goneUntil > now) return;
		let left = amount;
		for (const shield of bare ? [] : to.shields) {
			const force = 1 + from.trait.breach;
			const soaked = Math.min(shield.left, left * force);
			shield.left -= soaked;
			left -= soaked / force;
		}
		to.hp -= left;
		// Bắn tỉa kết liễu địch chỉ còn chút máu
		if (to.hp > 0 && to.hp < bulk(to) * from.trait.finish) {
			amount += to.hp;
			to.hp = 0;
		}
		if (to.drops.length) this.#shed(to);
		from.dealt += amount;
		to.taken += amount;
		if (from.side !== to.side) this.#save(from, to, amount);
		this.charge(to, Math.min(12, (amount / to.maxHp) * 55));
		if (!quiet) this.#events.push({ kind: 'damage', to, from, amount, crit, factor, skill });
		if (from.trait.leech && from.hp > 0) this.heal(from, amount * from.trait.leech, from, true);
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
			cleanse(to);
			this.ward(to, to.maxHp * to.trait.husk, ARIUS_VOID, to);
			this.say(to, 'void');
		}
		if (to.trait.decoy && !to.decoyed && to.hp < to.maxHp * 0.3) {
			to.decoyed = true;
			to.goneUntil = now + 1.5;
			this.push(to, to.side === 0 ? 1 : -1);
			this.say(to, 'decoy');
		}
	}
	/** Rơi hộp quà: quái thì rơi khi gục, boss thì rơi dần mỗi khi mất thêm một phần HP. */
	#shed(it: Fighter): void {
		const left = it.raid ? Math.ceil((Math.max(0, it.hp) / it.maxHp) * it.raid.boxes) : it.hp > 0 ? it.drops.length : 0;
		while (it.drops.length > left) {
			const box = it.drops.shift()!;
			this.dropped.push(box);
			this.#events.push({ kind: 'drop', from: it, box });
		}
	}
	/** Cất sát thương vừa gây ra vào Vali, quả bom trên người địch, và vào máy của Kei. */
	#save(from: Fighter, to: Fighter, amount: number): void {
		for (const bomb of to.bombs) {
			if (bomb.kind === 'vali' ? from === bomb.from || from === bomb.mate : from.side === bomb.from.side) bomb.stored = Math.min(bomb.cap, bomb.stored + amount * bomb.rate);
		}
		for (const zone of this.zones) {
			if (zone.store && zone.from.side === from.side && distance(zone.spot, from.spot) <= zone.r) zone.stored = Math.min(zone.cap!, zone.stored + amount * zone.store);
		}
	}
	/** Một em vừa gục: mọi hiệu quả chờ khoảnh khắc này. */
	#fallen(from: Fighter, to: Fighter): void {
		if (isGhost(to)) return;
		if (to.owner?.raid) shake(this, to.owner, to.owner.raid.kit.shake.minion ?? 0);
		if (to.raid) for (const it of this.alive(to.side)) {
			it.hp = 0;
			this.#events.push({ kind: 'death', to: it });
		}
		// Mất một Striker thì hết được vay Cost, như trong trò chơi
		for (const it of this.fighters) if (it.side === to.side) it.loan = null;
		for (const it of [...this.fighters, ...this.specials]) {
			if (it.duel === to) {
				it.duel = null;
				refit(it);
			}
			const { token } = it.entry.ex;
			if (it.hp <= 0 || it.side === to.side || isGhost(it) || !token) continue;
			if (token.on === 'kill') gain(this, it, 1 / (token.every ?? 1));
			else if (token.on === 'own-kill' && it === from) gain(this, it, token.each ?? 1);
		}
		for (const bomb of to.bombs) {
			// Mục tiêu gục trước khi bom nổ thì phần đã cất văng sang địch gần nhất
			const next = this.alive(to.side).reduce<Fighter | null>((best, it) => (!best || distance(it.spot, to.spot) < distance(best.spot, to.spot) ? it : best), null);
			if (next && bomb.stored > 0) this.after(TICK, () => next.hp > 0 && this.blow(next, bomb));
			else this.#events.push({ kind: 'bomb', to, bomb, up: false });
		}
		to.bombs = [];
		const mine = this.sides[to.side];
		if (from.entry.school === 'Abydos' && from.side !== to.side) this.sides[from.side].kills++;
		if (mine.tier('Abydos')) {
			const rest = this.alive(to.side).filter((it) => it.trait.bond);
			for (const it of [...rest, ...this.wings(to.side).filter((o) => o.trait.bond)]) {
				it.bond = Math.min(MAX_BOND, it.bond + 1);
				this.charge(it, 10);
			}
			if (to.trait.stand && rest.length === 1) {
				this.ward(rest[0], rest[0].maxHp * 0.25, 12, rest[0]);
				this.say(rest[0], 'stand');
			}
		}
		if (to.blaze && to.blaze.until >= this.time && this.sides[to.blaze.from.side].tier('Gehenna') >= 2) {
			// Nổ dây chuyền: lửa lan sang những địch đứng cạnh
			this.#events.push({ kind: 'effect', shape: 'blaze', from: to.blaze.from, at: to.spot, size: 1 });
			for (const it of this.#near(to.spot, this.alive(to.side), 1)) this.#ignite(to.blaze.from, it, to.blaze.each);
		}
		if (from.trait.firework && from.side !== to.side) {
			this.#events.push({ kind: 'effect', shape: 'firework', from, at: to.spot, size: 1.3 });
			for (const it of this.#near(to.spot, this.alive(to.side), 1)) this.hurt(from, it, from.atk * from.trait.firework, false);
		}
		if (to.cuffed) {
			const donut = this.sides[to.side === 0 ? 1 : 0].value('Valkyrie', 3) / 100;
			for (const it of this.foes(to)) {
				if (it.entry.school !== 'Valkyrie' || isGhost(it)) continue;
				this.heal(it, it.maxHp * donut, it);
				this.say(it, 'donut');
			}
		}
		if (to.trait.hymn && !mine.mourned) {
			mine.mourned = true;
			for (const it of this.alive(to.side)) {
				if (!it.trait.hymn) continue;
				this.heal(it, it.maxHp * 0.2, it);
				this.say(it, 'hymn');
			}
		}
		if (from.side !== to.side) {
			if (from.trait.chase) from.rushes = 1;
			if (from.trait.follow) this.after(0.35, () => this.#followUp(from));
			if (this.sides[from.side].tier('service') === 3) this.#serve(from.side, 1);
		}
		if (to.chief) this.#crown(to.side, true);
		if (to.holding) this.#pass(to.side, to);
		if (mine.tier('battle')) this.#rouse(to.side);
		const hunters = this.sides[from.side === to.side ? (to.side === 0 ? 1 : 0) : from.side];
		if (hunters.focus === to) for (const it of this.crew(to.side === 0 ? 1 : 0)) if (it.trait.reload) this.charge(it, it.trait.reload);
		if (from.trait.raise && from.side !== to.side && !to.fixed) this.#raise(from, to);
	}
	/** Bắn tỉa vừa hạ một địch thì bắn nối ngay vào em yếu máu nhất. */
	#followUp(from: Fighter): void {
		const foes = this.foes(from);
		if (from.hp <= 0 || !foes.length) return;
		const to = foes.reduce((best, foe) => (foe.hp / foe.maxHp < best.hp / best.maxHp ? foe : best));
		this.show('shot', from, to.spot, 0.8);
		this.hurt(from, to, from.atk * 1.5, false);
	}
	/** Mimesis: địch vừa gục đứng dậy đánh cho phe Arius thêm 6 giây. */
	#raise(by: Fighter, dead: Fighter): void {
		const { atk, range, rate, look, id, uid } = dead;
		this.#enter(dead, { uid: -uid, id, side: by.side, look, spot: dead.spot, hp: dead.maxHp * 0.35, atk: atk * 0.35, range, rate, seconds: 6, fixed: false, owner: null });
	}
	/** Gọi thêm một vật hoặc một người vào sân bằng chiêu EX. */
	conjure(by: Fighter, it: Pick<Fighter, 'look' | 'spot' | 'hp' | 'atk' | 'range' | 'rate' | 'fixed'> & Partial<Pick<Fighter, 'exAtk' | 'care' | 'might' | 'kit'>> & { readonly seconds: number }): Fighter {
		return this.#enter(by, { ...it, uid: -1e6 - ++this.#calls, id: it.look, side: by.side, owner: by });
	}
	/** Boss gọi thêm quân thật vào sân. */
	enlist(by: Fighter, npc: Npc, spot: Spot, hp: number, atk: number): void {
		const [it] = this.#muster({ units: [{ uid: -1e6 - ++this.#calls, id: npc.id, star: 1, ...fieldSpot(spot, by.side), power: [hp / npc.hp, atk / npc.atk] }] }, by.side, new Map(), 0);
		it.owner = by;
		it.readyAt = this.time + 0.9;
		this.fighters.push(it);
		this.#events.push({ kind: 'rise', to: it });
	}
	/** Một "bóng" vào sân: lấy hồ sơ của `base` nhưng không mang theo sức mạnh nào từ Trường - Khoa. */
	#enter(base: Fighter, { hp, seconds, spot, exAtk = 0, care = 0, might = 0, kit = null, ...rest }: Pick<Fighter, 'uid' | 'id' | 'side' | 'look' | 'spot' | 'hp' | 'atk' | 'range' | 'rate' | 'fixed' | 'owner'> & Partial<Pick<Fighter, 'exAtk' | 'care' | 'might' | 'kit'>> & { readonly seconds: number }): Fighter {
		const maxHp = Math.max(1, Math.round(hp));
		const ghost: Fighter = {
			...base, ...rest, raid: null, drops: [], maxHp, hp: maxHp, exAtk, care, mana: 0, spot, kit, wing: null, loan: null, copies: 0, perk: null, fans: [], shots: 0, from: spot, moveStart: 0, moveEnd: 0,
			target: null, shields: [], readyAt: this.time + 0.9, hitAt: 0, castAt: 0,
			boons: [], drips: [], mendings: [], brands: [], bombs: [], mend: null, mode: null, blaze: null, taunt: null, duel: null, tactical: null, last: null,
			stunUntil: 0, slowUntil: 0, fearUntil: 0, confusedUntil: 0, calledUntil: 0, scannedUntil: 0, wetUntil: 0, inkUntil: 0, woundUntil: 0, frozenUntil: 0, goneUntil: 0, hiddenUntil: 0, voidUntil: 0,
			builds: 0, cover: null, rushes: 0, served: 0, bond: 0, tokens: 0, cuffed: false, roused: false,
			trait: Object.fromEntries(TRAITS.map((key) => [key, kit && RIDE_TRAITS.has(key) ? base.trait[key] : 0])) as Trait,
			might, tempo: 0, wall: null, chief: false, holding: 0, partner: null, form: 0, turning: null, fadeAt: this.time + seconds, dealt: 0, taken: 0, healed: 0
		};
		this.fighters.push(ghost);
		this.#events.push({ kind: 'rise', to: ghost });
		return ghost;
	}

	/** Hồi máu; trả về phần dư khi máu đã đầy. */
	heal(to: Fighter, amount: number, by: Fighter, quiet = false): number {
		if (this.time > this.#overtime) amount *= 0.4;
		if (to.woundUntil > this.time) amount *= 1 - to.wound;
		amount *= Math.max(0, 1 + sumOf(to, 'heal', this.time) / 100);
		const real = Math.min(amount, to.maxHp - to.hp);
		if (real > 0) {
			to.hp += real;
			by.healed += real;
			// Có boss sợ đội hồi nhiều máu
			const heal = this.raid && to.side !== this.raid.side && this.raid.raid!.kit.shake.heal;
			if (heal) shake(this, this.raid!, (heal * real * 10) / this.#body);
			if (!quiet) this.#events.push({ kind: 'heal', to, amount: real });
		}
		return Math.max(0, amount - real);
	}
	ward(to: Fighter, amount: number, seconds: number, by: Fighter): Shield {
		const shield = { left: amount, until: this.time + seconds };
		to.shields.push(shield);
		by.healed += amount;
		return shield;
	}

	/** Đổi dạng của quân biến hình. */
	#turn(it: Fighter, form: 0 | 1, now: number): void {
		it.turning = null;
		if (it.form === form) return;
		it.form = form;
		it.formAt = now;
		it.look = form ? it.entry.form! : it.id;
		it.mana = 0;
		refit(it);
		if (it.entry.ex.shift === 'stance') it.range = form ? 2 : 1;
		this.#events.push({ kind: 'form', to: it });
	}
}
