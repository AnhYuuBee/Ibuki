import { GROUPS } from './groups';
import { isSpecial, nextRandom, ROSTER, SPECIALS, TOP_STEP, WING_LEVELS, type Cost, type Entry } from './rules';

/** Mỗi ván mở bấy nhiêu trường: 3 trong 4 trường có mốc 10, và 7 trong 8 trường còn lại. */
const OPEN_BIG = 3;
const OPEN_SMALL = 7;
/** Đồ bơi có 50 em ở 8 trường nên ván nào cũng mở; ba khoa trang phục còn lại thay phiên nhau. */
const EVERGREEN = 'swimsuit';
const OPEN_OUTFITS = 3;
/**
 * Số học sinh của một trường. Mốc càng cao càng khít: trường mốc 9–10 phải gom đủ mặt cả Striker lẫn hai Special
 * mới tới mốc cuối, trường mốc thấp thì dư một em. Trường nhỏ có lúc nhường một chỗ Striker cho Special thứ hai.
 */
const seatsOf = (school: string, lend: boolean): readonly [strikers: number, specials: number] => {
	const top = TOP_STEP.get(school)!;
	return top >= 9 || lend ? [top - (top >= 9 ? 2 : 1), 2] : [top, 1];
};
/** Phần trăm cơ hội một trường nhỏ nhường chỗ như thế. */
const LEND = 30;
/** Trường có từ bấy nhiêu Striker thì phải có ít nhất một em đứng được hàng trước. */
const FULL_RANGE = 5;
/** Trường có mốc cao nhất từ bấy nhiêu trở lên thì giá nào từ 1 tới 5 cũng phải có Striker. Trường nhỏ hơn không đủ người, chỉ cần có em rẻ và em đắt. */
const ALL_COSTS = 6;
/** Trong một trường, một giá có nhiều nhất bấy nhiêu Striker. */
const MOST_OF_COST: Readonly<Record<Cost, number>> = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 2 };
/** Trong một trường không dồn quá đông vào cùng một khoa. Khoa trang phục được rộng hơn, vì có khoa gần như chỉ một trường có. */
const JOBS: ReadonlySet<string> = new Set(GROUPS.filter((it) => it.kind === 'job').map((it) => it.key));
const MOST_OF_JOB = 3;
const MOST_OF_OUTFIT = 4;
/** Cả ván: ít nhất và nhiều nhất mấy em mỗi giá, để cửa hàng ra quân đúng nhịp của bảng tỉ lệ. */
const STRIKERS: readonly (readonly [number, number])[] = [[12, 15], [11, 14], [11, 14], [10, 13], [8, 10]];
const WINGS: readonly (readonly [number, number])[] = [[3, 5], [3, 5], [2, 4], [2, 4], [1, 2]];
/** Số Striker của một khoa: đủ cho mốc cao nhất, dư nhiều nhất ba em. Khoa trang phục ít người nên có thể phải nhờ một Special. */
const crew = (key: string): readonly [number, number] => {
	const top = TOP_STEP.get(key)!;
	if (!JOBS.has(key)) return [top - 1, top + 2];
	return top >= 6 ? [top + 1, top + 3] : [top, top + 2];
};
/** Một khoa có nhiều nhất chừng này Special. */
const MOST_WINGS = 6;
/** Mỗi lần một em đã có mặt ở những ván gần đây thì bị trừ bấy nhiêu, để các em khác được tới lượt. */
const REST = 0.3;
const TRIES = 6000;
/** Có bộ khoa trang phục không xếp nổi vì các em ở chung một trường; khi đó rút bộ khác, tối đa bấy nhiêu lần. */
const ROUNDS = 8;
const GOOD_ENOUGH = 1.5;

export interface Draft {
	/** Các Trường - Khoa mở trong ván. */
	readonly open: string[];
	/** Học sinh có trong cửa hàng của ván: Striker trước, Special sau. */
	readonly roster: number[];
}

/**
 * Rút Trường - Khoa và học sinh cho một ván. Số chỗ của mỗi trường cố định, còn ai ngồi vào và giá bao nhiêu thì ngẫu nhiên.
 * Rút bừa trước, rồi đổi dần từng em trong cùng trường cho tới khi các giá và các khoa đều vừa phải.
 * `recent` là học sinh của những ván gần đây, em nào có tên càng nhiều lần thì càng dễ được nghỉ nếu có người thay.
 *
 * Em nào cũng phải có cơ hội vào ván. Muốn vậy, nếu một trường cần giá nào mà chỉ có một người giữ giá đó thì người ấy
 * không được có bản khác, vì hai bản của cùng một người không vào chung một ván. Đổi giá trong students.json thì nhớ kiểm lại.
 */
export function draft(state: { seed: number }, recent: readonly number[] = []): Draft {
	const random = (n: number) => Math.floor(nextRandom(state) * n);
	const shuffle = <T>(list: readonly T[]): T[] => {
		const out = [...list];
		for (let i = out.length - 1; i > 0; i--) {
			const j = random(i + 1);
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	};
	const keys = (of: string) => GROUPS.filter((it) => it.kind === of).map((it) => it.key);
	const jobs = keys('job');
	const big = keys('school').filter((key) => TOP_STEP.get(key)! >= 10);
	const schools = [...shuffle(big).slice(0, OPEN_BIG), ...shuffle(keys('school').filter((key) => !big.includes(key))).slice(0, OPEN_SMALL)];
	const seats = new Map(schools.map((key) => [key, seatsOf(key, TOP_STEP.get(key)! >= 4 && random(100) < LEND)]));
	const people = (key: string) => new Set(ROSTER.filter((it) => seats.has(it.school) && it.groups.includes(key)).map((it) => it.person)).size;
	// Khoa trang phục chỉ mở khi các trường đã mở còn đủ người
	const ready = keys('outfit').filter((key) => key !== EVERGREEN && people(key) >= TOP_STEP.get(key)!);

	const seen = new Map<number, number>();
	for (const id of recent) seen.set(id, (seen.get(id) ?? 0) + 1);

	let outfits: readonly string[] = [];
	let team: readonly Entry[] = [];
	let least = Infinity;
	for (let round = 0; round < ROUNDS && least > GOOD_ENOUGH; round++) {
		const choice = [EVERGREEN, ...shuffle(ready).slice(0, OPEN_OUTFITS)];
		const found = seatAll(seats, [...jobs, ...choice], seen, random, shuffle);
		if (found.strain < least) [outfits, team, least] = [choice, found.team, found.strain];
	}
	const open = new Set([...schools, ...jobs, ...outfits]);
	const shelf = (it: Entry) => it.cost + (isSpecial(it.id) ? 5 : 0);
	const roster = [...team].sort((a, b) => shelf(a) - shelf(b) || a.id - b.id).map((it) => it.id);
	return { open: GROUPS.map((it) => it.key).filter((key) => open.has(key)), roster };
}

type Seats = ReadonlyMap<string, readonly [strikers: number, specials: number]>;
const zero = () => [0, 0, 0, 0, 0];
/** Trường này trải được bao nhiêu mức giá; đổi người không bao giờ được làm con số này nhỏ đi. */
const spread = (school: string, costs: readonly number[]) =>
	TOP_STEP.get(school)! >= ALL_COSTS ? costs.filter(Boolean).length : Number(costs[0] + costs[1] > 0) + Number(costs[3] + costs[4] > 0);
const outside = ([least, most]: readonly [number, number], n: number) => Math.max(0, least - n, n - most);

/** Xếp người vào chỗ khi đã biết các trường và khoa mở trong ván; `strain` là độ lệch so với các mức vừa phải ở trên. */
function seatAll(seats: Seats, khoa: readonly string[], seen: ReadonlyMap<number, number>, random: (n: number) => number, shuffle: <T>(list: readonly T[]) => T[]): { team: Entry[]; strain: number } {
	/** Striker và Special của từng trường có thể vào ván. */
	const benches = new Map([...seats.keys()].map((key) => [key, [ROSTER, SPECIALS].map((list) => list.filter((it) => it.school === key && it.groups.every((of) => of === key || khoa.includes(of))))]));

	/** Cả trường ngồi vào chỗ: thử nhiều lần, lấy lần đủ người nhất rồi tới đủ giá nhất. */
	const seat = (school: string): Entry[] => {
		let best: Entry[] = [];
		let most = -1;
		for (let t = 0; t < 40; t++) {
			const team: Entry[] = [];
			seats.get(school)!.forEach((many, squad) => {
				const list = shuffle(benches.get(school)![squad]);
				const costs = zero();
				const until = team.length + many;
				const add = (it: Entry) => {
					if (team.length >= until || costs[it.cost - 1] >= MOST_OF_COST[it.cost] || team.some((o) => o.person === it.person)) return;
					team.push(it);
					costs[it.cost - 1]++;
				};
				// Trường đông thì mỗi giá một em trước, còn chỗ thì ai ngồi cũng được
				if (TOP_STEP.get(school)! >= ALL_COSTS) for (const cost of shuffle([1, 2, 3, 4, 5])) list.filter((it) => it.cost === cost).slice(0, 1).forEach(add);
				list.forEach(add);
			});
			const costs = zero();
			for (const it of team) if (!isSpecial(it.id)) costs[it.cost - 1]++;
			const score = team.length * 10 + spread(school, costs);
			if (score > most) [best, most] = [team, score];
		}
		return best;
	};
	const team = [...seats.keys()].flatMap(seat);

	const strikers = zero();
	const wings = zero();
	const brave = ({ line }: Entry) => line === 'front';
	const halls = new Map([...seats].map(([key, [size]]) => [key, { needFront: size >= FULL_RANGE && benches.get(key)![0].some(brave), costs: zero(), front: 0, khoa: new Map<string, number>() }]));
	const crews = new Map(khoa.map((key) => [key, { top: TOP_STEP.get(key)!, range: crew(key), costs: zero(), all: 0, wings: 0 }]));
	/** Tổng số lần các em đang ngồi đây đã có mặt ở những ván vừa chơi. */
	let again = 0;
	const count = (it: Entry, by: 1 | -1) => {
		const wing = isSpecial(it.id);
		const hall = halls.get(it.school)!;
		(wing ? wings : strikers)[it.cost - 1] += by;
		again += by * (seen.get(it.id) ?? 0);
		if (!wing) {
			hall.costs[it.cost - 1] += by;
			if (brave(it)) hall.front += by;
		}
		for (const key of it.groups.slice(1)) {
			const group = crews.get(key)!;
			if (wing) group.wings += by;
			else {
				group.all += by;
				group.costs[it.cost - 1] += by;
				hall.khoa.set(key, (hall.khoa.get(key) ?? 0) + by);
			}
		}
	};
	const strainOf = () => {
		let sum = 0;
		strikers.forEach((n, i) => (sum += outside(STRIKERS[i], n) * 2));
		wings.forEach((n, i) => (sum += outside(WINGS[i], n) * 1.5));
		for (const { needFront, front, khoa } of halls.values()) {
			for (const [key, n] of khoa) sum += Math.max(0, n - (JOBS.has(key) ? MOST_OF_JOB : MOST_OF_OUTFIT));
			if (needFront && !front) sum += 1.5;
		}
		for (const { top, range, costs, all, wings } of crews.values()) {
			// Khoa nào cũng có em rẻ để khởi đầu và em đắt để về cuối
			sum += outside(range, all) * 1.5 + Math.max(0, top - all - Math.min(WING_LEVELS.length, wings)) + Math.max(0, wings - MOST_WINGS) * 0.6 + (costs[0] + costs[1] ? 0 : 0.8) + (costs[3] + costs[4] ? 0 : 0.8);
		}
		return sum;
	};
	for (const it of team) count(it, 1);

	// Lệch chút ít thì coi như đạt: nhờ vậy em nào cũng có cơ hội, không chỉ những em vừa khít nhất
	const cost = (strain: number) => Math.max(GOOD_ENOUGH, strain) + again * REST;
	let strain = strainOf();
	let now = cost(strain);
	let best = { team: [...team], strain };
	let least = now;
	for (let t = 0; t < TRIES; t++) {
		const at = random(team.length);
		const out = team[at];
		const bench = benches.get(out.school)![Number(isSpecial(out.id))];
		const add = bench[random(bench.length)];
		if (team.some((it) => it.id === add.id || (it !== out && it.person === add.person))) continue;
		if (!isSpecial(out.id) && add.cost !== out.cost) {
			// Đổi sang giá khác thì không được làm mất một giá, cũng không dồn quá đông vào một giá
			const { costs } = halls.get(out.school)!;
			const after = costs.map((n, i) => n + Number(i === add.cost - 1) - Number(i === out.cost - 1));
			if (after[add.cost - 1] > MOST_OF_COST[add.cost] || spread(out.school, after) < spread(out.school, costs)) continue;
		}
		count(out, -1);
		count(add, 1);
		strain = strainOf();
		const next = cost(strain);
		const heat = 1.1 * (1 - t / TRIES) + 0.02;
		if (next > now && random(1e6) / 1e6 >= Math.exp((now - next) / heat)) {
			count(add, -1);
			count(out, 1);
			continue;
		}
		team[at] = add;
		now = next;
		if (now <= least) {
			least = now;
			best = { team: [...team], strain };
		}
	}
	return best;
}
