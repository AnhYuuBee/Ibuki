import type { ArenaLayout } from './arena';
import SPOTS from './arena-spots.json';

/**
 * Những gì đang diễn ra trên bãi biển của Ibuki: vỏ sò trôi vào bờ, quả bóng lăn, dấu chân trên cát.
 * Ở đây chỉ có số liệu; vẽ ra là việc của arena-beach-gl.ts, còn Ibuki ở arena-ibuki.ts.
 */
export interface Spot { readonly x: number; readonly z: number }
export interface Shell extends Spot {
	/** Ô trong ảnh ibuki-vat.webp: 0 tới 3 là sò quạt, 4 là ốc, 5 và 6 là sao biển. */
	readonly kind: number;
	readonly size: number;
	readonly turn: number;
	/** Sóng đánh vào từ đây; không có thì tự nhô lên khỏi cát. */
	readonly from: Spot | null;
	readonly born: number;
	/** Lúc được nhặt; 0 là còn nằm đó. */
	taken: number;
}
export type PuffKind = 'water' | 'sand' | 'heart' | 'star';
export interface Puff { readonly at: readonly [x: number, y: number, z: number]; readonly kind: PuffKind; readonly since: number }
interface Step extends Spot { readonly turn: number; readonly at: number }
interface Ripple extends Spot { readonly at: number; readonly big: number }
/** Người xem có nhìn thấy và chạm tới chỗ này không, hay đang bị bảng nào che. `bare` là phải thêm điều kiện mặt sàn trống. */
export type Reach = (x: number, z: number, bare?: boolean) => boolean;

export const BALL = 0.36;
export const SHELF = 8;
const SHELLS = 6;
const STEPS = 46;
export const STEP_LIFE = 11000;
export const RIPPLE_LIFE = 1600;

interface Ground {
	/** Lối đi vòng quanh bàn; muốn sang phía bên kia thì men theo đây. */
	readonly lane: readonly Spot[];
	/** Đồ đạc không đi xuyên qua được, mỗi món một vòng tròn. */
	readonly blocks: readonly (Spot & { readonly r: number })[];
	/** Nền bàn đấu: nửa bề ngang, mép sau, mép trước. */
	readonly board: readonly [half: number, back: number, front: number];
	/** Đứng đâu để đắp lâu đài, bày vỏ sò ra khoe, cổ vũ, nghịch nước. */
	readonly castle: Spot & { readonly face: Spot };
	readonly parade: Spot;
	readonly cheer: readonly Spot[];
	readonly wade: Spot;
	readonly ball: Spot;
	readonly start: Spot;
	readonly box: readonly [x0: number, x1: number, z0: number, z1: number];
}
const at = (x: number, z: number): Spot => ({ x, z });
const block = (x: number, z: number, r: number) => ({ x, z, r });
/** Khớp với cách bày biện trong scripts/san-dau/ibuki/bay-wide.py và bay-tall.py. */
const GROUND: Readonly<Record<ArenaLayout, Ground>> = {
	wide: {
		lane: [at(-6.1, 4.2), at(-6.1, 1.9), at(-6.1, 0.6), at(-6.3, -0.9), at(-6.15, -3.4), at(-5.5, -5.15), at(0, -5.3), at(5.3, -5.2), at(6.15, -3.5), at(6.35, -1.6), at(6.3, 0.2), at(6.15, 1.35), at(6.05, 4.4)],
		blocks: [
			block(-4.78, -2.3, 1.02), block(-4.78, 2.3, 1.02), block(4.78, -2.3, 1.02), block(4.78, 2.3, 1.02),
			block(-7.6, 1.75, 1.2), block(-8.6, -3.7, 0.3), block(-8.5, -3.1, 0.3), block(-4.6, -7.0, 0.8), block(-3.4, -7.0, 0.9), block(-2.2, -7.0, 0.8), block(0.25, -6.6, 0.4), block(1.05, -6.6, 0.4),
			block(7.2, 2.6, 0.75), block(7.8, 3.75, 0.4), block(6.95, -1.35, 0.25), block(7.3, -4.3, 0.55), block(3.3, -7.5, 0.6), block(4, -7, 0.35), block(-9.7, -5.6, 0.3)
		],
		board: [4.95, -4.35, 5.6],
		castle: { ...at(-6.0, 1.0), face: at(-7.6, 1.75) },
		parade: at(-6, -1),
		cheer: [at(-6, -0.4), at(6.05, 0.2), at(-6, 0.5)],
		wade: at(6.35, -3.75),
		ball: at(-6.65, -2.1),
		start: at(-6.2, -0.3),
		box: [-8.6, 8.8, -6.3, 5]
	},
	tall: {
		lane: [at(-5.9, 4.6), at(-5.9, 1.5), at(-5.9, -2.5), at(-6.4, -4.3), at(-5.9, -5.4), at(-4.6, -5.85), at(0, -5.85), at(4.3, -5.8), at(5.35, -5.2), at(5.75, -4), at(5.5, -2), at(5.55, 1.5), at(5.75, 4.6)],
		blocks: [
			block(5.7, -7.2, 1.25), block(-7.6, 1.4, 1.2), block(-7.7, -3.1, 0.3), block(-7.95, -2.25, 0.3), block(-5.6, -4.6, 0.36), block(-3.5, -7.75, 0.8), block(-2.35, -7.75, 0.9), block(-1.2, -7.75, 0.8),
			block(0.95, -8.1, 0.45), block(1.75, -8.1, 0.45), block(3.2, -6.95, 0.75), block(6.5, 1.2, 0.4), block(5.9, -1, 0.25), block(7.4, -3.4, 0.55), block(-7.1, -7, 0.3)
		],
		board: [4.95, -5.15, 6.4],
		castle: { ...at(4.55, -6.2), face: at(5.7, -7.2) },
		parade: at(-0.4, -6.2),
		cheer: [at(-0.6, -5.8), at(1.6, -5.8), at(-5.9, 0.4)],
		wade: at(3.9, -5.9),
		ball: at(2, -5.95),
		start: at(-3.4, -5.85),
		box: [-7, 7, -6.6, 5.6]
	}
};

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);
export const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export class Beach {
	readonly ground: Ground;
	readonly shore: readonly number[];
	readonly shelves: readonly (readonly number[])[];
	shells: Shell[] = [];
	/** Vỏ sò Ibuki đã gắn lên lâu đài cát. */
	shelf: { readonly kind: number; readonly at: number }[] = [];
	steps: Step[] = [];
	ripples: Ripple[] = [];
	puffs: Puff[] = [];
	readonly ball = { x: 0, y: BALL, z: 0, vx: 0, vy: 0, vz: 0, turn: [0, 0, 0, 1] as [number, number, number, number] };
	#next = 0;
	/** Lần ngó xem quả bóng còn trong tầm mắt không, và đã khuất mấy lần liền. */
	#watch = 0;
	#lost = 0;

	constructor(readonly layout: ArenaLayout) {
		this.ground = GROUND[layout];
		const { shore, shelves } = SPOTS[`ibuki-${layout}`] as { shore: number[]; shelves: number[][] };
		[this.shore, this.shelves] = [shore, shelves];
		Object.assign(this.ball, this.ground.ball);
	}

	/** Khoảng cách tới mép nước, dương là ngoài biển; trùng với hàm `sea` trong canh.py và arena-beach-gl.ts. */
	sea(x: number, z: number): number {
		const [cx, cz, r] = this.shore;
		const d = x < cx ? cz - r - 0.12 * (cx - x) - z : z > cz ? x - cx - r - 0.12 * (z - cz) : Math.hypot(x - cx, z - cz) - r;
		return d + 0.2 * Math.sin(x * 0.9 + z * 0.7) + 0.1 * Math.sin(x * 2.1 - z * 1.7 + 1.3);
	}
	/** Đáy cát thoải dần ra biển; so với mặt cát khô. */
	depth(x: number, z: number): number {
		const t = Math.max(0, Math.min(1, (this.sea(x, z) + 0.6) / 4.8));
		return -0.62 * t * t * (3 - 2 * t);
	}
	/** Hướng vào bờ. */
	#ashore(x: number, z: number): [number, number] {
		const s = this.sea(x, z);
		const [dx, dz] = [this.sea(x + 0.1, z) - s, this.sea(x, z + 0.1) - s];
		const k = Math.hypot(dx, dz) || 1;
		return [-dx / k, -dz / k];
	}

	blocked(x: number, z: number, body = 0.26): boolean {
		const [half, back, front] = this.ground.board;
		if (Math.abs(x) < half + body && z > back - body && z < front + body) return true;
		return this.ground.blocks.some((it) => Math.hypot(x - it.x, z - it.z) < it.r + body);
	}
	#clear(a: Spot, b: Spot): boolean {
		const n = Math.ceil(gap(a, b) / 0.14);
		for (let i = 1; i < n; i++) if (this.blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
		return true;
	}
	/** Đường đi từ `a` tới `b`: thẳng nếu trống, không thì men theo lối quanh bàn rồi cắt bớt những khúc thừa. */
	route(a: Spot, b: Spot): Spot[] {
		if (this.#clear(a, b)) return [b];
		const { lane } = this.ground;
		const nearest = (p: Spot) => lane.reduce((best, it, i) => {
			const cost = gap(it, p) + (this.#clear(p, it) ? 0 : 6);
			return cost < best.cost ? { i, cost } : best;
		}, { i: 0, cost: Infinity }).i;
		const [i, j] = [nearest(a), nearest(b)];
		const way = [a, ...(i <= j ? lane.slice(i, j + 1) : lane.slice(j, i + 1).reverse()), b];
		const out: Spot[] = [];
		for (let k = 0; k < way.length - 1; ) {
			let far = way.length - 1;
			while (far > k + 1 && !this.#clear(way[k], way[far])) far--;
			out.push(way[far]);
			k = far;
		}
		return out;
	}

	/** Chỗ này Ibuki có đi tới nhặt đồ được không. */
	handy(x: number, z: number): boolean {
		return !this.blocked(x, z, 0.38) && this.sea(x, z) < 0.35 && this.ground.lane.some((it) => gap(it, { x, z }) < 3.2 && this.#clear(it, { x, z }));
	}
	get free(): Shell[] {
		return this.shells.filter((it) => !it.taken);
	}
	#lay(x: number, z: number, now: number, washed: boolean): Shell {
		const [ix, iz] = this.#ashore(x, z);
		const shell: Shell = { x, z, kind: pick([0, 1, 2, 3, 0, 1, 2, 3, 4, 4, 5, 6]), size: between(0.95, 1.15), turn: between(-0.35, 0.35), from: washed ? { x: x - ix * 1.5, z: z - iz * 1.5 } : null, born: now, taken: 0 };
		this.shells.push(shell);
		return shell;
	}
	/** Tìm một chỗ trống cho vỏ sò mới; không có chỗ nào thấy được thì thôi, lát nữa thử lại. */
	wash(now: number, reach: Reach, near?: Spot): Shell | null {
		const [x0, x1, z0, z1] = this.ground.box;
		for (let i = 0; i < 60; i++) {
			const [x, z] = near ? [near.x + between(-0.9, 0.9), near.z + between(-0.9, 0.9)] : [between(x0, x1), between(z0, z1)];
			const s = this.sea(x, z);
			// Phần lớn nằm gần mép nước, thỉnh thoảng mới có một con lấp trong cát
			if (!near && s < -1.2 && i % 3) continue;
			// Sau lưng bàn hay bị khuất nên ưu tiên hai bên hông
			if (!near && Math.abs(x) < 4.6 && Math.random() < 0.7) continue;
			if (!this.handy(x, z) || this.shells.some((it) => gap(it, { x, z }) < 0.8) || !reach(x, z, true)) continue;
			return this.#lay(x, z, now, s > -1.2);
		}
		return null;
	}
	/** Người xem chạm xuống cát thì vỏ sò lộ ra; chạm xuống biển thì sóng đánh một con vào bờ. */
	tap(x: number, z: number, now: number, reach: Reach): Shell | null {
		const s = this.sea(x, z);
		this.puff([x, 0, z], s > 0 ? 'water' : 'sand', now);
		if (this.free.length >= SHELLS) return null;
		if (s < 0.2) return this.handy(x, z) && this.shells.every((it) => gap(it, { x, z }) > 0.5) ? this.#lay(x, z, now, false) : null;
		const [ix, iz] = this.#ashore(x, z);
		const spot = { x: x + ix * (s + 0.5), z: z + iz * (s + 0.5) };
		return gap(spot, { x, z }) < 4.5 ? this.wash(now, reach, spot) : null;
	}

	/** `y` so với mặt cát. */
	puff(spot: readonly [number, number, number], kind: PuffKind, now: number): void {
		this.puffs.push({ at: spot, kind, since: now });
	}
	ripple(x: number, z: number, now: number, big = 1): void {
		this.ripples.push({ x, z, at: now, big });
	}
	/** Một bước chân: trên cát thì để lại dấu, dưới nước thì gợn vòng. */
	tread(x: number, z: number, turn: number, now: number): void {
		const s = this.sea(x, z);
		if (s > 0.12) {
			this.ripple(x, z, now, 0.7);
			return;
		}
		this.steps.push({ x, z, turn, at: now });
		if (this.steps.length > STEPS) this.steps.shift();
	}

	/** Đá quả bóng ra xa điểm (`x`, `z`). */
	kick(x: number, z: number, power: number): void {
		const { ball } = this;
		let [dx, dz] = [ball.x - x, ball.z - z];
		const k = Math.hypot(dx, dz);
		if (k < 0.05) [dx, dz] = [Math.cos(k * 1e4), Math.sin(k * 1e4)];
		else [dx, dz] = [dx / k, dz / k];
		[ball.vx, ball.vz, ball.vy] = [dx * power, dz * power, 1.6 + power * 0.55];
	}
	get rolling(): boolean {
		return Math.hypot(this.ball.vx, this.ball.vz) > 0.25 || this.ball.y > BALL + 0.05;
	}
	#roll(dt: number, now: number): void {
		const { ball } = this;
		const wet = this.sea(ball.x, ball.z) > 0.15;
		ball.vy -= 7 * dt;
		ball.y += ball.vy * dt;
		const low = BALL - (wet ? 0.12 - 0.03 * Math.sin(now / 420) : 0);
		if (ball.y < low) {
			ball.y = low;
			if (ball.vy < -1 && wet) this.puff([ball.x, 0, ball.z], 'water', now);
			if (ball.vy < -0.7) {
				if (wet) this.ripple(ball.x, ball.z, now, 1.3);
				ball.vy *= wet ? -0.25 : -0.58;
			} else ball.vy = 0;
			const drag = Math.exp(-dt * (wet ? 1.5 : 0.85));
			[ball.vx, ball.vz] = [ball.vx * drag, ball.vz * drag];
			if (wet) {
				const [ix, iz] = this.#ashore(ball.x, ball.z);
				[ball.vx, ball.vz] = [ball.vx + ix * dt * 0.6, ball.vz + iz * dt * 0.6];
			}
		}
		let [x, z] = [ball.x + ball.vx * dt, ball.z + ball.vz * dt];
		const bounce = (nx: number, nz: number) => {
			const into = ball.vx * nx + ball.vz * nz;
			if (into < 0) [ball.vx, ball.vz] = [ball.vx - 1.7 * into * nx, ball.vz - 1.7 * into * nz];
		};
		for (const it of this.ground.blocks) {
			const d = Math.hypot(x - it.x, z - it.z);
			const near = it.r + BALL;
			if (d >= near || d < 1e-3) continue;
			const [nx, nz] = [(x - it.x) / d, (z - it.z) / d];
			[x, z] = [it.x + nx * near, it.z + nz * near];
			bounce(nx, nz);
		}
		const [half, back, front] = this.ground.board;
		const [px, pz] = [Math.max(-half, Math.min(half, x)), Math.max(back, Math.min(front, z))];
		const d = Math.hypot(x - px, z - pz);
		if (d < BALL) {
			const [nx, nz] = d > 1e-3 ? [(x - px) / d, (z - pz) / d] : [Math.sign(x) || 1, 0];
			[x, z] = d > 1e-3 ? [px + nx * BALL, pz + nz * BALL] : [Math.sign(x || 1) * (half + BALL), z];
			bounce(nx, nz);
		}
		const [x0, x1, z0, z1] = this.ground.box;
		if (x < x0 || x > x1) bounce(x < x0 ? 1 : -1, 0);
		if (z < z0 || z > z1) bounce(0, z < z0 ? 1 : -1);
		[x, z] = [Math.max(x0, Math.min(x1, x)), Math.max(z0, Math.min(z1, z))];
		// Lăn bao xa thì xoay bấy nhiêu
		const [mx, mz] = [x - ball.x, z - ball.z];
		const far = Math.hypot(mx, mz);
		if (far > 1e-5) {
			const [h, c] = [Math.sin(far / BALL / 2), Math.cos(far / BALL / 2)];
			const [ax, az] = [(mz / far) * h, (-mx / far) * h];
			const [qx, qy, qz, qw] = ball.turn;
			const next = [c * qx + ax * qw - az * qy, c * qy + az * qx - ax * qz, c * qz + az * qw + ax * qy, c * qw - ax * qx - az * qz];
			const k = Math.hypot(...next);
			ball.turn = next.map((v) => v / k) as typeof ball.turn;
		}
		[ball.x, ball.z] = [x, z];
	}

	/** Bóng kẹt ở chỗ không ai thấy thì gió thổi về. */
	#blowBack(): void {
		const { ball, ground: { ball: home } } = this;
		const k = gap(ball, home) || 1;
		[ball.vx, ball.vz] = [((home.x - ball.x) / k) * 2.2, ((home.z - ball.z) / k) * 2.2];
		this.#lost = 0;
	}

	/** Gắn một vỏ sò lên lâu đài, trả về true khi vừa đủ bộ. Đủ rồi thì con tiếp theo bắt đầu một bộ mới. */
	place(kind: number, now: number): boolean {
		if (this.shelf.length >= SHELF) this.shelf = [];
		const [x, y, z] = this.shelves[this.shelf.length];
		this.shelf.push({ kind, at: now });
		this.puff([x, y + 0.62, z], 'star', now);
		return this.shelf.length === SHELF;
	}

	step(dt: number, now: number, reach: Reach): void {
		// Khung hình thưa thì chia nhỏ ra, kẻo bóng lọt qua đồ vật
		for (let left = dt; left > 0; left -= 1 / 60) this.#roll(Math.min(left, 1 / 60), now);
		if (now > this.#watch) {
			this.#watch = now + 1000;
			this.#lost = this.rolling || reach(this.ball.x, this.ball.z) ? 0 : this.#lost + 1;
			if (this.#lost > 4) this.#blowBack();
		}
		this.shells = this.shells.filter((it) => !it.taken || now - it.taken < 400);
		this.steps = this.steps.filter((it) => now - it.at < STEP_LIFE);
		this.ripples = this.ripples.filter((it) => now - it.at < RIPPLE_LIFE);
		this.puffs = this.puffs.filter((it) => now - it.since < 1700);
		if (now < this.#next) return;
		const many = this.free.length;
		this.#next = now + (many < 2 ? 900 : between(3000, 6500));
		if (many < 4) this.wash(now, reach);
	}
}
