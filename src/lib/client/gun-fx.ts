import type { Fighter } from '#lib/core/chess/fighter';
import { CLAN_OF, type ClanKey } from '#lib/core/chess/mobs';
import { NPC } from '#lib/core/chess/npc';
import type { Entry } from '#lib/core/chess/rules';
import type { BulletType } from '#lib/core/types';
import type { Cell } from './fx-sprites';
import muzzles from './muzzles.json';

/**
 * Mỗi loại súng bắn ra một kiểu:
 * `line` đường đạn thẳng · `lob` quả lựu đạn bay vòng cầu · `rocket` tên lửa kéo đuôi khói ·
 * `mortar` đạn cối vọt lên rồi rơi xuống đầu · `ray` tia năng lượng · `stream` luồng lửa.
 */
export interface Gun {
	readonly way: 'line' | 'lob' | 'rocket' | 'mortar' | 'ray' | 'stream';
	/** Kiểu chớp lửa đầu nòng, và cỡ của nó. */
	readonly flash: 'dai' | 'xoe' | 'ngan' | 'thap';
	readonly flare: number;
	/** Bề ngang vệt đạn, chiều dài đuôi, và tốc độ bay tính bằng ô mỗi giây. */
	readonly width: number;
	readonly tail: number;
	readonly speed: number;
	/** Số viên bay ra mỗi phát, và độ tỏa. */
	readonly pellets: number;
	readonly spread: number;
	readonly casing: 'vo' | 'vo-ghem' | null;
	readonly smoke: number;
	/** Vết đạn trúng to chừng nào; từ 1 trở lên thì có cả vòng xung kích. */
	readonly hit: number;
}
const GUNS = {
	/** Súng ngắn: chớp nhỏ, viên đạn mảnh. */
	HG: { way: 'line', flash: 'ngan', flare: 0.62, width: 0.105, tail: 0.6, speed: 21, pellets: 1, spread: 0.02, casing: 'vo', smoke: 0.14, hit: 0.55 },
	/** Tiểu liên: nhả liên tục, đạn ngắn và tản ra. */
	SMG: { way: 'line', flash: 'ngan', flare: 0.68, width: 0.095, tail: 0.55, speed: 24, pellets: 1, spread: 0.075, casing: 'vo', smoke: 0.1, hit: 0.45 },
	/** Súng trường: chớp hình sao, đạn dài và thẳng. */
	AR: { way: 'line', flash: 'dai', flare: 0.8, width: 0.115, tail: 0.95, speed: 27, pellets: 1, spread: 0.03, casing: 'vo', smoke: 0.14, hit: 0.6 },
	/** Súng máy: đạn to rực, vỏ đạn rơi như mưa, nòng bốc khói. */
	MG: { way: 'line', flash: 'dai', flare: 1.05, width: 0.15, tail: 1.15, speed: 27, pellets: 1, spread: 0.055, casing: 'vo', smoke: 0.24, hit: 0.7 },
	/** Súng săn: chớp xòe rộng, chùm đạn ghém tỏa hình quạt. */
	SG: { way: 'line', flash: 'xoe', flare: 1.15, width: 0.11, tail: 0.75, speed: 18, pellets: 8, spread: 0.17, casing: 'vo-ghem', smoke: 0.5, hit: 0.4 },
	/** Súng bắn tỉa: lửa phụt ra cả hai bên nòng, vệt đạn dài còn lưu lại trên không. */
	SR: { way: 'line', flash: 'thap', flare: 1.5, width: 0.15, tail: 2.6, speed: 44, pellets: 1, spread: 0, casing: 'vo', smoke: 0.42, hit: 1.15 },
	/** Súng phóng lựu: quả lựu đạn bay vòng cầu rồi nổ. */
	GL: { way: 'lob', flash: 'xoe', flare: 0.7, width: 0, tail: 0, speed: 8.5, pellets: 1, spread: 0, casing: null, smoke: 0.4, hit: 0.5 },
	/** Súng phóng tên lửa: khói phụt cả phía sau, tên lửa kéo đuôi khói. */
	RL: { way: 'rocket', flash: 'xoe', flare: 1, width: 0, tail: 0, speed: 9, pellets: 1, spread: 0, casing: null, smoke: 0.8, hit: 0.68 },
	/** Súng cối: đạn vọt lên trời rồi rơi thẳng xuống. */
	MT: { way: 'mortar', flash: 'xoe', flare: 0.9, width: 0, tail: 0, speed: 10, pellets: 1, spread: 0, casing: null, smoke: 0.7, hit: 0.68 },
	/** Pháo năng lượng: tích điện rồi phóng một tia sáng. */
	RG: { way: 'ray', flash: 'dai', flare: 0.8, width: 0.34, tail: 0, speed: 60, pellets: 1, spread: 0, casing: null, smoke: 0, hit: 1.05 },
	/** Súng phun lửa. */
	FT: { way: 'stream', flash: 'ngan', flare: 0.5, width: 0, tail: 0, speed: 7, pellets: 1, spread: 0.1, casing: null, smoke: 0, hit: 0.6 },
	/** Pháo xe tăng. */
	cannon: { way: 'line', flash: 'thap', flare: 2.1, width: 0.24, tail: 1.5, speed: 26, pellets: 1, spread: 0, casing: null, smoke: 1, hit: 1.4 }
} as const satisfies Record<string, Gun>;
type GunKey = keyof typeof GUNS;

/** Xe, máy bay và các bạn được gọi tới không cầm súng của chính học sinh. Súng của quái và boss ghi ngay trong mobs.ts và bosses.ts. */
const LOOK_GUN: Readonly<Record<number, GunKey>> = {
	120005: 'cannon', 120009: 'cannon', 120016: 'cannon', 126017: 'cannon', 123004: 'MG', 126007: 'MG', 90003: 'SG', 90004: 'AR', 90005: 'SR', 90062: 'MG'
};
/** Có gắn nòng giảm thanh nên gần như không thấy lửa. */
const SILENCED: ReadonlySet<number> = new Set([13000]);
/** Bắn tia sáng dù cầm loại súng khác, hoặc tia to hơn người khác. */
const RAYS: Readonly<Record<number, number>> = { 10015: 0.5, 10066: 0.46, 10134: 0.62, 10135: 0.44 };

export interface Palette {
	/** Màu lửa, màu vệt sáng và màu khói. */
	readonly fire: string;
	readonly light: string;
	readonly smoke: string;
}
export const PALETTE: Readonly<Record<BulletType, Palette>> = {
	Explosion: { fire: '#ff7a26', light: '#ff8b4a', smoke: '#b3a4a6' },
	Pierce: { fire: '#ffaa1c', light: '#ffc93f', smoke: '#c2b6a2' },
	Mystic: { fire: '#2f97ff', light: '#58b9ff', smoke: '#a7b2cf' },
	Sonic: { fire: '#a951ff', light: '#c67dff', smoke: '#b7a5cb' }
};

/**
 * Dấu ấn riêng văng ra chỗ trúng đòn. `drift` là cách nó bay: `burst` văng mạnh rồi khựng lại, `flutter` chao liệng rơi xuống,
 * `drop` bắn tóe rồi rơi, `float` bay lên.
 */
export interface Mark {
	readonly cell: Cell;
	readonly drift: 'burst' | 'flutter' | 'drop' | 'float';
	readonly tints: readonly string[];
	readonly size: number;
}
const mark = (cell: Cell, drift: Mark['drift'], size: number, ...tints: string[]): Mark => ({ cell, drift, size, tints: tints.length ? tints : ['#ffffff'] });
const RAINBOW = ['#ff6fae', '#ffd23f', '#5fd8ff', '#8f7bff', '#7be495'];
export const FEATHER = mark('long', 'flutter', 0.26);
/** Trang phục nổi bật hơn trường nên được xét trước. */
const BY_OUTFIT: readonly (readonly [string, Mark])[] = [
	['swimsuit', mark('giot', 'drop', 0.15)],
	['dress', mark('loe', 'burst', 0.32, '#d3b3ff', '#fff0c9')],
	['festive', mark('giay', 'flutter', 0.12, '#ff5f7a', '#ffd23f', '#5fc8ff', '#7be495')],
	['stage', mark('not', 'float', 0.24, '#ff7ed0', '#ffe45e', '#7dd8ff')],
	['sport', mark('sao', 'burst', 0.17, '#a4f06a', '#ffe45e')],
	['service', mark('tim', 'float', 0.17)]
];
const BY_SCHOOL: Readonly<Record<string, Mark>> = {
	Gehenna: mark('dom', 'burst', 0.1, '#ff5a2a', '#ffb13d'),
	Millennium: mark('luc', 'burst', 0.16, '#5fe4ff', '#9ec4ff'),
	Trinity: FEATHER,
	Hyakkiyako: mark('hoa', 'flutter', 0.17),
	RedWinter: mark('tuyet', 'flutter', 0.19),
	Abydos: mark('da', 'drop', 0.09, '#f2d59a', '#e2b872'),
	Shanhaijing: mark('la', 'flutter', 0.2),
	SRT: mark('loe', 'burst', 0.3, '#8fc7ff'),
	Arius: mark('manh', 'burst', 0.2),
	WildHunt: mark('son', 'burst', 0.22, ...RAINBOW),
	Valkyrie: mark('sao', 'burst', 0.17, '#7db4ff', '#ffffff'),
	Exchange: mark('ve', 'flutter', 0.2)
};
const SNOW = mark('tuyet', 'flutter', 0.19);
const SPELL = mark('sao', 'float', 0.18, ...RAINBOW);
const NEW_YEAR = mark('hoa', 'flutter', 0.17);
const SCRAP = mark('da', 'drop', 0.08, '#c9b89a', '#8d8698');
/** Dấu ấn riêng của từng phe quái; phe nào không có thì văng mảnh sắt vụn. */
const BY_CLAN: Readonly<Partial<Record<ClanKey, Mark>>> = {
	sweeper: mark('dien', 'burst', 0.18, '#8fe9ff', '#ffe45e'),
	tester: mark('luc', 'burst', 0.14, '#ffb45e'),
	sukeban: mark('dom', 'burst', 0.1, '#ff5a2a', '#ffb13d'),
	amas: mark('luc', 'burst', 0.15, '#5fe4ff', '#9ec4ff'),
	police: mark('sao', 'burst', 0.16, '#7db4ff', '#ffffff'),
	justina: mark('loe', 'burst', 0.26, '#8fd0ff'),
	slumpia: mark('giay', 'flutter', 0.12, '#ff5f7a', '#ffd23f', '#5fc8ff'),
	yokai: mark('la', 'flutter', 0.18),
	chimi: mark('hoa', 'flutter', 0.16),
	guard: SNOW,
	kaitenger: mark('sao', 'burst', 0.17, ...RAINBOW),
	nameless: mark('manh', 'burst', 0.18)
};
/** Những em có nét riêng hơn cả trường và trang phục. */
const BY_ID: Readonly<Record<number, Mark>> = {
	// Boss: bong bóng của Perorodzilla, giấy màu của Goz, sao biển của Geburah…
	700031: mark('long', 'flutter', 0.2), 701001: mark('long', 'flutter', 0.26), 701002: mark('giot', 'drop', 0.13, '#ffd0c4'), 701003: mark('giay', 'flutter', 0.12, '#ff5f7a', '#ffd23f', '#5fc8ff'),
	700032: mark('luc', 'burst', 0.16, '#ffb45e'), 701012: mark('luc', 'burst', 0.18, '#ffb45e'), 701013: mark('dom', 'burst', 0.12, '#ff5a2a', '#ffb13d'),
	701031: mark('giay', 'flutter', 0.14, '#9fd4d8', '#ff5f7a', '#ffd23f'), 701032: mark('giay', 'flutter', 0.14, '#c9a2ff', '#ff5f7a', '#ffd23f'), 700034: mark('manh', 'burst', 0.16, '#ff4f7a'), 701033: mark('manh', 'burst', 0.2, '#ff4f7a', '#ffb0c4'),
	700033: mark('not', 'float', 0.22, '#aab4ff', '#ffffff'), 701022: mark('not', 'float', 0.26, '#aab4ff', '#ffffff'), 701023: mark('tuyet', 'flutter', 0.2),
	// Giáng sinh, Năm mới
	10056: SNOW, 20021: SNOW,
	10031: NEW_YEAR, 10032: NEW_YEAR, 10057: NEW_YEAR, 10064: NEW_YEAR, 16012: NEW_YEAR, 20022: NEW_YEAR, 20025: NEW_YEAR, 20034: NEW_YEAR, 20043: NEW_YEAR, 20011: NEW_YEAR,
	// Reisa, Suzumi, Shimiko trong đồ phép thuật và Eri
	10068: SPELL, 10129: SPELL, 10155: SPELL, 20051: SPELL, 10125: SPELL,
	// Yuzu mê trò chơi điện tử, Misaka Mikoto phóng điện, Shokuhou Misaki có đôi mắt sao
	10018: mark('chan', 'burst', 0.19, '#ffd7ea', '#a9e4ff'),
	10079: mark('dien', 'burst', 0.22),
	10080: mark('sao', 'burst', 0.19, '#ffe14a'),
	// Hai bạn của con tàu Odyssey
	10149: mark('bong', 'float', 0.2, '#b9ecff'), 10150: mark('bong', 'float', 0.2, '#b9ecff')
};
const markOf = ({ id, school, groups }: Entry): Mark => BY_ID[id] ?? (NPC.has(id) ? (BY_CLAN[CLAN_OF.get(id)!] ?? SCRAP) : null) ?? BY_OUTFIT.find(([key]) => groups.includes(key))?.[1] ?? BY_SCHOOL[school] ?? SPELL;

/** Mọi thứ cần biết để vẽ hỏa lực của một em. */
export interface Style extends Palette {
	readonly gun: Gun;
	readonly mark: Mark;
	/** Vị trí các đầu nòng trong mô hình, và thời điểm từng phát trong động tác bắn dài `length` giây. */
	readonly length: number;
	readonly barrels: readonly (readonly number[])[];
	readonly shots: readonly number[];
}
const MUZZLES = muzzles as unknown as Readonly<Record<string, readonly [length: number, barrels: readonly (readonly number[])[], shots: readonly number[]]>>;
const styles = new Map<string, Style>();
export function styleOf({ look, id, entry, facts }: Fighter): Style {
	const key = `${look}:${id}`;
	let style = styles.get(key);
	if (!style) {
		const [length, barrels, shots] = MUZZLES[look] ?? [0.7, [[0, 0.5, 0.45]], [0.05]];
		let gun: Gun = GUNS[LOOK_GUN[look] ?? (facts.weaponType as GunKey)] ?? GUNS.AR;
		if (RAYS[look]) gun = { ...GUNS.RG, width: RAYS[look] };
		if (SILENCED.has(look)) gun = { ...gun, flare: gun.flare * 0.4, smoke: 0.2 };
		styles.set(key, (style = { ...PALETTE[facts.bulletType], gun, mark: markOf(entry), length, barrels, shots }));
	}
	return style;
}
