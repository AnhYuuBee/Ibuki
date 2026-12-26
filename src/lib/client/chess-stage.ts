import type * as ThreeNS from 'three';
import { BULLET_META } from '#lib/core/combat-meta';
import { getStudentIconUrl } from '#lib/core/assets';
import { fieldSpot, place, shieldOf, TICK, type Battle, type BattleEvent, type Fighter, type Spot } from '#lib/core/chess/battle';
import { BENCH, COLS, COST_COLOR, ENTRY, ROWS, type Star } from '#lib/core/chess/rules';
import type { ThreeModule } from './chibi-library';
import { ChessModels, type ClipName, type Puppet } from './chess-models';

export interface StagePiece {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	readonly side: 0 | 1;
	readonly c: number;
	/** −1 là hàng chờ. */
	readonly r: number;
}
export type Cell = Spot;

interface Doll {
	readonly uid: number;
	readonly id: number;
	star: Star;
	side: 0 | 1;
	readonly group: ThreeNS.Group;
	readonly base: ThreeNS.Mesh;
	puppet: Puppet | null;
	/** Nơi phải tới; vị trí thật đuổi theo. */
	x: number;
	z: number;
	yaw: number;
	lift: number;
	/** Độ nảy khi vừa đặt xuống hay vừa lên sao. */
	pop: number;
	fighter: Fighter | null;
	busyUntil: number;
	gone: boolean;
	fade: number;
	/** Đã gục được bao lâu; nằm một lúc rồi biến đi cho thoáng bàn. */
	fallen: number;
}
interface Floater {
	readonly text: string;
	readonly color: string;
	readonly size: number;
	readonly x: number;
	readonly y: number;
	readonly z: number;
	readonly drift: number;
	age: number;
}
interface Tracer {
	readonly from: ThreeNS.Vector3;
	readonly to: ThreeNS.Vector3;
	readonly color: string;
	readonly width: number;
	readonly life: number;
	age: number;
}
interface Flash {
	readonly mesh: ThreeNS.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>;
	readonly life: number;
	readonly from: number;
	readonly to: number;
	age: number;
}

const BENCH_Z = ((ROWS * 2 - 1) / 2) * 0.866 + 1.32;
const STAR_SCALE: Readonly<Record<Star, number>> = { 1: 1, 2: 1.09, 3: 1.22 };
const STAR_COLOR: Readonly<Record<Star, string>> = { 1: '#e8d9e6', 2: '#8fd3ff', 3: '#ffd45e' };
const SIDE_COLOR = ['#74e6ae', '#ff6f91'] as const;
const FOV = 26;

const spotOf = ({ side, c, r }: Pick<StagePiece, 'side' | 'c' | 'r'>) =>
	r < 0 ? { x: (c - (BENCH - 1) / 2) * 0.86, z: BENCH_Z } : place(fieldSpot({ c, r }, side));

/**
 * Bàn cờ 3D: khung dưới vẽ bàn và nhân vật bằng WebGL, khung trên vẽ thanh máu, đường đạn và số sát thương.
 * Luật chơi nằm hết trong `Battle`; ở đây chỉ chạy đồng hồ và diễn lại những gì vừa xảy ra.
 */
export class ChessStage {
	readonly #three: ThreeModule;
	readonly #models: ChessModels;
	readonly #renderer: ThreeNS.WebGLRenderer;
	readonly #scene: ThreeNS.Scene;
	readonly #camera: ThreeNS.PerspectiveCamera;
	readonly #canvas: HTMLCanvasElement;
	readonly #overlay: HTMLCanvasElement;
	readonly #pen: CanvasRenderingContext2D;
	readonly #tiles: ThreeNS.InstancedMesh;
	readonly #seats: ThreeNS.InstancedMesh;
	readonly #dolls = new Map<number, Doll>();
	readonly #floaters: Floater[] = [];
	readonly #tracers: Tracer[] = [];
	readonly #flashes: Flash[] = [];
	readonly #icons = new Map<number, HTMLImageElement>();
	readonly #shapes: { base: ThreeNS.BufferGeometry; ring: ThreeNS.BufferGeometry; cone: ThreeNS.BufferGeometry; beam: ThreeNS.BufferGeometry; shadow: ThreeNS.Material };
	readonly #resize: ResizeObserver;
	#battle: Battle | null = null;
	#onEnd: (() => void) | null = null;
	#clock = 0;
	#held: { uid: number; x: number; z: number } | null = null;
	#over: Cell | null = null;
	#showing = false;
	#stale = true;
	#pitch = 0.8;
	#frame = 0;
	#last = 0;
	#size = { w: 1, h: 1 };
	#queue: Promise<unknown> = Promise.resolve();
	#spare: Promise<unknown> = Promise.resolve();
	#dead = false;
	speed = 1;
	selected: number | null = null;

	static async create(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement): Promise<ChessStage> {
		const THREE = await import('three');
		return new ChessStage(THREE, await ChessModels.create(THREE), canvas, overlay);
	}

	private constructor(THREE: ThreeModule, models: ChessModels, canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
		this.#three = THREE;
		this.#models = models;
		this.#canvas = canvas;
		this.#overlay = overlay;
		this.#pen = overlay.getContext('2d')!;
		this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
		this.#renderer.setClearColor(0x000000, 0);
		this.#camera = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
		const scene = (this.#scene = new THREE.Scene());
		scene.add(new THREE.HemisphereLight(0xfff8fc, 0xf7d6e7, 1.5));
		const key = new THREE.DirectionalLight(0xffffff, 1.55);
		key.position.set(3, 8, 6);
		scene.add(key);

		this.#shapes = {
			base: new THREE.RingGeometry(0.3, 0.345, 48).rotateX(-Math.PI / 2),
			ring: new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2),
			cone: new THREE.CircleGeometry(1, 24, -Math.PI / 6, Math.PI / 3).rotateX(-Math.PI / 2),
			beam: new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2),
			shadow: new THREE.MeshBasicMaterial({ map: this.#shadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 })
		};
		this.#tiles = this.#hexes();
		this.#seats = this.#benchSeats();
		scene.add(this.#plate(), this.#tiles, this.#seats);
		this.#paint();

		this.#resize = new ResizeObserver(() => this.#fit());
		this.#resize.observe(canvas);
		this.#fit();
		this.#last = performance.now();
		this.#frame = requestAnimationFrame(this.#tick);
	}

	/* ---------- Bàn ---------- */

	#shadowTexture(): ThreeNS.Texture {
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const g = c.getContext('2d')!;
		const fill = g.createRadialGradient(32, 32, 4, 32, 32, 32);
		fill.addColorStop(0, 'rgba(8,2,20,.95)');
		fill.addColorStop(1, 'rgba(8,2,20,0)');
		g.fillStyle = fill;
		g.fillRect(0, 0, 64, 64);
		return new this.#three.CanvasTexture(c);
	}
	#plate(): ThreeNS.Object3D {
		const THREE = this.#three;
		const w = COLS + 1.1;
		const h = ROWS * 2 * 0.866 + 0.75;
		const shape = new THREE.Shape();
		const [x, y, r] = [-w / 2, -h / 2, 0.55];
		shape.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
		shape.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
		const group = new THREE.Group();
		const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1b0d38, transparent: true, opacity: 0.62, depthWrite: false }));
		fill.position.y = -0.03;
		fill.renderOrder = -4;
		const edge = new THREE.LineLoop(
			new THREE.BufferGeometry().setFromPoints(shape.getPoints(10)).rotateX(-Math.PI / 2),
			new THREE.LineBasicMaterial({ color: 0xffb3d9, transparent: true, opacity: 0.5 })
		);
		edge.renderOrder = -3;
		group.add(fill, edge);
		return group;
	}
	#hexes(): ThreeNS.InstancedMesh {
		const THREE = this.#three;
		// Viền sáng, lòng mờ: mỗi ô là một vòng sáu cạnh nằm trên một tấm sáu cạnh
		const face = new THREE.CircleGeometry(0.535, 6, Math.PI / 6).rotateX(-Math.PI / 2);
		const mesh = new THREE.InstancedMesh(face, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), COLS * ROWS * 2);
		mesh.renderOrder = -2;
		const lines: number[] = [];
		const m = new THREE.Matrix4();
		for (let r = 0; r < ROWS * 2; r++) {
			for (let c = 0; c < COLS; c++) {
				const { x, z } = place({ c, r });
				mesh.setMatrixAt(r * COLS + c, m.makeTranslation(x, 0, z));
				for (let k = 0; k < 6; k++) {
					for (const a of [k, k + 1]) {
						const angle = Math.PI / 6 + (a * Math.PI) / 3;
						lines.push(x + Math.cos(angle) * 0.535, 0.004, z + Math.sin(angle) * 0.535);
					}
				}
			}
		}
		const grid = new THREE.LineSegments(
			new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)),
			new THREE.LineBasicMaterial({ color: 0xffd6ec, transparent: true, opacity: 0.3 })
		);
		grid.renderOrder = -1;
		mesh.add(grid);
		return mesh;
	}
	#benchSeats(): ThreeNS.InstancedMesh {
		const THREE = this.#three;
		const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), BENCH);
		mesh.renderOrder = -2;
		const m = new THREE.Matrix4();
		for (let i = 0; i < BENCH; i++) {
			const { x, z } = spotOf({ side: 0, c: i, r: -1 });
			mesh.setMatrixAt(i, m.makeTranslation(x, 0, z));
		}
		return mesh;
	}
	/** Tô lại màu ô: phe mình hồng, phe địch xanh, sáng lên khi đang cầm một quân. */
	#paint(): void {
		const color = new this.#three.Color();
		const held = this.#held !== null;
		for (let r = 0; r < ROWS * 2; r++) {
			for (let c = 0; c < COLS; c++) {
				const mine = r >= ROWS;
				const hot = this.#over && this.#over.r >= 0 && this.#over.c === c && this.#over.r + ROWS === r;
				color.set(hot ? '#ff9ccf' : mine ? (held ? '#a4447f' : '#5a2a66') : '#2b3a78');
				this.#tiles.setColorAt(r * COLS + c, color);
			}
		}
		for (let i = 0; i < BENCH; i++) this.#seats.setColorAt(i, color.set(this.#over?.r === -1 && this.#over.c === i ? '#ff9ccf' : held ? '#7a4a9c' : '#4a3474'));
		this.#tiles.instanceColor!.needsUpdate = this.#seats.instanceColor!.needsUpdate = true;
	}

	/** Lùi máy quay vừa đủ để cả bàn, hàng chờ và thanh máu hàng sau cùng nằm gọn trong khung. */
	#fit(): void {
		const THREE = this.#three;
		const w = this.#canvas.clientWidth;
		const h = this.#canvas.clientHeight;
		if (!w || !h) return;
		this.#size = { w, h };
		this.#stale = true;
		const ratio = Math.min(2, Math.max(1.5, devicePixelRatio));
		this.#renderer.setPixelRatio(ratio);
		this.#renderer.setSize(w, h, false);
		this.#models.resolution.set(w * ratio, h * ratio);
		this.#models.width.value = 0.6 * ratio;
		this.#overlay.width = Math.round(w * Math.max(1, devicePixelRatio));
		this.#overlay.height = Math.round(h * Math.max(1, devicePixelRatio));

		const back = -((ROWS * 2 - 1) / 2) * 0.866;
		const corners = [
			[-3.6, 1.85, back], [3.6, 1.85, back], [-4.05, 0, back - 0.5], [4.05, 0, back - 0.5],
			[-4.05, 0, BENCH_Z], [4.05, 0, BENCH_Z], [0, 0, BENCH_Z + 0.55]
		].map(([x, y, z]) => new THREE.Vector3(x, y, z));
		const camera = this.#camera;
		camera.aspect = w / h;
		// Màn dọc bị giới hạn bề ngang nên nhìn từ trên xuống nhiều hơn, tận dụng chiều cao còn thừa
		this.#pitch = ((camera.aspect < 0.9 ? 60 : camera.aspect < 1.2 ? 53 : 46) * Math.PI) / 180;
		let distance = 20;
		let look = 0;
		const p = new THREE.Vector3();
		for (let i = 0; i < 14; i++) {
			camera.position.set(0, Math.sin(this.#pitch) * distance, look + Math.cos(this.#pitch) * distance);
			camera.lookAt(0, 0, look);
			camera.updateProjectionMatrix();
			camera.updateMatrixWorld();
			let [left, top, bottom] = [0, -Infinity, Infinity];
			for (const corner of corners) {
				p.copy(corner).project(camera);
				left = Math.max(left, Math.abs(p.x));
				top = Math.max(top, p.y);
				bottom = Math.min(bottom, p.y);
			}
			const middle = (top + bottom) / 2;
			look -= (middle * distance * Math.tan((FOV * Math.PI) / 360)) / Math.sin(this.#pitch);
			distance *= Math.max(left / 0.985, (top - bottom) / 2 / 0.97);
		}
	}

	/* ---------- Quân cờ ---------- */

	/** Đưa bàn về đúng danh sách này; quân mới tự tải, quân thừa biến đi. Đang đánh thì bỏ qua. */
	setPieces(pieces: readonly StagePiece[]): void {
		if (this.#battle) return;
		const wanted = new Set(pieces.map((it) => it.uid));
		for (const doll of this.#dolls.values()) if (!wanted.has(doll.uid)) doll.gone = true;
		for (const piece of pieces) {
			const { x, z } = spotOf(piece);
			let doll = this.#dolls.get(piece.uid);
			if (doll && doll.id !== piece.id) {
				this.#drop(doll);
				doll = undefined;
			}
			if (!doll) {
				doll = this.#enter(piece);
				doll.group.position.set(x, 0, z);
				doll.pop = 1;
			} else if (doll.star !== piece.star) {
				doll.pop = 1.6;
				this.#flash('ring', x, z, 0.3, 1.5, STAR_COLOR[piece.star], 0.7);
			}
			Object.assign(doll, { star: piece.star, side: piece.side, x, z, gone: false, fighter: null, fade: 1, fallen: 0, yaw: 0 });
			doll.base.material = this.#baseMaterial(piece);
			if (this.#held?.uid !== piece.uid) doll.puppet?.play('idle');
		}
	}
	#enter({ uid, id, star, side }: StagePiece): Doll {
		const THREE = this.#three;
		const group = new THREE.Group();
		const base = new THREE.Mesh(this.#shapes.base);
		base.position.y = 0.012;
		const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.62).rotateX(-Math.PI / 2), this.#shapes.shadow);
		shadow.position.y = 0.008;
		group.add(base, shadow);
		this.#scene.add(group);
		const doll: Doll = { uid, id, star, side, group, base, puppet: null, x: 0, z: 0, yaw: 0, lift: 0, pop: 0, fighter: null, busyUntil: 0, gone: false, fade: 1, fallen: 0 };
		this.#dolls.set(uid, doll);
		// Dựng lần lượt từng em để khung hình không bị khựng khi cả đội cùng vào
		this.#queue = this.#queue.then(async () => {
			if (this.#dead || this.#dolls.get(uid) !== doll) return;
			try {
				const puppet = await this.#models.puppet(id);
				if (this.#dead || this.#dolls.get(uid) !== doll) return puppet.dispose();
				puppet.play('idle');
				puppet.update(0);
				await this.#renderer.compileAsync(puppet.scene, this.#camera, this.#scene);
				if (this.#dead || this.#dolls.get(uid) !== doll) return puppet.dispose();
				group.add(puppet.scene);
				doll.puppet = puppet;
				doll.pop = Math.max(doll.pop, 0.6);
			} catch (error) {
				// Không tải được thì vẫn chơi được bằng ảnh tròn
				console.warn('Không tải được quân cờ 3D', id, error);
			}
		});
		return doll;
	}
	readonly #baseMaterials = new Map<string, ThreeNS.Material>();
	#baseMaterial({ id, side }: { id: number; side: 0 | 1 }): ThreeNS.Material {
		const color = side === 1 ? SIDE_COLOR[1] : COST_COLOR[ENTRY.get(id)!.cost];
		let material = this.#baseMaterials.get(color);
		if (!material) this.#baseMaterials.set(color, (material = new this.#three.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false })));
		return material;
	}
	#drop(doll: Doll): void {
		this.#stale = true;
		this.#dolls.delete(doll.uid);
		doll.puppet?.dispose();
		doll.group.removeFromParent();
	}
	/** Các em có thể sắp được mua; tải sẵn lúc rảnh. */
	preload(ids: readonly number[]): void {
		for (const id of ids) this.#spare = this.#spare.then(() => (this.#dead ? null : this.#models.preload(id).catch(() => {})));
	}

	/* ---------- Chuột và ngón tay ---------- */

	#ground(clientX: number, clientY: number, height = 0): ThreeNS.Vector3 | null {
		const THREE = this.#three;
		const box = this.#canvas.getBoundingClientRect();
		const ray = new THREE.Raycaster();
		ray.setFromCamera(new THREE.Vector2(((clientX - box.x) / box.width) * 2 - 1, 1 - ((clientY - box.y) / box.height) * 2), this.#camera);
		return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), new THREE.Vector3());
	}
	/** Quân nằm dưới con trỏ. */
	hit(clientX: number, clientY: number): number | null {
		const box = this.#canvas.getBoundingClientRect();
		const [px, py] = [clientX - box.x, clientY - box.y];
		let best: number | null = null;
		let nearest = Infinity;
		for (const doll of this.#dolls.values()) {
			if (doll.gone || (doll.fighter && doll.fighter.hp <= 0)) continue;
			const { x, z } = doll.group.position;
			const feet = this.#project(x, 0, z);
			const head = this.#project(x, 1.05, z);
			const metre = this.#project(x + 1, 0, z).x - feet.x;
			if (py < head.y - 6 || py > feet.y + metre * 0.32 || Math.abs(px - feet.x) > metre * 0.42) continue;
			const d = Math.abs(px - feet.x) + Math.abs(py - (feet.y + head.y) / 2) * 0.5;
			if (d < nearest) [best, nearest] = [doll.uid, d];
		}
		return best;
	}
	/** Ô của phe mình hoặc chỗ hàng chờ dưới con trỏ. */
	cellAt(clientX: number, clientY: number): Cell | null {
		const p = this.#ground(clientX, clientY);
		if (!p) return null;
		let best: Cell | null = null;
		let nearest = 0.72;
		for (let r = -1; r < ROWS; r++) {
			for (let c = 0; c < (r < 0 ? BENCH : COLS); c++) {
				const { x, z } = spotOf({ side: 0, c, r });
				const d = Math.hypot(p.x - x, p.z - z);
				if (d < nearest) [best, nearest] = [{ c, r }, d];
			}
		}
		return best;
	}
	grab(uid: number): void {
		const doll = this.#dolls.get(uid);
		if (!doll) return;
		this.#held = { uid, x: doll.x, z: doll.z };
		doll.puppet?.play('pickup');
		this.#paint();
	}
	drag(clientX: number, clientY: number): Cell | null {
		const p = this.#held && this.#ground(clientX, clientY, 0.75);
		if (p) Object.assign(this.#held!, { x: p.x, z: p.z });
		const over = this.cellAt(clientX, clientY);
		if (over?.c !== this.#over?.c || over?.r !== this.#over?.r) {
			this.#over = over;
			this.#paint();
		}
		return over;
	}
	release(): void {
		const doll = this.#held && this.#dolls.get(this.#held.uid);
		this.#held = null;
		this.#over = null;
		if (doll) {
			doll.puppet?.play('idle');
			doll.pop = 0.8;
		}
		this.#paint();
	}

	/* ---------- Trận đấu ---------- */

	fight(battle: Battle, onEnd: () => void): void {
		this.release();
		this.selected = null;
		this.#battle = battle;
		this.#onEnd = onEnd;
		this.#clock = -0.7;
		this.#showing = false;
		for (const fighter of battle.fighters) {
			const doll = this.#dolls.get(fighter.uid);
			if (!doll) continue;
			doll.fighter = fighter;
			doll.gone = false;
			doll.busyUntil = 0;
			doll.puppet?.play('aim', { fade: 0.3 });
		}
	}
	/** Dọn bàn sau trận; gọi `setPieces` tiếp theo để về đội hình cũ. */
	peace(): void {
		this.#battle = null;
		this.#onEnd = null;
		for (const doll of this.#dolls.values()) {
			doll.fighter = null;
			doll.puppet?.play('idle', { fade: 0.3 });
		}
	}
	/** Bỏ qua phần diễn, nhảy tới kết quả. */
	skip(): void {
		if (!this.#battle || this.#battle.over) return;
		this.#battle.finish();
		this.#clock = this.#battle.time;
	}
	get battle(): Battle | null {
		return this.#battle;
	}

	#play(event: BattleEvent): void {
		switch (event.kind) {
			case 'shoot': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				const seconds = Math.min(event.period, 0.7);
				doll.busyUntil = this.#clock + seconds;
				doll.puppet?.play('attack', { seconds, once: true, fade: 0.06, restart: true });
				this.#trace(event.from, event.to, 2.2, 0.16);
				return;
			}
			case 'cast': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				doll.busyUntil = this.#clock + 0.8;
				doll.puppet?.play('attack', { seconds: 0.8, once: true, fade: 0.08, restart: true });
				const { x, z } = doll.group.position;
				this.#flash('ring', x, z, 0.2, 0.75, '#fff2b8', 0.45);
				this.#float('EX', x, 1.55, z, '#ffe48a', 17);
				return;
			}
			case 'effect': {
				const color = event.shape === 'aura' ? '#9dffd0' : BULLET_META[event.from.facts.bulletType].solid;
				const at = place(event.at);
				if (event.shape === 'ring') this.#flash('ring', at.x, at.z, 0.2, event.size + 0.55, color, 0.5);
				else if (event.shape === 'aura') this.#flash('ring', at.x, at.z, 0.25, event.size + 0.35, color, 0.7);
				else if (event.shape === 'shot') {
					const doll = this.#dolls.get(event.from.uid);
					if (doll) this.#beam(doll.group.position, at, 5 * event.size + 2, color, 0.32);
				} else {
					const doll = this.#dolls.get(event.from.uid);
					if (!doll) return;
					const { x, z } = doll.group.position;
					const flash = this.#flash(event.shape === 'cone' ? 'cone' : 'beam', x, z, event.size, event.size, color, 0.55);
					flash.rotation.y = Math.atan2(-(at.z - z), at.x - x);
				}
				return;
			}
			case 'damage': {
				if (event.amount < 6) return;
				const { x, z } = this.#at(event.to);
				const strong = event.factor > 1;
				const color = event.crit ? '#ffd84d' : strong ? '#ff9d6b' : event.factor < 1 ? '#b9b4cf' : '#ffffff';
				this.#float(String(Math.round(event.amount)), x + (Math.random() - 0.5) * 0.5, 1.15, z, color, (event.skill ? 19 : 13) + (event.crit ? 3 : 0));
				return;
			}
			case 'heal': {
				if (event.amount < 12) return;
				const { x, z } = this.#at(event.to);
				this.#float(`+${Math.round(event.amount)}`, x, 1.25, z, '#7dffb4', 15);
				return;
			}
			case 'dodge': {
				const { x, z } = this.#at(event.to);
				this.#float('MISS', x, 1.2, z, '#a9d8ff', 13);
				return;
			}
			case 'death': {
				const doll = this.#dolls.get(event.to.uid);
				doll?.puppet?.play('death', { once: true, seconds: 1.1, fade: 0.1 });
			}
		}
	}
	#at(fighter: Fighter): { x: number; z: number } {
		return this.#dolls.get(fighter.uid)?.group.position ?? place(fighter.spot);
	}
	#float(text: string, x: number, y: number, z: number, color: string, size: number): void {
		if (this.#floaters.length > 60) this.#floaters.shift();
		this.#floaters.push({ text, color, size, x, y, z, drift: (Math.random() - 0.5) * 0.3, age: 0 });
	}
	#trace(from: Fighter, to: Fighter, width: number, life: number): void {
		const a = this.#at(from);
		const b = this.#at(to);
		this.#beam(a, b, width, BULLET_META[from.facts.bulletType].solid, life);
	}
	#beam(a: { x: number; z: number }, b: { x: number; z: number }, width: number, color: string, life: number): void {
		const THREE = this.#three;
		const start = new THREE.Vector3(a.x, 0.52, a.z);
		const end = new THREE.Vector3(b.x, 0.5, b.z);
		// Đầu nòng súng cách người một quãng
		start.lerp(end, Math.min(0.5, 0.45 / Math.max(0.5, start.distanceTo(end))));
		this.#tracers.push({ from: start, to: end, color, width, life, age: 0 });
	}
	#flash(shape: 'ring' | 'cone' | 'beam', x: number, z: number, from: number, to: number, color: string, life: number): ThreeNS.Mesh {
		const THREE = this.#three;
		const mesh = new THREE.Mesh(
			this.#shapes[shape],
			new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.35), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
		);
		mesh.position.set(x, 0.03, z);
		this.#scene.add(mesh);
		this.#flashes.push({ mesh, life, from, to, age: 0 });
		return mesh;
	}

	/* ---------- Mỗi khung hình ---------- */

	readonly #tick = (now: number): void => {
		const real = Math.min(0.1, (now - this.#last) / 1000);
		this.#last = now;
		if (!document.hidden) this.#advance(real);
		this.#frame = requestAnimationFrame(this.#tick);
	};

	#advance(real: number): void {
		const battle = this.#battle;
		const dt = battle && !battle.over ? real * this.speed : real;
		this.#clock += dt;
		if (battle) {
			while (!battle.over && battle.time + TICK <= this.#clock) for (const event of battle.step()) this.#play(event);
			if (battle.over && !this.#showing) {
				this.#showing = true;
				for (const doll of this.#dolls.values()) {
					if (!doll.fighter) continue;
					if (doll.fighter.hp <= 0) doll.puppet?.play('death', { once: true, seconds: 1.1 });
					else {
						doll.busyUntil = Infinity;
						doll.yaw = 0;
						doll.puppet?.play('win', { once: true, fade: 0.25 });
					}
				}
				const end = this.#onEnd;
				setTimeout(() => !this.#dead && end?.(), 1700);
			}
		}
		// Bàn trống thì vẽ một lần là đủ
		if (!this.#dolls.size && !this.#flashes.length && !this.#floaters.length && !this.#stale) return;
		this.#stale = false;
		for (const doll of [...this.#dolls.values()]) this.#moveDoll(doll, dt, real);
		for (let i = this.#flashes.length - 1; i >= 0; i--) {
			const flash = this.#flashes[i];
			flash.age += dt;
			const t = flash.age / flash.life;
			if (t >= 1) {
				flash.mesh.removeFromParent();
				flash.mesh.material.dispose();
				this.#flashes.splice(i, 1);
				continue;
			}
			const size = flash.from + (flash.to - flash.from) * (1 - (1 - t) ** 3);
			flash.mesh.scale.set(size, 1, flash.mesh.geometry === this.#shapes.beam ? 0.95 * (1 - t * 0.6) : size);
			flash.mesh.material.opacity = 0.85 * (1 - t) ** 1.3;
		}
		this.#renderer.render(this.#scene, this.#camera);
		this.#drawOverlay(dt);
	}

	#moveDoll(doll: Doll, dt: number, real: number): void {
		const { group, puppet, fighter } = doll;
		const held = this.#held?.uid === doll.uid;
		if (doll.gone) {
			doll.fade -= real * 5;
			if (doll.fade <= 0) return this.#drop(doll);
		}
		if (fighter && this.#battle) {
			const now = Math.min(this.#clock, this.#battle.time);
			const a = place(fighter.from);
			const b = place(fighter.spot);
			const t = fighter.moveEnd > fighter.moveStart ? Math.min(1, Math.max(0, (this.#clock - fighter.moveStart) / (fighter.moveEnd - fighter.moveStart))) : 1;
			if (fighter.hp <= 0) {
				doll.fallen += dt;
				doll.fade = Math.min(1, Math.max(0, 1 - (doll.fallen - 1.5) * 3));
			}
			group.position.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
			if (fighter.hp > 0 && doll.busyUntil !== Infinity) {
				const moving = t < 1;
				const aim = moving ? b : fighter.target ? this.#at(fighter.target) : null;
				if (aim && Math.hypot(aim.x - group.position.x, aim.z - group.position.z) > 0.05) doll.yaw = Math.atan2(aim.x - group.position.x, aim.z - group.position.z);
				else if (!fighter.target) doll.yaw = doll.side === 0 ? Math.PI : 0;
				if (moving) {
					doll.busyUntil = 0;
					puppet?.play('run', { fade: 0.1 });
				} else if (this.#clock >= doll.busyUntil) puppet?.play(fighter.stunUntil > now ? 'idle' : 'aim', { fade: 0.14 });
			}
		} else {
			const goal = held ? this.#held! : doll;
			const k = 1 - Math.exp(-real * (held ? 26 : 14));
			group.position.x += (goal.x - group.position.x) * k;
			group.position.z += (goal.z - group.position.z) * k;
			doll.lift += ((held ? 0.42 : 0) - doll.lift) * k;
		}
		let turn = (doll.yaw - group.rotation.y) % (Math.PI * 2);
		if (turn > Math.PI) turn -= Math.PI * 2;
		if (turn < -Math.PI) turn += Math.PI * 2;
		group.rotation.y += turn * (1 - Math.exp(-dt * 14));

		doll.pop *= Math.exp(-real * 7);
		const size = STAR_SCALE[doll.star] * Math.max(0, doll.fade);
		const bounce = Math.sin(doll.pop * 9) * doll.pop * 0.16;
		group.scale.set(size * (1 - bounce * 0.5), size * (1 + bounce), size * (1 - bounce * 0.5));
		if (puppet) {
			puppet.scene.position.y = doll.lift;
			puppet.update(dt);
		}
		doll.base.visible = !fighter || fighter.hp > 0;
	}

	#project(x: number, y: number, z: number): { x: number; y: number } {
		const p = this.#probe.set(x, y, z).project(this.#camera);
		return { x: ((p.x + 1) / 2) * this.#size.w, y: ((1 - p.y) / 2) * this.#size.h };
	}
	get #probe(): ThreeNS.Vector3 {
		return (this.#probeCache ??= new this.#three.Vector3());
	}
	#probeCache: ThreeNS.Vector3 | null = null;

	#drawOverlay(dt: number): void {
		const g = this.#pen;
		const k = this.#overlay.width / this.#size.w;
		g.setTransform(k, 0, 0, k, 0, 0);
		g.clearRect(0, 0, this.#size.w, this.#size.h);

		g.lineCap = 'round';
		for (let i = this.#tracers.length - 1; i >= 0; i--) {
			const it = this.#tracers[i];
			it.age += dt;
			const t = it.age / it.life;
			if (t >= 1) {
				this.#tracers.splice(i, 1);
				continue;
			}
			const a = this.#project(it.from.x, it.from.y, it.from.z);
			const b = this.#project(it.to.x, it.to.y, it.to.z);
			const tail = Math.max(0, t * 1.5 - 0.5);
			const head = Math.min(1, t * 2.2 + 0.25);
			const line = (color: string, width: number, alpha: number) => {
				g.globalAlpha = alpha * (1 - t * 0.6);
				g.strokeStyle = color;
				g.lineWidth = width;
				g.beginPath();
				g.moveTo(a.x + (b.x - a.x) * tail, a.y + (b.y - a.y) * tail);
				g.lineTo(a.x + (b.x - a.x) * head, a.y + (b.y - a.y) * head);
				g.stroke();
			};
			line(it.color, it.width * 2.6, 0.55);
			line('#fff6fb', it.width, 0.95);
		}
		g.globalAlpha = 1;

		for (const doll of [...this.#dolls.values()].sort((a, b) => a.group.position.z - b.group.position.z)) this.#drawBar(g, doll);

		g.textAlign = 'center';
		g.textBaseline = 'middle';
		for (let i = this.#floaters.length - 1; i >= 0; i--) {
			const it = this.#floaters[i];
			it.age += dt;
			const t = it.age / 0.85;
			if (t >= 1) {
				this.#floaters.splice(i, 1);
				continue;
			}
			const p = this.#project(it.x + it.drift * t, it.y + (1 - (1 - t) ** 2) * 0.55, it.z);
			g.globalAlpha = t < 0.6 ? 1 : (1 - t) / 0.4;
			g.font = `800 ${it.size}px 'Be Vietnam Pro', system-ui, sans-serif`;
			g.lineWidth = 3.5;
			g.lineJoin = 'round';
			g.strokeStyle = 'rgba(20,6,38,.85)';
			g.strokeText(it.text, p.x, p.y);
			g.fillStyle = it.color;
			g.fillText(it.text, p.x, p.y);
		}
		g.globalAlpha = 1;
	}

	#drawBar(g: CanvasRenderingContext2D, doll: Doll): void {
		const { fighter } = doll;
		if (doll.gone || (fighter && fighter.hp <= 0)) return;
		const { x, z } = doll.group.position;
		const feet = this.#project(x, 0, z);
		const metre = this.#project(x + 1, 0, z).x - feet.x;
		const top = this.#project(x, 1.32 * STAR_SCALE[doll.star] + doll.lift * 0.8, z);

		if (!doll.puppet) {
			// Mô hình chưa tải xong thì tạm dùng ảnh tròn
			const r = metre * 0.34;
			const y = feet.y - r;
			g.save();
			g.beginPath();
			g.arc(feet.x, y, r, 0, Math.PI * 2);
			g.fillStyle = '#3a2359';
			g.fill();
			g.clip();
			const icon = this.#icon(doll.id);
			if (icon.complete && icon.naturalWidth) g.drawImage(icon, feet.x - r, y - r, r * 2, r * 2);
			g.restore();
		}
		if (this.selected === doll.uid) {
			g.strokeStyle = '#fff';
			g.lineWidth = 2;
			g.beginPath();
			g.ellipse(feet.x, feet.y, metre * 0.44, metre * 0.44 * Math.sin(this.#pitch), 0, 0, Math.PI * 2);
			g.stroke();
		}

		const w = Math.max(30, metre * 0.78);
		const left = top.x - w / 2;
		const tall = Math.max(4, metre * 0.075);
		let y = top.y - tall * 2;
		if (fighter) {
			const shield = shieldOf(fighter);
			const full = Math.max(fighter.maxHp, fighter.hp + shield);
			const box = (x0: number, width: number, h: number, y0: number, color: string) => {
				if (width <= 0) return;
				g.fillStyle = color;
				g.beginPath();
				g.roundRect(x0, y0, width, h, Math.min(h, width) / 2);
				g.fill();
			};
			box(left - 1.5, w + 3, tall * 1.75 + 3, y - 1.5, 'rgba(18,6,36,.82)');
			box(left, (w * fighter.hp) / full, tall, y, SIDE_COLOR[doll.side]);
			box(left + (w * fighter.hp) / full, (w * shield) / full, tall, y, '#f4f1ff');
			box(left, w * Math.min(1, fighter.mana / fighter.maxMana), tall * 0.6, y + tall * 1.15, '#5cb8ff');
			const now = this.#battle?.time ?? 0;
			const state = fighter.stunUntil > now ? '✦' : fighter.markUntil > now ? '◎' : fighter.frenzyUntil > now || fighter.rallyUntil > now ? '▲' : '';
			if (state) {
				g.font = `800 ${Math.max(13, metre * 0.2)}px system-ui, sans-serif`;
				g.textAlign = 'left';
				g.textBaseline = 'middle';
				g.fillStyle = state === '✦' ? '#ffe45e' : state === '◎' ? '#ff8a8a' : '#8dffca';
				g.fillText(state, left + w + 4, y + tall * 0.6);
			}
			y -= 2;
		} else y += tall;

		// Sao vẽ bằng tay để mọi máy trông như nhau
		const r = Math.max(4, metre * 0.075);
		for (let i = 0; i < doll.star; i++) {
			const cx = top.x + (i - (doll.star - 1) / 2) * r * 2.1;
			const cy = y - r;
			g.beginPath();
			for (let p = 0; p < 10; p++) {
				const a = -Math.PI / 2 + (p * Math.PI) / 5;
				const q = p % 2 ? r * 0.48 : r;
				g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
			}
			g.closePath();
			g.lineWidth = 2.5;
			g.lineJoin = 'round';
			g.strokeStyle = 'rgba(20,6,38,.9)';
			g.stroke();
			g.fillStyle = STAR_COLOR[doll.star];
			g.fill();
		}
	}
	#icon(id: number): HTMLImageElement {
		let icon = this.#icons.get(id);
		if (!icon) {
			icon = new Image();
			icon.src = getStudentIconUrl(id);
			this.#icons.set(id, icon);
		}
		return icon;
	}

	/** Còn bao nhiêu em chưa dựng xong; dùng cho màn chờ. */
	get pending(): number {
		return [...this.#dolls.values()].filter((it) => !it.puppet).length;
	}

	dispose(): void {
		this.#dead = true;
		cancelAnimationFrame(this.#frame);
		this.#resize.disconnect();
		for (const doll of [...this.#dolls.values()]) this.#drop(doll);
		this.#models.dispose();
		this.#renderer.dispose();
	}
}

export type { ClipName };
