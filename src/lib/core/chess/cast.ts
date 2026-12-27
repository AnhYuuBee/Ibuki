import type { BulletType } from '../types';
import type { Battle, Shape } from './battle';
import {
	boonTime, BULLET_GAIN, BULLET_OTHER, brewing, BURST, COST_MANA, dotTotal, GANG, GROWN, holding, lasting, LAUNCH, LOOK, regenTotal, SERIES_GAP, swell, SWELL, TACTICAL, TACTICAL_MEND, VOLLEY,
	CARE_BASE, WARD_BASE, type Fx, type Hit, type Op, type Reach, type Stats
} from './ex';
import { addBoons, cleanse, isGhost, reachOf, shieldOf, sumOf, type Fighter } from './fighter';
import { around, cell, distance, place, type Spot } from './grid';

/** Chạy chiêu EX của từng em theo các phần ghi trong ex.json. */
interface Run {
	readonly b: Battle;
	readonly it: Fighter;
	/** 1 là chiêu thật, ít hơn là bản tung lại yếu hơn của Millennium. */
	readonly share: number;
	/** Hệ số sát thương của cả chiêu. */
	readonly times: number;
	/** Đồng đội vừa được chọn ở phần trước. */
	ace: Fighter | null;
	/** Lần này chỉ là chuẩn bị (thách đấu, mặc giáp, nạp pin), chưa đánh ai. */
	prep: boolean;
}
/** Trải phẳng mọi phần của chiêu, kể cả phần nằm trong phần khác. */
const flatten = (ops: readonly Op[]): readonly Op[] => ops.flatMap((op) => ('do' in op && op.do ? [op, ...flatten(op.do as readonly Op[])] : op.op === 'swap' ? [op, op.a, op.b] : op.op === 'random' ? [op, op.of[0]] : [op]));

/** Cost của lần tung EX kế tiếp. */
export function costOf(it: Fighter): number {
	const { ex } = it.entry;
	if (it.encore > 0) return 0;
	if (it.form && ex.form) return ex.form[0];
	const [first] = ex.ops;
	if (first.op === 'duel') return it.duel ? ex.next! : ex.cost;
	if (first.op === 'suit') return it.stage ? ex.next! : ex.cost;
	if (first.op === 'steps') return it.stage ? first.costs[it.stage - 1] : ex.cost;
	if (ex.third && it.uses % (ex.third[2] ?? 3) === (ex.third[2] ?? 3) - 1) return ex.third[0];
	return ex.cost;
}
/** Lần tung tới mới chỉ là chuẩn bị (thách đấu, mặc giáp, vào thế bắn, nạp pin) hoặc tập thêm một lượt, nên làm rất nhanh. */
export function brief(it: Fighter): boolean {
	const { op } = it.entry.ex.ops[0];
	return it.encore > 0 || (op === 'duel' && !it.duel) || ((op === 'suit' || op === 'steps') && !it.stage) || (op === 'battery' && it.tokens < 1);
}
/** Lần tung tới diễn bằng động tác thứ mấy: đa số em chỉ có một, vài em có động tác riêng cho phần chuẩn bị hoặc cho lần đặc biệt. */
export function actOf(it: Fighter): number {
	const { ex } = it.entry;
	if (it.form && ex.form) return 0;
	const { op } = ex.ops[0];
	if (it.encore > 0) return 1;
	if (op === 'duel') return Number(!!it.duel);
	if (op === 'steps') return Number(it.stage > 0);
	if (op === 'battery') return Number(it.tokens < 1);
	if (op === 'swap') return it.uses % 2;
	const round = ex.third?.[2] ?? 3;
	return Number(!!ex.third && it.uses % round === round - 1);
}
/** Tính lại thanh năng lượng sau khi Cost đổi. */
export function refit(it: Fighter): void {
	it.maxMana = Math.max(1, (costOf(it) + (it.entry.ex.over?.[0] ?? 0)) * COST_MANA);
	it.mana = Math.min(it.mana, it.maxMana);
}
const CARING: ReadonlySet<Op['op']> = new Set(['heal', 'regen', 'clean', 'feed', 'every']);

/** Đủ năng lượng và đáng tung chưa. */
export function ready(b: Battle, it: Fighter): boolean {
	const { ex } = it.entry;
	const now = b.time;
	if (isGhost(it) || it.wall || it.tactical || it.confusedUntil > now) return false;
	if (ex.shift === 'grow' && it.form) return now - it.formAt >= GROWN;
	const need = costOf(it) * COST_MANA;
	if (it.mana < need) return false;
	const { ops } = ex;
	if (ex.over && it.mana < it.maxMana) {
		// Dồn thêm Cost, trừ khi bấy nhiêu đã đủ hạ mục tiêu
		const hit = ops[0] as Hit;
		return !!it.target && (it.exAtk * (hit.main ?? hit.pct)) / 130 > it.target.hp;
	}
	// Máy của Kei còn đứng thì chưa đặt máy mới
	if (ops[0].op === 'device' && b.zones.some((zone) => zone.from === it)) return false;
	if (!it.encore && !it.form && ops.every((op) => CARING.has(op.op))) {
		// Chưa ai cần hồi máu thì giữ chiêu lại
		const [first] = ops;
		if ('over' in first && first.over) return true;
		const self = 'to' in first && first.to === 'self';
		return b.mates(it).some((o) => (self ? o === it : true) && o.hp < o.maxHp * (self ? 0.7 : 0.82));
	}
	return true;
}

/** Sức của cả chiêu, dùng để chọn ai đáng được tiếp sức cho EX. */
const punches = new Map<number, number>();
function punch(it: Fighter): number {
	let sum = punches.get(it.id);
	if (sum === undefined) {
		sum = 0;
		for (const op of flatten(it.entry.ex.ops)) {
			if (op.op === 'hit') sum += (op.main ?? op.pct) * (op.shots ?? 1) * (op.area && !op.main ? 1.8 : 1);
			else if (op.op === 'hop' || op.op === 'salvo' || op.op === 'rain') sum += op.pct * 3;
			else if (op.op === 'series') sum += op.steps.reduce((s, h) => s + h.pct, 0) * 1.6;
			else if (op.op === 'duel') sum += op.pct * 1.7;
			else if (op.op === 'battery') sum += op.main.pct * 2;
			for (const fx of 'fx' in op ? (op.fx ?? []) : []) if ('dot' in fx) sum += dotTotal(fx);
		}
		punches.set(it.id, sum);
	}
	return sum * it.exAtk;
}

/* ---------- Chọn ai ---------- */

const ratio = (it: Fighter) => it.hp / it.maxHp;
function mostHurt(list: readonly Fighter[]): Fighter | undefined {
	return list.reduce<Fighter | undefined>((best, it) => (!best || ratio(it) < ratio(best) ? it : best), undefined);
}
function bestAlly({ b, it }: Run, stats: Stats): Fighter {
	const now = b.time;
	const keys = Object.keys(stats) as (keyof Stats)[];
	const worth = (o: Fighter) => {
		const bullet = keys.some((key) => key === o.facts.bulletType) ? 1.6 : 1;
		const base = 'ex' in stats ? punch(o) / 20 : o.atk * o.rate * (1 + o.might);
		// Em nào đang có rồi thì nhường em khác
		return base * bullet * (keys.some((key) => o.boons.some((boon) => boon.stat === key && boon.until > now + 1 && boon.by !== o.uid)) ? 0.4 : 1);
	};
	const list = b.mates(it).filter((o) => o !== it);
	return list.length ? list.reduce((best, o) => (worth(o) > worth(best) ? o : best)) : it;
}
function pick(run: Run, reach: Reach, stats: Stats | null = null): Fighter[] {
	const { b, it } = run;
	const mates = b.mates(it);
	const rest = mates.filter((o) => o !== it);
	const inside = (o: Fighter) => !reach.r || distance(o.spot, it.spot) <= reach.r;
	switch (reach.to) {
		case 'self': return [it];
		case 'ace': return [run.ace ?? it];
		case 'ally': return [(run.ace = stats ? bestAlly(run, stats) : (mostHurt(rest) ?? it))];
		case 'others': return rest.filter(inside);
		case 'allies': return mates.filter(inside);
		case 'near':
		case 'rear': {
			const far = (o: Fighter) => (it.side === 0 ? -o.spot.r : o.spot.r);
			const list = rest.sort((x, y) => (reach.to === 'near' ? distance(x.spot, it.spot) - distance(y.spot, it.spot) : far(x) - far(y))).slice(0, reach.count);
			return reach.self ? [it, ...list] : list;
		}
	}
}

/** Những địch nằm trong vùng của một đòn khi nhắm vào `at`. */
export function caught(it: Fighter, at: Spot, hit: Hit, foes: readonly Fighter[]): Fighter[] {
	const { area, r = 1, w = 0.5, deg = 60 } = hit;
	if (area === 'circle') return foes.filter((foe) => distance(at, foe.spot) <= r);
	if (area === 'around') return foes.filter((foe) => distance(it.spot, foe.spot) <= r);
	const [a, t] = [place(it.spot), place(at)];
	const length = Math.hypot(t.x - a.x, t.z - a.z) || 1;
	const [ux, uz] = [(t.x - a.x) / length, (t.z - a.z) / length];
	const half = (deg * Math.PI) / 360;
	return foes
		.map((foe) => {
			const p = place(foe.spot);
			const [x, z] = area === 'behind' ? [p.x - t.x, p.z - t.z] : [p.x - a.x, p.z - a.z];
			return { foe, along: x * ux + z * uz, off: Math.abs(x * uz - z * ux), far: Math.hypot(x, z), dx: Math.abs(p.x - t.x), dz: Math.abs(p.z - t.z) };
		})
		.filter(({ foe, along, off, far, dx, dz }) => {
			if (foe.spot === at || (foe.spot.c === at.c && foe.spot.r === at.r)) return true;
			switch (area) {
				// Thân người rộng chừng 0,35 ô nên mép quạt cũng rộng thêm chừng đó
				case 'fan': return along > 0 && far <= r + 0.35 && off <= Math.tan(Math.min(half, 1.4)) * along + 0.35;
				case 'behind': return along > 0 && far <= r + 0.2 && off <= Math.tan(half) * along + 0.35;
				case 'arc': return along > 0 && Math.abs(far - length) <= 1.05 && off <= Math.tan(Math.min(half, 1.3)) * along + 0.2;
				case 'line': return along > 0 && along <= r + 0.2 && off <= w + 0.1;
				case 'band': return Math.abs(along - length) <= w && off <= r;
				case 'cross': return (dx <= 0.6 && dz <= r) || (dz <= 0.5 && dx <= r);
				default: return false;
			}
		})
		.sort((x, y) => x.along - y.along)
		.map(({ foe }) => foe);
}
/** Ngắm sao cho trúng nhiều địch nhất, bằng nhau thì giữ mục tiêu đang bắn. */
function aim({ b, it }: Run, hit: Hit): Fighter {
	const foes = b.foes(it);
	const near = foes.filter((foe) => distance(foe.spot, it.spot) <= reachOf(it, b.time));
	const list = near.length ? near : [it.target!];
	const best = (score: (foe: Fighter) => number) => list.reduce((top, foe) => (score(foe) > score(top) ? foe : top), list.includes(it.target!) ? it.target! : list[0]);
	if (it.duel && it.duel.hp > 0) return it.duel;
	if (hit.hp || hit.fx?.some((fx) => 'bomb' in fx)) return best((foe) => foe.hp);
	if (!hit.area || hit.area === 'around' || hit.main) return it.target!;
	return best((foe) => Math.min(hit.max ?? 99, caught(it, foe.spot, hit, foes).length));
}

/* ---------- Gây hiệu ứng lên địch ---------- */

function afflict({ b, it, share, times }: Run, foe: Fighter, list: readonly Fx[] | undefined, dealt: number, cells = 0): void {
	const now = b.time;
	for (const fx of list ?? []) {
		if (foe.hp <= 0) return;
		if ('stats' in fx) addBoons(foe, swell(fx.light && foe.facts.armorType === 'LightArmor' ? { def: -fx.light } : fx.stats, it.star), lasting(fx.s) * share, it, now);
		else if ('cc' in fx) {
			const seconds = (holding(fx.s) + cells * (fx.cell ?? 0) * 0.33) * share;
			if (fx.cc === 'stun') b.stun(foe, seconds);
			else if (fx.cc === 'fear') {
				if (b.stun(foe, seconds)) foe.fearUntil = now + seconds;
			} else if (foe.roused) continue;
			else if (fx.cc === 'confuse') foe.confusedUntil = Math.max(foe.confusedUntil, now + seconds);
			else {
				foe.taunt = { by: it, until: now + seconds };
				foe.target = it;
			}
		} else if ('dot' in fx) {
			const seconds = lasting(fx.s) * share;
			const amp = 1 + sumOf(foe, 'dot', now) / 100;
			const each = (b.measure(it, foe, (it.exAtk * dotTotal(fx) * times) / 100, true, 0) * amp) / seconds;
			foe.drips = [...foe.drips.filter((o) => !(o.from === it && o.kind === fx.dot)), { from: it, kind: fx.dot, each, until: now + seconds }];
		} else if ('push' in fx) for (let i = 0; i < fx.push; i++) b.push(foe, it.side === 0 ? -1 : 1);
		else if ('pull' in fx) {
			if (distance(foe.spot, it.spot) > 1) b.push(foe, it.side === 0 ? 1 : -1);
		} else if ('focus' in fx) foe.calledUntil = Math.max(foe.calledUntil, now + lasting(fx.focus) * share);
		else if ('brand' in fx) foe.brands = [...foe.brands.filter((o) => o.from !== it), { from: it, extra: (it.exAtk * fx.brand * VOLLEY * times) / 100, until: now + brewing(fx.s) * share }];
		else if (share === 1) {
			const vali = fx.bomb === 'vali';
			b.plant(foe, {
				from: it, mate: vali ? companion(b, it) : null, kind: fx.bomb, rate: vali ? fx.rate! / 100 : 1,
				cap: vali ? (dealt * fx.cap) / 100 : (it.exAtk * fx.cap * times) / 100, since: now, until: now + brewing(fx.s), stored: 0
			});
		}
	}
}
/** Bạn đồng hành của Iroha: đồng đội bắn mạnh nhất. */
export function companion(b: Battle, it: Fighter): Fighter | null {
	const list = b.mates(it).filter((o) => o !== it);
	return list.length ? list.reduce((best, o) => (o.atk * o.rate > best.atk * best.rate ? o : best)) : null;
}
function strike(run: Run, foe: Fighter, pct: number, { ignore = 0, crit, cdmg = 0, fx, cells }: { ignore?: number; crit?: 'sure' | 'no'; cdmg?: number; fx?: readonly Fx[]; cells?: number } = {}): void {
	const { b, it, times } = run;
	if (foe.hp <= 0) return;
	const dealt = b.hurt(it, foe, (it.exAtk * pct * times) / 100, true, { through: ignore / 100, crit, cdmg });
	b.mark(it, foe);
	afflict(run, foe, fx, dealt, cells);
	// Mục tiêu gục ngay vì chính phát này thì Vali hoặc bom lăn sang địch gần nhất
	const bomb = foe.hp <= 0 && fx?.find((o) => 'bomb' in o);
	const heir = bomb && closest(foe.spot, b.foes(it))[0];
	if (heir) afflict(run, heir, [bomb], dealt);
}

const SHAPES: Readonly<Record<NonNullable<Hit['area']>, Shape>> = { circle: 'ring', around: 'ring', fan: 'cone', behind: 'shot', arc: 'arc', line: 'line', band: 'band', cross: 'cross' };
/** Tính phần mạnh lên theo trạng thái riêng của từng em rồi mới bắn. */
function shoot(run: Run, hit: Hit): void {
	const { b, it, share } = run;
	const { ex } = it.entry;
	const now = b.time;
	const target = aim(run, hit);
	const spot = hit.area === 'around' ? it.spot : target.spot;
	const foes = caught(it, spot, hit, b.foes(it));
	let boost = 1;
	let crit = hit.crit === 'sneak' ? undefined : hit.crit;
	let cdmg = 0;
	let cells = 0;
	const spendable = share === 1;
	// Thâm nhập: chưa bị ai bắn trúng thì phát này chắc chắn chí mạng
	if (hit.crit === 'sneak' && now - it.hurtAt > 2) [crit, cdmg] = ['sure', 63.8];
	if (hit.cell) {
		boost = hit.cell[Math.min(hit.cell.length - 1, Math.floor(it.tokens))];
		if (spendable) it.tokens = 0;
	}
	if (hit.rage && raging(it, now)) boost = hit.rage;
	if (hit.shell) {
		const n = Math.floor(it.tokens);
		boost = (1 + hit.shell[0] * Math.min(3, n)) * (n >= 4 ? hit.shell[1] : 1);
		if (spendable) it.tokens = 0;
	}
	if (hit.medal && it.tokens >= hit.medal[0]) crit = 'sure';
	if (hit.kills && it.tokens >= hit.kills[0]) {
		boost = 1 + hit.kills[1] / 100;
		if (spendable) it.tokens = 0;
	}
	if (ex.token?.every && hit.fx?.some((fx) => 'cell' in fx)) {
		cells = Math.floor(it.tokens);
		if (spendable) it.tokens = 0;
	}
	let extra = 0;
	if (hit.spend && it.tokens >= 1) {
		extra = hit.spend;
		if (spendable) it.tokens--;
	}
	const wane = hit.wane ? hit.wane[0] * Math.min(hit.wane[1], Math.max(0, it.uses - 1)) : 0;
	const base = (hit.crowd && foes.length >= hit.crowd[0] ? hit.crowd[1] : hit.pct) - wane + extra;
	const pal = hit.pal && b.mates(it).some((o) => o.entry.person === hit.pal![0]) ? [hit.pal[1]] : [];

	const fire = () => {
		b.show(hit.area ? SHAPES[hit.area] : 'shot', it, spot, hit.area === 'line' || hit.area === 'fan' || hit.area === 'behind' ? hit.r! : hit.area ? (hit.r ?? 1) : Math.min(2, 0.7 + (base * boost) / 1600), { deg: hit.deg, w: hit.w });
		let power = 100;
		// Chọn các em gần tâm trước khi vùng chỉ trúng được số địch có hạn
		const list = hit.max ? [...foes].sort((x, y) => distance(spot, x.spot) - distance(spot, y.spot)).slice(0, hit.max) : foes;
		for (const foe of list) {
			const center = foe === target;
			const rim = !center && hit.out && distance(spot, foe.spot) > 0 ? hit.out / 100 : 1;
			const giant = hit.hp ? 1 + (hit.hp - 1) * ratio(foe) : 1;
			const pct = (center && hit.main ? hit.main : base) * boost * rim * giant * (power / 100);
			strike(run, foe, pct, { ignore: hit.ignore, crit, cdmg, cells, fx: [...(hit.fx ?? []), ...pal, ...(center ? (hit.mainFx ?? []) : [])] });
			if (hit.drop) power = Math.max(hit.floor ?? 0, power - hit.drop);
		}
	};
	fire();
	for (let i = 1; i < (hit.shots ?? 1); i++) b.after(i * 0.16, () => it.hp > 0 && fire());
}
/** Neru nổi giận theo chu kỳ. */
export const raging = ({ entry: { ex } }: Fighter, now: number) => !!ex.rage && now % ex.rage[0] >= ex.rage[0] - ex.rage[1];

/* ---------- Di chuyển và triệu hồi ---------- */

const closest = (from: Spot, list: readonly Fighter[]) => [...list].sort((x, y) => distance(from, x.spot) - distance(from, y.spot));
function leap({ b, it }: Run, to: Fighter): void {
	if (distance(it.spot, to.spot) > 1) {
		const free = b.free();
		const landing = around(to.spot).filter((s) => free(s)).sort((x, y) => distance(it.spot, x) - distance(it.spot, y))[0];
		if (!landing) return;
		b.moveTo(it, landing, 0.3);
	}
	it.target = to;
}
/** Ô trống gần chỗ này nhất. */
function room(b: Battle, near: Spot, prefer: (s: Spot) => number = () => 0): Spot | null {
	const free = b.free();
	const seen = new Set([cell(near)]);
	let ring = [near];
	for (let depth = 0; depth < 4; depth++) {
		ring = ring.flatMap(around).filter((s) => !seen.has(cell(s)) && seen.add(cell(s)));
		const open = ring.filter(free).sort((x, y) => prefer(x) - prefer(y));
		if (open.length) return open[0];
	}
	return null;
}
function summon(run: Run, op: Extract<Op, { op: 'summon' }>): void {
	const { b, it } = run;
	const seconds = lasting(op.s);
	const mine = b.fighters.filter((o) => o.owner === it && o.hp > 0);
	const behind = (s: Spot) => (it.side === 0 ? -s.r : s.r);
	if (op.what === 'peroro') {
		const target = it.target!;
		const spot = room(b, target.spot, (s) => distance(s, it.spot));
		if (!spot) return;
		const doll = b.conjure(it, { look: LOOK.peroro, spot, hp: (it.maxHp * op.hp!) / 100, atk: 0, range: 1, rate: 1, fixed: true, seconds });
		for (const foe of b.foes(it)) if (distance(foe.spot, spot) <= 2 && !foe.roused) {
			foe.taunt = { by: doll, until: b.time + holding(op.taunt!) };
			foe.target = doll;
		}
	} else if (op.what === 'launcher') {
		if (mine.length >= op.max!) mine[0].fadeAt = b.time;
		const spot = room(b, it.spot, behind);
		if (spot) b.conjure(it, { look: LOOK.launcher, spot, hp: (it.maxHp * op.hp!) / 100, atk: 0, range: 1, rate: 1, fixed: true, seconds });
	} else {
		if (mine.length >= op.max!) mine[0].fadeAt = b.time;
		const recruit = GANG[it.stage++ % GANG.length];
		const spot = room(b, it.spot, (s) => -behind(s));
		if (spot) b.conjure(it, { look: recruit.look, spot, hp: (it.maxHp * recruit.hp) / 100, atk: (it.atk * recruit.atk) / 100, range: recruit.range, rate: recruit.rate, fixed: false, seconds });
	}
}
/** Umika bắn đủ số phát thì mọi bệ pháo hoa cùng phóng. */
export function launch(b: Battle, it: Fighter): void {
	b.fighters.filter((o) => o.owner === it && o.look === LOOK.launcher && o.hp > 0).forEach((stand, i) =>
		b.after(0.1 + i * 0.18, () => {
			const foes = b.foes(it);
			if (stand.hp <= 0 || !foes.length) return;
			const to = foes[Math.floor(b.random() * foes.length)];
			b.show('firework', stand, to.spot, 0.7);
			b.hurt(it, to, (it.exAtk * LAUNCH) / 100, true);
		})
	);
}

/** Cộng Cost cho đồng đội sắp đầy năng lượng nhất, còn dư thì sang em kế. */
function handOut({ b, it, share }: Run, cost: number): void {
	let left = cost * COST_MANA * share * SWELL[it.star];
	for (const ally of b.mates(it).filter((o) => o !== it && o.mana < o.maxMana && !o.castAt).sort((x, y) => (x.maxMana - x.mana) - (y.maxMana - y.mana))) {
		const part = Math.min(left, ally.maxMana - ally.mana);
		ally.mana += part;
		left -= part;
		b.show('aura', it, ally.spot, 0.5);
		if (left <= 0) return;
	}
}

/* ---------- Từng phần của chiêu ---------- */

/** Những phần được lặp lại khi Millennium tung bản sao lưu. */
const ECHOED: ReadonlySet<Op['op']> = new Set(['hit', 'hop', 'salvo', 'rain', 'random', 'curse', 'buff', 'heal', 'shield', 'regen', 'clean', 'bless', 'feed', 'battery', 'duel', 'steps', 'suit', 'aid', 'swap', 'series', 'mode', 'zone', 'aura', 'device']);

function perform(run: Run, op: Op): void {
	const { b, it, share } = run;
	if (share < 1 && !ECHOED.has(op.op)) return;
	const now = b.time;
	const might = 1 + it.trait.ex;
	const span = (s: number) => lasting(s) * share * might;
	const care = (pct: number) => (it.care * pct * share * might) / 100;
	const ward = (pct: number) => (care(pct) * WARD_BASE) / CARE_BASE;
	const glow = (to: Fighter, size = 0.5) => b.show('aura', it, to.spot, size);
	const foes = b.foes(it);
	switch (op.op) {
		case 'hit':
			shoot(run, op);
			break;
		case 'series': {
			const total = op.steps.length * SERIES_GAP;
			it.seriesUntil = now + total;
			it.readyAt = Math.max(it.readyAt, now + total);
			op.steps.forEach((step, i) => b.after(i * SERIES_GAP, () => {
				// Bị khống chế giữa chừng thì bỏ thế ngắm bắn
				if (it.hp <= 0 || it.seriesUntil <= now || !b.foes(it).length) return;
				if (it.stunUntil > b.time) {
					it.seriesUntil = 0;
					return;
				}
				retarget(b, it);
				b.emit({ kind: 'pose', from: it, step: i });
				shoot(run, step);
			}));
			break;
		}
		case 'random':
			shoot(run, op.of[Math.floor(b.random() * op.of.length)]);
			break;
		case 'hop': {
			const left = new Set(foes);
			let at: Fighter | undefined = it.target!;
			for (let i = 0; i <= op.hops && at; i++) {
				left.delete(at);
				const [to, pct] = [at, op.pct * (1 - (i * (op.drop ?? 0)) / 100)];
				b.after(i * 0.12, () => {
					if (it.hp <= 0 || to.hp <= 0) return;
					b.show('shot', it, to.spot, 0.8);
					strike(run, to, pct, { fx: op.fx });
				});
				const { spot }: Fighter = at;
				at = closest(spot, [...left]).find((o) => distance(o.spot, spot) <= 2);
			}
			break;
		}
		case 'salvo': {
			const fx = [...(op.fx ?? []), ...(op.pal && b.mates(it).some((o) => o.entry.person === op.pal![0]) ? [op.pal[1]] : [])];
			closest(it.spot, foes).slice(0, op.count).forEach((to, i) => b.after(i * 0.16, () => {
				if (it.hp <= 0) return;
				b.show('shot', it, to.spot, 0.9);
				if (op.burst || op.splash) b.show('ring', it, to.spot, 1);
				if (op.burst) {
					for (const foe of b.foes(it)) {
						const gap = distance(foe.spot, to.spot);
						if (gap > 1) continue;
						const held = foe.stunUntil > b.time || foe.confusedUntil > b.time;
						strike(run, foe, (held ? op.held![0] : op.pct) * (gap ? 0.5 : 1), { fx: held ? [{ cc: 'stun', s: op.held![1] }] : fx });
					}
					return;
				}
				strike(run, to, op.pct, { fx });
				if (op.splash) for (const foe of b.foes(it)) if (foe !== to && distance(foe.spot, to.spot) <= (op.r ?? 1)) strike(run, foe, op.splash);
			}));
			break;
		}
		case 'rain': {
			const order = closest(it.target!.spot, foes);
			for (let i = 0; i < op.spots; i++) {
				const { spot } = order[i % order.length];
				b.after(i * 0.12, () => {
					b.show('ring', it, spot, 0.9);
					for (const foe of b.foes(it)) if (distance(foe.spot, spot) <= 1) strike(run, foe, op.pct * (distance(foe.spot, spot) ? 0.5 : 1));
				});
			}
			break;
		}
		case 'curse': {
			if (op.area) b.show('ring', it, it.spot, op.r!);
			for (const foe of op.area ? foes.filter((o) => distance(o.spot, it.spot) <= op.r!) : [it.target!]) {
				if (!op.area) b.show('shot', it, foe.spot, 0.8);
				afflict(run, foe, op.fx, 0);
				b.mark(it, foe);
			}
			break;
		}
		case 'buff': {
			const strong = swell(op.plan && it.uses % 3 === 0 ? { ...op.stats, spd: op.plan } : op.stats, it.star);
			const list = pick(run, op, op.stats);
			for (const to of list) {
				addBoons(to, strong, boonTime(op) * share * might, it, now);
				glow(to);
			}
			break;
		}
		case 'heal':
			for (const to of pick(run, op)) {
				const spare = b.heal(to, care(op.pct), it);
				if (op.over && spare > 0) b.ward(to, Math.min(spare, Math.max(0, (to.maxHp * op.over) / 100 - shieldOf(to))), 5, it);
				if (op.clean) cleanse(to);
				glow(to);
			}
			break;
		case 'shield':
			for (const to of pick(run, op, null)) {
				b.ward(to, ward(op.pct), span(op.s), it);
				glow(to);
			}
			break;
		case 'regen': {
			const seconds = lasting(op.s);
			for (const to of pick(run, op)) {
				to.mendings = [...to.mendings.filter((o) => o.from !== it), {
					from: it, each: care(regenTotal(op)) / seconds, lost: ((op.lost ?? 0) * op.s) / op.every / seconds / 100, until: now + seconds
				}];
				glow(to);
			}
			break;
		}
		case 'clean': {
			const list = op.to === 'self' ? [it] : [b.mates(it).find((o) => o !== it && (o.stunUntil > now || o.boons.some((boon) => boon.bad) || o.drips.length > 0)) ?? run.ace].filter((o) => !!o);
			for (const to of list) cleanse(to);
			break;
		}
		case 'cut':
			for (const to of pick(run, op)) {
				to.mana = Math.min(to.maxMana, to.mana + op.amount * COST_MANA * SWELL[it.star]);
				glow(to);
			}
			break;
		case 'cost':
			handOut(run, op.amount);
			break;
		case 'half': {
			const list = b.mates(it).filter((o) => o !== it && o.entry.ex.ops[0].op !== 'half');
			if (!list.length) break;
			const to = (run.ace = list.reduce((best, o) => (punch(o) * (o.halves ? 0.3 : 1) > punch(best) * (best.halves ? 0.3 : 1) ? o : best)));
			to.halves = Math.max(to.halves, op.uses - 1);
			to.mana = Math.min(to.maxMana, to.mana + to.maxMana / 2);
			glow(to);
			break;
		}
		case 'freight':
			if (run.ace?.entry.ex.over) run.ace.mana = Math.min(run.ace.maxMana, run.ace.mana + op.amount * COST_MANA);
			break;
		case 'encore':
			it.encore = op.times;
			break;
		case 'every':
			if (it.uses % op.n === 0) for (const part of op.do) perform(run, part);
			break;
		case 'refund':
			it.mana = Math.min(it.maxMana, it.mana + Math.floor(it.tokens) * op.each * COST_MANA);
			it.tokens = 0;
			break;
		case 'stack': {
			const near = b.mates(it).filter((o) => distance(o.spot, it.spot) <= op.r).length;
			const gain = Math.min(op.max - it.stage, near);
			it.stage += gain;
			it.might += (gain * op.each * SWELL[it.star]) / 100;
			break;
		}
		case 'gift':
			for (const to of pick(run, { to: 'others', r: op.r })) {
				to.blessing = Math.min(op.max, to.blessing + 1);
				addBoons(to, swell({ [op.stat]: op.each * to.blessing }, it.star), span(op.s), it, now);
			}
			break;
		case 'recon': {
			const list = pick(run, { to: 'allies', r: op.r });
			const scouts = Math.min(op.max, list.filter((o) => ['assault', 'heavy', 'sniper', 'raider'].includes(o.entry.job)).length);
			const base = sumOf(it, 'ex', now);
			for (const to of list) addBoons(to, { ex: base + op.each * scouts * SWELL[it.star] }, boonTime(op) * share * might, it, now);
			break;
		}
		case 'pay':
			it.hp = Math.max(1, it.hp - ((op.current ? it.hp : it.maxHp) * op.pct) / 100);
			break;
		case 'leap': {
			const list = op.to === 'weak' ? foes.filter((o) => distance(o.spot, it.spot) <= 5) : [];
			leap(run, list.length ? list.reduce((x, y) => (y.hp < x.hp ? y : x)) : it.target!);
			break;
		}
		case 'gather': {
			const idle = closest(it.spot, b.mates(it)).filter((o) => o !== it && distance(o.spot, it.spot) > 1 && !o.castAt && !foes.some((foe) => distance(foe.spot, o.spot) <= reachOf(o, now)));
			for (const to of idle.slice(0, op.count)) {
				const free = b.free();
				const seat = around(it.spot).filter((s) => free(s)).sort((x, y) => distance(to.spot, x) - distance(to.spot, y))[0];
				if (!seat) break;
				b.moveTo(to, seat, 0.45);
			}
			break;
		}
		case 'duel':
			if (!it.duel || it.duel.hp <= 0) {
				if (share < 1) break;
				it.duel = it.target;
				it.tokens = 0;
				b.say(it, 'duel');
				run.prep = true;
				break;
			}
			if (share === 1) it.tokens = Math.min(op.max, it.tokens + 1);
			b.show('shot', it, it.duel.spot, 1.5);
			strike(run, it.duel, op.pct * (1 + (op.each * it.tokens) / 100));
			break;
		case 'battery':
			if (it.tokens < 1 && share === 1) {
				it.tokens = 1;
				it.mana = it.maxMana / 2;
				b.say(it, 'charge');
				run.prep = true;
				break;
			}
			shoot({ ...run, times: run.times * op.times[Math.max(1, Math.floor(it.tokens))] }, { op: 'hit', pct: op.side, main: op.main.pct, area: 'line', r: op.r, w: op.w });
			if (share === 1) it.tokens = 0;
			break;
		case 'device': {
			const mates = b.mates(it);
			const crowd = (o: Fighter) => mates.filter((m) => distance(m.spot, o.spot) <= op.r).length;
			const { spot } = mates.reduce((best, o) => (crowd(o) > crowd(best) ? o : best), it);
			b.zone({ kind: 'device', from: it, spot, r: op.r, until: now + span(op.s), stats: swell(op.stats, it.star), friendly: true, store: op.store / 100, cap: (it.exAtk * op.cap) / 100, end: (stored) => {
				const list = b.foes(it);
				if (!list.length) return;
				const to = list.reduce((x, y) => (y.hp > x.hp ? y : x));
				b.show('shot', it, to.spot, 1.8, { from: spot });
				b.hurt(it, to, (it.exAtk * op.pct) / 100, true);
				if (to.hp > 0) b.lose(it, to, stored, false, 1, true);
			} });
			break;
		}
		case 'suit':
			if (!it.stage) {
				if (share < 1) break;
				it.stage = op.uses;
				addBoons(it, swell(op.stats, it.star), 999, it, now);
				b.wear(it, LOOK.abi);
				b.say(it, 'suit');
				run.prep = true;
				break;
			}
			op.do.forEach((step, i) => b.after(i * 0.3, () => {
				if (it.hp <= 0 || !b.foes(it).length) return;
				retarget(b, it);
				const bonus = op.bonus[Math.min(op.bonus.length - 1, op.uses - Math.max(1, it.stage))];
				shoot(run, i === op.do.length - 1 ? { ...step, main: step.main! + bonus } : step);
				if (i < op.do.length - 1 || share < 1 || --it.stage > 0) return;
				it.boons = it.boons.filter((boon) => boon.until < now + 500);
				b.after(0.5, () => b.wear(it, it.id));
				refit(it);
			}));
			break;
		case 'steps':
			if (!it.stage) {
				if (share < 1) break;
				b.say(it, 'stance');
				run.prep = true;
			} else for (const part of op.do) shoot(run, part);
			if (share === 1) it.stage = (it.stage + 1) % (op.costs.length + 1);
			break;
		case 'aid': {
			const hurt = b.mates(it).filter((o) => o !== it && ratio(o) < 0.4);
			if (hurt.length) perform(run, op.ally);
			else shoot(run, op.foe);
			break;
		}
		case 'bless': {
			const mates = b.mates(it);
			const score = (at: Fighter) => mates.reduce((sum, o) => sum + (distance(o.spot, at.spot) <= 1 ? 1 - ratio(o) : 0), 0) + foes.filter((foe) => distance(foe.spot, at.spot) <= 1).length * 0.25;
			const at = mates.reduce((best, o) => (score(o) > score(best) ? o : best)).spot;
			b.show('aura', it, at, 1);
			for (const to of mates) if (distance(to.spot, at) <= 1) b.heal(to, care(op.heal), it);
			for (const foe of foes) if (distance(foe.spot, at) <= 1) strike(run, foe, op.pct);
			break;
		}
		case 'feed': {
			const left = new Set(b.mates(it));
			let at = mostHurt([...left]);
			for (const [i, pct] of op.pcts.entries()) {
				if (!at) break;
				left.delete(at);
				const to = at;
				b.after(i * 0.16, () => {
					if (to.hp <= 0) return;
					b.show('serve', it, to.spot, 1);
					b.heal(to, care(pct), it);
					if (i === 0 || i === op.pcts.length - 1) cleanse(to);
				});
				at = mostHurt([...left].filter((o) => distance(o.spot, to.spot) <= 2));
			}
			break;
		}
		case 'pray': {
			const n = Math.min(5, Math.floor(it.tokens / 10));
			if (!n) break;
			it.tokens -= n * 10;
			const at = aim(run, { op: 'hit', pct: 1, area: 'circle', r: 1 }).spot;
			b.after(0.25, () => {
				b.show('ring', it, at, 1);
				for (const foe of b.foes(it)) if (distance(foe.spot, at) <= 1) strike(run, foe, op.pct * n, { crit: 'sure' });
			});
			break;
		}
		case 'cover':
			b.build(it, (it.maxHp * op.hp) / 100);
			break;
		case 'mend':
			it.mend = { each: care(op.pct * VOLLEY), until: now + span(op.s), left: op.max };
			glow(it);
			break;
		case 'zone': {
			const spot = op.smoke ? it.target!.spot : aim(run, { op: 'hit', pct: 1, area: 'circle', r: op.r }).spot;
			const seconds = span(op.s);
			b.zone({ kind: op.smoke ? 'smoke' : 'storm', from: it, spot, r: op.r, until: now + seconds, stats: op.stats && swell(op.stats, it.star), pct: op.pct ? op.pct * run.times : 0, gap: op.every ? (seconds * op.every) / op.s : 0 });
			break;
		}
		case 'aura':
			b.zone({ kind: 'aura', from: it, follow: true, spot: it.spot, r: op.r, until: now + span(op.s), stats: swell(op.stats, it.star), friendly: true });
			break;
		case 'wall':
			b.raiseWall(it, ((it.maxHp * op.hp * (it.entry.ex.tune ?? 1) + it.exAtk * op.atk) * might) / 100);
			break;
		case 'summon':
			summon(run, op);
			break;
		case 'tactical':
			it.tactical = { shield: b.ward(it, ward(op.pct), TACTICAL + 0.5, it), until: now + TACTICAL, each: ward(op.mend * TACTICAL_MEND), left: op.max };
			glow(it, 0.8);
			break;
		case 'fires': {
			b.zones.forEach((zone) => {
				if (zone.from === it) zone.until = 0;
			});
			const seconds = span(op.s);
			for (let i = 0; i < op.spots; i++) b.zone({ kind: 'fire', from: it, spot: foes[i % foes.length].spot, r: 0, until: now + seconds, pct: op.pct * run.times, gap: (seconds * op.every) / op.s });
			break;
		}
		case 'swap':
			perform(run, it.uses % 2 ? op.a : op.b);
			break;
		case 'charge': {
			leap(run, it.target!);
			b.show('ring', it, it.spot, 1);
			for (const foe of foes) if (distance(foe.spot, it.spot) <= 1) strike(run, foe, op.pct, { fx: [{ push: 1 }] });
			break;
		}
		case 'mode': {
			if (share < 1) {
				if (it.mode) it.mode = { ...it.mode, until: it.mode.until + (op.s ? span(op.s) : 0), shots: it.mode.shots + Math.ceil((op.shots ?? 0) * share) };
				break;
			}
			const strong = !!op.third && it.uses % 4 === 0;
			const kept = op.pile && it.mode && it.mode.shots > 0 ? it.mode.shots : 0;
			it.mode = { op: { ...op, stats: op.stats && swell(op.stats, it.star) }, until: op.shots ? Infinity : now + (op.burst ? BURST * might : span(op.s!)), shots: op.shots ? Math.min(op.pile ?? op.shots, op.shots + kept) : Infinity, fired: 0, sure: strong };
			if (strong) addBoons(it, { cdmg: op.third! }, BURST, it, now);
			if (op.drone) b.wear(it, LOOK.drone);
			glow(it);
		}
	}
}
function retarget(b: Battle, it: Fighter): void {
	const foes = b.foes(it);
	if (foes.length && (!it.target || it.target.hp <= 0 || it.target.side === it.side)) it.target = closest(it.spot, foes)[0];
}
/** Hết băng đạn của chiêu thì chạy phần kết. */
export function finishMode(b: Battle, it: Fighter): void {
	const { op } = it.mode!;
	it.mode = null;
	if (op.drone) b.wear(it, it.id);
	if (!op.do || !b.foes(it).length) return;
	retarget(b, it);
	const run: Run = { b, it, share: 1, times: 1, ace: null, prep: false };
	for (const part of op.do) perform(run, part);
}
/** Kurumi hạ khiên: hồi máu theo phần khiên còn lại, làm choáng một địch, giữ được tới cùng thì cả đội mạnh lên. */
export function lowerShield(b: Battle, it: Fighter): void {
	const op = it.entry.ex.ops.find((o) => o.op === 'tactical')!;
	const { shield, until } = it.tactical!;
	it.tactical = null;
	const kept = Math.max(0, shield.left);
	shield.left = 0;
	if (kept) b.heal(it, (kept * op.back) / 100, it);
	retarget(b, it);
	if (it.target && it.target.side !== it.side) b.stun(it.target, holding(op.stun));
	if (kept && b.time >= until) for (const ally of b.mates(it)) addBoons(ally, swell({ atk: op.atk }, it.star), lasting(op.for), it, b.time);
}

/** Tung chiêu EX. `share` nhỏ hơn 1 là bản tung lại của Millennium. Trả về `false` nếu lần này mới chỉ chuẩn bị. */
export function castEx(b: Battle, it: Fighter, share = 1): boolean {
	if (!b.foes(it).length) return false;
	retarget(b, it);
	const { ex } = it.entry;
	const paid = costOf(it);
	let ops = it.last ?? ex.ops;
	let over = 1;
	if (share === 1) {
		if (it.encore > 0) {
			it.encore--;
			const op = ex.ops.find((o) => o.op === 'encore')!;
			ops = [{ op: 'cost', amount: op.amount }];
		} else {
			const round = ex.third?.[2] ?? 3;
			ops = it.form && ex.form ? ex.form[1] : ex.third && it.uses % round === round - 1 ? ex.third[1] : ex.ops;
			it.uses++;
		}
		it.last = ops;
		if (ex.over) over = 1 + (Math.min(ex.over[0], Math.max(0, it.spent / COST_MANA - ex.cost)) * ex.over[1]) / 100;
	}
	// Iroha: tung lần nữa thì Vali cũ nổ ngay
	if (share === 1) for (const foe of b.foes(it)) for (const bomb of foe.bombs) if (bomb.from === it && bomb.kind === 'vali') b.blow(foe, bomb);
	const run: Run = { b, it, share, times: share * over, ace: null, prep: false };
	for (const op of ops) perform(run, op);
	if (share < 1) return true;
	refit(it);
	if (it.halves > 0) {
		it.halves--;
		it.mana = Math.min(it.maxMana, it.mana + it.maxMana / 2);
	}
	if (ex.again && it.tokens >= 1) {
		it.tokens--;
		it.mana = Math.min(it.maxMana, it.mana + it.maxMana * 0.4);
	}
	// Đồng đội gom theo mỗi lần mình tung EX
	for (const ally of b.mates(it)) {
		const { token } = ally.entry.ex;
		if (ally === it || !token) continue;
		if (token.on === 'ally') gain(b, ally, token.each ?? 1);
		else if (token.on === 'ally-cost') gain(b, ally, paid);
	}
	return !run.prep;
}
/** Gom thêm: pin, Huân chương, Hơi nóng đường đua… */
export function gain(b: Battle, it: Fighter, amount: number): void {
	const { ex } = it.entry;
	const before = it.tokens;
	it.tokens = Math.min(ex.token!.max, it.tokens + amount);
	if (ex.gauge && Math.floor(it.tokens) > Math.floor(before)) addBoons(it, { atk: ex.gauge.atk }, lasting(ex.gauge.s), it, b.time);
	const medal = ex.ops[0].op === 'hit' ? ex.ops[0].medal : undefined;
	if (medal) it.might += ((it.tokens - before) * medal[1]) / 100;
}
/** Phần lợi của đạn được tiếp sức: đúng loại đạn thì trọn vẹn, khác loại thì một nửa. */
export function bulletGain(it: Fighter, now: number): number {
	let gainOf = 0;
	for (const kind of ['Explosion', 'Pierce', 'Mystic', 'Sonic'] as const satisfies readonly BulletType[]) {
		const value = sumOf(it, kind, now);
		if (value) gainOf += (value * BULLET_GAIN * (kind === it.facts.bulletType ? 1 : BULLET_OTHER)) / 100;
	}
	return gainOf;
}
