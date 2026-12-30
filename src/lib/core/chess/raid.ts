import type { Battle } from './battle';
import { caught, smite } from './cast';
import { lasting } from './ex';
import { addBoons, bulk, cleanse, type Fighter, type Shield } from './fighter';
import { distance, FIELD, type Spot } from './grid';
import { NPC, type Deed, type Move, type RaidKit, type Strike } from './npc';

/**
 * Boss của Tổng lực chiến: tung tuyệt kỹ theo giờ thay vì theo năng lượng, đầy thanh ATG thì ra chiêu cuối.
 * Đánh trúng cơ chế của nó thì thanh Choáng đầy, nó gục xuống một lúc và nhận thêm sát thương.
 */
export interface Raid {
	readonly kit: RaidKit;
	/** Tuyệt kỹ thứ mấy trong vòng lặp, và lúc được tung. */
	turn: number;
	next: number;
	cast: { readonly move: Move; readonly at: number; readonly end: number; readonly marks: readonly Placed[]; done: boolean } | null;
	/** Cả hai thanh đều từ 0 tới 1. */
	atg: number;
	groggy: number;
	groggyUntil: number;
	/** Đã choáng mấy lần; càng về sau càng khó làm choáng. */
	falls: number;
	/** Khống chế dồn dập thì chỉ tính một lần. */
	shakenAt: number;
	enraged: boolean;
	ward: Shield | null;
	/** Tổng số hộp quà nó giữ, rơi dần theo HP. */
	readonly boxes: number;
	/** Đòn đang dang dở của lượt trước thì bỏ. */
	serial: number;
}
/** Vùng sắp trúng đòn, vẽ dưới sàn trước khi nổ. */
export interface Mark {
	readonly area: Strike['area'] | 'safe';
	readonly at: Spot;
	readonly r: number;
	readonly w: number;
	readonly deg: number;
}
/** Một đòn đã chọn xong chỗ, `wait` là trúng muộn hơn đòn đầu mấy giây. */
export interface Placed {
	readonly strike: Strike;
	readonly mark: Mark;
	readonly to: Fighter;
	readonly safe: Mark | null;
	readonly wait: number;
}
/** Chờ bấy lâu mới tung tuyệt kỹ đầu tiên, và nghỉ bấy lâu giữa hai tuyệt kỹ; nổi giận thì nhanh hơn. */
const FIRST = 3.6;
const REST = [2.6, 1.7] as const;
/** Bao lâu thì đầy thanh ATG, tính cả lúc đang ra đòn; choáng thì còn lại bấy nhiêu phần. */
const ATG_TIME = [17, 12] as const;
const ATG_KEPT = 0.4;
/** Mỗi lần choáng kéo dài bấy nhiêu giây. */
export const GROGGY_TIME = 5.5;
/** Nửa sau của trận nó đánh mạnh thêm bấy nhiêu. */
const RAGE = 0.15;
/** Mỗi lần choáng xong thì thanh Choáng đầy chậm lại. */
const TOUGHER = 0.7;
/** Quân nó gọi ra đứng cùng lúc tối đa bấy nhiêu. */
const MAX_CALLED = 4;

export const newRaid = (kit: RaidKit, boxes: number): Raid => ({
	kit, turn: 0, next: FIRST, cast: null, atg: 0, groggy: 0, groggyUntil: 0, falls: 0, shakenAt: -1, enraged: false, ward: null, boxes, serial: 0
});
const isStrike = (deed: Deed): deed is Strike => 'area' in deed;
/** Quân boss gọi ra còn đứng trên sân. */
export const calledBy = (b: Battle, it: Fighter) => b.fighters.filter((o) => o.owner === it && o.hp > 0);
export const groggyNow = (it: Fighter, now: number) => !!it.raid && it.raid.groggyUntil > now;

/** Boss nhận bao nhiêu phần sát thương lúc này. */
export function openness(b: Battle, it: Fighter): number {
	const { kit, groggyUntil } = it.raid!;
	if (groggyUntil > b.time) return 1 + kit.soft;
	return (1 - (kit.shell ?? 0)) * (1 - (kit.cover ?? 0)) ** calledBy(b, it).length;
}

/** Làm đầy thêm thanh Choáng; `points` tính trên 100. */
export function shake(b: Battle, it: Fighter, points: number): void {
	const { raid } = it;
	if (!raid || it.hp <= 0 || raid.groggyUntil > b.time || points <= 0) return;
	raid.groggy += (points / 100) * TOUGHER ** raid.falls;
	if (raid.groggy < 1) return;
	raid.groggy = 0;
	raid.atg *= ATG_KEPT;
	raid.falls++;
	raid.serial++;
	raid.groggyUntil = it.stunUntil = b.time + GROGGY_TIME;
	raid.next = raid.groggyUntil + 1;
	if (raid.ward) raid.ward.left = 0;
	raid.ward = null;
	if (raid.cast) b.emit({ kind: 'calm', from: it });
	raid.cast = null;
	it.hitAt = 0;
	b.say(it, 'groggy');
}
/** Bị khống chế: boss không choáng ngay mà chỉ lung lay. */
export function shakeByControl(b: Battle, it: Fighter): void {
	if (b.time - it.raid!.shakenAt < 0.5) return;
	it.raid!.shakenAt = b.time;
	shake(b, it, it.raid!.kit.shake.cc);
}
/** Trúng đòn EX: cứ mất một phần mười HP thì được trọn điểm. */
export const shakeByEx = (b: Battle, it: Fighter, amount: number) => shake(b, it, (it.raid!.kit.shake.ex * amount * 10) / it.maxHp);

/** Mỗi nhịp của trận đấu. */
export function runRaid(b: Battle, it: Fighter, seconds: number): void {
	const raid = it.raid!;
	const now = b.time;
	if (raid.groggyUntil > now) return;
	const { kit, ward } = raid;
	if (ward && (ward.left <= 0 || ward.until <= now)) {
		raid.ward = null;
		if (ward.left <= 0 && ward.until > now) {
			b.say(it, 'broken');
			shake(b, it, kit.shake.ward ?? 0);
			if (raid.groggyUntil > now) return;
		}
	}
	if (!raid.enraged && it.hp < it.maxHp / 2) {
		raid.enraged = true;
		it.might += RAGE;
		b.say(it, 'rage');
	}
	const late = Number(raid.enraged);
	if (raid.cast?.move !== kit.ult) raid.atg = Math.min(1, raid.atg + seconds / ATG_TIME[late]);
	if (raid.cast) {
		const { cast } = raid;
		if (!cast.done && cast.at <= now) {
			cast.done = true;
			release(b, it, cast.move, cast.marks);
		}
		// Tung đòn xong có thể bị choáng ngay, khi đó tuyệt kỹ đã bị bỏ
		if (cast.end > now || raid.cast !== cast) return;
		raid.cast = null;
		raid.next = now + REST[late];
	}
	if (raid.next > now || !b.foes(it).length) return;
	const full = raid.atg >= 1;
	let move = full ? kit.ult : kit.moves[raid.turn % kit.moves.length];
	// Quân cũ còn đông thì khỏi gọi thêm, chuyển sang tuyệt kỹ kế tiếp
	if (!full && move.does.some((deed) => 'call' in deed) && calledBy(b, it).length + 2 > MAX_CALLED) move = kit.moves[++raid.turn % kit.moves.length];
	if (full) raid.atg = 0;
	else raid.turn++;
	const marks = move.does.filter(isStrike).flatMap((strike) => aim(b, it, strike));
	raid.cast = { move, at: now + move.wind, end: now + move.last, marks, done: false };
	it.hitAt = 0;
	it.readyAt = Math.max(it.readyAt, now + move.last);
	b.emit({ kind: 'cast', from: it, to: marks[0]?.to ?? it, seconds: move.last, act: move.act });
	b.emit({ kind: 'warn', from: it, move, hits: marks, seconds: move.wind });
}

/** Chọn trước chỗ sẽ đánh; chỗ sau tránh những em đã nằm trong chỗ trước. */
function aim(b: Battle, it: Fighter, strike: Strike): Placed[] {
	const { area, r = 1, w = 0.5, deg = 60, count = 1, gap = 0, aim: want = 'crowd', safe } = strike;
	const seen = b.foes(it).filter((foe) => foe.goneUntil <= b.time);
	const foes = seen.length ? seen : b.foes(it);
	const reach = area === 'circle' ? r : 12;
	const inside = (at: Fighter, list: readonly Fighter[]) => (area === 'all' ? list : caught(it, at.spot, { op: 'hit', pct: 0, area, r: reach, w, deg }, list));
	const score = (foe: Fighter, list: readonly Fighter[]) =>
		want === 'crowd' ? inside(foe, list).length : want === 'weak' ? -foe.hp / foe.maxHp : want === 'strong' ? foe.entry.cost * foe.star * 1e6 + foe.maxHp : (want === 'near' ? -1 : 1) * distance(foe.spot, it.spot);
	let left = foes;
	return Array.from({ length: count }, (_, i) => {
		const pool = left.length ? left : foes;
		const to = pool.reduce((best, foe) => (score(foe, pool) > score(best, pool) ? foe : best));
		const hit = inside(to, foes);
		left = left.filter((foe) => foe !== to && !hit.includes(foe));
		const mark: Mark = { area, at: area === 'all' ? it.spot : to.spot, r: reach, w, deg };
		return { strike, mark, to, safe: safe ? { ...mark, area: 'safe', at: shelter(foes, safe), r: safe } : null, wait: i * gap };
	});
}
/** Vòng an toàn đặt ở chỗ che được nhiều học sinh nhất. */
function shelter(foes: readonly Fighter[], r: number): Spot {
	const inside = (at: Spot) => foes.filter((foe) => distance(foe.spot, at) <= r).length;
	return FIELD.reduce((best, at) => (inside(at) > inside(best) ? at : best), foes[0].spot);
}

function release(b: Battle, it: Fighter, move: Move, marks: readonly Placed[]): void {
	const raid = it.raid!;
	const { serial } = raid;
	const still = () => it.hp > 0 && raid.serial === serial;
	for (const deed of move.does) {
		if ('call' in deed) call(b, it, deed);
		else if ('ward' in deed) raid.ward = b.ward(it, it.maxHp * deed.ward, deed.s, it);
		else if ('rally' in deed) {
			if (deed.clean) cleanse(it);
			for (const to of [it, ...calledBy(b, it)]) {
				addBoons(to, deed.rally, lasting(deed.s), it, b.time);
				b.show('aura', it, to.spot, to === it ? 1.4 : 0.6);
			}
		}
	}
	for (const { strike, mark, safe, wait } of marks) {
		const { beats = 1, gap = 0.3, pct, low, burn, look, fx, bounce = 0 } = strike;
		for (let beat = 0; beat < beats; beat++) {
			b.after(wait + beat * gap, () => {
				if (!still()) return;
				b.emit({ kind: 'smite', from: it, look, mark, safe, beat });
				const foes = b.foes(it);
				const hit = mark.area === 'all' ? foes : caught(it, mark.at, { op: 'hit', pct: 0, area: mark.area as 'line', r: mark.r, w: mark.w, deg: mark.deg }, foes);
				for (const foe of hit) {
					if (safe && distance(foe.spot, safe.at) <= safe.r) continue;
					if (bounce && beat === 0 && foe.entry.job === 'tank') shake(b, it, bounce);
					smite(b, it, foe, pct * (low ? 1 + (low - 1) * (1 - foe.hp / foe.maxHp) : 1), beat === beats - 1 ? fx : undefined);
				}
				if (burn && beat === beats - 1) b.zone({ kind: 'fire', from: it, spot: mark.at, r: mark.r, until: b.time + burn[1], pct: burn[0], gap: 1 });
			});
		}
	}
}
/** Gọi quân ra đứng giữa boss và đội học sinh. */
function call(b: Battle, it: Fighter, { call: id, count, hp, atk }: Extract<Deed, { call: number }>): void {
	const npc = NPC.get(id)!;
	const free = b.free();
	const front = it.side === 1 ? 1 : -1;
	const taken = new Set<Spot>();
	for (let i = 0; i < count; i++) {
		if (calledBy(b, it).length >= MAX_CALLED) return;
		const wish = { c: it.spot.c + (i % 2 ? 2 : -2) * (count > 1 ? 1 : 0), r: it.spot.r + front * (npc.range > 2 ? 1 : 2) };
		const spot = FIELD.filter((at) => free(at) && !taken.has(at)).reduce<Spot | null>((best, at) => (!best || distance(at, wish) < distance(best, wish) ? at : best), null);
		if (!spot) return;
		taken.add(spot);
		b.enlist(it, npc, spot, bulk(it) * hp, it.atk * atk);
	}
}
