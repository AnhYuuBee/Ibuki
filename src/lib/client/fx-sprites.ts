import type * as ThreeNS from 'three';
import type { ThreeModule } from './chibi-library';
import sheets from './fx-sheets.json';

/** Ô ảnh trong `lua.webp`: số liệu lửa khói, màu pha lúc vẽ. */
export type HotCell = keyof typeof sheets.lua;
/** Ô ảnh trong `mon.webp`: món nhỏ có màu sẵn và các vệt sáng. */
export type Cell = keyof typeof sheets.mon;
export type Vec = readonly [x: number, y: number, z: number];

const LIGHTS: ReadonlySet<string> = new Set(['dom', 'loe', 'vet', 'tia', 'song', 'vong', 'vong-ex', 'vong-hoi', 'vong-co-vu', 'ngam', 'chay', 'suong', 'cot', 'halo'] satisfies Cell[]);

/**
 * Cách đặt ảnh lên màn:
 * `face` quay mặt về máy quay, tâm ở giữa · `stand` đứng trên mặt đất · `flat` nằm sát mặt bàn ·
 * `along` kéo dài theo hướng bay · `tracer` viên đạn chạy từ `at` tới `to` · `beam` nối liền `at` với `to` ·
 * `flash` chớp lửa phun từ `at` theo hướng `to`.
 */
const MODES = { face: 0, stand: 1, flat: 2, along: 3, tracer: 4, beam: 5, flash: 6 } as const;

export interface Sprite {
	readonly cell: HotCell | Cell;
	readonly mode?: keyof typeof MODES;
	readonly at: Vec;
	/** Điểm tới với `tracer` và `beam`, hướng phun với `flash`. */
	readonly to?: Vec;
	readonly life: number;
	/** Chờ bấy nhiêu giây rồi mới hiện. */
	readonly wait?: number;
	/** Bề ngang tính theo ô bàn cờ; `grow` là cỡ lúc cuối so với lúc đầu. */
	readonly size: number;
	readonly grow?: number;
	/** Chiều dài: đuôi đạn, hoặc tỉ lệ kéo dài của `along` và `flash`. */
	readonly long?: number;
	readonly speed?: number;
	readonly vel?: Vec;
	readonly gravity?: number;
	readonly drag?: number;
	readonly turn?: number;
	readonly spin?: number;
	/** Vừa bay vừa lật qua lật lại như cánh hoa. */
	readonly flip?: number;
	readonly tint?: string;
	/** Màu khói. */
	readonly tone?: string;
	readonly alpha?: number;
	/** 1 là chỉ cộng thêm ánh sáng, 0 là che hẳn phần phía sau. */
	readonly glow?: number;
	/** Vệt sáng có lõi trắng tới đâu; 0 là một màu. */
	readonly core?: number;
	/** Hiện dần và tắt dần trong bao nhiêu phần của đời hạt. */
	readonly rise?: number;
	readonly fade?: number;
	/** Chuỗi ảnh: chạy lặp mấy vòng mỗi giây thay vì chạy hết một lượt trong đời hạt; bắt đầu từ đâu. */
	readonly loop?: number;
	readonly from?: number;
	/** Chỉ chạy một đoạn của chuỗi ảnh, tính từ 0 tới 1. */
	readonly until?: number;
	/** Đẩy về phía máy quay để không bị người đứng ngay đó che mất. */
	readonly near?: number;
	/** Với `stand`: ảnh chụp một thứ trải trên mặt đất như vòng bụi, nên phần phía trên nằm xa hơn chứ không cao hơn. */
	readonly low?: boolean;
}

const VERTEX = `
in vec2 corner;
in vec4 a0, a1, a2, a3, a4, a5, a6, a7, a8;
uniform float time;
out vec2 uvOne, uvTwo;
out float blend, life, kind;
out vec4 tint, tone;
out vec2 spot;
void main() {
	float age = time - a0.w, span = a1.w;
	float t = age / span;
	gl_Position = vec4(2., 2., 2., 1.);
	if (t < 0. || t >= 1. || span == 0.) return;
	float mode = a3.z;
	float size = mix(a4.x, a4.x * a4.y, 1. - (1. - t) * (1. - t));
	vec3 at = a0.xyz;
	vec2 q = corner;
	float turn = a4.w + a5.z * age;
	if (mode != 1. && a8.x > 0.) q.x *= cos(age * a8.x + a4.w * 3.);
	vec3 view;
	float lift = 0.;
	if (mode < 3.5) {
		float k = a5.y > 0. ? (1. - exp(-a5.y * age)) / a5.y : age;
		at += a1.xyz * k;
		at.y -= .5 * a5.x * age * age;
		if (a5.x > 0.) at.y = max(at.y, .03);
	}
	if (mode < 1.5) {
		q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
		if (mode > .5) {
			// Ảnh đứng: dấu âm là lật gương, phần lệch khỏi 1 là nghiêng đi bấy nhiêu
			float lean = a4.w == 0. ? 0. : abs(a4.w) - 1.;
			q = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * (corner * vec2(a4.w < 0. ? -1. : 1., 1.) + vec2(0., 1. - 2. * a8.x));
		}
		view = (viewMatrix * vec4(at, 1.)).xyz + vec3(q * size * .5, 0.);
		if (mode > .5) {
			// Ảnh quay mặt về máy quay nhưng độ sâu tính như vật đứng thẳng, để đầu người không lòi ra khỏi đám khói
			vec2 up = (viewMatrix * vec4(0., 1., 0., 0.)).yz;
			lift = q.y * size * .5 * (q.y > 0. && a4.z > .5 ? up.y / up.x : -up.x / up.y);
		}
	} else if (mode < 2.5) {
		q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
		view = (viewMatrix * vec4(at.x + q.x * size * .5, at.y, at.z - q.y * size * .5, 1.)).xyz;
	} else {
		vec3 one, two;
		float wide = size;
		if (mode < 3.5) {
			vec3 v = a1.xyz * exp(-a5.y * age) - vec3(0., a5.x * age, 0.);
			vec3 d = normalize(v + vec3(0., 1e-4, 0.)) * size * a4.z * .5;
			one = at - d; two = at + d;
		} else if (mode < 4.5) {
			vec3 way = a1.xyz - at;
			float far = max(length(way), 1e-3), head = min(age * a5.x, far + a4.z);
			one = at + way / far * clamp(head - a4.z, 0., far);
			two = at + way / far * min(head, far);
			if (head - a4.z >= far) return;
		} else if (mode < 5.5) { one = at; two = a1.xyz; }
		else { vec3 d = a1.xyz * size * a4.z; one = at - d * .2; two = at + d * .8; wide = size; }
		vec3 a = (viewMatrix * vec4(one, 1.)).xyz, b = (viewMatrix * vec4(two, 1.)).xyz;
		vec2 d = b.xy - a.xy;
		float len = length(d);
		vec2 n = len > 1e-4 ? vec2(-d.y, d.x) / len : vec2(0., 1.);
		if (mode > 5.5 && a4.w < 0.) n = -n;
		view = mix(a, b, corner.x * .5 + .5) + vec3(n * corner.y * wide * .5, 0.);
	}
	gl_Position = projectionMatrix * vec4(view, 1.);
	vec4 close = projectionMatrix * vec4(view * (1. - (a8.y + lift) / max(1., length(view))), 1.);
	gl_Position.z = close.z / close.w * gl_Position.w;

	float cols = a3.x, frames = a3.y;
	float frame = a8.z > 0. ? fract(a8.w + age * a8.z) * frames : (a8.w + t * (1. - a8.w)) * -a8.z * (frames - 1.);
	float f0 = floor(frame), f1 = a8.z > 0. ? mod(f0 + 1., frames) : min(f0 + 1., frames - 1.);
	// Chuỗi lửa vẽ theo chiều thẳng đứng; khi kéo dài theo hướng bay thì ngọn lửa quay về phía trước
	vec2 cell = (a3.w < .5 && mode > 2.5 ? corner.yx : corner) * vec2(.5, -.5) + .5;
	spot = corner;
	uvOne = a2.xy + (vec2(mod(f0, cols), floor(f0 / cols)) + cell) * a2.zw;
	uvTwo = a2.xy + (vec2(mod(f1, cols), floor(f1 / cols)) + cell) * a2.zw;
	blend = frame - f0;
	life = t;
	kind = a3.w;
	float rise = fract(a7.w) * 2., fade = floor(a7.w) / 100.;
	float show = (rise > 0. ? min(1., t / rise) : 1.) * (fade > 0. ? min(1., (1. - t) / fade) : 1.);
	tint = vec4(a6.rgb, a6.w * show);
	tone = vec4(a7.rgb, a5.w);
}
`;
const FRAGMENT = `
uniform sampler2D hot, cold;
in vec2 uvOne, uvTwo;
in float blend, life, kind;
in vec4 tint, tone;
in vec2 spot;
out vec4 color;
vec3 burn(float h, vec3 c) {
	// Nguội thì sẫm, nóng dần thì kênh phụ dâng lên trước: cam hóa vàng, xanh dương hóa xanh lơ, tím hóa hồng
	vec3 deep = c * c * .8 + c * .05, bright = min(smoothstep(-.05, .75, c) + .07, 1.);
	vec3 o = mix(deep, c, smoothstep(.1, .38, h));
	o = mix(o, bright, smoothstep(.36, .7, h));
	return mix(o, vec3(1., .99, .94), smoothstep(.76, 1., h) * .92);
}
void main() {
	if (tint.a <= .002) discard;
	if (kind < 1.5) {
		vec4 d = mix(texture(hot, uvOne), texture(hot, uvTwo), blend);
		float heat = d.r * smoothstep(0., .12, d.r);
		if (kind > .5) {
			// Chớp đầu nòng: chỉ có lửa
			color = vec4(burn(heat, tint.rgb) * smoothstep(.02, .3, heat), smoothstep(.1, .6, heat) * .7) * tint.a;
			return;
		}
		// Khói tan từ chỗ mỏng trước, chỗ dày sau
		float thin = smoothstep(.4, 1., life) * .85;
		float a = smoothstep(thin * .9, thin * .9 + .35 + .3 * (1. - thin), d.a) * tint.a;
		vec3 smoke = tone.rgb * (.3 + .95 * d.g * d.g) + vec3(.16, .15, .2) * d.b * d.b;
		// Mặt khuất nắng của quả cầu lửa sẫm và đỏ hơn, nhờ vậy nhìn ra từng múi
		float shape = mix(1., .55 + .62 * d.g, smoothstep(.2, .7, d.a));
		vec3 fire = burn(heat * shape, tint.rgb) * smoothstep(.03, .3, heat) * tint.a;
		float hide = smoothstep(.1, .6, heat);
		color = vec4(smoke * a * (1. - hide) + fire, max(a, hide * .92 * tint.a));
		return;
	}
	vec4 d = texture(cold, uvOne);
	if (kind < 2.5) {
		// Vệt sáng: lõi trắng, viền theo màu
		float i = d.a * tint.a;
		vec3 c = mix(tint.rgb, vec3(1.), smoothstep(.5, 1., d.a) * tone.r);
		color = vec4(c * i, i * (1. - tone.a));
		return;
	}
	vec3 c = d.rgb * tint.rgb;
	c = mix(c, vec3(1.), smoothstep(.82, 1., min(d.r, min(d.g, d.b))) * .55);
	color = vec4(c * d.a, d.a) * tint.a;
}
`;

const STRIDE = 36;
const NAMES = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'] as const;

export interface Sheets {
	readonly hot: ThreeNS.Texture;
	readonly cold: ThreeNS.Texture;
	dispose(): void;
}
export async function loadSheets(THREE: ThreeModule): Promise<Sheets> {
	const loader = new THREE.ImageBitmapLoader();
	// Ảnh lửa là số liệu nên phải giữ nguyên từng kênh, không nhân sẵn độ đục
	loader.setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
	const [hot, cold] = await Promise.all(['lua', 'mon'].map(async (name) => {
		const map = new THREE.Texture(await loader.loadAsync(`/hieu-ung/${name}.webp`));
		map.flipY = false;
		map.generateMipmaps = true;
		map.minFilter = THREE.LinearMipmapLinearFilter;
		map.needsUpdate = true;
		return map;
	}));
	return { hot, cold, dispose: () => [hot, cold].forEach((it) => it.dispose()) };
}

/**
 * Một lớp hạt. Mỗi hạt ghi vào bộ nhớ card đồ họa đúng một lần lúc sinh ra, đường bay do shader tự tính theo tuổi,
 * nên số hạt gần như không ảnh hưởng tới tốc độ. Đầy chỗ thì hạt mới thay hạt cũ nhất.
 */
export class Sprites {
	readonly mesh: ThreeNS.Mesh<ThreeNS.InstancedBufferGeometry, ThreeNS.RawShaderMaterial>;
	readonly #data: Float32Array;
	readonly #buffer: ThreeNS.InstancedInterleavedBuffer;
	readonly #many: number;
	readonly #paint: ThreeNS.Color;
	#next = 0;
	/** Khoảng vừa ghi, chưa gửi lên card. */
	#dirty: [from: number, to: number] | null = null;
	#until = 0;

	constructor(THREE: ThreeModule, sheets: Sheets, many: number, order: number) {
		this.#many = many;
		this.#paint = new THREE.Color();
		this.#data = new Float32Array(many * STRIDE);
		this.#buffer = new THREE.InstancedInterleavedBuffer(this.#data, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
		const shape = new THREE.InstancedBufferGeometry();
		shape.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
		shape.setIndex([0, 1, 2, 0, 2, 3]);
		NAMES.forEach((name, i) => shape.setAttribute(name, new THREE.InterleavedBufferAttribute(this.#buffer, 4, i * 4)));
		shape.instanceCount = 0;
		const material = new THREE.RawShaderMaterial({
			glslVersion: THREE.GLSL3,
			vertexShader: `precision highp float;\nuniform mat4 viewMatrix, projectionMatrix;\n${VERTEX}`,
			fragmentShader: `precision highp float;\n${FRAGMENT}`,
			uniforms: { time: { value: 0 }, hot: { value: sheets.hot }, cold: { value: sheets.cold } },
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcAlphaFactor,
			blendSrcAlpha: THREE.OneFactor,
			blendDstAlpha: THREE.OneMinusSrcAlphaFactor
		});
		this.mesh = new THREE.Mesh(shape, material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = order;
	}

	add(it: Sprite, now: number): void {
		const isHot = it.cell in sheets.lua;
		const [u, v, du, dv, cols, frames, foot, wide] = (isHot ? sheets.lua[it.cell as HotCell] : sheets.mon[it.cell as Cell]) as unknown as number[];
		const mode = it.mode ?? 'face';
		const light = LIGHTS.has(it.cell);
		const kind = isHot ? (it.cell.startsWith('chop') ? 1 : 0) : light ? 2 : 3;
		const at = this.#next * STRIDE;
		const d = this.#data;
		const wait = it.wait ?? 0;
		const move = mode === 'tracer' || mode === 'beam' || mode === 'flash' ? it.to! : (it.vel ?? [0, 0, 0]);
		d.set([it.at[0], it.at[1], it.at[2], now + wait, move[0], move[1], move[2], it.life], at);
		d.set([u, v, du, dv, cols, frames, MODES[mode], kind], at + 8);
		// Ô có bề rộng thật (`wide` ô bàn cờ) thì `size` là hệ số phóng
		d.set([it.size * (kind === 1 ? 1 : wide), it.grow ?? 1, it.low ? 0 : (it.long ?? 1), it.turn ?? 0], at + 16);
		d.set([mode === 'tracer' ? (it.speed ?? 30) : (it.gravity ?? 0), it.drag ?? 0, it.spin ?? 0, it.glow ?? 0.55], at + 20);
		const tint = this.#paint.set(it.tint ?? '#ffffff');
		tint.convertLinearToSRGB();
		d.set([tint.r, tint.g, tint.b, it.alpha ?? 1], at + 24);
		if (kind === 2) d.set([it.core ?? 1, 0, 0], at + 28);
		else {
			const tone = this.#paint.set(it.tone ?? '#cfc4c8');
			tone.convertLinearToSRGB();
			d.set([tone.r, tone.g, tone.b], at + 28);
		}
		// Hai số nhỏ gói chung: phần nguyên là tắt dần, phần lẻ là hiện dần
		d[at + 31] = Math.round((it.fade ?? 0.35) * 100) + Math.min(0.499, (it.rise ?? 0) / 2);
		d.set([mode === 'stand' ? foot : (it.flip ?? 0), it.near ?? 0.12, it.loop ? it.loop : -(it.until ?? 1), it.from ?? 0], at + 32);
		this.#dirty = this.#dirty ? [Math.min(this.#dirty[0], this.#next), Math.max(this.#dirty[1], this.#next + 1)] : [this.#next, this.#next + 1];
		this.#next = (this.#next + 1) % this.#many;
		this.mesh.geometry.instanceCount = Math.max(this.mesh.geometry.instanceCount, this.#next || this.#many);
		this.#until = Math.max(this.#until, now + wait + it.life);
	}
	/** Bỏ hết để ghi lại từ đầu; dùng cho lớp phải bám theo người, mỗi khung hình ghi lại một lần. */
	rewind(): void {
		this.#next = 0;
		this.mesh.geometry.instanceCount = 0;
		this.#dirty = null;
	}
	clear(): void {
		this.rewind();
		this.#until = 0;
	}
	busy(now: number): boolean {
		return this.#until > now;
	}
	send(now: number): void {
		this.mesh.material.uniforms.time.value = now;
		this.mesh.visible = this.mesh.geometry.instanceCount > 0 && this.busy(now);
		if (!this.#dirty) return;
		const [from, to] = this.#dirty;
		this.#buffer.clearUpdateRanges();
		this.#buffer.addUpdateRange(from * STRIDE, (to - from) * STRIDE);
		this.#buffer.needsUpdate = true;
		this.#dirty = null;
	}
	dispose(): void {
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.removeFromParent();
	}
}
