import type { Ailment, Mode, Op, Ride, Stat, Stats } from './ex';
import { rangeStep } from './ex';
import { around, distance, FIELD, type Spot } from './grid';
import type { Npc } from './npc';
import type { Raid } from './raid';
import type { Entry, Star, UnitFacts } from './rules';

/** Phòng thủ: vật che chắn đứng yên tại chỗ, đỡ đạn cho cả những em đứng sát nó. */
export interface Cover {
	readonly side: 0 | 1;
	readonly spot: Spot;
	readonly max: number;
	left: number;
	/** Ai dựng, và mô hình riêng của vật này nếu có. */
	readonly by: Fighter;
	readonly look: number | null;
}
export interface Shield {
	left: number;
	until: number;
}
/** Sức mạnh nhận từ Trường - Khoa; 0 là không có. Phần trăm đã đổi ra số lẻ. */
export const TRAITS = [
	'ex', 'blaze', 'backup', 'hymn', 'firework', 'decoy', 'slow', 'freeze', 'bond', 'zeal', 'stand', 'regen', 'crit', 'ink', 'finale', 'hunt', 'reload',
	'leech', 'void', 'hollow', 'husk', 'raise', 'guard', 'charge',
	'wall', 'rush', 'close', 'chase', 'pace', 'spray', 'splash', 'breach', 'reach', 'finish', 'follow', 'supply', 'scan', 'battle', 'full', 'encore', 'serve', 'edge'
] as const;
export type Trait = Record<(typeof TRAITS)[number], number>;

/** Một chỉ số đang tăng hoặc giảm. Cùng loại từ nhiều nguồn thì chỉ phần mạnh nhất có tác dụng, như trong trò chơi. */
interface Boon {
	readonly stat: Stat;
	readonly value: number;
	readonly until: number;
	readonly by: number;
	/** Do địch gây ra, xóa được bằng chiêu giải hiệu ứng xấu. */
	readonly bad: boolean;
}
export interface Drip {
	readonly from: Fighter;
	readonly kind: Ailment;
	readonly each: number;
	readonly until: number;
}
export interface Mending {
	readonly from: Fighter;
	readonly each: number;
	/** Phần trăm số máu đã mất được hồi thêm mỗi giây. */
	readonly lost: number;
	readonly until: number;
}
/** Dấu ấn: mỗi đòn trúng người lại đau thêm `extra`. */
export interface Brand {
	readonly from: Fighter;
	readonly extra: number;
	readonly until: number;
}
/** Vali của Iroha, quả bom của Wakamo và Manami: cất sát thương lại rồi nổ một lần. */
export interface Bomb {
	readonly from: Fighter;
	readonly mate: Fighter | null;
	readonly kind: 'vali' | 'store';
	readonly rate: number;
	readonly cap: number;
	readonly since: number;
	readonly until: number;
	stored: number;
}
export interface ModeNow {
	readonly op: Mode;
	readonly until: number;
	shots: number;
	fired: number;
	/** Phát nào cũng chí mạng. */
	readonly sure: boolean;
}

/** Xe hoặc vật triệu hồi của một Special: lần kế tiếp của từng việc làm theo nhịp. */
export interface Kit {
	readonly op: Ride;
	gun: number;
	pulse: number;
	boost: number;
}

export interface Fighter {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	side: 0 | 1;
	readonly entry: Entry;
	/** Quái và boss: hồ sơ riêng; học sinh thì để trống. */
	readonly npc: Npc | null;
	/** Boss đang làm gì: tuyệt kỹ kế tiếp, thanh ATG và thanh Choáng. */
	raid: Raid | null;
	/** Thân to lấn thêm mấy ô quanh chỗ đứng. */
	readonly girth: 0 | 1;
	/** Đang giữ hộp quà thứ mấy, gục thì rơi ra. */
	drops: number[];
	readonly facts: UnitFacts;
	maxHp: number;
	/** Sức của 100% trong chiêu EX: khi gây sát thương và khi hồi máu. */
	readonly exAtk: number;
	readonly care: number;
	armor: number;
	range: number;
	readonly atk: number;
	readonly rate: number;
	maxMana: number;
	hp: number;
	mana: number;
	spot: Spot;
	/** Ô vừa rời đi và thời điểm bắt đầu bước, để vẽ trượt giữa hai ô. */
	from: Spot;
	moveStart: number;
	moveEnd: number;
	target: Fighter | null;
	shields: Shield[];
	readyAt: number;
	hitAt: number;
	castAt: number;
	stunUntil: number;
	slowUntil: number;
	slow: number;
	boons: Boon[];
	drips: Drip[];
	mendings: Mending[];
	brands: Brand[];
	bombs: Bomb[];
	/** Hồi máu mỗi khi trúng đòn. */
	mend: { readonly each: number; readonly until: number; left: number } | null;
	mode: ModeNow | null;
	fearUntil: number;
	confusedUntil: number;
	taunt: { readonly by: Fighter; readonly until: number } | null;
	/** Bị phe kia gọi tên để cả đội cùng bắn. */
	calledUntil: number;
	/** Lần cuối trúng đòn, để biết còn "thâm nhập" không. */
	hurtAt: number;
	/** Chiêu EX: đã tung mấy lần, đang ở nấc nào, đã gom bao nhiêu, và chiêu vừa tung. */
	uses: number;
	/** Năng lượng đã bỏ ra cho lần đang tung. */
	spent: number;
	stage: number;
	tokens: number;
	last: readonly Op[] | null;
	/** Còn mấy lần EX được giảm nửa Cost, và mấy lượt miễn phí. */
	halves: number;
	encore: number;
	duel: Fighter | null;
	/** Đang nã liên tiếp: tới lúc này thì không làm gì khác, bị khống chế thì `false`. */
	seriesUntil: number;
	tactical: { readonly shield: Shield; readonly until: number; readonly each: number; left: number } | null;
	blessing: number;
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
	/** Mimesis và vật triệu hồi chỉ tồn tại tới lúc này; quân thật thì là vô hạn. */
	fadeAt: number;
	/** Vật triệu hồi bằng EX: ai gọi, và có đứng yên không. */
	owner: Fighter | null;
	fixed: boolean;
	kit: Kit | null;
	/** Chỗ đứng ngoài bàn của một Special; Striker thì để trống. */
	readonly wing: Spot | null;
	/** Được Special cho vay Cost, nhân bản EX, hoặc cho thêm chỉ số mỗi lần tung EX. */
	loan: { left: number; readonly until: number } | null;
	copies: number;
	perk: { left: number; readonly stats: Stats; readonly s: number } | null;
	/** Hai người bạn mà Ibuki (Đồ bơi) chọn đầu trận. */
	fans: readonly Fighter[];
	/** Tổng kết sau trận. */
	dealt: number;
	taken: number;
	healed: number;
}

/** Còn cách địch này mấy ô, tính từ mép thân của nó. */
export const gap = (at: Spot, to: Fighter) => Math.max(0, distance(at, to.spot) - to.girth);
/** Các ô sát bên một em; với boss thì là vòng ngoài thân nó. */
export const rim = (of: Fighter): readonly Spot[] => (of.girth ? FIELD.filter((it) => distance(it, of.spot) === of.girth + 1) : around(of.spot));
/** Số máu để tính các đòn "phần trăm HP": boss trâu hơn học sinh nhiều nên chỉ tính một phần. */
export const bulk = (it: Fighter) => (it.raid ? it.maxHp / 9 : it.maxHp);

export const shieldOf = (it: Fighter) => it.shields.reduce((sum, s) => sum + s.left, 0);
/** Không phải quân thật: Mimesis của Arius hoặc vật triệu hồi. */
export const isGhost = (it: Fighter) => it.fadeAt !== Infinity;

const modeOn = (it: Fighter, now: number) => (it.mode && it.mode.until > now && it.mode.shots > 0 ? it.mode : null);
/** Tổng phần trăm đang tăng giảm của một chỉ số: phần tự có và phần được cho cộng vào nhau, cùng loại thì lấy phần lớn nhất. */
export function sumOf(it: Fighter, stat: Stat, now: number): number {
	let own = modeOn(it, now)?.op.stats?.[stat] ?? 0;
	let given = 0;
	let minus = Math.min(0, own);
	own = Math.max(0, own);
	for (const boon of it.boons) {
		if (boon.stat !== stat || boon.until <= now) continue;
		if (boon.value < 0) minus = Math.min(minus, boon.value);
		else if (boon.by === it.uid) own = Math.max(own, boon.value);
		else given = Math.max(given, boon.value);
	}
	return own + given + minus;
}
export function addBoons(to: Fighter, stats: Stats, seconds: number, from: Fighter, now: number): void {
	const until = now + seconds;
	const fresh = (Object.entries(stats) as [Stat, number][]).map(([stat, value]) => ({ stat, value, until, by: from.uid, bad: from.side !== to.side }));
	to.boons = [...to.boons.filter((it) => it.until > now && !fresh.some((o) => o.stat === it.stat && o.by === it.by && o.value < 0 === it.value < 0)), ...fresh];
}
/** Đang mang mấy hiệu ứng xấu. */
export const illsOf = (it: Fighter, now: number): number =>
	new Set(it.boons.filter((boon) => boon.bad && boon.until > now).map((boon) => boon.stat)).size + it.drips.filter((drip) => drip.until > now).length + it.brands.filter((brand) => brand.until > now).length +
	[it.stunUntil, it.confusedUntil, it.slowUntil, it.wetUntil, it.scannedUntil, it.inkUntil, it.blaze?.until ?? 0].filter((until) => until > now).length;
/** Xóa mọi hiệu ứng xấu đang có trên người. */
export function cleanse(it: Fighter): void {
	it.boons = it.boons.filter((boon) => !boon.bad);
	it.drips = [];
	it.brands = [];
	it.stunUntil = it.fearUntil = it.confusedUntil = it.slowUntil = it.woundUntil = it.scannedUntil = it.wetUntil = it.inkUntil = it.calledUntil = 0;
	it.taunt = it.blaze = null;
}
export const reachOf = (it: Fighter, now: number) => Math.max(1, it.range + rangeStep(sumOf(it, 'range', now) + (modeOn(it, now)?.op.range ?? 0)));
export { modeOn };
