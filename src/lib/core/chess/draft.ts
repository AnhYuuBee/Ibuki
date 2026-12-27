import { GROUPS } from './groups';
import { nextRandom, ROSTER, TOP_STEP, type Entry } from './rules';

const OPEN_SCHOOLS = 8;
const OPEN_OUTFITS = 4;
/** Số quân mỗi giá trong một ván. */
const QUOTA = [13, 13, 13, 12, 8] as const;
const TRIES = 9000;

export interface Draft {
	/** Các Trường - Khoa mở trong ván. */
	readonly open: string[];
	/** Học sinh có trong cửa hàng của ván. */
	readonly roster: number[];
}

/**
 * Rút Trường - Khoa và học sinh cho một ván. Rút bừa trước, rồi đổi dần từng em cùng giá cho tới khi nhóm nào mở ra
 * cũng đủ người để lên mốc cao nhất, có quân rẻ để khởi đầu và quân đắt để về cuối.
 */
export function draft(state: { seed: number }): Draft {
	const random = (n: number) => Math.floor(nextRandom(state) * n);
	const shuffle = <T>(list: readonly T[]): T[] => {
		const out = [...list];
		for (let i = out.length - 1; i > 0; i--) {
			const j = random(i + 1);
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	};
	const kind = (of: string) => GROUPS.filter((it) => it.kind === of);

	const schools = shuffle(kind('school')).slice(0, OPEN_SCHOOLS).map((it) => it.key);
	const local = ROSTER.filter((it) => schools.includes(it.school));
	// Khoa trang phục chỉ mở khi các trường đã mở còn đủ người
	const outfits = shuffle(
		kind('outfit').filter((g) => new Set(local.filter((it) => it.groups.includes(g.key)).map((it) => it.person)).size >= TOP_STEP.get(g.key)!)
	).slice(0, OPEN_OUTFITS).map((it) => it.key);
	const open = new Set([...schools, ...kind('job').map((it) => it.key), ...outfits]);
	const pool = shuffle(local.filter((it) => it.groups.every((key) => open.has(key))));

	const quota: number[] = [...QUOTA];
	const team: Entry[] = [];
	for (const it of pool) {
		if (quota[it.cost - 1] <= 0 || team.some((o) => o.person === it.person)) continue;
		quota[it.cost - 1]--;
		team.push(it);
	}

	const tally = new Map(GROUPS.filter((it) => open.has(it.key)).map((it) => [it.key, { top: TOP_STEP.get(it.key)!, outfit: it.kind === 'outfit', all: 0, cheap: 0, lead: 0 }]));
	const count = (it: Entry, by: 1 | -1) => {
		for (const key of it.groups) {
			const group = tally.get(key)!;
			group.all += by;
			if (it.cost <= 2) group.cheap += by;
			if (it.cost >= 4) group.lead += by;
		}
	};
	const penalty = () => {
		let sum = 0;
		for (const { top, outfit, all, cheap, lead } of tally.values()) {
			sum += Math.max(0, top - all) * 3 + (all < top + (outfit ? 0 : 1) ? 0.3 : 0) + (cheap ? 0 : 1) + (lead ? 0 : 1);
		}
		return sum;
	};
	for (const it of team) count(it, 1);

	let now = penalty();
	let least = now;
	let best = [...team];
	for (let t = 0; t < TRIES && least > 0; t++) {
		const add = pool[random(pool.length)];
		if (team.includes(add)) continue;
		const twin = team.findIndex((it) => it.person === add.person);
		const swaps: [number, Entry][] = [];
		if (twin >= 0 && team[twin].cost === add.cost) swaps.push([twin, add]);
		else {
			const seats = team.flatMap((it, i) => (it.cost === add.cost ? [i] : []));
			if (!seats.length) continue;
			swaps.push([seats[random(seats.length)], add]);
			if (twin >= 0) {
				// Bản kia của em này phải nhường chỗ cho người khác cùng giá với nó
				const others = pool.filter((it) => it.cost === team[twin].cost && it.person !== add.person && !team.some((o) => o.person === it.person));
				if (!others.length) continue;
				swaps.push([twin, others[random(others.length)]]);
			}
		}
		const before = swaps.map(([i]) => team[i]);
		const put = (list: readonly Entry[]) => swaps.forEach(([i], k) => {
			count(team[i], -1);
			team[i] = list[k];
			count(team[i], 1);
		});
		put(swaps.map(([, it]) => it));
		const next = penalty();
		const heat = 1.2 * (1 - t / TRIES) + 0.02;
		if (next > now && nextRandom(state) >= Math.exp((now - next) / heat)) {
			put(before);
			continue;
		}
		now = next;
		if (now < least) {
			least = now;
			best = [...team];
		}
	}
	return { open: GROUPS.map((it) => it.key).filter((key) => open.has(key)), roster: best.sort((a, b) => a.cost - b.cost || a.id - b.id).map((it) => it.id) };
}
