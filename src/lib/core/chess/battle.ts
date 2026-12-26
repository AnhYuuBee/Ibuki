import { TYPE_CHART } from '../type-chart';
import {
	baseStats, COLS, countTraits, ENTRY, nextRandom, ROWS, SKILLS, softMatchup,
	type Entry, type Facts, type Star, type UnitFacts
} from './rules';

/** Trận đấu chạy theo nhịp cố định; cùng đội hình và cùng `seed` thì luôn ra cùng một kết quả. */
export const TICK = 0.05;
const STEP_TIME = 0.42;
const OVERTIME = 28;
const TIME_LIMIT = 45;
const FIELD_ROWS = ROWS * 2;

export interface Spot {
	readonly c: number;
	readonly r: number;
}
export interface Recruit extends Spot {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
}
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

export type BattleEvent =
	| { readonly kind: 'shoot'; readonly from: Fighter; readonly to: Fighter; readonly period: number }
	| { readonly kind: 'cast'; readonly from: Fighter; readonly to: Fighter | null }
	| { readonly kind: 'effect'; readonly shape: 'ring' | 'line' | 'cone' | 'shot' | 'aura'; readonly from: Fighter; readonly at: Spot; readonly size: number }
	| { readonly kind: 'damage'; readonly to: Fighter; readonly from: Fighter; readonly amount: number; readonly crit: boolean; readonly factor: number; readonly skill: boolean }
	| { readonly kind: 'dodge'; readonly to: Fighter }
	| { readonly kind: 'heal'; readonly to: Fighter; readonly amount: number }
	| { readonly kind: 'death'; readonly to: Fighter };

interface Shield {
	left: number;
	until: number;
}

export interface Fighter {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	readonly side: 0 | 1;
	readonly entry: Entry;
	readonly facts: UnitFacts;
	readonly maxHp: number;
	readonly care: number;
	readonly armor: number;
	readonly range: number;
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
	markUntil: number;
	restUntil: number;
	dodgeUntil: number;
	/** Hệ số từ hệ. */
	readonly trait: {
		damage: number; skill: number; leech: number; dodge: number; slow: number; crit: number;
		pierce: number; regen: number; guard: number; rate: number; splash: number; reach: number; charge: number;
	};
	/** Tổng kết sau trận. */
	dealt: number;
	taken: number;
	healed: number;
}

export const shieldOf = (it: Fighter) => it.shields.reduce((sum, s) => sum + s.left, 0);

interface Barrage {
	readonly from: Fighter;
	left: number;
	next: number;
}

export class Battle {
	readonly fighters: readonly Fighter[];
	time = 0;
	/** 0 hoặc 1 là bên thắng, null là hòa. */
	winner: 0 | 1 | null = null;
	over = false;
	readonly #rng: { seed: number };
	readonly #barrages: Barrage[] = [];
	#events: BattleEvent[] = [];
	#nextRegen = 1;

	constructor(home: readonly Recruit[], away: readonly Recruit[], facts: Facts, seed: number) {
		this.#rng = { seed };
		this.fighters = [...this.#muster(home, 0, facts), ...this.#muster(away, 1, facts)];
	}

	#muster(team: readonly Recruit[], side: 0 | 1, facts: Facts): Fighter[] {
		const tiers = new Map(countTraits(team.map((it) => it.id), facts).map(({ rule, tier }) => [rule.key, tier ? rule.values[tier - 1] : 0]));
		return team.flatMap((it) => {
			const entry = ENTRY.get(it.id);
			const fact = facts.get(it.id);
			if (!entry || !fact) return [];
			const base = baseStats(entry, it.star);
			const own = (key: string) => (fact.school === key || entry.job === key ? (tiers.get(key) ?? 0) : 0) / 100;
			const all = (key: string) => (tiers.get(key) ?? 0) / 100;
			const maxHp = Math.round(base.hp * (1 + own('raider')));
			const maxMana = SKILLS[entry.skill].mana;
			const spot = fieldSpot(it, side);
			const ward = all('Trinity') * maxHp;
			return [{
				uid: it.uid, id: it.id, star: it.star, side, entry, facts: fact,
				maxHp, care: base.care, armor: base.armor, range: base.range, atk: base.atk, rate: base.rate, maxMana,
				hp: maxHp,
				// Quân đỡ đòn phải kịp dùng kỹ năng trước khi gục
				mana: Math.min(maxMana, maxMana * ((entry.job === 'tank' ? 0.4 : 0.15) + own('Millennium'))),
				spot, from: spot, moveStart: 0, moveEnd: 0,
				target: null,
				shields: ward > 0 ? [{ left: ward, until: 10 }] : [],
				readyAt: 0.25 + nextRandom(this.#rng) * 0.35,
				hitAt: 0, castAt: 0, stunUntil: 0, slowUntil: 0, slow: 0, frenzyUntil: 0, rallyUntil: 0, markUntil: 0, restUntil: 0, dodgeUntil: 0,
				trait: {
					damage: own('Gehenna'), skill: own('Millennium'), leech: own('Abydos'), dodge: own('Hyakkiyako'), slow: own('RedWinter'),
					crit: own('SRT'), pierce: own('Arius'), regen: all('Shanhaijing'), guard: own('tank'), rate: own('assault'),
					splash: own('heavy'), reach: own('sniper'), charge: all('support')
				},
				dealt: 0, taken: 0, healed: 0
			}];
		});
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
		this.#events = [];
		if (this.over) return this.#events;
		this.time += TICK;
		const now = this.time;
		if (now >= this.#nextRegen) {
			this.#nextRegen += 1;
			for (const it of this.fighters) if (it.hp > 0 && it.trait.regen) this.#heal(it, it.maxHp * it.trait.regen, it);
		}
		for (const it of this.fighters) {
			if (it.hp <= 0) continue;
			if (it.restUntil > now) this.#heal(it, (it.maxHp * 0.35 * TICK) / 3, it, true);
			for (let i = it.shields.length - 1; i >= 0; i--) if (it.shields[i].until <= now || it.shields[i].left <= 0) it.shields.splice(i, 1);
			this.#act(it, now);
		}
		for (const wave of this.#barrages) {
			if (wave.left <= 0 || wave.next > now) continue;
			wave.left--;
			wave.next = now + 0.28;
			const foes = this.#foes(wave.from);
			if (foes.length) this.#burst(wave.from, foes[Math.floor(nextRandom(this.#rng) * foes.length)].spot, SKILLS.barrage.power, 1);
		}
		const home = this.alive(0).length;
		const away = this.alive(1).length;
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

	#act(it: Fighter, now: number): void {
		if (it.stunUntil > now) {
			it.hitAt = it.castAt = 0;
			return;
		}
		if (it.castAt) {
			if (it.castAt > now) return;
			it.castAt = 0;
			this.#cast(it, now);
			return;
		}
		if (it.hitAt) {
			if (it.hitAt > now) return;
			it.hitAt = 0;
			if (it.target && it.target.hp > 0) this.#attack(it, it.target);
			return;
		}
		if (it.moveEnd > now || it.readyAt > now) return;

		const foes = this.#foes(it);
		if (!foes.length) return;
		const held = it.target && it.target.hp > 0 && distance(it.spot, it.target.spot) <= it.range;
		if (!held) {
			// Gần nhất trước; bằng nhau thì chọn em yếu máu hơn
			it.target = foes.reduce((best, foe) => {
				const d = distance(it.spot, foe.spot) - distance(it.spot, best.spot);
				return d < 0 || (d === 0 && foe.hp < best.hp) ? foe : best;
			});
		}
		const target = it.target!;
		if (distance(it.spot, target.spot) > it.range) {
			this.#walk(it, foes, now);
			return;
		}
		if (it.mana >= it.maxMana) {
			it.mana = 0;
			it.castAt = now + 0.45;
			it.readyAt = now + 0.8;
			this.#events.push({ kind: 'cast', from: it, to: target });
			return;
		}
		const boost = 1 + it.trait.rate + (it.frenzyUntil > now ? 1 : 0) + (it.rallyUntil > now ? 0.4 : 0);
		const period = 1 / (it.rate * boost * (it.slowUntil > now ? 1 - it.slow : 1));
		it.readyAt = now + period;
		it.hitAt = now + Math.min(0.2, period * 0.35);
		this.#events.push({ kind: 'shoot', from: it, to: target, period });
	}

	/** Bước một ô theo đường ngắn nhất tới chỗ bắn được một địch bất kỳ. */
	#walk(it: Fighter, foes: readonly Fighter[], now: number): void {
		const blocked = new Set(this.fighters.filter((o) => o.hp > 0 && o !== it).map((o) => cell(o.spot)));
		const first = new Map<number, Spot | null>([[cell(it.spot), null]]);
		const queue: Spot[] = [it.spot];
		let step: Spot | null = null;
		search: while (queue.length) {
			const at = queue.shift()!;
			for (const next of around(at)) {
				const key = cell(next);
				if (first.has(key) || blocked.has(key)) continue;
				first.set(key, first.get(cell(at)) ?? next);
				if (foes.some((foe) => distance(next, foe.spot) <= it.range)) {
					step = first.get(key)!;
					break search;
				}
				queue.push(next);
			}
		}
		if (!step) {
			it.readyAt = now + 0.25;
			return;
		}
		this.#moveTo(it, step, now, STEP_TIME);
	}
	#moveTo(it: Fighter, spot: Spot, now: number, seconds: number): void {
		it.from = it.spot;
		it.spot = spot;
		it.moveStart = now;
		it.moveEnd = now + seconds;
	}

	#attack(it: Fighter, target: Fighter): void {
		it.mana = Math.min(it.maxMana, it.mana + 10 * (1 + it.trait.charge));
		if (nextRandom(this.#rng) < target.trait.dodge + (target.dodgeUntil > this.time ? 0.35 : 0)) {
			this.#events.push({ kind: 'dodge', to: target });
			return;
		}
		this.#hurt(it, target, it.atk, false);
		if (it.trait.slow) {
			target.slow = it.trait.slow;
			target.slowUntil = this.time + 2;
		}
		if (it.trait.splash) for (const foe of this.#near(target.spot, this.#foes(it), 1)) if (foe !== target) this.#hurt(it, foe, it.atk * it.trait.splash, false);
	}

	#hurt(from: Fighter, to: Fighter, raw: number, skill: boolean): void {
		if (to.hp <= 0) return;
		const now = this.time;
		const factor = softMatchup(TYPE_CHART[from.facts.bulletType][to.facts.armorType]);
		const crit = from.trait.crit > 0 && nextRandom(this.#rng) < from.trait.crit;
		let amount = raw * factor * (1 + from.trait.damage) * (crit ? 1.7 : 1);
		if (skill) amount *= 1 + from.trait.skill;
		if (from.trait.reach) amount *= 1 + from.trait.reach * distance(from.spot, to.spot);
		if (from.rallyUntil > now) amount *= 1.25;
		if (to.markUntil > now) amount *= 1.3;
		if (to.restUntil > now) amount *= 0.75;
		if (now > OVERTIME) amount *= 1 + (now - OVERTIME) * 0.25;
		amount *= (1 - to.trait.guard) * (100 / (100 + to.armor * (1 - from.trait.pierce)));

		let left = amount;
		for (const shield of to.shields) {
			const soaked = Math.min(shield.left, left);
			shield.left -= soaked;
			left -= soaked;
		}
		to.hp -= left;
		from.dealt += amount;
		to.taken += amount;
		to.mana = Math.min(to.maxMana, to.mana + Math.min(12, (amount / to.maxHp) * 55) * (1 + to.trait.charge));
		this.#events.push({ kind: 'damage', to, from, amount, crit, factor, skill });
		if (from.trait.leech && from.hp > 0) this.#heal(from, amount * from.trait.leech, from, true);
		if (to.hp <= 0) {
			to.hp = 0;
			this.#events.push({ kind: 'death', to });
		}
	}

	#heal(to: Fighter, amount: number, by: Fighter, quiet = false): void {
		if (this.time > OVERTIME) amount *= 0.4;
		const real = Math.min(amount, to.maxHp - to.hp);
		if (real <= 0) return;
		to.hp += real;
		by.healed += real;
		if (!quiet) this.#events.push({ kind: 'heal', to, amount: real });
	}
	#ward(to: Fighter, amount: number, seconds: number, by: Fighter): void {
		to.shields.push({ left: amount, until: this.time + seconds });
		by.healed += amount;
	}
	#burst(from: Fighter, at: Spot, power: number, outer: number, radius = 1): void {
		this.#events.push({ kind: 'effect', shape: 'ring', from, at, size: radius });
		for (const foe of this.#near(at, this.#foes(from), radius)) this.#hurt(from, foe, from.atk * power * (distance(at, foe.spot) === 0 ? 1 : outer), true);
	}

	#cast(it: Fighter, now: number): void {
		const foes = this.#foes(it);
		const allies = this.alive(it.side);
		if (!foes.length) return;
		if (!it.target || it.target.hp <= 0) it.target = foes.reduce((a, b) => (distance(it.spot, b.spot) < distance(it.spot, a.spot) ? b : a));
		const target = it.target;
		const { power } = SKILLS[it.entry.skill];
		const boost = 1 + it.trait.skill;
		const aura = (to: Fighter, size = 0.5) => this.#events.push({ kind: 'effect', shape: 'aura', from: it, at: to.spot, size });
		const weakest = (count: number) => [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, count);
		const stun = (foe: Fighter, seconds: number) => {
			if (foe.hp > 0) foe.stunUntil = Math.max(foe.stunUntil, now + seconds);
		};
		switch (it.entry.skill) {
			case 'frenzy':
				it.frenzyUntil = now + 5;
				aura(it);
				break;
			case 'rally':
				for (const ally of this.#near(it.spot, allies, 2)) ally.rallyUntil = now + 5 * boost;
				aura(it, 2);
				break;
			case 'snipe':
				this.#events.push({ kind: 'effect', shape: 'shot', from: it, at: target.spot, size: 1 });
				this.#hurt(it, target, it.atk * power, true);
				break;
			case 'mark':
				this.#events.push({ kind: 'effect', shape: 'shot', from: it, at: target.spot, size: 1 });
				target.markUntil = now + 6;
				this.#hurt(it, target, it.atk * power, true);
				break;
			case 'blast':
				this.#burst(it, target.spot, power, 0.5);
				break;
			case 'panic':
				for (const foe of this.#near(target.spot, foes, 1)) stun(foe, 1.5);
				this.#burst(it, target.spot, power, 1);
				break;
			case 'slam':
				this.#ward(it, it.maxHp * 0.18 * boost, 5, it);
				for (const foe of this.#near(it.spot, foes, 1)) stun(foe, 1.2);
				this.#burst(it, it.spot, power, 1);
				break;
			case 'barrage':
				this.#barrages.push({ from: it, left: 8, next: now });
				break;
			case 'volley': {
				const near = [...foes].sort((a, b) => distance(it.spot, a.spot) - distance(it.spot, b.spot)).slice(0, 5);
				for (let i = 0; i < 5; i++) {
					const foe = near[i % near.length];
					this.#events.push({ kind: 'effect', shape: 'shot', from: it, at: foe.spot, size: 0.6 });
					this.#hurt(it, foe, it.atk * power, true);
				}
				break;
			}
			case 'cone':
			case 'line': {
				const wide = it.entry.skill === 'cone';
				const [a, b] = [place(it.spot), place(target.spot)];
				const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
				const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
				const reach = wide ? 4.2 : 9;
				this.#events.push({ kind: 'effect', shape: it.entry.skill as 'cone' | 'line', from: it, at: target.spot, size: reach });
				for (const foe of foes) {
					const p = place(foe.spot);
					const along = (p.x - a.x) * ux + (p.z - a.z) * uz;
					const off = Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux);
					// Góc quạt chừng 60 độ, mở thêm một chút quanh mục tiêu
					if (along > 0 && along <= reach && off <= (wide ? 0.35 + along * 0.58 : 0.62)) this.#hurt(it, foe, it.atk * power, true);
				}
				break;
			}
			case 'guard':
				for (const ally of weakest(3)) {
					this.#ward(ally, it.care * power * boost, 5, it);
					aura(ally);
				}
				break;
			case 'heal':
				for (const ally of weakest(2)) {
					this.#heal(ally, it.care * power * boost, it);
					aura(ally);
				}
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
				const far = [...foes].sort((a, b) => distance(it.spot, b.spot) - distance(it.spot, a.spot));
				for (const foe of far) {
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
		}
	}
}
