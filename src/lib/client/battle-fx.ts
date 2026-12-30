import type * as ThreeNS from 'three';
import type { Shape, Zone } from '#lib/core/chess/battle';
import type { ThreeModule } from './chibi-library';
import type { ChessModels } from './chess-models';
import { loadSheets, Sprites, type Cell, type Sheets, type Sprite, type Vec } from './fx-sprites';
import { DUST, pick, rand, TAU, type Brush, type Ground, type Move, type ThingName } from './fx-tools';
import { PALETTE, type Mark, type Palette, type Style } from './gun-fx';
import { RaidFx } from './raid-fx';

/** Trạng thái đang bám trên người, vẽ lại mỗi khung hình. */
export type Aura = 'shield' | 'frozen' | 'stun' | 'fear' | 'confuse' | 'burn' | 'poison' | 'chill' | 'cheer' | 'wet' | 'void' | 'mend' | 'called' | 'roused';
interface Mover {
	readonly body: ThreeNS.Object3D;
	readonly move: Move;
	readonly done?: () => void;
	age: number;
}
/** Một chiêu EX vừa tung: từ đầu nòng nào, tới đâu, rộng chừng nào. */
export interface Blow {
	readonly shape: Shape;
	readonly style: Style;
	readonly side: 0 | 1;
	readonly muzzle: Vec;
	/** Gốc tính vùng trúng: chỗ người bắn đứng. */
	readonly base: Ground;
	readonly at: Ground;
	readonly size: number;
	readonly deg?: number;
	readonly w?: number;
	/** Điểm cuối đường xuyên, sau khi đã cắt ở mép bàn. */
	readonly end: Ground;
	/** Chiêu của em này có hồi máu. */
	readonly healer: boolean;
	/** Pháo của Tiệc trà: cột sáng vàng rải lông vũ, thay cho lửa cam của Toramaru. */
	readonly gold: boolean;
	/** Mép sau của đội này, nơi pháo và laser ngoài bàn bắn tới. */
	readonly back: number;
}

/** Mỗi kiểu chớp lửa có ba ảnh khác nhau. */
const flare = (kind: Style['gun']['flash']) => `chop-${kind}-${pick([0, 1, 2] as const)}` as const;
/** Lật gương và nghiêng ngẫu nhiên, để các quả nổ cạnh nhau không giống hệt nhau. */
const tilt = (most: number) => (Math.random() < 0.5 ? -1 : 1) * (1 + rand(-most, most));
/** Ngực của học sinh, chỗ đạn thường trúng. */
const CHEST = 0.5;
export const SHIELD_TINT = '#a5dcff';
export const HEAL_TINT = '#43f0a2';
const GOLD: Palette = { fire: '#ffc02e', light: '#ffe07a', smoke: '#d8c9b0' };
const LASER: Palette = { fire: '#38b6ff', light: '#8ae4ff', smoke: '#b9cbe0' };
const FIREWORK = ['#ff6fc4', '#ffe14a', '#6fd3ff'] as const;

/**
 * Diễn mọi hiệu ứng của trận đấu bằng các chuỗi ảnh và vật thể dựng sẵn trong Blender.
 * Lớp này chỉ biết vẽ: bắn từ đâu, trúng chỗ nào là do `ChessStage` bảo.
 */
export class BattleFx {
	readonly #three: ThreeModule;
	readonly #scene: ThreeNS.Scene;
	readonly #sheets: Sheets;
	readonly #things: ReadonlyMap<string, ThreeNS.Object3D>;
	readonly #materials: readonly ThreeNS.Material[];
	/** Vết trên mặt đất, hạt trên không, và hai lớp vẽ lại từng khung hình cho những thứ bám theo người. */
	readonly #floor: Sprites;
	readonly #air: Sprites;
	readonly #ground: Sprites;
	readonly #live: Sprites;
	readonly #lamps: { readonly light: ThreeNS.PointLight; power: number; life: number; age: number }[];
	readonly #movers = new Set<Mover>();
	#later: { at: number; run: () => void }[] = [];
	#now = 0;
	/** Người dùng xin bớt chuyển động thì không chớp sáng cả bàn. */
	readonly #calm: boolean;
	/** Vùng báo đòn, tuyệt kỹ của boss và hộp quà. */
	readonly raid: RaidFx;

	static async create(THREE: ThreeModule, scene: ThreeNS.Scene, models: ChessModels, lamps: readonly ThreeNS.PointLight[], calm: boolean): Promise<BattleFx> {
		const [sheets, things] = await Promise.all([loadSheets(THREE), models.things('/hieu-ung/vat.glb')]);
		return new BattleFx(THREE, scene, sheets, things, lamps, calm);
	}
	private constructor(THREE: ThreeModule, scene: ThreeNS.Scene, sheets: Sheets, things: ThreeNS.Object3D, lamps: readonly ThreeNS.PointLight[], calm: boolean) {
		this.#three = THREE;
		this.#scene = scene;
		this.#sheets = sheets;
		this.#calm = calm;
		const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
		const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
		const water = new THREE.MeshPhongMaterial({ color: '#d9e2ec', vertexColors: true, specular: '#2f5878', shininess: 60, transparent: true });
		this.#materials = [solid, lit, water];
		things.updateMatrixWorld(true);
		things.traverse((node) => {
			const mesh = node as ThreeNS.Mesh;
			if (!mesh.isMesh) return;
			const { name } = mesh.material as ThreeNS.Material;
			mesh.material = name === 'VatSang' ? lit : name === 'VatNuoc' ? water : solid;
			if (name === 'VatNuoc') this.#thin(mesh);
		});
		this.#things = new Map([...things.children].map((it) => [it.name, it]));
		this.#floor = new Sprites(THREE, sheets, 256, -1);
		this.#ground = new Sprites(THREE, sheets, 96, -1);
		this.#air = new Sprites(THREE, sheets, 4096, 3);
		this.#live = new Sprites(THREE, sheets, 512, 4);
		this.#lamps = lamps.map((light) => ({ light, power: 0, life: 1, age: 1 }));
		scene.add(this.#floor.mesh, this.#ground.mesh, this.#air.mesh, this.#live.mesh);
		const brush: Brush = {
			calm,
			put: (it) => this.#put(it),
			mark: (it) => this.#mark(it),
			live: (it) => this.#live.add(it, this.#now),
			glow: (...it) => this.#glow(...it),
			smoke: (...it) => this.#smoke(...it),
			sparks: (...it) => this.#sparks(...it),
			ring: (...it) => this.#ring(...it),
			lamp: (...it) => this.#lamp(...it),
			sign: (...it) => this.sign(...it),
			blast: (...it) => this.blast(...it),
			thing: (name) => this.thing(name),
			send: (...it) => this.#send(...it),
			after: (...it) => this.after(...it)
		};
		this.raid = new RaidFx(THREE, scene, brush);
	}

	/* ---------- Đồng hồ ---------- */

	/** Gọi đầu mỗi khung hình, trước khi vẽ các trạng thái bám theo người. */
	begin(dt: number): void {
		this.#now += dt;
		this.#ground.rewind();
		this.#live.rewind();
		const due = this.#later.filter((it) => it.at <= this.#now);
		if (due.length) {
			this.#later = this.#later.filter((it) => it.at > this.#now);
			for (const it of due) it.run();
		}
		for (const it of [...this.#movers]) {
			it.age += dt;
			if (it.move(it.age, it.body, dt)) continue;
			it.body.removeFromParent();
			this.#movers.delete(it);
			it.done?.();
		}
		this.raid.draw(dt);
		for (const it of this.#lamps) {
			it.age += dt;
			it.light.intensity = it.age < it.life ? it.power * (1 - it.age / it.life) ** 2 : 0;
		}
	}
	/** Gửi mọi hạt lên card đồ họa, ngay trước khi vẽ. */
	end(): void {
		for (const it of [this.#floor, this.#ground, this.#air, this.#live]) it.send(this.#now);
	}
	get busy(): boolean {
		return this.#air.busy(this.#now) || this.#floor.busy(this.#now) || this.#movers.size > 0 || this.#later.length > 0 || this.raid.busy;
	}
	after(seconds: number, run: () => void): void {
		if (seconds <= 0) run();
		else this.#later.push({ at: this.#now + seconds, run });
	}
	clear(): void {
		this.#later = [];
		for (const it of this.#movers) it.body.removeFromParent();
		this.#movers.clear();
		for (const it of [this.#floor, this.#ground, this.#air, this.#live]) it.clear();
		for (const it of this.#lamps) it.light.intensity = it.power = 0;
		this.raid.clear();
		this.#now = 0;
	}
	dispose(): void {
		this.clear();
		for (const it of [this.#floor, this.#ground, this.#air, this.#live]) it.dispose();
		for (const it of this.#things.values()) it.traverse((node) => (node as ThreeNS.Mesh).geometry?.dispose());
		for (const it of this.#materials) it.dispose();
		this.raid.dispose();
		this.#sheets.dispose();
	}

	/* ---------- Vật liệu cơ bản ---------- */

	/** Một bản của vật dựng sẵn, bọc trong nhóm riêng để xoay và phóng thoải mái. */
	thing(name: ThingName): ThreeNS.Group {
		const group = new this.#three.Group();
		const body = this.#things.get(name);
		if (body) group.add(body.clone());
		return group;
	}
	/** Lưng con sóng mỏng dần về phía đuôi, tới sát mặt sân thì trong veo. */
	#thin(mesh: ThreeNS.Mesh): void {
		const at = mesh.geometry.getAttribute('position');
		const color = mesh.geometry.getAttribute('color');
		const tones = new Float32Array(at.count * 4);
		const spot = new this.#three.Vector3();
		for (let i = 0; i < at.count; i++) {
			const { z } = spot.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
			tones.set([color.getX(i), color.getY(i), color.getZ(i), Math.min(0.94, Math.max(0, (z + 2.65) / 1.7) ** 1.3)], i * 4);
		}
		mesh.geometry.setAttribute('color', new this.#three.BufferAttribute(tones, 4));
	}
	#send(body: ThreeNS.Object3D, move: Move, done?: () => void): void {
		move(0, body, 0);
		this.#scene.add(body);
		this.#movers.add({ body, move, done, age: 0 });
	}
	#put(it: Sprite): void {
		this.#air.add(it, this.#now);
	}
	#mark(it: Sprite): void {
		this.#floor.add({ mode: 'flat', ...it }, this.#now);
	}
	/** Rọi sáng những em đứng gần chỗ nổ. */
	#lamp([x, y, z]: Vec, color: string, power: number, life: number): void {
		if (this.#calm) return;
		const lamp = this.#lamps.reduce((best, it) => (it.age / it.life > best.age / best.life ? it : best));
		lamp.light.position.set(x, y + 0.4, z + 0.3);
		lamp.light.color.set(color);
		Object.assign(lamp, { power: power * 0.3, life, age: 0 });
	}
	#glow(at: Vec, size: number, tint: string, life: number, more: Partial<Sprite> = {}): void {
		this.#put({ cell: 'dom', at, size, tint, life, fade: 0.8, glow: 0.75, ...more });
	}
	#smoke(at: Vec, size: number, tone: string, more: Partial<Sprite> = {}): void {
		this.#put({ cell: 'khoi', at, size, tone, life: rand(0.7, 1), alpha: 0.6, from: 0.22, turn: rand(-0.6, 0.6), spin: rand(-0.5, 0.5), rise: 0.1, fade: 0.5, vel: [rand(-0.15, 0.15), 0.35, rand(-0.1, 0.1)], drag: 1.2, ...more });
	}
	/** Tia lửa văng ra; `way` là hướng văng chính nếu có. */
	#sparks([x, y, z]: Vec, many: number, tint: string, fast: number, size = 0.05, way?: Vec): void {
		for (let i = 0; i < many; i++) {
			const [turn, up, v] = [rand(0, TAU), rand(-0.1, 1), rand(0.45, 1) * fast];
			const flat = Math.sqrt(Math.max(0, 1 - up * up));
			const vel: Vec = way ? [(way[0] + Math.cos(turn) * 0.75) * v, (way[1] + up * 0.8) * v, (way[2] + Math.sin(turn) * 0.75) * v] : [Math.cos(turn) * flat * v, up * v, Math.sin(turn) * flat * v];
			this.#put({ cell: 'vet', mode: 'along', at: [x, y, z], vel, gravity: 6, drag: 2.2, life: rand(0.22, 0.48), size: size * rand(0.7, 1.2), grow: 0.4, long: 4.5, tint, glow: 0.7, fade: 0.4, near: 0.3 });
		}
	}
	/** Dấu ấn riêng của học sinh văng ra từ chỗ này. */
	sign([x, y, z]: Vec, { cell, drift, tints, size }: Mark, many: number, power = 1): void {
		for (let i = 0; i < many; i++) {
			const turn = rand(0, TAU);
			const [cx, cz] = [Math.cos(turn), Math.sin(turn) * 0.8];
			const base = { cell, at: [x + cx * 0.08, y + rand(-0.1, 0.12), z + cz * 0.08] as Vec, size: size * rand(0.75, 1.2), tint: pick(tints), turn: rand(-0.7, 0.7), glow: 0.7, near: 0.45 };
			if (drift === 'burst') {
				const v = rand(1.5, 3.2) * power;
				this.#put({ ...base, vel: [cx * v, rand(0.2, 1.7) * power, cz * v], drag: 4.5, gravity: 1.2, life: rand(0.45, 0.75), grow: 0.5, spin: rand(-8, 8), fade: 0.45 });
			} else if (drift === 'drop') {
				const v = rand(0.5, 1.5) * power;
				this.#put({ ...base, vel: [cx * v, rand(1.4, 2.7) * power, cz * v], gravity: 7.5, life: rand(0.5, 0.8), grow: 0.65, spin: rand(-3, 3), fade: 0.25 });
			} else if (drift === 'float') {
				const v = rand(0.3, 1) * power;
				this.#put({ ...base, vel: [cx * v, rand(0.7, 1.3), cz * v], drag: 1.6, life: rand(0.75, 1.15), grow: 1.15, spin: rand(-0.8, 0.8), rise: 0.12, fade: 0.4 });
			} else {
				const v = rand(0.7, 1.7) * power;
				this.#put({ ...base, vel: [cx * v, rand(1, 2.1) * power, cz * v], drag: 2.4, gravity: 1.5, life: rand(1, 1.6), flip: rand(4, 8), spin: rand(-2.4, 2.4), fade: 0.3 });
			}
		}
	}
	#ring({ x, z }: Ground, from: number, to: number, tint: string, life: number, more: Partial<Sprite> = {}): void {
		this.#mark({ cell: 'song', at: [x, 0.03, z], size: from, grow: to / from, tint, life, glow: 0.55, fade: 0.8, turn: rand(0, TAU), ...more });
	}

	/* ---------- Súng ---------- */

	/** Lửa đầu nòng, khói và vỏ đạn. */
	#muzzle({ gun, fire, light, smoke }: Style, at: Vec, way: Vec, k = 1): void {
		const size = gun.flare * k * rand(0.88, 1.14);
		this.#put({ cell: flare(gun.flash), mode: 'flash', at, to: way, size, grow: 1.12, life: gun.flash === 'thap' ? 0.12 : 0.075, turn: Math.random() < 0.5 ? -1 : 1, tint: fire, fade: 0.55, near: 0.25 });
		this.#glow(at, size * 0.85, light, 0.11, { near: 0.2 });
		if (gun.smoke > 0.2 || Math.random() < gun.smoke * 3) {
			const many = gun.smoke > 0.45 ? 3 : 1;
			for (let i = 0; i < many; i++) {
				const v = rand(0.4, 1.5) * (many > 1 ? 1 + i * 0.5 : 0.7);
				this.#smoke(at, (0.13 + gun.smoke * 0.24) * k * rand(0.8, 1.2), smoke, { vel: [way[0] * v, way[1] * v + 0.35, way[2] * v], drag: 3, alpha: 0.32 + gun.smoke * 0.3, life: rand(0.45, 0.8), grow: 1.5 });
			}
		}
		if (gun.casing) {
			// Vỏ đạn văng sang phải tay cầm súng
			const v = rand(0.7, 1.3);
			const far = gun.casing === 'vo-ghem' ? 0.13 : 0.085 + gun.width * 0.15;
			this.#put({ cell: gun.casing, at: [at[0] - way[0] * 0.3, at[1] + 0.03, at[2] - way[2] * 0.3], vel: [-way[2] * v - way[0] * 0.3, rand(1.5, 2.2), way[0] * v - way[2] * 0.3], gravity: 8, life: rand(0.8, 1.1), size: far, spin: rand(9, 20) * (Math.random() < 0.5 ? -1 : 1), fade: 0.2, near: 0.2 });
		}
	}
	/** Đạn trúng người hoặc trúng đất. */
	#impact({ gun, fire, light, smoke, mark }: Style, at: Vec, way: Vec, k = 1, signs = 1): void {
		const hit = gun.hit * k;
		const back: Vec = [-way[0] * 0.7, 0.35, -way[2] * 0.7];
		this.#put({ cell: 'loe', at, size: hit * 0.95, grow: 0.5, life: 0.16, turn: rand(0, 1.57), tint: light, glow: 0.7, fade: 0.6, near: 0.5 });
		this.#glow(at, hit * 0.8, fire, 0.14, { near: 0.45 });
		this.#sparks(at, Math.round(2 + hit * 5), light, 1.8 + hit * 2.2, 0.03 + hit * 0.022, back);
		if (hit > 0.5) this.#smoke(at, 0.1 + hit * 0.13, smoke, { alpha: 0.4, life: rand(0.35, 0.55), near: 0.35 });
		if (hit >= 1) {
			this.#put({ cell: 'song', at, size: hit * 0.35, grow: 2.6, life: 0.22, tint: light, alpha: 0.4, glow: 0.7, fade: 0.9, near: 0.5 });
			this.#ring({ x: at[0], z: at[2] }, 0.3, hit * 1.15, light, 0.3, { alpha: 0.7 });
			this.#lamp(at, fire, 3, 0.18);
		}
		if (signs) this.sign(at, mark, signs, 0.7 + hit * 0.35);
	}
	/** Một phát súng, trả về số giây tới lúc trúng. */
	shot(style: Style, at: Vec, to: Vec, k = 1, signs = 1): number {
		const { gun } = style;
		const [dx, dy, dz] = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
		const far = Math.hypot(dx, dy, dz) || 1;
		const way: Vec = [dx / far, dy / far, dz / far];
		if (gun.way === 'ray') return this.#ray(style, at, to, way, k, signs);
		if (gun.way === 'stream') return this.#stream(style, at, to, far, k);
		if (gun.way === 'lob') return this.#lob(style, at, to, way, far, k);
		if (gun.way === 'rocket') return this.#rocket(style, at, to, way, far, k);
		if (gun.way === 'mortar') return this.#mortar(style, at, to, k);
		this.#muzzle(style, at, way, Math.sqrt(k));
		if (gun.width > 0.2) this.#lamp(at, style.fire, 3, 0.16);
		const [sx, sz] = [-way[2], way[0]];
		let last = 0;
		for (let i = 0; i < gun.pellets; i++) {
			const [side, up] = [rand(-1, 1) * gun.spread * far, rand(-0.6, 0.6) * gun.spread * far];
			const reach = gun.pellets > 1 ? rand(0.85, 1.12) : 1;
			const end: Vec = [at[0] + (dx + sx * side) * reach, Math.max(0.05, at[1] + (dy + up) * reach), at[2] + (dz + sz * side) * reach];
			const speed = gun.speed * (gun.pellets > 1 ? rand(0.85, 1.1) : 1);
			const fly = (far * reach) / speed;
			this.#put({ cell: 'vet', mode: 'tracer', at, to: end, size: gun.width * k, long: gun.tail, speed, life: fly + gun.tail / speed, tint: style.light, glow: 0.45, fade: 0 });
			last = Math.max(last, fly);
			// Chùm đạn ghém chỉ vài viên tóe lửa cho khỏi rối
			if (i < 3) this.after(fly, () => this.#impact(style, end, way, k * (gun.pellets > 1 ? 0.8 : 1), i ? 0 : signs));
		}
		if (gun.flash === 'thap') {
			// Vệt đạn của súng bắn tỉa còn đọng lại trên không, kèm vòng khí bung ra ở đầu nòng
			this.#put({ cell: 'tia', mode: 'beam', at, to, size: gun.width * 1.15 * k, grow: 0.3, life: 0.42, wait: far / gun.speed / 2, alpha: 0.75, tint: style.light, glow: 0.6, fade: 1 });
			this.#put({ cell: 'song', at, size: 0.16 * gun.flare, grow: 3.6, life: 0.2, tint: style.light, alpha: 0.7, glow: 0.6, fade: 0.9 });
		}
		return last;
	}
	/** Tia năng lượng: các đốm sáng tụ về nòng rồi phụt ra một luồng thẳng. */
	#ray(style: Style, at: Vec, to: Vec, way: Vec, k: number, signs: number): number {
		const { gun, fire, light } = style;
		const wide = gun.width * k;
		const charge = 0.1;
		for (let i = 0; i < 7; i++) {
			const [a, up] = [rand(0, TAU), rand(-0.3, 0.6)];
			const from: Vec = [at[0] + Math.cos(a) * 0.45, at[1] + up, at[2] + Math.sin(a) * 0.45];
			this.#put({ cell: 'dom', at: from, vel: [(at[0] - from[0]) / charge, (at[1] - from[1]) / charge, (at[2] - from[2]) / charge], life: charge, size: 0.12, tint: light, glow: 0.8, fade: 0, near: 0.2 });
		}
		this.#glow(at, wide * 2.4, light, 0.34, { rise: 0.25, near: 0.25 });
		this.after(charge, () => {
			this.#put({ cell: 'loe', at, size: wide * 3.4, grow: 0.6, life: 0.3, tint: light, glow: 0.8, fade: 0.7, near: 0.3 });
			this.#put({ cell: 'tia', mode: 'beam', at, to, size: wide * 1.5, grow: 0.25, life: 0.3, tint: fire, alpha: 0.95, glow: 0.45, fade: 0.7 });
			this.#put({ cell: 'tia', mode: 'beam', at, to, size: wide * 0.6, grow: 0.15, life: 0.36, tint: '#ffffff', glow: 0.7, fade: 0.6 });
			for (let i = 1; i < 4; i++) {
				const t = i / 4;
				this.#put({ cell: 'song', at: [at[0] + (to[0] - at[0]) * t, at[1] + (to[1] - at[1]) * t, at[2] + (to[2] - at[2]) * t], wait: t * 0.07, size: wide * 0.8, grow: 2.6, life: 0.26, tint: light, alpha: 0.8, glow: 0.7, fade: 0.9 });
			}
			this.#lamp(to, light, 4 * k, 0.3);
			this.#impact(style, to, way, k, signs + 2);
		});
		return charge;
	}
	/** Một lưỡi lửa bay theo luồng phun, càng xa càng nở to, tới cuối thì hóa khói. */
	#tongue(at: Vec, vel: Vec, life: number, wide: number, { fire, light, smoke }: Palette, wait: number): void {
		this.#put({ cell: 'lua', mode: 'along', wait, at, vel, drag: 0.5, life, size: 0.13 * wide, grow: rand(4.2, 5.6), long: rand(1.5, 2), turn: rand(-1, 1), loop: rand(1.2, 2), from: Math.random(), tint: fire, tone: smoke, alpha: 0.9, rise: 0.05, fade: 0.4, near: 0.25 });
		if (Math.random() < 0.5) this.#glow(at, 0.22 * wide, light, life * 0.9, { wait, vel, drag: 0.5, grow: 4, alpha: 0.32, near: 0.2 });
		if (Math.random() < 0.28) this.#smoke([at[0] + vel[0] * life * 0.8, at[1] + vel[1] * life * 0.8 + 0.1, at[2] + vel[2] * life * 0.8], 0.24 * wide, smoke, { wait: wait + life * 0.8, alpha: 0.4 });
	}
	/** Luồng lửa phun liên tục một lúc. */
	#stream(style: Style, at: Vec, to: Vec, far: number, k: number): number {
		const { fire } = style;
		const [dx, dy, dz] = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
		for (let i = 0; i < 20; i++) {
			const life = rand(0.32, 0.44);
			const v = 1.12 / life;
			const s = 0.15 * far;
			this.#tongue(at, [dx * v + rand(-s, s), dy * v + rand(0, 0.4), dz * v + rand(-s, s)], life, k, style, i * 0.023);
			if (i % 3 === 0) this.after(0.25 + i * 0.035, () => this.#sparks(to, 3, fire, 2, 0.05));
		}
		this.#glow(at, 0.5, fire, 0.5);
		this.after(0.3, () => {
			this.#lamp(to, fire, 4, 0.5);
			this.#mark({ cell: 'chay', at: [to[0], 0.015, to[2]], size: 0.9, life: 2.4, tint: '#1c1022', alpha: 0.4, glow: 0, core: 0, fade: 0.5, turn: rand(0, TAU) });
		});
		return 0.28;
	}
	#lob(style: Style, at: Vec, to: Vec, way: Vec, far: number, k: number): number {
		const fly = Math.max(0.26, far / style.gun.speed);
		const high = 0.35 + far * 0.2;
		this.#muzzle(style, at, [way[0] * 0.8, 0.6, way[2] * 0.8], Math.sqrt(k));
		const body = this.thing('luu-dan');
		body.scale.setScalar(1.5 * Math.sqrt(k));
		let puff = 0;
		this.#send(body, (age, it, dt) => {
			const t = Math.min(1, age / fly);
			it.position.set(at[0] + (to[0] - at[0]) * t, at[1] + (0.1 - at[1]) * t + Math.sin(t * Math.PI) * high, at[2] + (to[2] - at[2]) * t);
			it.rotation.set(age * 17, Math.atan2(way[0], way[2]), 0);
			if ((puff += dt) > 0.022) {
				puff = 0;
				const { x, y, z } = it.position;
				this.#smoke([x, y, z], 0.07, '#e8e4ee', { vel: [0, 0.12, 0], alpha: 0.4, life: 0.34, grow: 1.6 });
				this.#glow([x, y, z], 0.16, style.light, 0.16);
			}
			return age < fly;
		}, () => this.blast({ x: to[0], z: to[2] }, style.gun.hit * k, style, style.mark));
		return fly;
	}
	#rocket(style: Style, at: Vec, to: Vec, way: Vec, far: number, k: number): number {
		const fly = Math.max(0.24, far / style.gun.speed);
		this.#muzzle(style, at, way, Math.sqrt(k));
		// Luồng khí phụt ngược ra sau lưng người bắn
		const rear: Vec = [at[0] - way[0] * 0.85, at[1] + 0.05, at[2] - way[2] * 0.85];
		this.#put({ cell: flare('xoe'), mode: 'flash', at: rear, to: [-way[0], -way[1], -way[2]], size: 0.9 * k, life: 0.12, tint: style.fire, fade: 0.5 });
		for (let i = 0; i < 4; i++) this.#smoke(rear, 0.16 * k * rand(0.8, 1.3), '#eee9ee', { vel: [-way[0] * rand(0.8, 2.6) + rand(-0.3, 0.3), rand(0.1, 0.5), -way[2] * rand(0.8, 2.6) + rand(-0.3, 0.3)], drag: 3.4, life: rand(0.6, 0.9), alpha: 0.5, grow: 1.8 });
		const body = this.thing('ten-lua');
		body.scale.setScalar(1.35 * Math.sqrt(k));
		let last = 0;
		const spot = (t: number): Vec => {
			const e = t * (0.55 + 0.45 * t);
			return [at[0] + (to[0] - at[0]) * e, at[1] + (0.3 - at[1]) * e + Math.sin(e * Math.PI) * 0.32, at[2] + (to[2] - at[2]) * e];
		};
		this.#send(body, (age, it) => {
			const t = Math.min(1, age / fly);
			const [x, y, z] = spot(t);
			it.position.set(x, y, z);
			it.lookAt(...spot(Math.min(1, t + 0.04)));
			it.rotateZ(age * 12);
			for (; last < t; last += 0.11 / far) {
				const [px, py, pz] = spot(last);
				this.#smoke([px, py, pz], 0.1 * k * rand(0.85, 1.25), '#f1edf2', { vel: [rand(-0.12, 0.12), rand(0.02, 0.2), rand(-0.12, 0.12)], life: rand(0.5, 0.8), alpha: 0.62, grow: 2 });
				this.#put({ cell: 'dom', at: [px, py, pz], size: 0.26 * k, grow: 0.2, life: 0.14, tint: style.fire, glow: 0.7, fade: 0.8 });
			}
			const tail: Vec = [x - way[0] * 0.24, y, z - way[2] * 0.24];
			this.#live.add({ cell: 'lua', mode: 'flash', at: tail, to: [-way[0], -way[1], -way[2]], size: 0.2 * k, long: rand(1.6, 2.2), life: 9, loop: 3, tint: style.fire, near: 0.1 }, this.#now);
			this.#live.add({ cell: 'loe', at: tail, size: rand(0.35, 0.5) * k, life: 9, tint: style.light, glow: 0.7 }, this.#now);
			return age < fly;
		}, () => this.blast({ x: to[0], z: to[2] }, style.gun.hit * k, style, style.mark));
		return fly;
	}
	#mortar(style: Style, at: Vec, to: Vec, k: number): number {
		this.#muzzle(style, at, [0, 1, 0], Math.sqrt(k));
		const body = this.thing('dan-coi');
		body.scale.setScalar(1.2);
		this.#send(body, (age, it) => {
			it.position.set(at[0], at[1] + age * 17, at[2]);
			it.rotation.set(-Math.PI / 2, 0, 0);
			return age < 0.24;
		});
		return 0.16 + this.fall({ x: to[0], z: to[2] }, style.gun.hit * k, style, style.mark, 0.16, 0.24);
	}
	/** Một quả đạn rơi từ trên trời xuống rồi nổ; trả về số giây tới lúc chạm đất. */
	fall(at: Ground, r: number, pal: Palette, sign: Mark | null, wait = 0, time = 0.26, lean = rand(-0.7, 0.7)): number {
		this.#mark({ cell: 'ngam', at: [at.x, 0.02, at.z], size: r * 2.6, grow: 0.72, life: wait + time, tint: pal.light, alpha: 0.9, glow: 0.35, spin: 2.4, rise: 0.25, fade: 0.12 });
		this.after(wait, () => {
			const body = this.thing('dan-coi');
			body.scale.setScalar(1 + r * 0.45);
			const high = 5;
			let puff = 0;
			this.#send(body, (age, it, dt) => {
				const t = Math.min(1, age / time);
				it.position.set(at.x + lean * (1 - t), high * (1 - t) + 0.1, at.z - 0.5 * (1 - t));
				it.lookAt(at.x, 0, at.z);
				if ((puff += dt) > 0.012) {
					puff = 0;
					const { x, y, z } = it.position;
					this.#smoke([x, y + 0.2, z], 0.08 + r * 0.03, '#efeaf0', { vel: [0, 0.1, 0], life: 0.42, alpha: 0.5, grow: 1.7 });
				}
				return age < time;
			}, () => this.blast(at, r, pal, sign));
		});
		return wait + time;
	}

	/* ---------- Nổ ---------- */

	/** Vụ nổ; `r` là bán kính tính bằng ô. Dưới 0,8 dùng quả nổ nhỏ. */
	blast(at: Ground, r: number, pal: Palette, sign: Mark | null, near = 0.3): void {
		const { x, z } = at;
		const big = r >= 0.8;
		const tone = pal.smoke;
		if (big) {
			const size = 0.38 + r * 0.42;
			this.#put({ cell: 'no-lon', mode: 'stand', at: [x, 0, z], size, life: 0.72 + r * 0.18, turn: tilt(0.25), tint: pal.fire, tone, alpha: 0.88, until: 0.85, fade: 0.4, near });
			this.#mark({ cell: 'bui', mode: 'stand', low: true, at: [x, 0.02, z], size: 0.55 + r * 0.32, life: 0.8, tone: DUST, alpha: 0.7, fade: 0.5 });
		} else {
			this.#put({ cell: 'no-nho', mode: 'stand', at: [x, 0, z], size: (0.35 + r * 0.95) * rand(0.88, 1.12), life: (0.5 + r * 0.3) * rand(0.88, 1.12), turn: tilt(0.6), tint: pal.fire, tone, alpha: 0.85, until: 0.88, fade: 0.4, near });
		}
		const y = 0.12 + r * 0.2;
		if (!this.#calm) this.#glow([x, y + 0.1, z], 1.2 + r * 1.7, pal.light, 0.15, { near, alpha: 0.9 });
		this.#mark({ cell: 'dom', at: [x, 0.02, z], size: 1.4 + r * 2.4, life: 0.4, tint: pal.fire, glow: 0.6, core: 0.4, fade: 0.9 });
		this.#ring(at, 0.35, 0.9 + r * 1.9, pal.light, 0.32 + r * 0.1);
		this.#mark({ cell: 'chay', at: [x, 0.014, z], size: 0.7 + r * 1.35, life: 2.6, tint: '#1c1022', alpha: 0.5, glow: 0, core: 0, fade: 0.55, rise: 0.04, turn: rand(0, TAU) });
		this.#sparks([x, y, z], Math.round(7 + r * 11), pal.light, 3 + r * 2.4, 0.05 + r * 0.018);
		for (let i = 0; i < 2 + r * 5; i++) {
			const turn = rand(0, TAU);
			const v = rand(0.8, 2.2) * (0.6 + r * 0.55);
			this.#put({ cell: 'da', at: [x, 0.15, z], vel: [Math.cos(turn) * v, rand(1.8, 3.8) * (0.7 + r * 0.25), Math.sin(turn) * v], gravity: 9, life: rand(0.6, 0.95), size: rand(0.05, 0.11), spin: rand(-14, 14), tint: pick(['#8d7f88', '#b3a394', '#6b6072']), fade: 0.2, near: 0.3 });
		}
		if (sign) this.sign([x, y + 0.2, z], sign, Math.round(3 + r * 5), 1 + r * 0.45);
		this.#lamp([x, 0.4, z], pal.fire, 5 + r * 5, 0.3 + r * 0.15);
	}
	/** Vòng lực tỏa ra quanh người chứ không nổ: tiếp đất, gầm lên, tung hiệu ứng xấu cho cả vùng. */
	#pulse({ x, z }: Ground, r: number, pal: Palette, sign: Mark): void {
		for (let i = 0; i < 3; i++) this.#ring({ x, z }, 0.3, 1 + r * 2, pal.light, 0.42, { wait: i * 0.08, alpha: 1 - i * 0.25 });
		this.#mark({ cell: 'bui', mode: 'stand', low: true, at: [x, 0.02, z], size: 0.5 + r * 0.3, life: 0.8, tone: DUST, alpha: 0.75, fade: 0.5 });
		this.#mark({ cell: 'dom', at: [x, 0.02, z], size: 1.6 + r * 2, life: 0.45, tint: pal.fire, core: 0.3, fade: 0.9 });
		for (let i = 0; i < 6 + r * 5; i++) {
			const turn = rand(0, TAU);
			const far = rand(0.3, 0.6 + r);
			this.after(far * 0.1, () => this.sign([x + Math.cos(turn) * far, 0.25, z + Math.sin(turn) * far], sign, 1));
		}
		this.#lamp([x, 0.3, z], pal.fire, 5, 0.35);
	}

	/* ---------- Chiêu EX ---------- */

	/** Vòng phép dưới chân và cột sáng khi bắt đầu tung chiêu. */
	cast(at: Ground, { fire, light, mark }: Style, seconds: number): void {
		const { x, z } = at;
		const life = Math.max(0.5, seconds);
		this.#mark({ cell: 'vong-ex', at: [x, 0.02, z], size: 1.75, life, tint: light, glow: 0.3, core: 0.6, spin: 1.1, rise: 0.12, fade: 0.2, turn: rand(0, TAU) });
		this.#ring(at, 1.9, 0.5, light, 0.3, { alpha: 0.8 });
		this.#put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: 1.35, life: 0.7, tint: light, alpha: 0.6, glow: 0.75, core: 0.3, rise: 0.15, fade: 0.6, near: -0.2 });
		for (let i = 0; i < 12; i++) {
			const turn = rand(0, TAU);
			const far = rand(0.35, 0.75);
			this.#put({ cell: 'vet', mode: 'along', wait: rand(0, life * 0.55), at: [x + Math.cos(turn) * far, 0.05, z + Math.sin(turn) * far], vel: [0, rand(1.3, 2.6), 0], life: rand(0.35, 0.6), size: 0.05, long: 6, tint: light, glow: 0.7, rise: 0.2, fade: 0.5 });
		}
		this.#put({ cell: 'loe', at: [x, 1.02, z], wait: 0.05, size: 0.9, grow: 0.3, life: 0.32, tint: light, glow: 0.8, fade: 0.7, spin: 2, near: 0.5 });
		this.after(0.12, () => this.sign([x, 0.6, z], mark, 5));
		this.#lamp([x, 0.5, z], fire, 3.5, 0.45);
	}
	/** Diễn một chiêu, trả về số giây tới lúc trúng để chữ số sát thương hiện đúng lúc. */
	blow(it: Blow): number {
		const { style, at, size, muzzle, base } = it;
		const { gun, mark } = style;
		const chest: Vec = [at.x, CHEST, at.z];
		const far = Math.hypot(at.x - base.x, at.z - base.z) || 1;
		const [ux, uz] = [(at.x - base.x) / far, (at.z - base.z) / far];
		const heavy = gun.way !== 'line' && gun.way !== 'ray';
		switch (it.shape) {
			case 'ring': {
				if (Math.hypot(at.x - base.x, at.z - base.z) < 0.4) {
					this.#pulse(at, size, style, mark);
					return 0;
				}
				const fly = heavy ? this.shot({ ...style, gun: { ...gun, hit: Math.min(1.6, 0.35 + size * 0.75) } }, muzzle, chest) : this.fall(at, Math.min(2.2, 0.2 + size * 0.8), style, mark, 0, 0.2);
				// Vùng rộng thì có thêm những quả nổ nhỏ lan ra
				for (let i = 0; size > 1.2 && i < Math.min(9, size * 3); i++) {
					const [turn, d] = [i * 2.4 + rand(-0.4, 0.4), size * Math.sqrt(rand(0.2, 1))];
					this.after(fly + 0.05 + i * 0.05, () => this.blast({ x: at.x + Math.cos(turn) * d, z: at.z + Math.sin(turn) * d * 0.9 }, rand(0.35, 0.6), style, i % 2 ? null : mark));
				}
				return fly;
			}
			case 'shot': {
				const k = Math.min(2, 0.9 + size * 0.45);
				let fly = 0;
				if (gun.way === 'line' && gun.flash !== 'thap' && gun.pellets === 1) {
					// Súng tự động nã một tràng, viên cuối là viên nặng nhất
					for (let i = 0; i < 4; i++) this.after(i * 0.035, () => this.shot(style, muzzle, [chest[0] + rand(-0.14, 0.14), CHEST + rand(-0.15, 0.15), chest[2]], k * 0.8, i === 3 ? 0 : 1));
					fly = this.shot(style, muzzle, chest, k * 1.25, 3);
				} else fly = this.shot(style, muzzle, chest, k * (gun.pellets > 1 ? 1.35 : 1.15), 4);
				if (!heavy) this.after(fly, () => {
					this.#ring(at, 0.35, 0.8 + size * 0.7, style.light, 0.36);
					if (size > 1.1) this.blast(at, Math.min(0.75, size * 0.42), style, null);
				});
				if (it.deg) {
					// Phần còn lại xuyên qua mục tiêu, tỏa ra phía sau
					const open = (it.deg * Math.PI) / 360;
					const turn = Math.atan2(at.z - muzzle[2], at.x - muzzle[0]);
					this.after(fly, () => {
						for (let i = 0; i < 11; i++) {
							const a = turn + rand(-open, open);
							const d = size * rand(0.6, 1);
							const end: Vec = [at.x + Math.cos(a) * d, rand(0.15, 0.6), at.z + Math.sin(a) * d];
							this.#put({ cell: 'vet', mode: 'tracer', at: chest, to: end, size: 0.1, long: 0.7, speed: 15, life: d / 15 + 0.05, tint: style.light, glow: 0.45, fade: 0 });
							if (i % 2) this.#smoke(end, 0.2, style.smoke, { wait: d / 15, alpha: 0.5 });
						}
					});
				}
				return fly;
			}
			case 'line':
				return this.#lane(it, ux, uz);
			case 'cone':
				return this.#cone(it, ux, uz);
			case 'arc': {
				const open = ((it.deg ?? 60) * Math.PI) / 180;
				const turn = Math.atan2(uz, ux);
				const many = Math.max(3, Math.round((open * far) / 0.75));
				for (let i = 0; i < many; i++) {
					const a = turn + (i / (many - 1) - 0.5) * open;
					this.#spread(it, { x: base.x + Math.cos(a) * far, z: base.z + Math.sin(a) * far }, i * 0.045, 0.62);
				}
				return 0.1;
			}
			case 'band': {
				const many = Math.max(3, Math.round((size * 2) / 0.8));
				for (let i = 0; i < many; i++) {
					const s = (i / (many - 1) - 0.5) * 2 * size;
					this.#spread(it, { x: at.x - uz * s, z: at.z + ux * s }, Math.abs(s) * 0.05, 0.62);
				}
				return 0.08;
			}
			case 'cross': {
				this.blast(at, 0.8, style, mark);
				for (const [cx, cz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
					const end: Vec = [at.x + cx * size, 0.12, at.z + cz * size];
					this.#put({ cell: 'tia', mode: 'beam', at: [at.x, 0.12, at.z], to: end, size: 0.75, grow: 0.2, life: 0.5, tint: style.light, glow: 0.5, fade: 0.8 });
					for (let d = 0.95; d <= size + 0.1; d += 0.95) this.after(d * 0.07, () => this.blast({ x: at.x + cx * d, z: at.z + cz * d }, 0.5, style, null));
				}
				return 0;
			}
			case 'aura':
				if (it.healer) this.heal(at, size);
				else this.cheer(at, size, style);
				return 0;
			case 'shell': {
				// Pháo của Toramaru nổ lửa cam, pháo của Tiệc trà là cột sáng vàng rải lông vũ
				if (!it.gold) return this.fall(at, size * 1.05, PALETTE.Explosion, null, 0, 0.24, it.back > 0 ? 1.6 : -1.6);
				const time = this.fall(at, size * 0.8, GOLD, mark, 0, 0.24, it.back > 0 ? -1.6 : 1.6);
				this.after(time, () => this.#put({ cell: 'cot', mode: 'stand', at: [at.x, 0, at.z], size: 2.1, life: 0.6, tint: GOLD.light, alpha: 0.8, glow: 0.7, core: 0.4, fade: 0.7 }));
				return time;
			}
			case 'laser':
				this.#sweep(at.x, it.back, size);
				return 0;
			case 'train':
				this.#train(at.z, it.side);
				return 0.25;
			case 'blaze':
				this.blast(at, 0.62, PALETTE.Explosion, null);
				for (let i = 0; i < 10; i++) {
					const a = (i / 10) * TAU;
					this.#put({ cell: 'lua', mode: 'stand', at: [at.x + Math.cos(a) * 0.3, 0, at.z + Math.sin(a) * 0.3], vel: [Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9], drag: 2.6, life: 0.6, size: 0.42, grow: 0.7, loop: 1.6, from: Math.random(), tint: PALETTE.Explosion.fire, rise: 0.1, fade: 0.6 });
				}
				return 0;
			case 'supply':
				return this.#supply(at);
			case 'scan':
				this.#mark({ cell: 'ngam', at: [at.x, 0.02, at.z], size: 1.9, grow: 0.55, life: 0.55, tint: '#3fe6e6', glow: 0.3, spin: 3, rise: 0.15, fade: 0.25 });
				for (let i = 0; i < 2; i++) this.#put({ cell: 'vong', mode: 'flat', wait: i * 0.14, at: [at.x, 0.05, at.z], vel: [0, 2.3, 0], size: 0.85, life: 0.5, tint: '#63f5f5', glow: 0.6, rise: 0.1, fade: 0.4 });
				return 0;
			case 'serve':
				return this.#serve(it.base, at);
			case 'waltz':
				for (let i = 0; i < 12; i++) {
					const a = (i / 12) * TAU;
					this.#put({ cell: i % 3 ? 'hoa' : 'loe', at: [at.x + Math.cos(a) * 0.42, rand(0.15, 0.5), at.z + Math.sin(a) * 0.42], wait: i * 0.025, vel: [-Math.sin(a) * 1.3 + Math.cos(a) * 0.4, rand(0.5, 1.1), Math.cos(a) * 1.3 + Math.sin(a) * 0.4], drag: 1.6, life: rand(0.8, 1.2), size: i % 3 ? 0.15 : 0.3, flip: i % 3 ? 6 : 0, spin: 2, tint: i % 3 ? '#e9d2ff' : '#d3b3ff', glow: 0.7, rise: 0.15, fade: 0.45 });
				}
				this.#mark({ cell: 'vong-co-vu', at: [at.x, 0.02, at.z], size: 1.4, grow: 1.2, life: 0.9, tint: '#b48cff', glow: 0.35, spin: 2.4, rise: 0.15, fade: 0.5 });
				return 0;
			case 'firework':
				return this.#firework(at, size, muzzle, base);
		}
	}
	/** Một điểm trong vùng trúng trải dài: súng nổ thì nổ, súng thường thì cày đạn xuống đó. */
	#spread({ style, muzzle }: Blow, to: Ground, wait: number, r: number): void {
		const { gun } = style;
		this.after(wait, () => {
			if (gun.way === 'line' || gun.way === 'ray') this.#put({ cell: 'vet', mode: 'tracer', at: muzzle, to: [to.x, 0.2, to.z], size: Math.max(0.12, gun.width * 1.2), long: 0.9, speed: 34, life: 0.3, tint: style.light, glow: 0.45, fade: 0 });
			this.after(0.09, () => this.blast(to, r, style, Math.random() < 0.6 ? style.mark : null));
		});
	}
	/** Chiêu bắn xuyên một đường thẳng. */
	#lane({ style, muzzle, base, end, w = 0.5 }: Blow, ux: number, uz: number): number {
		const { gun, light, fire } = style;
		const start: Vec = [muzzle[0], muzzle[1], muzzle[2]];
		const to: Vec = [end.x, 0.4, end.z];
		const reach = Math.hypot(end.x - base.x, end.z - base.z);
		const along = (d: number, side = 0): Ground => ({ x: base.x + ux * d - uz * side, z: base.z + uz * d + ux * side });
		// Vệt sáng mờ dưới đất cho thấy cả bề rộng của đường đạn
		this.#floor.add({ cell: 'tia', mode: 'beam', at: [base.x, 0.02, base.z], to: [end.x, 0.02, end.z], size: w * 2.6 + 0.3, grow: 0.5, life: 0.6, tint: fire, alpha: 0.5, glow: 0.5, core: 0, fade: 0.8 }, this.#now);
		if (gun.way === 'lob' || gun.way === 'rocket' || gun.way === 'mortar') {
			for (let d = 0.9, i = 0; d <= reach; d += 0.85, i++) this.after(i * 0.06, () => this.blast(along(d, rand(-0.2, 0.2) * w), 0.6, style, i % 2 ? null : style.mark));
			this.#muzzle(style, start, [ux, 0, uz], 1.3);
			return 0;
		}
		if (gun.way === 'stream') {
			for (let i = 0; i < 26; i++) {
				const life = rand(0.4, 0.55);
				this.#tongue(start, [ux * reach / life + rand(-0.6, 0.6), rand(-0.4, 0.4), uz * reach / life + rand(-0.6, 0.6)], life, 1.4, style, i * 0.02);
			}
			this.#lamp(to, fire, 6, 0.7);
			return 0.2;
		}
		if (gun.way === 'ray' || gun.flash === 'thap') {
			// Một phát xuyên suốt, các vòng khí bung ra dọc đường
			const thick = gun.way === 'ray' ? 0.55 + w * 0.7 : 0.3 + w * 0.3;
			this.#muzzle({ ...style, gun: { ...gun, casing: null } }, start, [ux, 0, uz], 1.5);
			this.#put({ cell: 'tia', mode: 'beam', at: start, to, size: thick * 1.9, grow: 0.2, life: gun.way === 'ray' ? 0.62 : 0.42, tint: fire, glow: 0.4, core: 0.6, fade: 0.7 });
			this.#put({ cell: 'tia', mode: 'beam', at: start, to, size: thick * 0.75, grow: 0.12, life: gun.way === 'ray' ? 0.7 : 0.5, tint: '#ffffff', glow: 0.65, fade: 0.6 });
			this.#put({ cell: 'loe', at: start, size: thick * 4, grow: 0.5, life: 0.4, tint: light, glow: 0.8, fade: 0.7, near: 0.3 });
			for (let d = 0.8, i = 0; d <= reach; d += 0.95, i++) {
				const { x, z } = along(d);
				this.#put({ cell: 'song', at: [x, 0.45, z], wait: i * 0.018, size: 0.25, grow: 3.8, life: 0.34, tint: light, alpha: 0.85, glow: 0.65, fade: 0.9 });
				this.after(i * 0.018, () => this.#sparks([x, 0.2, z], 4, light, 2.6, 0.05));
				this.#smoke([x, 0.1, z], 0.2, DUST, { wait: i * 0.018, alpha: 0.45 });
				if (i % 2) this.after(i * 0.018, () => this.sign([x, 0.4, z], style.mark, 2, 1.2));
			}
			this.#lamp([base.x + ux * reach * 0.6, 0.5, base.z + uz * reach * 0.6], light, 8, 0.4);
			return 0;
		}
		// Súng tự động và súng săn: cày nát cả làn đạn
		for (let i = 0; i < 24; i++) {
			this.after(i * 0.018, () => {
				const { x, z } = along(reach * rand(0.55, 1), rand(-1, 1) * w);
				const speed = gun.speed * 1.15;
				const fly = Math.hypot(x - start[0], z - start[2]) / speed;
				if (i % 2 === 0) this.#muzzle(style, start, [ux, 0, uz], 1.2);
				this.#put({ cell: 'vet', mode: 'tracer', at: start, to: [x, rand(0.1, 0.5), z], size: gun.width * 1.8, long: gun.tail * 1.5, speed, life: fly + gun.tail / speed, tint: light, glow: 0.45, fade: 0 });
				this.after(fly, () => {
					this.#impact(style, [x, 0.12, z], [ux, 0, uz], 1.3, i % 3 === 0 ? 1 : 0);
					this.#smoke([x, 0.08, z], 0.26, DUST, { alpha: 0.55 });
				});
			});
		}
		return 0.08;
	}
	/** Chiêu quét hình quạt trước mặt. */
	#cone({ style, muzzle, base, size, deg = 60 }: Blow, ux: number, uz: number): number {
		const { gun, light, fire } = style;
		const open = (deg * Math.PI) / 360;
		const turn = Math.atan2(uz, ux);
		const spot = (a: number, d: number): Ground => ({ x: base.x + Math.cos(turn + a) * d, z: base.z + Math.sin(turn + a) * d });
		if (gun.way === 'lob' || gun.way === 'rocket' || gun.way === 'mortar') {
			this.#muzzle(style, muzzle, [ux, 0.3, uz], 1.3);
			const many = Math.round(4 + size * 1.6);
			for (let i = 0; i < many; i++) this.after(i * 0.05, () => this.blast(spot(rand(-open, open), size * Math.sqrt(rand(0.15, 1))), 0.55, style, i % 2 ? null : style.mark));
			return 0;
		}
		if (gun.way === 'stream') {
			for (let i = 0; i < 38; i++) {
				const a = turn + rand(-open, open);
				const life = rand(0.4, 0.6);
				this.#tongue(muzzle, [Math.cos(a) * size / life, rand(-0.5, 0.3), Math.sin(a) * size / life], life, 1.5, style, i * 0.013);
			}
			this.#lamp([base.x + ux * size * 0.6, 0.4, base.z + uz * size * 0.6], fire, 7, 0.7);
			return 0.15;
		}
		const shotgun = gun.pellets > 1;
		// Súng săn xả vài phát thật nặng, súng tự động lia một lượt từ trái sang phải
		const beats = shotgun ? 3 : 14;
		for (let i = 0; i < beats; i++) {
			this.after(i * (shotgun ? 0.09 : 0.024), () => {
				const aim = shotgun ? 0 : (i / (beats - 1) - 0.5) * 2 * open;
				this.#muzzle(style, muzzle, [Math.cos(turn + aim), 0, Math.sin(turn + aim)], shotgun ? 1.7 : 1.15);
				if (shotgun) {
					// Hơi súng thổi tung bụi dọc theo cả hình quạt
					for (let j = 0; j < 7; j++) {
						const a = turn + (j / 6 - 0.5) * 2 * open;
						const v = size * rand(2.2, 3.4);
						this.#smoke([base.x + Math.cos(a) * 0.4, 0.08, base.z + Math.sin(a) * 0.4], 0.2, DUST, { vel: [Math.cos(a) * v, 0.15, Math.sin(a) * v], drag: 2.8, life: rand(0.5, 0.75), alpha: 0.5, grow: 2 });
					}
				}
				for (let j = 0; j < (shotgun ? 13 : 2); j++) {
					const a = shotgun ? rand(-open, open) : aim + rand(-0.06, 0.06);
					const { x, z } = spot(a, size * rand(0.72, 1.02));
					const speed = gun.speed * (shotgun ? 0.95 : 1.1);
					const fly = Math.hypot(x - muzzle[0], z - muzzle[2]) / speed;
					this.#put({ cell: 'vet', mode: 'tracer', at: muzzle, to: [x, rand(0.08, 0.55), z], size: Math.max(0.15, gun.width * 1.5), long: 1.3, speed, life: fly + 0.05, tint: light, glow: 0.45, fade: 0 });
					if (j % 2 === 0) this.after(fly, () => {
						this.#impact(style, [x, 0.12, z], [ux, 0, uz], shotgun ? 1.5 : 1.2, i % 2 ? 0 : 1);
						this.#smoke([x, 0.08, z], 0.2, DUST, { alpha: 0.5 });
					});
				}
			});
		}
		this.#lamp(muzzle, fire, 6, 0.4);
		return 0.08;
	}
	/** Vòng cổ vũ đồng đội: nền sáng, mũi tên đi lên. */
	cheer({ x, z }: Ground, size: number, { light, mark }: Style): void {
		this.#mark({ cell: 'vong-co-vu', at: [x, 0.02, z], size: 0.7 + size * 1.5, grow: 1.18, life: 0.95, tint: light, glow: 0.3, core: 0.5, spin: 1.2, rise: 0.12, fade: 0.45 });
		this.#put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: 0.7 + size * 1.1, life: 0.75, tint: light, alpha: 0.42, glow: 0.7, core: 0.2, rise: 0.2, fade: 0.6 });
		this.boon({ x, z }, true, light);
		this.sign([x, 0.5, z], mark, 2);
	}
	/** Chỉ số vừa tăng hoặc vừa giảm: các mũi tên trôi lên hoặc rơi xuống quanh người. */
	boon({ x, z }: Ground, up: boolean, tint = up ? '#ffd75e' : '#c58bff'): void {
		for (let i = 0; i < 3; i++) {
			const side = (i - 1) * 0.27;
			this.#put({ cell: 'len', at: [x + side, up ? 0.2 : 1.05, z + 0.05], wait: i * 0.07, vel: [0, up ? 1.35 : -1.1, 0], drag: 1.4, life: 0.72, size: i === 1 ? 0.27 : 0.2, turn: up ? 0 : Math.PI, tint, rise: 0.2, fade: 0.4, near: 0.5 });
		}
	}
	heal({ x, z }: Ground, size = 0.5, many = 4): void {
		this.#mark({ cell: 'vong-hoi', at: [x, 0.02, z], size: 0.7 + size * 1.4, grow: 1.12, life: 0.9, tint: HEAL_TINT, glow: 0.3, core: 0.5, spin: 0.7, rise: 0.12, fade: 0.45 });
		this.#put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: 0.65 + size, life: 0.7, tint: HEAL_TINT, alpha: 0.36, glow: 0.7, core: 0.2, rise: 0.2, fade: 0.6 });
		this.pluses({ x, z }, many, size);
	}
	/** Các dấu thập xanh và đốm sáng bay lên. */
	pluses({ x, z }: Ground, many: number, size = 0.5): void {
		for (let i = 0; i < many; i++) {
			const [a, far] = [rand(0, TAU), rand(0.12, 0.28 + size * 0.5)];
			this.#put({ cell: 'thap', at: [x + Math.cos(a) * far, rand(0.15, 0.6), z + Math.sin(a) * far * 0.7], wait: i * 0.05, vel: [Math.cos(a) * 0.12, rand(0.75, 1.25), 0], drag: 1, life: rand(0.75, 1.05), size: rand(0.15, 0.25), grow: 0.85, turn: rand(-0.2, 0.2), rise: 0.18, fade: 0.4, near: 0.5 });
			for (let j = 0; j < 2; j++) this.#glow([x + rand(-0.32, 0.32), rand(0.05, 0.5), z + rand(-0.2, 0.2)], rand(0.06, 0.12), '#8dffc9', rand(0.6, 1), { vel: [0, rand(0.5, 1.2), 0], wait: rand(0, 0.2), rise: 0.2, fade: 0.5, near: 0.4 });
		}
	}
	/** Laser vệ tinh của Millennium quét dọc cả bàn. */
	#sweep(x: number, back: number, wide: number): void {
		const [z0, z1] = [back, -back];
		const y = 0.12;
		this.#floor.add({ cell: 'tia', mode: 'beam', at: [x, 0.02, z0], to: [x, 0.02, z1], size: wide * 3.4, grow: 0.8, life: 0.75, tint: LASER.fire, alpha: 0.7, glow: 0.4, core: 0, rise: 0.06, fade: 0.7 }, this.#now);
		this.#put({ cell: 'tia', mode: 'beam', at: [x, y, z0], to: [x, y, z1], size: wide * 2.2, grow: 0.15, life: 0.62, tint: LASER.fire, glow: 0.35, core: 0.7, rise: 0.05, fade: 0.55 });
		this.#put({ cell: 'tia', mode: 'beam', at: [x, y, z0], to: [x, y, z1], size: wide * 0.95, grow: 0.1, life: 0.68, tint: '#ffffff', glow: 0.6, rise: 0.05, fade: 0.5 });
		const many = 11;
		for (let i = 0; i < many; i++) {
			const z = z0 + ((z1 - z0) * (i + 0.5)) / many;
			this.after(i * 0.022, () => {
				this.#sparks([x + rand(-0.2, 0.2), 0.08, z], 6, LASER.light, 3.4, 0.055);
				this.#put({ cell: 'luc', at: [x + rand(-0.3, 0.3), 0.1, z], vel: [rand(-1, 1), rand(1.2, 2.4), 0], drag: 1.5, gravity: 2, life: rand(0.6, 0.9), size: 0.17, spin: rand(-6, 6), tint: '#8fe9ff', fade: 0.5 });
				this.#smoke([x, 0.05, z], 0.3, LASER.smoke, { alpha: 0.5 });
				this.#mark({ cell: 'chay', at: [x, 0.014, z], size: 0.6 + wide * 0.9, life: 2, tint: '#141a34', alpha: 0.45, glow: 0, core: 0, fade: 0.6, turn: rand(0, TAU) });
			});
		}
		this.#lamp([x, 0.5, 0], LASER.light, 12, 0.6);
	}
	/** Chuyến tàu liên trường lao ngang hàng này; phe mình chạy từ trái sang, phe địch chạy từ phải sang. */
	#train(z: number, side: 0 | 1): void {
		const dir = side === 0 ? 1 : -1;
		const train = new this.#three.Group();
		for (let i = 0; i < 4; i++) {
			const car = this.thing(i ? 'tau-toa' : 'tau-dau');
			car.position.z = -i * 1.03;
			train.add(car);
		}
		train.rotation.y = (Math.PI / 2) * dir;
		train.scale.setScalar(1.18);
		train.position.set(0, 0, z);
		this.#floor.add({ cell: 'tia', mode: 'beam', at: [-5 * dir, 0.02, z], to: [5 * dir, 0.02, z], size: 1.5, grow: 0.8, life: 0.9, tint: '#4fd0ee', alpha: 0.55, glow: 0.4, core: 0, rise: 0.08, fade: 0.6 }, this.#now);
		const life = 1;
		let puff = 0;
		this.#send(train, (age, it, dt) => {
			const x = (age / life) * 13.5 - 5.4;
			it.position.x = x * dir;
			it.position.y = Math.abs(Math.sin(age * 34)) * 0.012;
			if ((puff += dt) > 0.022 && x < 6.6) {
				puff = 0;
				for (const s of [-1, 1]) {
					const at: Vec = [(x - rand(0, 3.6)) * dir, 0.05, z + s * 0.27];
					this.#sparks(at, 1, '#ffd27a', 3, 0.05, [-dir * 0.8, 0.4, s * 0.3]);
					this.#smoke(at, 0.16, '#e6eef4', { vel: [-dir * 0.8, 0.3, s * 0.7], alpha: 0.5, life: 0.6, grow: 1.7 });
				}
				// Vệt gió kéo dài hai bên thân tàu
				const wind: Vec = [(x - rand(0, 4)) * dir, rand(0.1, 0.65), z + rand(-0.35, 0.35)];
				this.#put({ cell: 'vet', mode: 'along', at: wind, vel: [dir * 7, 0, 0], drag: 1.5, life: 0.28, size: 0.05, long: 18, tint: '#c8f4ff', alpha: 0.7, glow: 0.7, fade: 0.6 });
			}
			this.#live.add({ cell: 'dom', at: [(x + 0.62) * dir, 0.26, z + 0.1], size: 0.75, life: 9, tint: '#fff3c0', glow: 0.8 }, this.#now);
			return age < life;
		});
	}
	/** Hậu cần: thùng tiếp tế thả dù xuống trước mặt em nhận. */
	#supply({ x, z }: Ground): number {
		const box = this.thing('thung');
		const chute = this.thing('du');
		box.add(chute);
		const [gx, gz] = [x + 0.14, z + 0.4];
		const land = 0.55;
		let down = false;
		this.#send(box, (age, it) => {
			const t = Math.min(1, age / land);
			const rest = Math.max(0, age - land);
			it.position.set(gx + Math.sin(t * 5) * 0.12 * (1 - t), 2.6 * (1 - t) ** 1.25 + (rest < 0.16 ? Math.sin((rest / 0.16) * Math.PI) * 0.07 : 0), gz);
			it.rotation.set(0, 0.5, Math.sin(t * 6) * 0.14 * (1 - t));
			chute.scale.set(1 + rest * 0.6, Math.max(0.001, 1 - rest * 4.2), 1 + rest * 0.6);
			chute.visible = rest < 0.23;
			it.scale.setScalar(0.92 * Math.min(1, age * 8, Math.max(0.001, (1.35 - age) * 5)));
			if (!down && t === 1) {
				down = true;
				this.#ring({ x: gx, z: gz }, 0.3, 1.2, HEAL_TINT, 0.35);
				for (let i = 0; i < 5; i++) this.#smoke([gx, 0.05, gz], 0.15, DUST, { vel: [Math.cos(i * 1.26) * 1.2, 0.2, Math.sin(i * 1.26)], drag: 3, alpha: 0.55, life: 0.55 });
				this.after(0.2, () => {
					this.#put({ cell: 'loe', at: [gx, 0.4, gz], size: 0.8, grow: 0.4, life: 0.35, tint: '#9dffd6', glow: 0.8, fade: 0.7, near: 0.4 });
					// Đồ tiếp tế bay từ thùng vào người
					for (let i = 0; i < 6; i++) this.#put({ cell: i % 2 ? 'thap' : 'dien', at: [gx + rand(-0.1, 0.1), 0.38, gz], wait: i * 0.04, vel: [(x - gx) * 1.6 + rand(-0.4, 0.4), rand(1.6, 2.3), (z - gz) * 1.4], gravity: 2.6, life: 0.6, size: 0.17, fade: 0.35, near: 0.4 });
				});
			}
			return age < 1.35;
		});
		return 0;
	}
	/** Phục vụ: đĩa bánh dâu bay từ em phục vụ tới đồng đội. */
	#serve(from: Ground, to: Ground): number {
		const dish = this.thing('banh');
		const fly = 0.5 + rand(0, 0.25);
		const high = 0.55 + rand(0, 0.6);
		let puff = 0;
		this.#send(dish, (age, it, dt) => {
			const t = Math.min(1, age / fly);
			it.position.set(from.x + (to.x - from.x) * t, 0.7 + Math.sin(t * Math.PI) * high, from.z + (to.z - from.z) * t);
			it.rotation.set(Math.sin(t * 7) * 0.12, t * 4, 0);
			it.scale.setScalar(1.2 * Math.min(1, t * 6, 0.25 + (1 - t) * 6));
			if ((puff += dt) > 0.05) {
				puff = 0;
				const { x, y, z } = it.position;
				this.#put({ cell: 'loe', at: [x, y, z], size: 0.22, life: 0.4, tint: '#ffd0e4', glow: 0.8, fade: 0.7 });
			}
			return age < fly;
		}, () => {
			for (let i = 0; i < 4; i++) this.#put({ cell: 'tim', at: [to.x + rand(-0.2, 0.2), rand(0.7, 0.95), to.z], wait: i * 0.05, vel: [rand(-0.4, 0.4), rand(0.7, 1.2), 0], drag: 1.2, life: 0.9, size: rand(0.14, 0.22), rise: 0.15, fade: 0.4, near: 0.5 });
			this.#glow([to.x, 0.8, to.z], 0.8, '#ffb3d0', 0.25, { near: 0.4 });
		});
		return fly;
	}
	/** Pháo hoa: một vệt sáng vọt lên rồi nở bung ba lớp màu. */
	#firework(at: Ground, size: number, muzzle: Vec, base: Ground): number {
		const high = 0.95;
		const wait = 0.16;
		const near = Math.hypot(at.x - base.x, at.z - base.z) < 0.4;
		const from: Vec = near ? [at.x, 0.1, at.z] : muzzle;
		this.#put({ cell: 'vet', mode: 'tracer', at: from, to: [at.x, high, at.z], size: 0.16, long: 0.9, speed: 16, life: wait + 0.06, tint: '#fff0b8', glow: 0.6, fade: 0 });
		this.after(wait, () => {
			for (const [i, tint] of FIREWORK.entries()) {
				const [many, v] = [26 - i * 5, (3.6 - i * 0.95) * (0.55 + size * 0.45)];
				for (let j = 0; j < many; j++) {
					// Rải đều trên mặt cầu, như một bông pháo hoa thật
					const [a, up] = [j * 2.4 + i, 1 - (2 * j + 1) / many];
					const flat = Math.sqrt(1 - up * up);
					const vel: Vec = [Math.cos(a) * flat * v, up * v, Math.sin(a) * flat * v];
					const path = { at: [at.x, high, at.z] as Vec, vel, drag: 3, gravity: 1.3, tint, fade: 0.4, near: 0.5 };
					this.#put({ ...path, cell: 'vet', mode: 'along', life: rand(0.7, 1), size: 0.15, long: 3.2, glow: 0.45 });
					this.#put({ ...path, cell: 'loe', life: rand(0.9, 1.25), size: 0.24, grow: 0.5, spin: 3, glow: 0.75 });
				}
			}
			for (let i = 0; i < 6; i++) this.#put({ cell: 'loe', at: [at.x + rand(-0.8, 0.8) * size, high + rand(-0.5, 0.5), at.z + rand(-0.3, 0.3)], wait: rand(0.25, 0.6), size: rand(0.25, 0.45), life: 0.3, tint: pick(FIREWORK), glow: 0.8, rise: 0.3, fade: 0.6, near: 0.5 });
			this.#glow([at.x, high, at.z], 1.5 * size, '#fff0d8', 0.22, { near: 0.4 });
			this.#ring(at, 0.4, 1 + size * 1.3, pick(FIREWORK), 0.4);
			this.#lamp([at.x, high, at.z], '#ffb0e0', 6, 0.4);
		});
		return wait;
	}

	/* ---------- Vùng nằm lại trên bàn ---------- */

	/** Gọi mỗi khung hình suốt lúc vùng còn đó; `show` từ 0 tới 1 để hiện dần và tắt dần. */
	zone({ kind, lane }: Zone, at: Ground, size: number, age: number, show: number, dt: number, style: Style): void {
		const { x, z } = at;
		const area = lane ? 1.6 + lane * 0.7 : 0.6 + size * size * 0.55;
		const some = (rate: number, run: () => void) => {
			for (let n = rate * area * dt * (age <= dt ? 1 : show) + Math.random(); n >= 1; n--) run();
		};
		const spot = (): Ground => {
			if (lane) return { x: x + rand(-1, 1) * (lane + 0.45), z: z + rand(-0.32, 0.32) };
			const [a, far] = [rand(0, TAU), size * Math.sqrt(Math.random()) * 0.92];
			return { x: x + Math.cos(a) * far, z: z + Math.sin(a) * far };
		};
		const disc = (cell: Cell, tint: string, alpha: number, spin = 0, scale = 1, core = 0.4) => this.#ground.add({ cell, mode: 'flat', at: [x, 0.016, z], size: size * 2 * scale, life: 1e4, wait: -age, spin, tint, alpha: alpha * show, glow: 0.14, core, fade: 0 }, this.#now);
		switch (kind) {
			case 'smoke':
				disc('dom', '#dfe5f2', 0.4, 0, 1.25, 0);
				// Vừa nổ ra là khói đã trùm kín, sau đó chỉ cần bù vào chỗ đã tan
				some(age <= dt ? 7 / dt : 7.5, () => {
					const p = spot();
					const first = age <= dt;
					this.#smoke([p.x, 0.12, p.z], rand(0.55, 0.85), pick(['#eef1f8', '#dfe4f0', '#f7f8fc']), { vel: [rand(-0.12, 0.12), rand(0.08, 0.2), 0], drag: 0.3, life: rand(1.5, 2.3), alpha: 0.78, rise: first ? 0.08 : 0.2, fade: 0.55, grow: 1.4, near: rand(-0.3, 0.4) });
				});
				return;
			case 'gas':
				disc('dom', '#9be04a', 0.5, 0, 1.25, 0);
				some(age <= dt ? 7 / dt : 6, () => {
					const p = spot();
					this.#smoke([p.x, 0.1, p.z], rand(0.45, 0.7), pick(['#a9e65c', '#8ccf5a', '#c5ef7a']), { vel: [rand(-0.15, 0.15), 0.14, 0], drag: 0.3, life: rand(1.3, 1.9), alpha: 0.6, rise: 0.25, fade: 0.55, grow: 1.4 });
				});
				some(1.4, () => {
					const p = spot();
					this.#put({ cell: 'bong', at: [p.x, 0.05, p.z], vel: [rand(-0.1, 0.1), rand(0.3, 0.6), 0], life: rand(0.8, 1.3), size: rand(0.08, 0.17), tint: '#d6ff8a', rise: 0.2, fade: 0.15 });
				});
				return;
			case 'fire': {
				if (!lane) disc('dom', PALETTE.Explosion.fire, 0.65 + Math.sin(age * 9) * 0.08, 0, 1.3, 0.2);
				else this.#ground.add({ cell: 'tia', mode: 'beam', at: [x - lane - 0.5, 0.016, z], to: [x + lane + 0.5, 0.016, z], size: 1.5, life: 1e4, tint: PALETTE.Explosion.fire, alpha: 0.6 * show, glow: 0.4, core: 0, fade: 0 }, this.#now);
				// Các ngọn lửa đứng yên một chỗ, cao thấp khác nhau
				const many = lane ? lane * 6 + 4 : Math.round(5 + size * 8);
				for (let i = 0; i < many; i++) {
					const k = (i * 0.618) % 1;
					const [turn, far] = [i * 2.4, Math.sqrt((i + 0.5) / many) * size * 0.85];
					const px = lane ? x + ((i + 0.5) / many - 0.5) * (lane * 2 + 1) : x + Math.cos(turn) * far;
					const pz = lane ? z + Math.sin(turn) * 0.24 : z + Math.sin(turn) * far;
					this.#live.add({ cell: 'lua', mode: 'stand', at: [px, 0, pz], size: (0.36 + k * 0.3) * (0.5 + show * 0.5), life: 1e4, wait: -age, loop: 1.15 + k * 0.4, from: k, turn: i % 2 ? 1 : -1, tint: PALETTE.Explosion.fire, tone: '#8a7b86', alpha: 0.92 * show, fade: 0, near: 0.02 }, this.#now);
				}
				some(3.4, () => {
					const p = spot();
					this.#glow([p.x, 0.15, p.z], rand(0.05, 0.1), pick(['#ffb13d', '#ff6a2a']), rand(0.7, 1.2), { vel: [rand(-0.3, 0.3), rand(0.7, 1.5), 0], fade: 0.5 });
				});
				return;
			}
			case 'ice':
				disc('dom', '#9fdcff', 0.75, 0, 1.5, 0.35);
				disc('suong', '#eefbff', 0.6, 0, 1.12, 0.7);
				some(1.8, () => {
					const p = spot();
					this.#put({ cell: 'tuyet', at: [p.x, rand(0.5, 1.1), p.z], vel: [rand(-0.2, 0.2), -0.35, 0], life: rand(1, 1.6), size: rand(0.08, 0.16), spin: rand(-1.5, 1.5), rise: 0.2, fade: 0.3 });
				});
				some(1.1, () => {
					const p = spot();
					this.#smoke([p.x, 0.05, p.z], 0.4, '#dff4ff', { vel: [rand(-0.2, 0.2), 0.05, 0], alpha: 0.3, life: 1.6, rise: 0.3 });
				});
				return;
			case 'heal':
				disc('vong-hoi', HEAL_TINT, 0.8, 0.35, 1.08, 0.5);
				some(2.6, () => {
					const p = spot();
					this.#put({ cell: 'thap', at: [p.x, 0.08, p.z], vel: [0, rand(0.5, 0.9), 0], life: rand(0.9, 1.3), size: rand(0.11, 0.19), rise: 0.2, fade: 0.4 });
				});
				some(3, () => {
					const p = spot();
					this.#glow([p.x, 0.05, p.z], rand(0.05, 0.1), '#8dffc9', rand(0.8, 1.3), { vel: [0, rand(0.4, 0.9), 0], rise: 0.2, fade: 0.5 });
				});
				return;
			case 'aura':
			case 'device': {
				const tint = kind === 'device' ? '#ff6f9d' : '#6dffb0';
				disc('vong-co-vu', tint, 0.75, 0.5, 1.06, 0.5);
				some(2.2, () => {
					const p = spot();
					this.#glow([p.x, 0.05, p.z], rand(0.06, 0.12), tint, rand(0.8, 1.3), { vel: [0, rand(0.5, 1), 0], rise: 0.2, fade: 0.5 });
				});
				if (kind === 'device') {
					some(0.9, () => this.#put({ cell: 'not', at: [x + 0.4, 0.45, z + 0.42], vel: [rand(-0.9, 0.9), rand(0.8, 1.3), 0], drag: 1.1, life: 1.2, size: 0.2, spin: rand(-1, 1), tint: pick(['#ff9fc0', '#ffe45e', '#8fd8ff']), rise: 0.15, fade: 0.4 }));
					if (Math.floor(age / 0.6) !== Math.floor((age - dt) / 0.6)) this.#ring({ x: x + 0.4, z: z + 0.42 }, 0.3, size * 2, tint, 0.6, { alpha: 0.6 });
				}
				return;
			}
			case 'mine':
				disc('ngam', '#ff6f8a', 0.32, 0.25, 1, 0.2);
				if (age % 0.9 < 0.32) this.#live.add({ cell: 'dom', at: [x, 0.13, z], size: 0.55, life: 9, tint: '#ff4d6d', alpha: show, glow: 0.7, near: 0.1 }, this.#now);
				return;
			case 'storm':
				disc('ngam', style.light, 0.7, 0.8, 1.06, 0.3);
				if (Math.floor(age / 0.2) !== Math.floor((age - dt) / 0.2) && show > 0.9) {
					const p = spot();
					if (style.gun.way === 'line' || style.gun.way === 'ray') {
						// Mưa đạn trút xuống từ trên cao
						for (let i = 0; i < 4; i++) {
							const q = i ? spot() : p;
							this.#put({ cell: 'vet', mode: 'tracer', at: [q.x - 0.5, 4, q.z - 0.4], to: [q.x, 0.05, q.z], wait: i * 0.045, size: 0.13, long: 1.1, speed: 26, life: 0.2, tint: style.light, glow: 0.45, fade: 0 });
							this.after(i * 0.045 + 0.155, () => (i ? this.#impact(style, [q.x, 0.08, q.z], [0.2, -1, 0.2], 1, 0) : this.blast(q, 0.36, style, Math.random() < 0.4 ? style.mark : null, 0.3)));
						}
					} else this.fall(p, 0.42, style, Math.random() < 0.4 ? style.mark : null, 0, 0.2);
				}
		}
	}

	/* ---------- Trạng thái trên người ---------- */

	/** Gọi mỗi khung hình cho từng trạng thái đang có; `phase` để mỗi em một nhịp, `k` là độ rõ. */
	wear(aura: Aura, { x, z }: Ground, scale: number, phase: number, dt: number, k = 1, tint = SHIELD_TINT): void {
		const now = this.#now;
		const some = (rate: number, run: () => void) => {
			if (Math.random() < rate * dt) run();
		};
		switch (aura) {
			case 'shield':
				this.#live.add({ cell: 'vom', mode: 'stand', at: [x, 0, z], size: scale * (1 + Math.sin(now * 2.4 + phase * 6) * 0.012), life: 1e4, tint, alpha: 0.72 * k, fade: 0, near: 0.4 }, now);
				return;
			case 'frozen':
				this.#ground.add({ cell: 'suong', mode: 'flat', at: [x, 0.018, z], size: 1.35 * scale, life: 1e4, tint: '#dcf6ff', alpha: 0.85, glow: 0.3, turn: phase * 6, fade: 0 }, now);
				this.#live.add({ cell: 'bang-sau', mode: 'stand', at: [x, 0, z], size: scale, life: 1e4, alpha: 0.95, fade: 0, near: -0.35 }, now);
				this.#live.add({ cell: 'bang-truoc', mode: 'stand', at: [x, 0, z], size: scale, life: 1e4, alpha: 0.9, fade: 0, near: 0.4 }, now);
				some(5, () => this.#put({ cell: 'loe', at: [x + rand(-0.35, 0.35), rand(0.15, 0.7), z + 0.2], size: rand(0.15, 0.28), life: 0.35, tint: '#e8fbff', glow: 0.8, rise: 0.3, fade: 0.6, near: 0.8 }));
				some(4, () => this.#smoke([x + rand(-0.3, 0.3), 0.05, z + 0.1], 0.18, '#e2f5ff', { vel: [rand(-0.2, 0.2), 0.05, 0.1], alpha: 0.35, life: 1 }));
				return;
			case 'stun':
			case 'confuse':
				for (let i = 0; i < 3; i++) {
					const a = now * 5 + phase * 6 + (i / 3) * TAU;
					const at: Vec = [x + Math.cos(a) * 0.27 * scale, 1.13 * scale + Math.sin(a * 2) * 0.02, z + Math.sin(a) * 0.27 * scale];
					this.#live.add(aura === 'stun' ? { cell: 'sao', at, size: 0.19, life: 1e4, turn: a, tint: '#ffe14a', fade: 0, near: 0.35 } : { cell: 'manh', at, size: 0.24, life: 1e4, turn: a * 0.7, tint: '#ffb0ff', fade: 0, near: 0.35 }, now);
				}
				this.#live.add({ cell: 'vong', mode: 'flat', at: [x, 1.13 * scale, z], size: 0.66 * scale, life: 1e4, tint: aura === 'stun' ? '#ffe98a' : '#e7a8ff', alpha: 0.5, glow: 0.7, fade: 0 }, now);
				return;
			case 'fear':
				some(13, () => this.#smoke([x + rand(-0.28, 0.28), rand(0.65, 1.1) * scale, z], 0.19, pick(['#7a66c4', '#5b4a9e']), { alpha: 0.7, life: 0.8, near: 0.3 }));
				return;
			case 'burn':
				// Một ngọn sau lưng, hai ngọn thấp hơn phía trước để vẫn thấy mặt
				for (const [i, [side, up, size, near]] of ([[0.02, 0.2, 0.56, -0.3], [-0.24, 0, 0.3, 0.3], [0.23, 0.02, 0.34, 0.28]] as const).entries())
					this.#live.add({ cell: 'lua', mode: 'stand', at: [x + side * scale, up * scale, z], size: size * scale, life: 1e4, wait: -now, loop: 1.3 + i * 0.2, from: (phase + i * 0.4) % 1, turn: i === 1 ? -1 : 1, tint: PALETTE.Explosion.fire, tone: '#8a7b86', alpha: 0.88 * k, fade: 0, near }, now);
				some(9, () => this.#glow([x + rand(-0.25, 0.25), rand(0.2, 0.7), z], rand(0.05, 0.09), pick(['#ffb13d', '#ff6a2a']), rand(0.5, 0.9), { vel: [rand(-0.25, 0.25), rand(0.8, 1.5), 0], fade: 0.5, near: 0.4 }));
				return;
			case 'poison':
				some(9, () => this.#put({ cell: 'bong', at: [x + rand(-0.32, 0.32), rand(0.1, 0.7), z], vel: [rand(-0.1, 0.1), rand(0.5, 0.9), 0], life: rand(0.6, 1), size: rand(0.1, 0.2), tint: '#c9ff7a', rise: 0.2, fade: 0.15, near: 0.45 }));
				some(8, () => this.#smoke([x + rand(-0.26, 0.26), rand(0.05, 0.5), z], 0.22, '#a4dd5c', { alpha: 0.55, life: 0.8, near: 0.3 }));
				return;
			case 'chill':
				this.#ground.add({ cell: 'suong', mode: 'flat', at: [x, 0.018, z], size: scale, life: 1e4, tint: '#dcf6ff', alpha: 0.5, glow: 0.4, turn: phase * 6, fade: 0 }, now);
				some(8, () => this.#put({ cell: 'tuyet', at: [x + rand(-0.36, 0.36), rand(0.7, 1.15), z], vel: [rand(-0.15, 0.15), -0.45, 0], life: 1.2, size: rand(0.1, 0.19), spin: rand(-2, 2), rise: 0.2, fade: 0.3, near: 0.45 }));
				return;
			case 'cheer':
				some(4.5, () => this.#put({ cell: 'not', at: [x + rand(-0.3, 0.3), rand(0.5, 0.95), z], vel: [rand(-0.35, 0.35), rand(0.5, 0.9), 0], life: 1.1, size: 0.23, spin: rand(-1.5, 1.5), tint: pick(['#ff9fd6', '#ffe45e', '#9fe3ff']), rise: 0.15, fade: 0.4, near: 0.45 }));
				return;
			case 'wet':
				some(14, () => this.#put({ cell: 'giot', at: [x + rand(-0.3, 0.3), rand(0.45, 1), z + 0.05], vel: [rand(-0.25, 0.25), 0, 0], gravity: 4, life: 0.55, size: rand(0.08, 0.15), rise: 0.1, fade: 0.2, near: 0.4 }));
				return;
			case 'void':
				some(20, () => this.#smoke([x + rand(-0.34, 0.34), rand(0.02, 0.35), z + rand(-0.15, 0.15)], 0.26, pick(['#7a5cd0', '#4a3490', '#33235f']), { vel: [0, rand(0.4, 0.8), 0], alpha: 0.75, life: 0.95 }));
				some(5, () => this.#put({ cell: 'manh', at: [x + rand(-0.4, 0.4), rand(0.05, 0.4), z], vel: [0, rand(0.5, 1), 0], life: 0.9, size: rand(0.1, 0.18), spin: rand(-3, 3), rise: 0.2, fade: 0.4, near: 0.4 }));
				return;
			case 'mend':
				some(2.6, () => this.pluses({ x, z }, 1, 0.2));
				return;
			case 'called':
				this.#ground.add({ cell: 'ngam', mode: 'flat', at: [x, 0.02, z], size: 1.35 * scale, life: 1e4, wait: -now, spin: 1.3, tint: '#ff5a6a', alpha: 0.85, glow: 0.2, core: 0.2, fade: 0 }, now);
				return;
			case 'roused':
				this.#ground.add({ cell: 'vong', mode: 'flat', at: [x, 0.02, z], size: (1.05 + Math.sin(now * 5) * 0.05) * scale, life: 1e4, tint: '#ff5f86', alpha: 0.6, glow: 0.4, fade: 0 }, now);
				some(8, () => this.#put({ cell: 'vet', mode: 'along', at: [x + rand(-0.36, 0.36), 0.05, z + rand(-0.2, 0.2)], vel: [0, rand(1, 2), 0], life: rand(0.35, 0.6), size: 0.045, long: 6, tint: '#ff7a9d', glow: 0.7, rise: 0.2, fade: 0.5 }));
		}
	}
	/** Khiên vừa dựng, vừa đỡ đòn, hoặc vừa vỡ. */
	shield(what: 'up' | 'hit' | 'break', { x, z }: Ground, scale: number, tint = SHIELD_TINT): void {
		if (what === 'break') {
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * TAU + rand(-0.2, 0.2);
				this.#put({ cell: 'luc', at: [x + Math.cos(a) * 0.45, rand(0.2, 0.95), z + Math.sin(a) * 0.4], vel: [Math.cos(a) * rand(0.8, 1.7), rand(0.4, 1.6), Math.sin(a) * 1.2], gravity: 4, drag: 1, life: rand(0.5, 0.8), size: rand(0.1, 0.2), spin: rand(-7, 7), flip: rand(4, 9), tint, fade: 0.4, near: 0.4 });
			}
			this.#ring({ x, z }, 0.7, 1.6, tint, 0.3);
			return;
		}
		this.#put({ cell: 'vom', mode: 'stand', at: [x, 0, z], size: scale * (what === 'up' ? 0.75 : 1.02), grow: what === 'up' ? 1.5 : 1.08, life: what === 'up' ? 0.4 : 0.18, tint: '#ffffff', alpha: what === 'up' ? 0.9 : 0.75, fade: 0.8, near: 0.45 });
		if (what === 'up') this.#ring({ x, z }, 0.5, 1.5, tint, 0.35);
	}
	/** Khối băng vỡ ra. */
	thaw({ x, z }: Ground): void {
		for (let i = 0; i < 9; i++) {
			const a = rand(0, TAU);
			this.#put({ cell: i % 3 ? 'manh' : 'tuyet', at: [x + Math.cos(a) * 0.3, rand(0.1, 0.5), z + Math.sin(a) * 0.3], vel: [Math.cos(a) * rand(0.6, 1.6), rand(1, 2.4), Math.sin(a)], gravity: 7, life: rand(0.5, 0.8), size: rand(0.1, 0.18), spin: rand(-9, 9), tint: '#d9ffff', fade: 0.35, near: 0.4 });
		}
		this.#smoke([x, 0.2, z], 0.35, '#e2f5ff', { alpha: 0.6 });
	}
	/** Chí mạng: tia sáng bốn cánh lóe trên người. */
	crit({ x, z }: Ground): void {
		this.#put({ cell: 'loe', at: [x + rand(-0.12, 0.12), rand(0.45, 0.75), z], size: 1.15, grow: 0.35, life: 0.24, turn: rand(-0.4, 0.4), tint: '#ffe27a', glow: 0.7, fade: 0.7, near: 0.6 });
		this.#sparks([x, 0.55, z], 6, '#ffe27a', 3.6, 0.055);
	}
	dodge({ x, z }: Ground, way: number): void {
		for (const s of [-1, 1]) this.#put({ cell: 'vet', mode: 'along', at: [x + s * 0.12, 0.35 + s * 0.12, z], vel: [Math.cos(way) * 2.6, 0, Math.sin(way) * 2.6], drag: 5, life: 0.28, size: 0.07, long: 7, tint: '#bfe3ff', glow: 0.7, fade: 0.7 });
		this.#smoke([x, 0.04, z], 0.14, '#e9e4ee', { alpha: 0.45, life: 0.45 });
	}

	/* ---------- Ra vào sân ---------- */

	/** Quân vừa được đặt xuống ô. */
	land({ x, z }: Ground): void {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * TAU + rand(-0.2, 0.2);
			this.#smoke([x + Math.cos(a) * 0.2, 0.03, z + Math.sin(a) * 0.16], 0.1, '#efe6ea', { vel: [Math.cos(a) * 0.9, 0.12, Math.sin(a) * 0.7], drag: 3.2, life: 0.45, alpha: 0.42, grow: 1.5 });
		}
		this.#ring({ x, z }, 0.4, 1.1, '#ffffff', 0.28, { alpha: 0.5 });
	}
	/** Lên sao: cột sáng, vành sao bung ra; ba sao thì có thêm mưa giấy màu. */
	promote({ x, z }: Ground, star: 1 | 2 | 3, tint: string): void {
		const top = star === 3;
		this.#put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: top ? 2 : 1.5, life: top ? 1.1 : 0.8, tint, alpha: 0.85, glow: 0.6, core: 0.4, rise: 0.12, fade: 0.6 });
		this.#mark({ cell: 'vong-ex', at: [x, 0.02, z], size: top ? 2.2 : 1.6, grow: 1.15, life: top ? 1.2 : 0.8, tint, glow: 0.3, core: 0.6, spin: 1.6, rise: 0.1, fade: 0.45 });
		for (let i = 0; i < (top ? 2 : 1); i++) this.#ring({ x, z }, 0.3, top ? 2.8 : 1.9, tint, 0.45, { wait: i * 0.12 });
		const many = top ? 16 : 9;
		for (let i = 0; i < many; i++) {
			const a = (i / many) * TAU;
			this.#put({ cell: 'sao', at: [x, 0.55, z], vel: [Math.cos(a) * 2.6, rand(1, 2.4), Math.sin(a) * 2], drag: 2.8, gravity: 1.8, life: rand(0.8, 1.1), size: rand(0.13, 0.24), spin: rand(-6, 6), tint, fade: 0.4, near: 0.5 });
		}
		this.#put({ cell: 'loe', at: [x, 0.75, z], size: top ? 2.2 : 1.5, grow: 0.3, life: 0.45, tint, glow: 0.8, fade: 0.7, spin: 1.5, near: 0.6 });
		if (top) this.confetti({ x, z }, 26);
	}
	confetti({ x, z }: Ground, many: number, wide = 0.8): void {
		for (let i = 0; i < many; i++) {
			const a = rand(0, TAU);
			this.#put({ cell: 'giay', at: [x + rand(-0.3, 0.3) * wide, rand(0.7, 1.1), z], wait: rand(0, 0.15), vel: [Math.cos(a) * rand(0.6, 2) * wide, rand(2, 3.8), Math.sin(a) * rand(0.3, 1.2) * wide], drag: 1.7, gravity: 2.8, life: rand(1.3, 2.1), size: rand(0.08, 0.13), flip: rand(6, 13), spin: rand(-5, 5), tint: pick(['#ff6f91', '#ffd23f', '#5fc8ff', '#7be495', '#c58bff']), fade: 0.2, near: 0.5 });
		}
	}
	/** Đổi dạng, hoặc xe và vật triệu hồi vào sân. */
	appear({ x, z }: Ground, tint: string): void {
		this.#put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: 1.6, life: 0.7, tint, alpha: 0.8, glow: 0.6, core: 0.4, rise: 0.12, fade: 0.6 });
		this.#ring({ x, z }, 0.3, 2, tint, 0.45);
		this.#mark({ cell: 'bui', mode: 'stand', low: true, at: [x, 0.02, z], size: 0.5, life: 0.75, tone: DUST, alpha: 0.7, fade: 0.5 });
		for (let i = 0; i < 9; i++) this.#put({ cell: 'loe', at: [x + rand(-0.5, 0.5), rand(0.1, 1), z + rand(-0.2, 0.2)], wait: rand(0, 0.3), size: rand(0.2, 0.42), life: 0.35, tint, glow: 0.8, rise: 0.3, fade: 0.6, near: 0.4 });
	}
	/** Mimesis: bóng tối và các mảnh vỡ tụ lại thành hình. */
	haunt({ x, z }: Ground): void {
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * TAU;
			const t = 0.35;
			this.#put({ cell: 'manh', at: [x + Math.cos(a) * 0.9, rand(0.1, 1.1), z + Math.sin(a) * 0.7], vel: [(-Math.cos(a) * 0.8) / t, 0, (-Math.sin(a) * 0.6) / t], life: t, size: 0.2, spin: rand(-6, 6), rise: 0.4, fade: 0.2, near: 0.3 });
			this.#smoke([x + Math.cos(a) * 0.25, rand(0, 0.6), z + Math.sin(a) * 0.2], 0.28, pick(['#4a3490', '#6a4fc0', '#2c1f58']), { wait: 0.15 + i * 0.02, vel: [Math.cos(a) * 0.3, rand(0.4, 0.9), 0], alpha: 0.75, life: 0.9 });
		}
		this.#ring({ x, z }, 1.9, 0.4, '#a48bff', 0.35);
		this.#mark({ cell: 'vong-ex', at: [x, 0.02, z], size: 1.6, life: 1, tint: '#a48bff', glow: 0.3, core: 0.4, spin: -1.6, rise: 0.15, fade: 0.4 });
	}
	/** Rút lui: Halo trên đầu tắt đi rồi tan thành những đốm sáng bay lên. */
	leave({ x, z }: Ground, scale: number, tint: string): void {
		const y = 1.2 * scale;
		this.#put({ cell: 'halo', mode: 'flat', at: [x, y, z], size: 0.62, grow: 1.7, life: 0.5, tint, glow: 0.6, fade: 0.9, near: 0.4 });
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * TAU;
			this.#put({ cell: 'luc', at: [x + Math.cos(a) * 0.26, y, z + Math.sin(a) * 0.2], wait: 0.08, vel: [Math.cos(a) * 1.1, rand(0.1, 0.8), Math.sin(a) * 0.9], gravity: 3, drag: 1.2, life: rand(0.5, 0.8), size: rand(0.05, 0.1), spin: rand(-8, 8), tint, fade: 0.5, near: 0.4 });
		}
		for (let i = 0; i < 16; i++) this.#glow([x + rand(-0.4, 0.4), rand(0.05, 0.4), z + rand(-0.2, 0.2)], rand(0.06, 0.13), i % 3 ? tint : '#ffffff', rand(0.9, 1.5), { wait: rand(0.6, 1.7), vel: [rand(-0.15, 0.15), rand(0.5, 1.1), 0], rise: 0.25, fade: 0.5, near: 0.4 });
		this.#smoke([x, 0.05, z], 0.22, '#e9e2ea', { alpha: 0.5, wait: 0.35 });
	}
	/** Thế thân: khói bung, để lại khúc gỗ có dán bùa. */
	decoy({ x, z }: Ground): void {
		for (let i = 0; i < 7; i++) {
			const a = (i / 7) * TAU;
			this.#smoke([x + Math.cos(a) * 0.15, rand(0.15, 0.6), z + Math.sin(a) * 0.12], 0.34, '#f4f0f4', { vel: [Math.cos(a) * 0.8, rand(0.1, 0.5), Math.sin(a) * 0.5], drag: 2.4, alpha: 0.85, life: rand(0.7, 1) });
		}
		for (let i = 0; i < 6; i++) this.#put({ cell: 'la', at: [x, 0.6, z], vel: [rand(-1.4, 1.4), rand(1, 2), rand(-0.8, 0.8)], drag: 2, gravity: 1.8, life: rand(1, 1.5), size: 0.17, flip: rand(4, 8), spin: rand(-3, 3), fade: 0.3, near: 0.4 });
		const log = this.thing('go');
		log.rotation.y = 0.3;
		this.#send(log, (age, it) => {
			it.position.set(x, age < 0.18 ? Math.sin((age / 0.18) * Math.PI) * 0.12 : 0, z);
			it.scale.setScalar(Math.min(1, Math.max(0.001, (1.6 - age) * 5)));
			return age < 1.6;
		});
	}
	/** Vật che chắn vừa dựng hoặc vừa đổ. */
	cover({ x, z }: Ground, up: boolean): void {
		for (let i = 0; i < 7; i++) this.#smoke([x + rand(-0.4, 0.4), rand(0.02, 0.2), z + rand(-0.05, 0.15)], up ? 0.16 : 0.24, DUST, { vel: [rand(-0.5, 0.5), rand(0.1, 0.4), rand(0, 0.3)], drag: 2, alpha: 0.6, life: rand(0.5, 0.8) });
		if (up) this.#ring({ x, z }, 0.4, 1.4, '#6fb6ff', 0.35, { alpha: 0.7 });
		else for (let i = 0; i < 8; i++) this.#put({ cell: 'da', at: [x + rand(-0.3, 0.3), rand(0.1, 0.3), z], vel: [rand(-1.4, 1.4), rand(1.2, 2.6), rand(-0.4, 0.8)], gravity: 8, life: rand(0.6, 0.9), size: rand(0.06, 0.12), spin: rand(-9, 9), tint: '#d9bf8e', fade: 0.25 });
	}
	/** Con sóng của khoa Đồ bơi: dâng lên ở mép sân đội mình, cuộn qua cả bàn cờ rồi vỡ tan bên kia. */
	wave(dir: 1 | -1): void {
		const body = this.thing('song');
		const skins: ThreeNS.Material[] = [];
		body.traverse((node) => {
			const mesh = node as ThreeNS.Mesh;
			if (!mesh.isMesh) return;
			mesh.material = (mesh.material as ThreeNS.Material).clone();
			mesh.material.transparent = true;
			mesh.renderOrder = 1;
			skins.push(mesh.material);
		});
		body.rotation.y = dir === 1 ? 0 : Math.PI;
		const life = 1.5;
		this.#send(
			body,
			(age, it, dt) => {
				const p = age / life;
				if (p >= 1) return false;
				const rise = Math.min(1, p / 0.22);
				const sink = Math.max(0, (p - 0.76) / 0.24);
				it.position.set(Math.sin(age * 5) * 0.06, 0, dir * (p * 9.4 - 4.7));
				it.scale.set(1, (0.12 + 0.88 * rise * (2 - rise)) * (1 - sink * sink * 0.85) * (1 + 0.05 * Math.sin(age * 11)), 1 + sink * 0.25);
				for (const skin of skins) skin.opacity = Math.min(1, p * 9, (1 - sink) * 1.4);
				if (dt && p < 0.93) this.#foam(it.position.z + dir * 0.45, 8, dir, dt);
				return true;
			},
			() => {
				for (const skin of skins) skin.dispose();
			}
		);
	}
	/** Bọt nước tung lên dọc đầu con sóng. */
	#foam(z: number, wide: number, dir: number, dt: number): void {
		for (let n = 95 * dt + Math.random(); n >= 1; n--) {
			const at: Vec = [rand(-wide / 2, wide / 2), rand(0.35, 0.7), z + rand(-0.2, 0.2)];
			const kind = Math.random();
			if (kind < 0.4) this.#put({ cell: 'giot', at, vel: [rand(-0.6, 0.6), rand(0.8, 2.2), dir * rand(1, 3)], gravity: 6.5, life: rand(0.45, 0.75), size: rand(0.06, 0.13), spin: rand(-3, 3), fade: 0.25, near: 0.3 });
			else if (kind < 0.55) this.#put({ cell: 'bong', at, vel: [rand(-0.3, 0.3), rand(0.4, 1), dir * rand(0.2, 1)], life: rand(0.8, 1.3), size: rand(0.07, 0.16), tint: '#d5f3ff', rise: 0.1, fade: 0.15 });
			else this.#smoke(at, rand(0.18, 0.32), '#f2fbff', { vel: [rand(-0.3, 0.3), rand(0.1, 0.6), dir * rand(1.4, 3)], drag: 1.6, alpha: 0.6, life: rand(0.4, 0.7), near: 0.3 });
		}
	}
}
