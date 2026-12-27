import { Battle, isGhost, MAX_HEARTS, type Dish, type Spot, type Team } from './battle';
import { draft } from './draft';
import {
	amount, baseStats, BENCH, COLS, copiesIn, countGroups, ENTRY, MAX_LEVEL, nextRandom, ODDS, PLAYERS, POOL, REROLL_COST,
	ROWS, sellPrice, START_HP, tierOf, XP_COST, XP_GAIN, XP_NEED, type Cost, type Facts, type GroupCount, type Star
} from './rules';

/** Hàng −1 là hàng chờ, khi đó `c` là số thứ tự chỗ ngồi. */
export const ON_BENCH = -1;

export interface Piece {
	uid: number;
	id: number;
	star: Star;
	c: number;
	r: number;
	/** Thường ngày: số trái tim đã gom. */
	hearts: number;
}
export interface Player {
	no: number;
	hp: number;
	gold: number;
	level: number;
	xp: number;
	/** Dương là chuỗi thắng, âm là chuỗi thua. */
	streak: number;
	pieces: Piece[];
	shop: (number | null)[];
	locked: boolean;
	/** Hạng chung cuộc khi đã bị loại. */
	place: number | null;
	foe: number;
	/** Trường mà đối thủ máy thích gom. */
	favourite: string;
	/** Abydos: điểm trả nợ và số đợt đã trả xong. */
	debt: number;
	paid: number;
	/** Shanhaijing: nguyên liệu đang có, và trận này có mở Đại Tiệc không. */
	pantry: number;
	feast: boolean;
	/** Red Winter: `uid` của em được phong Hội Trưởng. */
	chief: number | null;
	/** Lễ hội: số trận kể từ lần bốc quẻ trước, và lần trước có trúng Đại hung không. */
	festive: number;
	unlucky?: boolean;
	/** Số lượt đổi quân miễn phí còn lại. */
	freeRolls: number;
	/** Ô ngoài cùng bên trái của sân khấu. */
	podium: Spot;
}
export interface Pairing {
	readonly home: number;
	readonly away: number;
	/** Số người còn lại lẻ: đánh với bản sao của `away`, bản gốc không bị ảnh hưởng. */
	readonly ghost: boolean;
}
export interface Game {
	version: 3;
	seed: number;
	/** Trường - Khoa và học sinh rút được cho ván này. */
	open: string[];
	roster: number[];
	/** Hyakkiyako: thứ tự các ô treo Đèn Lồng trên nửa bàn, ai cũng như ai. */
	lanterns: Spot[];
	round: number;
	nextUid: number;
	players: Player[];
	pool: Record<number, number>;
	pairings: Pairing[];
	over: boolean;
}

/** Các hội trưởng đối thủ: đều là Special nên không trùng với quân cờ. `school` là trường họ thích gom. */
export const RIVALS = [
	{ id: 20033, school: 'Gehenna' },
	{ id: 20041, school: 'Millennium' },
	{ id: 20024, school: 'Trinity' },
	{ id: 23005, school: 'Abydos' },
	{ id: 20046, school: 'Hyakkiyako' },
	{ id: 26006, school: 'RedWinter' },
	{ id: 20039, school: 'Shanhaijing' }
] as const;

export const onBoard = (player: Player) => player.pieces.filter((it) => it.r !== ON_BENCH);
export const onBench = (player: Player) => player.pieces.filter((it) => it.r === ON_BENCH);
const cost = (id: number): Cost => ENTRY.get(id)!.cost;
const pickOne = <T>(game: Game, list: readonly T[]): T => list[Math.floor(nextRandom(game) * list.length)];

/* ---------- Trường - Khoa giữa các vòng ---------- */

export const groupsOf = (player: Player): readonly GroupCount[] => countGroups(onBoard(player).map((it) => it.id));
const activeTier = (player: Player, key: string) => tierOf(groupsOf(player), key);
const valueOf = (player: Player, key: string, row = 0) => {
	const found = groupsOf(player).find((it) => it.group.key === key);
	return found ? amount(found, row) : 0;
};
export const FEAST_AT = 12;
export const FESTIVE_EVERY = 3;
/** Điểm cần có để trả xong từng đợt nợ của Abydos. */
export const DEBTS = [12, 30, 55] as const;
/** Cơ hội (%) ra đại hung, tiểu cát, trung cát, đại cát theo mốc của Lễ hội. */
const FORTUNES = [[20, 38, 32, 10], [15, 25, 38, 22], [10, 10, 42, 38]] as const;
/** Các ô đang sáng Đèn Lồng; chưa kích hoạt Hyakkiyako thì rỗng. */
export const lanternsOf = (game: Game, player: Player): Spot[] => game.lanterns.slice(0, valueOf(player, 'Hyakkiyako'));
/** Em đang giữ chức Hội Trưởng: người được phong, còn không thì em mạnh nhất. */
export function chiefOf(player: Player): number | null {
	if (!activeTier(player, 'RedWinter')) return null;
	const list = onBoard(player).filter((it) => ENTRY.get(it.id)!.school === 'RedWinter');
	return (list.find((it) => it.uid === player.chief) ?? list.sort((a, b) => strength(b) - strength(a))[0])?.uid ?? null;
}
export function crown(player: Player, uid: number): void {
	const piece = player.pieces.find((it) => it.uid === uid);
	if (piece && ENTRY.get(piece.id)!.school === 'RedWinter') player.chief = uid;
}
/** Món Shanhaijing của vòng này, ai cũng như ai. */
export const dishOf = (game: Game): Dish => Math.floor(nextRandom({ seed: (game.open.length * 31 + game.roster[0] * 7919 + game.roster[20] * 104729) ^ (game.round * 1299709) }) * 3) as Dish;
/** Các ô đang có sân khấu; chưa kích hoạt Sân khấu thì rỗng. */
export function podiumOf(player: Player): Spot[] {
	const width = valueOf(player, 'stage');
	const c = Math.min(player.podium.c, COLS - width);
	return Array.from({ length: width }, (_, i) => ({ c: c + i, r: player.podium.r }));
}
/** Đặt sân khấu sao cho ô vừa chọn nằm giữa. */
export function movePodium(player: Player, c: number, r: number): void {
	const width = valueOf(player, 'stage');
	player.podium = { c: Math.max(0, Math.min(COLS - width, c - Math.floor((width - 1) / 2))), r };
}
const teamOf = (game: Game, player: Player): Team => ({
	units: onBoard(player).map(({ uid, id, star, c, r, hearts }) => ({ uid, id, star, c, r, hearts })),
	chief: chiefOf(player),
	lanterns: game.lanterns,
	feast: player.feast,
	podium: podiumOf(player)
});
/** Quà nhận sau trận từ một Trường - Khoa. */
export interface Gift {
	readonly group: string;
	readonly gold?: number;
	readonly rolls?: number;
	readonly unit?: number;
	/** Trận sau mở Đại Tiệc. */
	readonly feast?: boolean;
	/** 0–3: đại hung, tiểu cát, trung cát, đại cát. */
	readonly luck?: number;
}

/* ---------- Cửa hàng và kinh tế ---------- */

/** Rút một quân giá này khỏi kho; quân nào còn nhiều thì dễ ra hơn. */
function drawUnit(game: Game, tier: Cost, school?: string): number | null {
	const bag = game.roster.filter((id) => cost(id) === tier && game.pool[id] > 0 && (!school || ENTRY.get(id)!.school === school));
	let at = nextRandom(game) * bag.reduce((sum, id) => sum + game.pool[id], 0);
	const found = bag.find((id) => (at -= game.pool[id]) < 0);
	if (found === undefined) return null;
	game.pool[found]--;
	return found;
}
function rollShop(game: Game, player: Player): void {
	for (const id of player.shop) if (id !== null) game.pool[id]++;
	player.shop = Array.from({ length: 5 }, () => {
		let roll = nextRandom(game) * 100;
		let tier = ODDS[player.level].findIndex((odds) => (roll -= odds) < 0) + 1;
		// Hết sạch quân giá đó thì lùi xuống giá thấp hơn
		for (; tier > 0; tier--) {
			const found = drawUnit(game, tier as Cost);
			if (found !== null) return found;
		}
		return null;
	});
}
export function reroll(game: Game, player: Player): boolean {
	if (player.freeRolls > 0) player.freeRolls--;
	else if (player.gold < REROLL_COST) return false;
	else player.gold -= REROLL_COST;
	rollShop(game, player);
	return true;
}
function addXp(player: Player, amount: number): void {
	player.xp += amount;
	while (player.level < MAX_LEVEL && player.xp >= XP_NEED[player.level]) player.xp -= XP_NEED[player.level++];
	if (player.level === MAX_LEVEL) player.xp = 0;
}
export function buyXp(player: Player): boolean {
	if (player.gold < XP_COST || player.level >= MAX_LEVEL) return false;
	player.gold -= XP_COST;
	addXp(player, XP_GAIN);
	return true;
}
export const interest = (gold: number) => Math.min(5, Math.floor(gold / 10));
export const streakGold = (streak: number) => [0, 0, 1, 1, 2, 3][Math.min(5, Math.abs(streak))];

const freeSeat = (player: Player): number => {
	const taken = new Set(onBench(player).map((it) => it.c));
	return Array.from({ length: BENCH }, (_, i) => i).find((i) => !taken.has(i)) ?? -1;
};

/** Ba quân giống nhau ghép thành một quân cao sao hơn; trả về mã các quân vừa lên sao. */
function merge(player: Player): number[] {
	const risen: number[] = [];
	for (let again = true; again; ) {
		again = false;
		for (const piece of player.pieces) {
			if (piece.star === 3) continue;
			const same = player.pieces.filter((it) => it.id === piece.id && it.star === piece.star);
			if (same.length < 3) continue;
			// Giữ lại quân đang đứng trên bàn để đội hình không bị xáo trộn
			const keep = same.find((it) => it.r !== ON_BENCH) ?? same[0];
			const spent = same.filter((it) => it !== keep).slice(0, 2);
			player.pieces = player.pieces.filter((it) => !spent.some((s) => s.uid === it.uid));
			if (spent.some((it) => it.uid === player.chief)) player.chief = keep.uid;
			keep.star = (keep.star + 1) as Star;
			keep.hearts = Math.max(...same.map((it) => it.hearts));
			risen.push(keep.uid);
			again = true;
			break;
		}
	}
	return risen;
}
/** Mua xong có đủ ba quân để ghép không. */
export const completes = (player: Player, id: number) => player.pieces.filter((it) => it.id === id && it.star === 1).length >= 2;
export function canBuy(player: Player, id: number | null): boolean {
	return id !== null && player.gold >= cost(id) && (freeSeat(player) >= 0 || completes(player, id));
}
/** Trả về các quân lên sao, hoặc null khi không mua được. */
export function buy(game: Game, player: Player, slot: number): number[] | null {
	const id = player.shop[slot];
	if (id === null || !canBuy(player, id)) return null;
	player.gold -= cost(id);
	player.shop[slot] = null;
	return join(game, player, id);
}
function join(game: Game, player: Player, id: number): number[] {
	const seat = freeSeat(player);
	player.pieces.push({ uid: game.nextUid++, id, star: 1, c: seat < 0 ? BENCH : seat, r: ON_BENCH, hearts: 0 });
	return merge(player);
}
/** Tặng một quân; hết quân giá đó hoặc hết chỗ thì đổi thành vàng. */
function present(game: Game, player: Player, tier: Cost, school?: string): Pick<Gift, 'unit' | 'gold'> {
	const id = drawUnit(game, tier, school) ?? drawUnit(game, tier);
	if (id !== null && (freeSeat(player) >= 0 || completes(player, id))) {
		join(game, player, id);
		return { unit: id };
	}
	if (id !== null) game.pool[id]++;
	player.gold += tier;
	return { gold: tier };
}
export function sell(game: Game, player: Player, uid: number): number {
	const piece = player.pieces.find((it) => it.uid === uid);
	if (!piece) return 0;
	player.pieces = player.pieces.filter((it) => it.uid !== uid);
	game.pool[piece.id] += copiesIn(piece.star);
	const price = sellPrice(cost(piece.id), piece.star);
	player.gold += price;
	return price;
}
/** Đổi chỗ với quân đang ở đó; quá số quân cho phép thì từ chối. */
export function move(player: Player, uid: number, c: number, r: number): boolean {
	const piece = player.pieces.find((it) => it.uid === uid);
	if (!piece || c < 0 || c >= (r === ON_BENCH ? BENCH : COLS) || r < ON_BENCH || r >= ROWS) return false;
	const other = player.pieces.find((it) => it.c === c && it.r === r);
	if (other === piece) return false;
	if (piece.r === ON_BENCH && r !== ON_BENCH && !other && onBoard(player).length >= player.level) return false;
	if (other) [other.c, other.r] = [piece.c, piece.r];
	[piece.c, piece.r] = [c, r];
	return true;
}
/** Còn chỗ trên bàn thì tự đưa quân mạnh nhất ở hàng chờ ra, để không ai vào trận thiếu người. */
export function fillBoard(player: Player): void {
	while (onBoard(player).length < player.level) {
		const next = onBench(player).sort((a, b) => strength(b) - strength(a))[0];
		const spot = next && bestSpot(player, next);
		if (!spot) return;
		[next.c, next.r] = [spot.c, spot.r];
	}
}
const strength = ({ id, star }: Piece) => {
	const { hp, atk } = baseStats(ENTRY.get(id)!, star);
	return hp * atk;
};
/** Chống chịu và xung phong đứng hàng đầu, còn lại lùi về sau. */
function bestSpot(player: Player, piece: Piece, lit: readonly Spot[] = []): Spot | null {
	const { job } = ENTRY.get(piece.id)!;
	const rows = job === 'tank' ? [0, 1, 2, 3] : job === 'raider' ? [1, 0, 2, 3] : job === 'sniper' ? [3, 2, 1, 0] : [2, 3, 1, 0];
	const taken = new Set(onBoard(player).map((it) => `${it.c},${it.r}`));
	const lantern = lit.filter((it) => rows.indexOf(it.r) < 2 && !taken.has(`${it.c},${it.r}`)).sort((a, b) => rows.indexOf(a.r) - rows.indexOf(b.r))[0];
	if (lantern) return lantern;
	for (const r of rows) for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!taken.has(`${c},${r}`)) return { c, r };
	return null;
}

/* ---------- Đối thủ máy ---------- */

/** Máy chơi đúng luật như người: cùng số vàng, cùng cửa hàng, cùng kho quân. */
function playBot(game: Game, player: Player): void {
	const { favourite } = player;
	const goal = Math.min(MAX_LEVEL, Math.floor(2.6 + game.round * 0.38));
	const worried = player.hp < 45;
	const reserve = worried ? 0 : Math.min(50, Math.max(0, (game.round - 3) * 8));
	const wants = (id: number): number => {
		const copies = player.pieces.filter((it) => it.id === id).reduce((sum, it) => sum + copiesIn(it.star), 0);
		const { school, groups } = ENTRY.get(id)!;
		const kin = onBoard(player).filter((it) => it.id !== id && ENTRY.get(it.id)!.groups.some((key) => groups.includes(key))).length;
		if (copies >= 9) return 0;
		return copies * 3 + (school === favourite ? 3 : 0) + kin * 0.7 + (cost(id) >= 4 && player.level >= 7 ? 3 : 0) + (player.pieces.length < player.level ? 6 : 0);
	};
	const shopping = () => {
		for (let slot = 0; slot < player.shop.length; slot++) {
			const id = player.shop[slot];
			if (id === null || wants(id) < 3.4) continue;
			if (freeSeat(player) < 0 && !completes(player, id)) dropWeakest();
			buy(game, player, slot);
		}
	};
	const dropWeakest = () => {
		const spare = onBench(player).sort((a, b) => wants(a.id) * a.star - wants(b.id) * b.star || strength(a) - strength(b))[0];
		if (spare) sell(game, player, spare.uid);
	};
	const line = () => {
		for (const piece of onBoard(player)) [piece.c, piece.r] = [freeSeatFor(player), ON_BENCH];
		const chosen = lineup(player);
		// Chọn người xong mới biết Đèn Lồng sáng mấy ô; học sinh Hyakkiyako được xếp vào đó trước
		const lit = game.lanterns.slice(0, (() => {
			const found = countGroups(chosen.map((it) => it.id)).find((it) => it.group.key === 'Hyakkiyako');
			return found ? amount(found) : 0;
		})());
		const native = (it: Piece) => Number(ENTRY.get(it.id)!.school === 'Hyakkiyako');
		for (const piece of lit.length ? [...chosen].sort((a, b) => native(b) - native(a)) : chosen) {
			const spot = bestSpot(player, piece, lit);
			if (spot) [piece.c, piece.r] = [spot.c, spot.r];
		}
		// Mỗi đối thủ dồn về một phía khác nhau cho đỡ nhàm
		if (player.no % 3 && !lit.length) for (const piece of chosen) if (player.no % 3 === 1) piece.c = COLS - 1 - piece.c;
		tidyBench(player);
		placePodium(player);
	};
	shopping();
	line();
	while (player.level < goal && player.gold - XP_COST >= reserve * 0.6) if (!buyXp(player)) break;
	for (let tries = 0; tries < 12 && (player.freeRolls > 0 || player.gold - REROLL_COST >= reserve); tries++) {
		reroll(game, player);
		shopping();
	}
	line();
	while (onBench(player).length > 6) dropWeakest();
}
const freeSeatFor = (player: Player) => Math.max(BENCH, ...onBench(player).map((it) => it.c + 1));
function tidyBench(player: Player): void {
	onBench(player).forEach((piece, i) => (piece.c = i));
}
/** Máy đặt sân khấu vào chỗ đông học sinh nhất. */
function placePodium(player: Player): void {
	const width = valueOf(player, 'stage');
	if (!width) return;
	let most = -1;
	for (let r = 0; r < ROWS; r++) {
		for (let c = 0; c + width <= COLS; c++) {
			const crowd = onBoard(player).filter((it) => it.r === r && it.c >= c && it.c < c + width).length;
			if (crowd > most) [most, player.podium] = [crowd, { c, r }];
		}
	}
}
/** Chọn đội mạnh nhất theo sức từng em cộng với Trường - Khoa; thử đổi từng em tới khi không tốt hơn được nữa. */
function lineup(player: Player): Piece[] {
	const all = [...player.pieces].sort((a, b) => strength(b) - strength(a));
	const seen = new Set<number>();
	const ranked = [...all.filter((it) => !seen.has(it.id) && seen.add(it.id)), ...all.filter((it, i) => all.findIndex((o) => o.id === it.id) !== i)];
	const team = ranked.slice(0, player.level);
	const spare = ranked.slice(player.level);
	const score = (list: readonly Piece[]) => {
		const tiers = countGroups(list.map((it) => it.id)).reduce((sum, { tier }) => sum + tier, 0);
		const front = list.filter((it) => ['tank', 'raider'].includes(ENTRY.get(it.id)!.job)).length;
		const lopsided = Math.max(0, list.length / 3 - front);
		return list.reduce((sum, it) => sum + Math.sqrt(strength(it)), 0) * (1 + tiers * 0.09 - lopsided * 0.07);
	};
	let best = score(team);
	for (let better = true; better; ) {
		better = false;
		for (let i = 0; i < team.length; i++) {
			for (let j = 0; j < spare.length; j++) {
				[team[i], spare[j]] = [spare[j], team[i]];
				const next = score(team);
				if (next > best + 1e-6) {
					best = next;
					better = true;
				} else [team[i], spare[j]] = [spare[j], team[i]];
			}
		}
	}
	return team;
}

/* ---------- Vòng đấu ---------- */

export const living = (game: Game) => game.players.filter((it) => it.place === null);

/** Treo Đèn Lồng: rải đều các hàng để đội nào cũng có chỗ dùng, rồi mới tới những ô còn lại. */
function hang(state: { seed: number }): Spot[] {
	const free = Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => ({ c, r })));
	return Array.from({ length: COLS * ROWS }, (_, i) => {
		const row = free[[0, 3, 1, 2][i % ROWS]];
		return row.splice(Math.floor(nextRandom(state) * row.length), 1)[0];
	});
}

export function newGame(seed: number): Game {
	const state = { seed };
	const { open, roster } = draft(state);
	const lanterns = hang(state);
	const schools = open.filter((key) => roster.some((id) => ENTRY.get(id)!.school === key));
	/** Trường ruột không mở trong ván thì gom một trường khác, cố không giẫm chân nhau. */
	const taken = new Set<string>(RIVALS.map((it) => it.school).filter((key) => schools.includes(key)));
	const favourite = (school: string) => {
		if (schools.includes(school)) return school;
		const other = schools.find((key) => !taken.has(key)) ?? schools[Math.floor(nextRandom(state) * schools.length)];
		taken.add(other);
		return other;
	};
	const game: Game = {
		version: 3,
		seed: state.seed,
		open, roster, lanterns,
		round: 1,
		nextUid: 1,
		over: false,
		pairings: [],
		pool: Object.fromEntries(roster.map((id) => [id, POOL[cost(id)]])),
		players: Array.from({ length: PLAYERS }, (_, no) => ({
			no, hp: START_HP, gold: 5, level: 2, xp: 0, streak: 0, pieces: [], shop: [], locked: false, place: null, foe: -1,
			favourite: no ? favourite(RIVALS[no - 1].school) : '', debt: 0, paid: 0, pantry: 0, feast: false, chief: null, festive: 0, freeRolls: 0, podium: { c: 2, r: 2 }
		}))
	};
	openRound(game);
	return game;
}

/** Mở cửa hàng, cho máy mua sắm và xếp cặp; sau đó tới lượt người chơi chuẩn bị. */
function openRound(game: Game): void {
	for (const player of living(game)) {
		if (player.locked) player.locked = false;
		else rollShop(game, player);
		if (player.no > 0) playBot(game, player);
	}
	pairUp(game);
}
function pairUp(game: Game): void {
	const alive = living(game);
	let best: Pairing[] = [];
	let fewest = Infinity;
	// Xáo vài lần, lấy cách xếp ít gặp lại đối thủ vừa rồi nhất
	for (let t = 0; t < 12 && fewest > 0; t++) {
		const order = alive.map((it) => ({ it, key: nextRandom(game) })).sort((a, b) => a.key - b.key).map(({ it }) => it.no);
		const pairs: Pairing[] = [];
		for (let i = 0; i < order.length; i += 2) {
			// Người chơi luôn là chủ nhà của trận mình
			if (i + 1 < order.length) pairs.push(order[i + 1] === 0 ? { home: 0, away: order[i], ghost: false } : { home: order[i], away: order[i + 1], ghost: false });
			else pairs.push({ home: order[i], away: pickOne(game, order.slice(0, i)), ghost: true });
		}
		const repeats = pairs.filter(({ home, away }) => game.players[home].foe === away || game.players[away].foe === home).length;
		if (repeats < fewest) [best, fewest] = [pairs, repeats];
	}
	game.pairings = best;
}

export function battleOf(game: Game, pairing: Pairing, facts: Facts): Battle {
	const seed = (game.seed ^ (pairing.home * 7919 + pairing.away * 104729 + game.round * 1299709)) | 0;
	return new Battle(teamOf(game, game.players[pairing.home]), teamOf(game, game.players[pairing.away]), facts, seed, dishOf(game));
}
export const myPairing = (game: Game) => game.pairings.find((it) => it.home === 0) ?? null;

const stageDamage = (round: number) => (round <= 2 ? 0 : round <= 5 ? 2 : round <= 9 ? 5 : round <= 13 ? 8 : round <= 17 ? 11 : 15);

/** Những gì các Trường - Khoa tích lũy và trao sau một trận. */
function reap(game: Game, player: Player, won: boolean, { kills }: Battle['sides'][number]): Gift[] {
	const gifts: Gift[] = [];
	if (activeTier(player, 'daily')) {
		for (const piece of onBoard(player)) if (ENTRY.get(piece.id)!.groups.includes('daily')) piece.hearts = Math.min(MAX_HEARTS, piece.hearts + 1);
	}
	player.feast = false;
	if (activeTier(player, 'Shanhaijing')) {
		player.pantry += won ? 2 : 4;
		if (player.pantry >= FEAST_AT) {
			player.pantry -= FEAST_AT;
			player.feast = true;
			gifts.push({ group: 'Shanhaijing', feast: true });
		}
	}
	// Tính mốc trước khi phát quà, vì quân được tặng có thể làm đổi hàng chờ
	const luck = activeTier(player, 'festive');
	if (activeTier(player, 'Abydos') && player.paid < DEBTS.length) {
		player.debt += kills + (won ? 0 : 3);
		while (player.paid < DEBTS.length && player.debt >= DEBTS[player.paid]) {
			const stage = player.paid++;
			const gold = [10, 0, 15][stage];
			const extra = stage ? present(game, player, stage === 1 ? 4 : 5, stage === 2 ? 'Abydos' : undefined) : {};
			player.gold += gold;
			gifts.push({ group: 'Abydos', unit: extra.unit, gold: gold + (extra.gold ?? 0) || undefined });
		}
	}
	if (luck && ++player.festive >= FESTIVE_EVERY) {
		player.festive = 0;
		// Vừa trúng Đại hung thì quẻ này chắc chắn từ trung cát trở lên
		const odds = FORTUNES[luck - 1].map((it, i) => (player.unlucky && i < 2 ? 0 : it));
		let roll = nextRandom(game) * odds.reduce<number>((sum, it) => sum + it, 0);
		const fortune = odds.findIndex((it) => (roll -= it) < 0);
		player.unlucky = fortune === 0;
		if (fortune === 0) gifts.push({ group: 'festive', luck: 0 });
		else if (fortune === 1) {
			player.freeRolls += 3;
			gifts.push({ group: 'festive', luck: 1, rolls: 3 });
		} else if (fortune === 2) {
			player.gold += 8;
			gifts.push({ group: 'festive', luck: 2, gold: 8 });
		} else gifts.push({ group: 'festive', luck: 3, ...present(game, player, player.level >= 8 ? 5 : 4) });
	}
	return gifts;
}

export interface Outcome {
	readonly player: number;
	readonly foe: number;
	readonly won: boolean;
	readonly draw: boolean;
	readonly lost: number;
	readonly income: { readonly base: number; readonly interest: number; readonly streak: number; readonly win: number };
	readonly gifts: readonly Gift[];
}

/** Tính thắng thua cho mọi cặp, trừ máu, phát vàng rồi mở vòng kế. */
export function settle(game: Game, battles: readonly { readonly pairing: Pairing; readonly battle: Battle }[]): Outcome[] {
	const outcomes: Outcome[] = [];
	const conclude = (no: number, foe: number, battle: Battle, side: 0 | 1) => {
		const player = game.players[no];
		const won = battle.winner === side;
		const left = battle.alive(side === 0 ? 1 : 0).filter((it) => !isGhost(it));
		const lost = won ? 0 : stageDamage(game.round) + left.reduce((sum, it) => sum + it.star, 0);
		player.hp -= lost;
		player.foe = foe;
		if (won) player.streak = player.streak > 0 ? player.streak + 1 : 1;
		else player.streak = player.streak < 0 ? player.streak - 1 : -1;
		const income = { base: Math.min(5, 2 + game.round), interest: interest(player.gold), streak: streakGold(player.streak), win: won ? 1 : 0 };
		player.gold += income.base + income.interest + income.streak + income.win;
		outcomes.push({ player: no, foe, won, draw: battle.winner === null, lost, income, gifts: reap(game, player, won, battle.sides[side]) });
		addXp(player, 2);
	};
	for (const { pairing, battle } of battles) {
		conclude(pairing.home, pairing.away, battle, 0);
		if (!pairing.ghost) conclude(pairing.away, pairing.home, battle, 1);
	}

	// Cùng gục một vòng thì ai còn nhiều máu hơn (ít âm hơn) xếp trên
	const alive = living(game);
	const fallen = alive.filter((it) => it.hp <= 0).sort((a, b) => a.hp - b.hp || b.no - a.no);
	if (fallen.length === alive.length) fallen.pop()!.hp = 1;
	let place = alive.length;
	for (const player of fallen) {
		player.place = place--;
		player.hp = 0;
		for (const piece of player.pieces) game.pool[piece.id] += copiesIn(piece.star);
		for (const id of player.shop) if (id !== null) game.pool[id]++;
		player.pieces = player.no === 0 ? player.pieces : [];
		player.shop = [];
	}
	const left = living(game);
	if (left.length === 1) left[0].place = 1;
	game.over = game.players[0].place !== null;
	if (!game.over) {
		game.round++;
		openRound(game);
	}
	return outcomes;
}
