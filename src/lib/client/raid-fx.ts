import type * as ThreeNS from 'three';
import { COLS, ROWS } from '#lib/core/chess/rules';
import { place } from '#lib/core/chess/grid';
import type { Look } from '#lib/core/chess/npc';
import type { Mark as Zone, Placed } from '#lib/core/chess/raid';
import type { ThreeModule } from './chibi-library';
import type { Vec } from './fx-sprites';
import { DUST, pick, rand, TAU, type Brush, type Ground } from './fx-tools';
import { PALETTE, type Mark, type Palette } from './gun-fx';

/** Nửa bề ngang và nửa bề dọc của bàn cờ, vùng báo đòn không tràn ra ngoài. */
const HALF = { x: (COLS + 1) / 2 - 0.1, z: ROWS * 0.866 + 0.26 } as const;
const inside = ({ x, z }: Ground): Ground => ({ x: Math.max(-HALF.x + 0.2, Math.min(HALF.x - 0.2, x)), z: Math.max(-HALF.z + 0.2, Math.min(HALF.z - 0.2, z)) });
const DANGER = '#ff2f4e';
const SAFE = '#37f08c';
const SAND: Palette = { fire: '#ffa53d', light: '#ffd58a', smoke: '#e2c48c' };
const SEA: Palette = { fire: '#2f9dff', light: '#8fe0ff', smoke: '#dff4ff' };
const GOLD: Palette = { fire: '#ffb320', light: '#ffe27a', smoke: '#e2cfa8' };
const CONFETTI: Mark = { cell: 'giay', drift: 'flutter', tints: ['#ff5f7a', '#ffd23f', '#5fc8ff', '#7be495'], size: 0.12 };
const GIFT_TINTS = ['#ffd45e', '#ff9ec4', '#ffffff'] as const;

/** Vùng trúng đòn tính theo tọa độ trên sân: gốc, hướng, tầm xa, nửa bề ngang và nửa góc mở. */
interface Region {
	readonly kind: 0 | 1 | 2 | 3;
	readonly at: Ground;
	readonly way: Ground;
	readonly r: number;
	readonly w: number;
	readonly open: number;
}
interface Warning {
	readonly mesh: ThreeNS.Mesh<ThreeNS.BufferGeometry, ThreeNS.RawShaderMaterial>;
	readonly fill: number;
	readonly safe: boolean;
	age: number;
	/** Vừa trúng đòn thì lóe lên, rồi tắt dần. */
	flash: number;
	left: number;
}
export interface Smite {
	readonly look: Look;
	/** Miệng, nòng súng hoặc tay của boss. */
	readonly from: Vec;
	readonly base: Ground;
	readonly mark: Zone;
	readonly safe: Zone | null;
	/** Chỗ đứng của những em trúng đòn. */
	readonly hit: readonly Ground[];
	readonly tint: string;
	readonly beat: number;
}

const VERTEX = `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
out vec2 spot;
void main() {
	spot = position.xz;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
/** Khoảng cách tới mép vùng tính bằng ô, nên viền sắc nét ở mọi cỡ màn hình. */
const FRAGMENT = `
precision highp float;
in vec2 spot;
out vec4 color;
uniform vec4 area, pose, pace;
uniform vec3 tint, hole;
uniform vec2 board;
float box(vec2 p, vec2 b, float k) {
	vec2 d = abs(p) - b + k;
	return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - k;
}
void main() {
	vec2 p = spot - pose.xy;
	vec2 q = vec2(p.x * pose.w - p.y * pose.z, dot(p, pose.zw));
	float r = area.y, d, far;
	if (area.x < .5) { d = length(p) - r; far = length(p) / r; }
	else if (area.x < 1.5) { d = box(q - vec2(0., r * .5), vec2(area.z, r * .5), .1); far = q.y / r; }
	else if (area.x < 2.5) {
		vec2 a = vec2(abs(q.x), q.y), c = vec2(sin(area.w), cos(area.w));
		d = max(length(a) - r, length(a - c * clamp(dot(a, c), 0., r)) * sign(c.y * a.x - c.x * a.y));
		far = length(q) / r;
	} else { d = -9.; far = length(p) / r; }
	d = max(d, box(spot, board, .5));
	if (hole.z > 0.) d = max(d, hole.z - length(spot - hole.xy));
	float aa = max(fwidth(d), .004);
	float body = 1. - smoothstep(-aa, aa, d);
	if (body < .003) discard;
	float line = body * smoothstep(-.075 - aa, -.075 + aa, d);
	float rim = exp(d * 4.5);
	float filled = 1. - smoothstep(pace.x - .01, pace.x + .01, far);
	float front = exp(-abs(far - pace.x) * r * 7.) * step(pace.x, .995);
	// Các vạch chạy từ gốc ra ngoài cho thấy đòn tới từ phía nào
	float lines = smoothstep(.62, .95, fract(far * r * .9 - pace.w * 1.3)) * .1;
	float a = body * (.1 + .2 * filled + .34 * rim + .4 * front + lines) + line * .6;
	a = min(1., mix(a, body * .85, pace.z)) * pace.y;
	vec3 c = mix(tint, vec3(1.), clamp(front * .5 + line * .25 + pace.z * .55, 0., 1.));
	color = vec4(c * a, a * .55);
}`;

/** Những gì chỉ có khi đánh quái và boss: vùng báo đòn dưới sàn, tuyệt kỹ của từng con boss, hộp quà rơi ra. */
export class RaidFx {
	readonly #three: ThreeModule;
	readonly #scene: ThreeNS.Scene;
	readonly #brush: Brush;
	readonly #plane: ThreeNS.BufferGeometry;
	readonly #skin: ThreeNS.RawShaderMaterial;
	readonly #warnings = new Map<Zone, Warning>();
	readonly #gifts = new Set<{ open: number }>();
	/** Boss bị choáng giữa chừng thì những thứ đang chờ rơi xuống cũng bỏ. */
	#turn = 0;
	#clock = 0;

	constructor(THREE: ThreeModule, scene: ThreeNS.Scene, brush: Brush) {
		this.#three = THREE;
		this.#scene = scene;
		this.#brush = brush;
		this.#plane = new THREE.PlaneGeometry(HALF.x * 2 + 0.2, HALF.z * 2 + 0.2).rotateX(-Math.PI / 2);
		this.#skin = new THREE.RawShaderMaterial({
			glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
			blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
			uniforms: { area: { value: null }, pose: { value: null }, pace: { value: null }, tint: { value: null }, hole: { value: null }, board: { value: null } }
		});
	}
	get busy(): boolean {
		return this.#warnings.size > 0;
	}

	/* ---------- Vùng báo đòn ---------- */

	#region(mark: Zone, base: Ground): Region {
		const at = place(mark.at);
		const [dx, dz] = [at.x - base.x, at.z - base.z];
		const far = Math.hypot(dx, dz) || 1;
		const way = { x: dx / far, z: dz / far };
		// Số đo dài hơn luật chơi một chút: luật tính theo tâm ô, còn hình vẽ thì phải ôm trọn người đứng đó
		if (mark.area === 'line') return { kind: 1, at: base, way, r: this.#edge(base, way), w: mark.w + 0.22, open: 0 };
		if (mark.area === 'fan') {
			const open = (mark.deg * Math.PI) / 360;
			const back = 0.3 / Math.tan(open);
			return { kind: 2, at: { x: base.x - way.x * back, z: base.z - way.z * back }, way, r: this.#edge(base, way) + back + 1, w: 0, open };
		}
		if (mark.area === 'all') return { kind: 3, at: base, way: { x: 0, z: 1 }, r: Math.hypot(HALF.x, HALF.z + Math.abs(base.z)), w: 0, open: 0 };
		return { kind: 0, at, way: { x: 0, z: 1 }, r: mark.r > 0 ? mark.r * 0.93 + 0.5 : 0.52, w: 0, open: 0 };
	}
	/** Từ đây đi theo hướng này bao xa thì chạm mép bàn. */
	#edge(at: Ground, way: Ground): number {
		const one = (from: number, step: number, half: number) => (Math.abs(step) > 1e-3 ? (Math.sign(step) * half - from) / step : Infinity);
		return Math.min(one(at.x, way.x, HALF.x), one(at.z, way.z, HALF.z));
	}
	#lay(mark: Zone, { kind, at, way, r, w, open }: Region, fill: number, hole: Region | null): void {
		const THREE = this.#three;
		const safe = mark.area === 'safe';
		const skin = this.#skin.clone();
		const { uniforms } = skin;
		uniforms.area.value = new THREE.Vector4(kind, r, w, open);
		uniforms.pose.value = new THREE.Vector4(at.x, at.z, way.x, way.z);
		uniforms.pace.value = new THREE.Vector4(safe ? 1 : 0, 0, 0, 0);
		uniforms.tint.value = new THREE.Color().set(safe ? SAFE : DANGER).convertLinearToSRGB();
		uniforms.hole.value = hole ? new THREE.Vector3(hole.at.x, hole.at.z, hole.r) : new THREE.Vector3();
		uniforms.board.value = new THREE.Vector2(HALF.x, HALF.z);
		const mesh = new THREE.Mesh(this.#plane, skin);
		mesh.position.y = 0.012;
		mesh.renderOrder = safe ? -1.4 : -1.5;
		mesh.frustumCulled = false;
		this.#scene.add(mesh);
		this.#warnings.set(mark, { mesh, fill, safe, age: 0, flash: 0, left: Infinity });
	}
	/** Vùng đỏ hiện ra, đầy dần cho tới lúc trúng; `base` là chỗ boss đứng, `from` là miệng hoặc nòng súng của nó. */
	warn(hits: readonly Placed[], base: Ground, from: Vec, seconds: number): void {
		const turn = ++this.#turn;
		for (const { mark, safe, wait, strike } of hits) {
			const region = this.#region(mark, base);
			const shelter = safe && this.#region(safe, base);
			const due = seconds + wait;
			this.#lay(mark, region, due, shelter);
			if (safe && shelter) this.#lay(safe, shelter, due, null);
			const lead = Math.min(due, LEAD[strike.look] ?? 0);
			if (lead) this.#brush.after(due - lead, () => this.#turn === turn && this.#prelude(strike.look, region, from, lead));
		}
	}
	/** Boss bị choáng: mọi vùng đang chờ tắt đi. */
	calm(): void {
		this.#turn++;
		for (const it of this.#warnings.values()) it.left = Math.min(it.left, 0.2);
	}
	/** Gọi mỗi khung hình. */
	draw(dt: number): void {
		this.#clock += dt;
		for (const [mark, it] of this.#warnings) {
			it.age += dt;
			it.left -= dt;
			it.flash = Math.max(0, it.flash - dt * 4);
			if (it.left <= 0) {
				it.mesh.removeFromParent();
				it.mesh.material.dispose();
				this.#warnings.delete(mark);
				continue;
			}
			const pulse = it.safe ? 0.85 + Math.sin(this.#clock * 7) * 0.15 : 1;
			it.mesh.material.uniforms.pace.value.set(it.safe ? 1 : Math.min(1, it.age / it.fill), Math.min(1, it.age * 6, it.left / 0.25) * pulse, this.#brush.calm ? 0 : it.flash, this.#clock);
		}
	}
	clear(): void {
		this.#turn++;
		for (const it of this.#warnings.values()) {
			it.mesh.removeFromParent();
			it.mesh.material.dispose();
		}
		this.#warnings.clear();
		this.#gifts.clear();
	}
	dispose(): void {
		this.clear();
		this.#plane.dispose();
		this.#skin.dispose();
	}

	/* ---------- Tuyệt kỹ của boss ---------- */

	/** Rải đều các điểm trong vùng. */
	#scatter({ kind, at, way, r, w, open }: Region, many: number): Ground[] {
		return Array.from({ length: many }, (_, i) => {
			const k = (i + 0.5) / many;
			if (kind === 0) {
				const turn = i * 2.4 + rand(-0.3, 0.3);
				const far = Math.sqrt(k) * r * 0.86;
				return inside({ x: at.x + Math.cos(turn) * far, z: at.z + Math.sin(turn) * far });
			}
			if (kind === 1) {
				const side = rand(-1, 1) * w * 0.7;
				return inside({ x: at.x + way.x * r * k - way.z * side, z: at.z + way.z * r * k + way.x * side });
			}
			if (kind === 2) {
				const turn = Math.atan2(way.z, way.x) + rand(-0.9, 0.9) * open;
				const far = r * Math.sqrt(0.12 + 0.88 * k);
				return inside({ x: at.x + Math.cos(turn) * far, z: at.z + Math.sin(turn) * far });
			}
			return { x: rand(-HALF.x + 0.4, HALF.x - 0.4), z: rand(-HALF.z + 0.4, HALF.z - 0.4) };
		});
	}
	/** Thứ phải bay hoặc rơi một lúc mới tới nơi thì xuất phát sớm hơn `lead` giây. */
	#prelude(look: Look, region: Region, from: Vec, lead: number): void {
		const b = this.#brush;
		const { at, way, r, kind } = region;
		switch (look) {
			case 'missile': {
				if (kind === 1) {
					// Ngư lôi lao sát mặt sân
					for (let i = 0; i < 3; i++) this.#fly('ten-lua', { x: at.x + way.x * 0.6 - way.z * (i - 1) * 0.28, y: 0.22, z: at.z + way.z * 0.6 + way.x * (i - 1) * 0.28 }, { x: at.x + way.x * r - way.z * (i - 1) * 0.28, y: 0.18, z: at.z + way.z * r + way.x * (i - 1) * 0.28 }, 0, lead + 0.22 + i * 0.05, 1.7, SEA);
					return;
				}
				this.#fly('ca-moi', { x: from[0], y: from[1], z: from[2] }, { x: at.x, y: 0.1, z: at.z }, 2.2, lead, 1.35, PALETTE.Explosion);
				return;
			}
			case 'bomb':
				this.#toss('hop-qua', from, at, lead, 1.15);
				return;
			case 'bubble':
				for (let i = 0; i < 9; i++) {
					const t = lead * rand(0.75, 1);
					const [tx, tz] = [at.x + rand(-0.6, 0.6) * r, at.z + rand(-0.6, 0.6) * r];
					// Bay vòng cầu: vận tốc lên vừa đủ để rơi đúng chỗ khi hết giờ
					b.put({ cell: 'bong', at: from, wait: lead - t, vel: [(tx - from[0]) / t, (0.2 - from[1]) / t + 2.2 * t, (tz - from[2]) / t], gravity: 4.4, life: t, size: rand(0.22, 0.42), tint: pick(['#ffd0ec', '#d5f3ff', '#ffffff']), rise: 0.1, fade: 0.02, near: 0.4 });
				}
				return;
			case 'coin':
				this.#roll(region, lead);
				return;
			case 'ice':
				this.#drop(lead);
		}
	}
	#fly(name: 'ten-lua' | 'ca-moi', a: { x: number; y: number; z: number }, z: { x: number; y: number; z: number }, high: number, time: number, size: number, pal: Palette): void {
		const b = this.#brush;
		const body = b.thing(name);
		body.scale.setScalar(size);
		const spot = (t: number): Vec => [a.x + (z.x - a.x) * t, a.y + (z.y - a.y) * t + Math.sin(t * Math.PI) * high, a.z + (z.z - a.z) * t];
		let puff = 0;
		b.send(body, (age, it, dt) => {
			const t = Math.min(1, age / time);
			const [x, y, zz] = spot(t);
			it.position.set(x, y, zz);
			it.lookAt(...spot(t + 0.03));
			if (name === 'ca-moi') it.rotateZ(Math.sin(age * 22) * 0.35);
			if ((puff += dt) > 0.016) {
				puff = 0;
				const [px, py, pz] = spot(Math.max(0, t - 0.05));
				b.smoke([px, py, pz], 0.09 * size, '#f3eff4', { vel: [0, 0.12, 0], life: 0.5, alpha: 0.6, grow: 2 });
				b.glow([px, py, pz], 0.3 * size, pal.fire, 0.14);
			}
			return age < time;
		});
	}
	/** Ném một món theo đường vòng cầu, vừa bay vừa lộn. */
	#toss(name: 'hop-qua', from: Vec, to: Ground, time: number, size: number): void {
		const b = this.#brush;
		const body = b.thing(name);
		b.send(body, (age, it) => {
			const t = Math.min(1, age / time);
			it.position.set(from[0] + (to.x - from[0]) * t, from[1] * (1 - t) + Math.sin(t * Math.PI) * 1.6, from[2] + (to.z - from[2]) * t);
			it.rotation.set(Math.sin(t * Math.PI) * 1.4, t * 5, 0);
			it.scale.setScalar(size * Math.min(1, age * 6));
			return age < time;
		});
	}
	/** Đồng xu khổng lồ lăn dọc làn đường. */
	#roll({ at, way, r }: Region, lead: number): void {
		const b = this.#brush;
		const time = lead * 2.1;
		const body = b.thing('dong-xu');
		let puff = 0;
		b.send(body, (age, it, dt) => {
			const d = 0.7 + (r - 0.9) * Math.min(1, age / time);
			const [x, z] = [at.x + way.x * d, at.z + way.z * d];
			it.position.set(x, 0.36 + Math.abs(Math.sin(age * 15)) * 0.05, z);
			it.rotation.set(0, Math.atan2(way.x, way.z), 0);
			it.rotateX(d / 0.36);
			it.scale.setScalar(1.45 * Math.min(1, age * 9, Math.max(0.01, (time - age) * 7)));
			if ((puff += dt) > 0.03) {
				puff = 0;
				b.sparks([x, 0.06, z], 2, GOLD.light, 2.4, 0.05, [-way.x * 0.7, 0.5, -way.z * 0.7]);
				b.smoke([x, 0.05, z], 0.14, DUST, { alpha: 0.5, life: 0.5 });
				b.put({ cell: 'loe', at: [x + rand(-0.25, 0.25), rand(0.2, 0.7), z], size: rand(0.18, 0.34), life: 0.35, tint: GOLD.light, glow: 0.8, rise: 0.2, fade: 0.6, near: 0.4 });
			}
			return age < time;
		});
	}
	/** Núi băng của Geburah rơi xuống giữa đội hình, nằm lại một lúc rồi vỡ ra. */
	#drop(lead: number): void {
		const b = this.#brush;
		const stay = lead + 1.5;
		for (const [x, z, size, turn] of [[0, 1.45, 1.75, 0.4], [-2.3, 0.75, 1.1, 2.1], [2.35, 0.95, 1.2, 4], [-1.5, 2.75, 0.85, 5.2], [1.75, 2.65, 0.9, 1.1]] as const) {
			const body = b.thing('tang-bang');
			b.send(body, (age, it, dt) => {
				const t = Math.min(1, age / lead);
				it.position.set(x, (1 - t * t) * 6.5 - 0.06 * size, z);
				it.rotation.set(0, turn, 0);
				const last = Math.max(0, stay - age);
				it.scale.setScalar(size * Math.min(1, 0.2 + last * 8));
				if (t < 1 && dt) b.put({ cell: 'tuyet', at: [x + rand(-0.4, 0.4), it.position.y + rand(0, 1), z], vel: [0, 0.6, 0], life: 0.6, size: rand(0.1, 0.2), spin: rand(-3, 3), fade: 0.4 });
				return age < stay;
			}, () => this.#shards({ x, z }, size));
		}
	}
	#shards({ x, z }: Ground, k: number): void {
		const b = this.#brush;
		for (let i = 0; i < 9 * k; i++) {
			const a = rand(0, TAU);
			b.put({ cell: i % 3 ? 'manh' : 'loe', at: [x + Math.cos(a) * 0.3 * k, rand(0.1, 0.9) * k, z + Math.sin(a) * 0.25 * k], vel: [Math.cos(a) * rand(0.8, 2), rand(1, 2.8), Math.sin(a) * 1.4], gravity: 6, life: rand(0.5, 0.9), size: rand(0.12, 0.26), spin: rand(-9, 9), tint: '#d9ffff', fade: 0.35, near: 0.4 });
		}
		b.smoke([x, 0.25, z], 0.5 * k, '#e2f5ff', { alpha: 0.6 });
	}
	/** Tia sáng nối liền hai điểm, có lõi trắng. */
	#beam(a: Vec, z: Vec, wide: number, tint: string, life: number, wait = 0): void {
		const b = this.#brush;
		b.put({ cell: 'tia', mode: 'beam', at: a, to: z, wait, size: wide * 1.7, grow: 0.25, life, tint, glow: 0.45, core: 0.6, fade: 0.7 });
		b.put({ cell: 'tia', mode: 'beam', at: a, to: z, wait, size: wide * 0.65, grow: 0.15, life: life * 1.1, tint: '#ffffff', glow: 0.65, fade: 0.6 });
	}
	/** Cột sáng giáng xuống một chỗ. */
	#pillar({ x, z }: Ground, r: number, pal: Palette, wait = 0): void {
		const b = this.#brush;
		b.put({ cell: 'cot', mode: 'stand', at: [x, 0, z], wait, size: 0.7 + r * 1.3, life: 0.75, tint: pal.light, alpha: 0.95, glow: 0.65, core: 0.5, rise: 0.06, fade: 0.65 });
		b.mark({ cell: 'vong-ex', at: [x, 0.02, z], wait, size: 0.7 + r * 1.5, grow: 1.15, life: 0.85, tint: pal.fire, glow: 0.35, core: 0.6, spin: 1.8, rise: 0.05, fade: 0.5 });
		b.ring({ x, z }, 0.3, 0.9 + r * 1.7, pal.light, 0.4, { wait });
		b.after(wait, () => {
			b.sparks([x, 0.2, z], 5 + Math.round(r * 6), pal.light, 3.2, 0.055);
			b.glow([x, 0.3, z], 0.9 + r, pal.light, 0.2, { near: 0.3 });
		});
	}
	#splash({ x, z }: Ground, r: number): void {
		const b = this.#brush;
		b.mark({ cell: 'dom', at: [x, 0.02, z], size: 1.4 + r * 2, life: 0.8, tint: SEA.fire, glow: 0.4, core: 0.3, fade: 0.7 });
		b.put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: 0.6 + r * 0.9, life: 0.7, tint: SEA.light, alpha: 0.8, glow: 0.4, core: 0.6, rise: 0.08, fade: 0.6 });
		for (let i = 0; i < 2; i++) b.ring({ x, z }, 0.3, 1 + r * 1.9, '#d5f3ff', 0.5, { wait: i * 0.13 });
		for (let i = 0; i < 14 + r * 14; i++) {
			const [a, v] = [rand(0, TAU), rand(0.2, 1.3) * (0.6 + r * 0.5)];
			b.put({ cell: 'giot', at: [x + Math.cos(a) * 0.15, 0.1, z + Math.sin(a) * 0.12], vel: [Math.cos(a) * v, rand(2.4, 5.4), Math.sin(a) * v], gravity: 8.5, life: rand(0.7, 1.1), size: rand(0.08, 0.2), spin: rand(-3, 3), fade: 0.2, near: 0.3 });
		}
		for (let i = 0; i < 6 + r * 4; i++) b.smoke([x + rand(-0.2, 0.2) * r, rand(0.1, 0.4), z], 0.2 + r * 0.12, '#eefaff', { vel: [rand(-0.6, 0.6), rand(1.2, 3), rand(-0.3, 0.3)], drag: 1.8, life: rand(0.5, 0.9), alpha: 0.65, near: 0.25 });
	}
	#flames({ x, z }: Ground, r: number, pal: Palette): void {
		const b = this.#brush;
		for (let i = 0; i < 4 + r * 6; i++) {
			const [a, far] = [i * 2.4, Math.sqrt(rand(0, 1)) * r];
			b.put({ cell: 'lua', mode: 'stand', at: [x + Math.cos(a) * far, 0, z + Math.sin(a) * far * 0.9], wait: rand(0, 0.16), life: rand(0.6, 1), size: rand(0.5, 0.95) * (0.7 + r * 0.25), grow: 0.7, loop: 1.5, from: Math.random(), turn: i % 2 ? 1 : -1, tint: pal.fire, tone: pal.smoke, rise: 0.1, fade: 0.5, near: 0.1 });
		}
	}

	/** Một nhịp của tuyệt kỹ vừa trúng. */
	smite({ look, from, base, mark, safe, hit, tint, beat }: Smite): void {
		const b = this.#brush;
		for (const zone of [mark, safe]) {
			const it = zone && this.#warnings.get(zone);
			if (!it) continue;
			it.left = 0.55;
			it.flash = it.safe ? 0 : 1;
		}
		const region = this.#region(mark, base);
		const { at, way, r, kind, open } = region;
		const own: Palette = { fire: tint, light: tint, smoke: '#cbbfd2' };
		const wide = kind === 3;
		// Đánh cả sân thì nhắm từng em, đánh một vùng thì rải trong vùng đó
		const spots = wide ? [...hit] : this.#scatter(region, kind === 0 ? Math.round(2 + r * 3) : Math.round(r * 1.5));
		const middle: Ground = kind === 0 ? at : wide ? { x: 0, z: 1.3 } : inside({ x: at.x + way.x * r * 0.55, z: at.z + way.z * r * 0.55 });
		const quake = wide ? 9 : 5 + r;
		switch (look) {
			case 'beam': {
				if (kind === 1) {
					const end = { x: at.x + way.x * r, z: at.z + way.z * r };
					this.#beam(from, [end.x, 0.3, end.z], region.w * 1.7, tint, 0.55);
					b.mark({ cell: 'tia', mode: 'beam', at: [base.x, 0.02, base.z], to: [end.x, 0.02, end.z], size: region.w * 4, grow: 0.7, life: 0.7, tint, alpha: 0.7, glow: 0.5, core: 0, fade: 0.8 });
					b.put({ cell: 'loe', at: from, size: region.w * 4, grow: 0.5, life: 0.45, tint, glow: 0.8, fade: 0.7, near: 0.4 });
					for (const [i, p] of spots.entries()) {
						b.sparks([p.x, 0.15, p.z], 5, tint, 3.4, 0.06);
						b.smoke([p.x, 0.1, p.z], 0.28, DUST, { wait: i * 0.02, alpha: 0.6 });
						if (!beat) b.mark({ cell: 'chay', at: [p.x, 0.014, p.z], size: 0.9 + region.w, life: 2.4, tint: '#1c1022', alpha: 0.5, glow: 0, core: 0, fade: 0.6, turn: rand(0, TAU) });
					}
				} else if (kind === 2) {
					// Lia một lượt ngang cả hình quạt, nhịp sau lia ngược lại
					const turn = Math.atan2(way.z, way.x);
					for (let i = 0; i < 11; i++) {
						const a = turn + (i / 10 - 0.5) * 2 * open * 0.94 * (beat % 2 ? -1 : 1);
						const far = this.#edge(base, { x: Math.cos(a), z: Math.sin(a) });
						const end: Vec = [base.x + Math.cos(a) * far, 0.12, base.z + Math.sin(a) * far];
						this.#beam(from, end, 0.34, tint, 0.2, i * 0.032);
						b.after(i * 0.032, () => {
							const k = rand(0.45, 0.95);
							b.blast({ x: base.x + Math.cos(a) * far * k, z: base.z + Math.sin(a) * far * k }, 0.36, own, null);
						});
					}
				} else for (const [i, p] of (wide ? spots : [at]).entries()) {
					this.#beam(from, [p.x, 0.25, p.z], wide ? 0.32 : 0.6, tint, 0.42, i * 0.03);
					b.after(i * 0.03, () => b.blast(p, wide ? 0.55 : r * 0.75, own, null));
				}
				break;
			}
			case 'fire':
				b.mark({ cell: 'dom', at: [middle.x, 0.02, middle.z], size: wide ? 9 : r * 3, life: 0.9, tint: PALETTE.Explosion.fire, alpha: 0.9, glow: 0.5, core: 0.2, fade: 0.8 });
				if (!wide) b.blast(at, r * 0.8, PALETTE.Explosion, null);
				for (const [i, p] of (wide ? [...spots, ...this.#scatter(region, 14)] : spots).entries()) b.after(i * 0.025, () => {
					this.#flames(p, wide ? 0.4 : 0.55, PALETTE.Explosion);
					if (i % 3 === 0) b.blast(p, 0.45, PALETTE.Explosion, null);
				});
				break;
			case 'bubble':
				this.#splash(at, r * 0.7);
				for (let i = 0; i < 12; i++) {
					const a = rand(0, TAU);
					b.put({ cell: 'bong', at: [at.x + Math.cos(a) * r * 0.5, 0.15, at.z + Math.sin(a) * r * 0.45], vel: [Math.cos(a) * 0.9, rand(0.6, 1.7), Math.sin(a) * 0.7], drag: 1.6, life: rand(0.7, 1.3), size: rand(0.12, 0.34), tint: pick(['#ffd0ec', '#d5f3ff', '#ffffff']), rise: 0.1, fade: 0.1, near: 0.4 });
				}
				break;
			case 'missile':
				if (kind === 1) for (const [i, p] of spots.entries()) b.after(i * 0.03, () => {
					this.#splash(p, 0.2);
					b.blast(p, 0.5, SEA, null);
				});
				else b.blast(at, Math.min(1.1, r * 0.75), PALETTE.Explosion, { cell: 'giot', drift: 'drop', tints: ['#cfe6ff'], size: 0.13 });
				break;
			case 'bullet':
				for (const [i, p] of [...spots, ...this.#scatter(region, 4)].entries()) {
					const time = i * 0.028;
					const speed = 30;
					const fly = Math.hypot(p.x - from[0], from[1], p.z - from[2]) / speed;
					b.put({ cell: 'vet', mode: 'tracer', at: from, to: [p.x, 0.08, p.z], wait: time, size: 0.2, long: 1.2, speed, life: fly + 0.04, tint, glow: 0.45, fade: 0 });
					b.after(time, () => b.put({ cell: `chop-dai-${pick([0, 1, 2] as const)}`, mode: 'flash', at: from, to: [(p.x - from[0]) / 6, -0.25, (p.z - from[2]) / 6], size: 1.3, life: 0.08, tint: PALETTE.Explosion.fire, fade: 0.5, near: 0.4 }));
					b.after(time + fly, () => {
						b.sparks([p.x, 0.1, p.z], 5, PALETTE.Pierce.light, 3.2, 0.05);
						b.smoke([p.x, 0.08, p.z], 0.24, DUST, { alpha: 0.6 });
						if (i % 3 === 0) b.blast(p, 0.34, PALETTE.Pierce, null);
					});
				}
				break;
			case 'coin':
				for (const [i, p] of spots.entries()) b.after(i * 0.03, () => {
					b.sparks([p.x, 0.2, p.z], 4, GOLD.light, 3, 0.055);
					b.sign([p.x, 0.3, p.z], { cell: 'sao', drift: 'burst', tints: ['#ffe27a', '#fff6cf'], size: 0.17 }, 2);
				});
				b.mark({ cell: 'tia', mode: 'beam', at: [base.x, 0.02, base.z], to: [at.x + way.x * r, 0.02, at.z + way.z * r], size: region.w * 3.4, grow: 0.6, life: 0.6, tint: GOLD.fire, alpha: 0.6, glow: 0.5, core: 0, fade: 0.8 });
				break;
			case 'bomb':
				b.blast(at, r * 0.95, { fire: '#ff5f9d', light: '#ffc0dc', smoke: '#d8c4d4' }, CONFETTI);
				b.sign([at.x, 0.6, at.z], CONFETTI, 26, 1.7);
				break;
			case 'slash':
				// Ba nhát chém chéo cả sân, nhát sau đè lên nhát trước
				for (const [i, [x0, z0, x1, z1]] of ([[-4, -0.4, 4, 3.2], [4, -0.2, -4, 3], [-4.2, 1.6, 4.2, 1.5]] as const).entries()) {
					this.#beam([x0, 0.75, z0], [x1, 0.45, z1], 0.55, i === 2 ? '#ffffff' : tint, 0.34, i * 0.07);
					b.mark({ cell: 'tia', mode: 'beam', at: [x0, 0.02, z0], to: [x1, 0.02, z1], wait: i * 0.07, size: 0.9, grow: 0.6, life: 0.9, tint, alpha: 0.8, glow: 0.4, core: 0.3, fade: 0.8 });
				}
				for (const p of spots) {
					b.put({ cell: 'loe', at: [p.x, 0.55, p.z], size: 1.3, grow: 0.35, life: 0.3, turn: rand(-0.4, 0.4), tint: '#ffffff', glow: 0.8, fade: 0.7, near: 0.6 });
					b.sparks([p.x, 0.5, p.z], 8, '#ffd9d2', 4, 0.06);
				}
				break;
			case 'light':
				for (const [i, p] of (wide ? spots : [at]).entries()) this.#pillar(p, wide ? 0.55 : r, own, i * 0.035);
				if (!wide) b.blast(at, r * 0.55, own, null);
				b.put({ cell: 'loe', at: from, size: 2.4, grow: 0.4, life: 0.4, tint, glow: 0.8, fade: 0.7, near: 0.4 });
				break;
			case 'water':
				this.#splash(at, r);
				break;
			case 'ice':
				b.mark({ cell: 'suong', at: [0, 0.018, 1.6], size: 8.4, life: 2.4, tint: '#e2f8ff', alpha: 0.75, glow: 0.4, rise: 0.04, fade: 0.6 });
				for (let i = 0; i < 3; i++) b.ring({ x: 0, z: 1.45 }, 0.5, 6 + i, '#cdf2ff', 0.7, { wait: i * 0.1 });
				for (const p of spots) this.#shards(p, 0.7);
				for (let i = 0; i < 26; i++) b.put({ cell: 'tuyet', at: [rand(-HALF.x, HALF.x), rand(0.6, 2.4), rand(-0.6, HALF.z)], vel: [rand(-0.6, 0.6), -0.7, 0], wait: rand(0, 0.4), life: rand(1, 1.8), size: rand(0.1, 0.22), spin: rand(-2, 2), rise: 0.1, fade: 0.4 });
				break;
			case 'spiral': {
				// Cả sân cuộn xoáy quanh tâm, nhịp sau xoáy mạnh hơn nhịp trước
				const pal = tint === '#ffa53d' ? SAND : own;
				b.mark({ cell: 'vong-co-vu', at: [0, 0.02, middle.z], size: 6.5, grow: 1.15, life: 0.8, tint: pal.light, alpha: 0.7, glow: 0.4, core: 0.4, spin: 3.4, rise: 0.1, fade: 0.6 });
				for (let i = 0; i < 34; i++) {
					const [a, far] = [i * 2.4 + beat, 0.5 + 3.1 * Math.sqrt((i + 0.5) / 34)];
					const v = 3.4 + beat * 0.7;
					const p: Vec = [Math.cos(a) * far, rand(0.08, 0.7), middle.z + Math.sin(a) * far * 0.75];
					const vel: Vec = [-Math.sin(a) * v - Math.cos(a) * 0.8, rand(0.1, 0.8), Math.cos(a) * v * 0.75 - Math.sin(a) * 0.6];
					b.put({ cell: 'vet', mode: 'along', at: p, vel, drag: 0.8, life: rand(0.4, 0.65), size: 0.09, long: 11, tint: pal.light, alpha: 0.85, glow: 0.6, rise: 0.15, fade: 0.5, near: 0.3 });
					if (i % 2) b.smoke(p, rand(0.35, 0.6), pal === SAND ? pick(['#ecd3a0', '#d9b981']) : '#f7dbe8', { vel, drag: 1.1, life: rand(0.6, 0.9), alpha: 0.5, rise: 0.15 });
				}
				if (pal !== SAND) for (let i = 0; i < 4; i++) {
					const a = i * (TAU / 4) + beat * 0.7;
					this.#beam(from, [Math.cos(a) * 2.6, 0.1, middle.z + Math.sin(a) * 1.7], 0.3, tint, 0.34, i * 0.03);
				}
				for (const p of spots) b.sparks([p.x, 0.3, p.z], 5, pal.light, 3, 0.05);
				break;
			}
			case 'curse':
				b.mark({ cell: 'vong-ex', at: [at.x, 0.02, at.z], size: r * 2.1, grow: 0.7, life: 0.9, tint, glow: 0.3, core: 0.2, spin: -2.4, rise: 0.05, fade: 0.5 });
				b.put({ cell: 'cot', mode: 'stand', at: [at.x, 0, at.z], size: 0.8 + r, life: 0.7, tint, alpha: 0.85, glow: 0.4, core: 0.1, rise: 0.08, fade: 0.6 });
				for (let i = 0; i < 12; i++) {
					const [a, far] = [rand(0, TAU), rand(0.2, 0.9) * r];
					b.smoke([at.x + Math.cos(a) * far, 0.1, at.z + Math.sin(a) * far * 0.9], rand(0.3, 0.5), pick(['#3a1f3c', '#5a2a48', '#2a1838']), { vel: [0, rand(0.6, 1.5), 0], alpha: 0.8, life: rand(0.6, 1) });
					b.put({ cell: 'manh', at: [at.x + Math.cos(a) * far, 0.1, at.z + Math.sin(a) * far * 0.9], vel: [Math.cos(a) * 0.6, rand(1.2, 2.8), 0], gravity: 1.5, life: rand(0.6, 1), size: rand(0.12, 0.24), spin: rand(-6, 6), tint: '#ffb3a8', fade: 0.4, near: 0.4 });
				}
				b.ring(at, r * 2.2, 0.4, tint, 0.4);
				break;
			case 'card': {
				// Ba màu đèn sân khấu rọi khắp nơi, trừ vòng an toàn
				const lights = ['#ff5a78', '#ffd84a', '#54b8ff'] as const;
				const shelter = safe && this.#region(safe, base);
				const open = this.#scatter(region, 16).filter((p) => !shelter || Math.hypot(p.x - shelter.at.x, p.z - shelter.at.z) > shelter.r + 0.35);
				for (const [i, p] of [...spots, ...open].entries()) {
					const color = lights[i % 3];
					this.#pillar(p, i < spots.length ? 0.6 : 0.4, { fire: color, light: color, smoke: '#d8d0e0' }, i * 0.018);
					b.after(i * 0.018, () => b.sign([p.x, 0.6, p.z], { cell: i % 2 ? 've' : 'giay', drift: 'flutter', tints: [...lights, '#ffffff'], size: i % 2 ? 0.2 : 0.12 }, 2, 1.2));
				}
			}
		}
		b.lamp([middle.x, 0.6, middle.z], look === 'ice' || look === 'water' ? SEA.light : tint, quake, 0.4);
	}
	/** Boss gục xuống vì đầy thanh Choáng: vòng lực bung ra dưới chân. */
	stagger({ x, z }: Ground, tall: number): void {
		const b = this.#brush;
		for (let i = 0; i < 3; i++) b.ring({ x, z }, 0.6, 3.6 + i * 0.8, '#ffe14a', 0.6, { wait: i * 0.1 });
		b.mark({ cell: 'bui', mode: 'stand', low: true, at: [x, 0.02, z], size: 1.3, life: 0.95, tone: DUST, alpha: 0.8, fade: 0.5 });
		b.put({ cell: 'loe', at: [x, tall * 0.7, z], size: 3.6, grow: 0.4, life: 0.5, tint: '#fff0a0', glow: 0.8, fade: 0.7, near: 0.8 });
		b.sign([x, tall * 0.75, z], { cell: 'sao', drift: 'burst', tints: ['#ffe14a', '#fff6cf'], size: 0.3 }, 14, 1.6);
	}
	/** Boss nổi giận khi còn nửa HP. */
	rage({ x, z }: Ground, tall: number, tint: string): void {
		const b = this.#brush;
		b.put({ cell: 'cot', mode: 'stand', at: [x, 0, z], size: 3, life: 0.9, tint: DANGER, alpha: 0.7, glow: 0.6, core: 0.2, rise: 0.1, fade: 0.6 });
		for (let i = 0; i < 2; i++) b.ring({ x, z }, 0.8, 5, i ? tint : DANGER, 0.7, { wait: i * 0.14 });
		for (let i = 0; i < 22; i++) {
			const a = rand(0, TAU);
			b.put({ cell: 'vet', mode: 'along', wait: rand(0, 0.4), at: [x + Math.cos(a) * rand(0.6, 1.3), 0.05, z + Math.sin(a)], vel: [0, rand(2, 4), 0], life: rand(0.4, 0.8), size: 0.08, long: 7, tint: pick([DANGER, '#ff8a5c']), glow: 0.7, rise: 0.2, fade: 0.5 });
		}
		b.lamp([x, tall * 0.5, z], DANGER, 8, 0.6);
	}
	/** Boss lớn hạ gục: nổ lan khắp thân rồi một vụ nổ cuối. */
	fell({ x, z }: Ground, tall: number, tint: string): void {
		const b = this.#brush;
		const pal: Palette = { fire: tint, light: '#ffe9c4', smoke: '#cbbfc8' };
		for (let i = 0; i < 7; i++) b.after(i * 0.2, () => {
			const at: Vec = [x + rand(-0.8, 0.8), rand(0.3, tall * 0.85), z + rand(0, 0.5)];
			b.put({ cell: 'no-nho', at, size: rand(0.8, 1.3), life: 0.55, tint: pal.fire, tone: pal.smoke, fade: 0.4, near: 0.6 });
			b.sparks(at, 9, pal.light, 4, 0.06);
			b.lamp(at, tint, 5, 0.25);
		});
		b.after(1.5, () => {
			b.blast({ x, z }, 1.9, pal, null);
			for (let i = 0; i < 3; i++) b.ring({ x, z }, 0.6, 5 + i, pal.light, 0.7, { wait: i * 0.1 });
		});
	}

	/* ---------- Hộp quà ---------- */

	/** Hộp quà văng ra khỏi người con quái, nảy trên sàn rồi nằm chờ mở. */
	gift({ x, z }: Ground, high: number): void {
		const b = this.#brush;
		const box = { open: 0 };
		this.#gifts.add(box);
		const to = inside({ x: x + rand(-1, 1), z: z + rand(0.75, 1.35) });
		const [time, turn] = [0.62, rand(-0.5, 0.5)];
		let landed = false;
		b.send(b.thing('hop-qua'), (age, it, dt) => {
			const t = Math.min(1, age / time);
			const rest = Math.max(0, age - time);
			const hop = Math.max(0, Math.sin(Math.min(1, rest / 0.3) * Math.PI)) * 0.2 + Math.max(0, Math.sin(Math.min(1, Math.max(0, rest - 0.3) / 0.18) * Math.PI)) * 0.06;
			it.position.set(x + (to.x - x) * t, high * (1 - t) + Math.sin(t * Math.PI) * 0.9 + hop, z + (to.z - z) * t);
			it.rotation.set(0, turn + (1 - t) * 6, (1 - t) * 0.5 + Math.sin(rest * 3) * 0.02);
			if (box.open) box.open += dt;
			const pop = box.open ? Math.max(0.01, 1 + Math.sin(Math.min(1, box.open / 0.2) * Math.PI) * 0.35 - Math.max(0, box.open - 0.16) * 7) : 1;
			it.scale.setScalar(1.25 * Math.min(1, age * 6) * pop);
			if (t === 1 && !landed) {
				landed = true;
				b.ring(to, 0.3, 1.3, GIFT_TINTS[0], 0.4);
				for (let i = 0; i < 5; i++) b.smoke([to.x, 0.04, to.z], 0.13, DUST, { vel: [Math.cos(i * 1.26) * 1.1, 0.15, Math.sin(i * 1.26) * 0.9], drag: 3, alpha: 0.5, life: 0.5 });
			}
			if (landed && !box.open) {
				b.live({ cell: 'dom', mode: 'flat', at: [to.x, 0.016, to.z], size: 1.15 + Math.sin(age * 4) * 0.1, life: 1e4, tint: GIFT_TINTS[0], alpha: 0.75, glow: 0.6, core: 0.2, fade: 0 });
				if (dt && Math.random() < dt * 4) b.put({ cell: 'loe', at: [to.x + rand(-0.3, 0.3), rand(0.15, 0.6), to.z + 0.1], size: rand(0.14, 0.26), life: 0.45, tint: pick(GIFT_TINTS), glow: 0.8, rise: 0.3, fade: 0.6, near: 0.5 });
			}
			if (box.open > 0.3) {
				this.#gifts.delete(box);
				b.put({ cell: 'cot', mode: 'stand', at: [to.x, 0, to.z], size: 1.1, life: 0.8, tint: GIFT_TINTS[0], alpha: 0.85, glow: 0.65, core: 0.4, rise: 0.08, fade: 0.6 });
				b.put({ cell: 'loe', at: [to.x, 0.4, to.z], size: 1.5, grow: 0.4, life: 0.45, tint: '#fff0b8', glow: 0.8, fade: 0.7, spin: 1.5, near: 0.5 });
				b.sign([to.x, 0.35, to.z], { cell: 'sao', drift: 'burst', tints: [...GIFT_TINTS], size: 0.19 }, 9, 1.1);
				b.sign([to.x, 0.4, to.z], CONFETTI, 10, 1.2);
				return false;
			}
			return true;
		});
	}
	/** Hết trận: mở lần lượt từng hộp. */
	unwrap(): void {
		for (const [i, box] of [...this.#gifts].entries()) this.#brush.after(0.35 + i * 0.22, () => (box.open ||= 1e-3));
	}
}
/** Các đòn này cần chút thời gian bay hoặc rơi tới nơi. */
const LEAD: Partial<Record<Look, number>> = { missile: 0.6, bomb: 0.8, bubble: 0.7, coin: 0.4, ice: 0.6 };
