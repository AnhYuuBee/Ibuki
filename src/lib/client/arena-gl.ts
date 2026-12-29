import { ARENAS, BACK_Z, FLOOR_Y, LAYOUT, POSE, onPlane, project, type ArenaId, type ArenaLayout, type ArenaView } from './arena';
import type { Beach } from './arena-beach';
import { BEACH, BeachPainter } from './arena-beach-gl';
import SPOTS from './arena-spots.json';
import { COMMON, HEART, PLACE, Program, readImage, rgb, textureOf } from './gl-program';
import { COLS } from '#lib/core/chess/rules';

/**
 * Phần sống động của sân đấu, vẽ chồng lên ảnh dựng sẵn bằng WebGL: nước gợn hay nắng lay trên sàn, vòng sáng quanh bàn,
 * đèn bật tắt được, khói cà phê, cánh hoa rơi và mọi thứ người xem chạm vào.
 * Mỗi sân cần các ảnh sau trong static/san-dau: `<sân>-<màn>` là cảnh, `-san` là chỗ nào thuộc mặt sàn, `-den` là lúc tắt đèn còn sáng bao nhiêu phần
 * (chỉ khi sân có đèn), `-sau` là đồ vật nhô ra trước mặt sàn bao xa (chỉ khi có nhân vật chạy quanh sân).
 */
export type Mood = 'plan' | 'fight' | 'won' | 'lost';

type Point = readonly [x: number, y: number, z: number];
/** `shore` chỉ có ở sân bãi biển: tâm và bán kính của đường bờ. */
interface Spots { readonly lamps: readonly Point[]; readonly cups: readonly Point[]; readonly steam: readonly Point[]; readonly shore?: Point }
const spotsOf = (key: SceneKey) => (SPOTS as unknown as Readonly<Record<SceneKey, Spots>>)[key];
type SceneKey = `${ArenaId}-${ArenaLayout}`;

/** Vòng sáng quanh bàn: tâm theo z, rồi bán kính ngang và dọc. */
const RING: Readonly<Record<SceneKey, Point>> = {
	'shittim-wide': [0.35, 6.75, 6.75],
	'shittim-tall': [0.45, 7.3, 7.3],
	'cafe-wide': [0.35, 5.68, 5.58],
	'cafe-tall': [0.7, 5.3, 6.3],
	'ibuki-wide': [0.35, 5.9, 5.75],
	'ibuki-tall': [0.4, 5.5, 6.2]
};
const MOTES = 34;
const BURST = 110;
const PUFF = 12;
const GRID = [32, 20] as const;
const MAX_LAMPS = Math.max(1, ...Object.values(SPOTS).map((it) => it.lamps.length));
const TAPS = 3;

/** Lưới thưa phủ kín khung; mỗi góc lưới tính sẵn chỗ đó theo đèn nào. */
const FLOOR_VERTEX = `${COMMON}
uniform vec3 lamps[${MAX_LAMPS}];
out float lit;
const ivec2 GRID = ivec2(${GRID.join(', ')});
void main() {
	int q = gl_VertexID / 6, k = gl_VertexID % 6;
	vec2 at = vec2(q % GRID.x + (k == 1 || k == 2 || k == 4 ? 1 : 0), q / GRID.x + (k == 2 || k > 3 ? 1 : 0)) / vec2(GRID);
	gl_Position = vec4(at * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
	vec2 t = (at * size - axis) / scale;
	float sum = 1e-6, got = 1e-6;
	for (int i = 0; i < ${MAX_LAMPS}; i++) {
		if (lamps[i].z < 0.) break;
		vec2 d = t - lamps[i].xy;
		float w = 1. / pow(dot(d, d) + .0006, 2.);
		sum += w;
		got += w * lamps[i].z;
	}
	lit = got / sum;
}`;
const FLOOR = `${COMMON}
uniform sampler2D plate, ground, dark;
uniform vec3 span, ring, rim, waveTint;
uniform vec3 drop[${TAPS}], poke[${TAPS}];
uniform float fight, wave, luck, show;
in float lit;
out vec4 color;
vec2 flow;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float band(float r, float at, float wide) { return smoothstep(wide, 0., abs(r - at)); }
${HEART}
/** Sao lấp lánh rải trên mặt sàn. */
float star(vec2 p, float many) {
	vec2 cell = floor(p * 1.35);
	vec2 spot = p * 1.35 - cell - .2 - .6 * vec2(hash(cell), hash(cell + 7.));
	float blink = pow(max(0., sin(time * (.5 + hash(cell + 3.)) + hash(cell + 5.) * 6.283)), 22.);
	spot.y *= .8;
	return blink * step(1. - many, hash(cell + 9.)) * (.0016 / (dot(spot, spot) + .0012) * .35 + .0018 / (abs(spot.x * spot.y) + .003) * smoothstep(.16, 0., length(spot)));
}
//SCENE
void main() {
	vec2 t = vec2(gl_FragCoord.x - axis.x, axis.y - size.y + gl_FragCoord.y) / scale;
	vec2 uv = vec2(t.x + span.x, span.y - t.y) / vec2(2. * span.x, span.y - span.z);
	// Ra ngoài ảnh thì tô màu rìa; tính cho hết rồi mới chọn, dừng sớm sẽ để lại một vạch ở mép ảnh
	bool inside = all(greaterThan(uv, vec2(0.))) && all(lessThan(uv, vec2(1.)));
	float open = texture(ground, uv).r;
	// Tia nhìn cắt mặt sàn ở đâu, để mọi thứ vẽ thêm nằm đúng phối cảnh
	vec3 ray = vec3(t.x, -turn.x + t.y * turn.y, -turn.y - t.y * turn.x);
	vec2 p = (eye + ray * ((${FLOOR_Y} - eye.y) / ray.y)).xz;
	vec2 at = uv + sway(p, open);
	// Đồ vật vừa bị chạm thì rung như thạch
	for (int i = 0; i < ${TAPS}; i++) {
		if (poke[i].z > 1.4) continue;
		vec2 d = t - poke[i].xy;
		float s = sin(poke[i].z * 21.) * exp(-poke[i].z * 4.2) * exp(-dot(d, d) * 520.);
		at += vec2(d.x * -.16, (d.y + .03) * -.24) * s / vec2(2. * span.x, span.y - span.z);
	}
	vec3 c = texture(plate, at, -.6).rgb;
	vec3 left = texture(dark, at).rgb;
	c *= left + (1. - left) * lit;
	float far = length(p - vec2(0., ring.x));
	if (open > .01) c = floorAt(c, p, open, far);
	// Đang đánh thì xung quanh dịu xuống cho mắt dồn vào bàn
	c = over(c * (1. - fight * DIM * smoothstep(5.2, 9.5, far)), p);
	if (wave > 0. && wave < 1.) {
		float d = far - 3. - wave * 13.;
		c += waveTint * WAVE * (smoothstep(1.7, 0., abs(d)) * .3 + smoothstep(.16, 0., abs(d)) * .7) * (1. - wave) * (.12 + .88 * open);
	}
	color = vec4(inside ? mix(rim, c, show) : rim, 1.);
}`;
const SCENE: Readonly<Record<ArenaId, string>> = {
	shittim: `
const float DIM = .34, WAVE = 1.;
vec3 over(vec3 c, vec2 p) { return c; }
vec2 sway(vec2 p, float wet) {
	flow = vec2(
		sin(p.y * 2.3 + time * .8 + sin(p.x * 1.4 + time * .37) * 1.4) + .5 * sin(p.y * 5.1 - time * 1.3 + p.x * 2.),
		cos(p.x * 1.9 - time * .65 + sin(p.y * 1.7 - time * .45) * 1.3) + .5 * sin(p.x * 4.7 + time * 1.1 - p.y * 2.3)
	);
	return flow * wet * vec2(.0007, .0016);
}
vec3 floorAt(vec3 c, vec2 p, float wet, float far) {
	// Vân sáng trôi dưới đáy
	vec2 q = p * 1.15 + flow * .12;
	float web = 0.;
	for (int i = 0; i < 3; i++) {
		float k = time * .35 + float(i) * 2.1;
		q += vec2(cos(k - q.x) + sin(k + q.y), sin(k - q.y) + cos(k + q.x)) * .42;
		web += 1. / (1. + 26. * abs(sin(q.x + k) * cos(q.y - k * .6)));
	}
	c += pow(web / 3., 2.) * wet * vec3(.3, .7, .95) * .34 * smoothstep(15., 4., far);
	// Vầng halo: hai vòng liền, một vòng nét đứt xoay chậm và một vòng ngoài xoay ngược
	float r = far + (flow.x + flow.y) * .022;
	float a = atan(p.y - ring.x, p.x);
	float R = ring.y;
	float dash = smoothstep(.1, .3, sin(a * 36. + time * 1.1));
	float far4 = smoothstep(.62, .74, sin(a * 4. - time * .32));
	float halo = band(r, R, .05) + band(r, R, .42) * .2 + band(r, R + .3, .028) * .55 + band(r, R + .62, .08) * dash * .6 + band(r, R + 2.7, .04) * .35 + band(r, R + 3.02, .1) * far4 * .6;
	vec3 tint = mix(vec3(.45, .86, 1.), vec3(1., .56, .8), .5 + .5 * sin(a + time * .16));
	tint = mix(tint, luck > 0. ? vec3(1., .78, .3) : vec3(.3, .55, 1.), min(1., abs(luck)) * .85);
	c += halo * wet * tint * (.42 + .07 * sin(time * 1.3) + fight * .3);
	// Chạm xuống nước thì gợn vòng
	for (int i = 0; i < ${TAPS}; i++) {
		float age = drop[i].z;
		float d = length(p - drop[i].xy);
		c += wet * smoothstep(1.6, .2, age) * (band(d, age * 1.5, .09) + band(d, age * 1.05, .06) * .7) * vec3(.6, .85, 1.) * .6;
	}
	return c + wet * star(p, .55) * vec3(1., .95, 1.);
}`,
	cafe: `
const float DIM = .4, WAVE = .7;
vec3 over(vec3 c, vec2 p) { return c; }
vec2 sway(vec2 p, float open) { return vec2(0.); }
vec3 floorAt(vec3 c, vec2 p, float open, float far) {
	// Nắng qua ô cửa lay nhẹ như có tán cây ngoài hiên
	float leaf = sin(p.x * 1.3 + p.y * .9 + time * .33 + sin(p.y * 1.1 - time * .27) * 1.6) * sin(p.y * 1.5 - p.x * .6 + time * .29 + sin(p.x * .9 + time * .21) * 1.4);
	c *= 1. + leaf * .11 * open * smoothstep(.45, .85, c.g);
	// Vòng tim chạy quanh mép thảm
	vec2 o = (p - vec2(0., ring.x)) * vec2(1., ring.y / ring.z);
	float r = length(o), a = atan(o.y, o.x), R = ring.y;
	if (abs(r - R) < .4) {
		float s = a * 42. / 6.28318 + time * .2;
		float id = mod(floor(s), 42.);
		vec2 q = vec2((fract(s) - .5) * 6.28318 * R / 42., R - r);
		float big = mod(id, 2.) < .5 ? .38 : .2;
		float h = heart(q / big) * big;
		float beat = .55 + .45 * sin(id * .4488 - time * 1.8);
		vec3 tint = mix(vec3(1., .8, .88), luck > 0. ? vec3(1., .78, .3) : vec3(.5, .66, 1.), min(1., abs(luck)) * .9);
		float glowing = smoothstep(.012, -.012, h) * (.62 + .38 * beat) + smoothstep(.16, 0., h) * .34 * beat;
		c = mix(c, tint, min(1., glowing * open * (.78 + fight * .22)));
	}
	// Chạm xuống sàn thì một trái tim loang ra
	for (int i = 0; i < ${TAPS}; i++) {
		float age = drop[i].z;
		if (age > 1.6) continue;
		float big = .25 + age * 2.6;
		float h = heart((p - drop[i].xy) / big) * big;
		float fade = open * smoothstep(1.5, .2, age);
		c = mix(c, vec3(1., .5, .68), fade * smoothstep(0., -.7, h) * .3);
		c = mix(c, vec3(1., .42, .64), fade * band(h, 0., .22) * .5);
		c = mix(c, vec3(1., .98, .96), fade * band(h, 0., .08));
	}
	return c + open * star(p * .9, .3) * vec3(1., .93, .86) * .8;
}`,
	ibuki: BEACH
};
/** Các hạt bay: cánh hoa và trái tim rơi quanh năm, pháo hoa lúc thắng, chùm tim khi chạm. */
const MOTE_VERTEX = `${COMMON}${PLACE}
uniform float sweet, burst;
uniform vec4 from;
out vec4 look;
float hash(float n) { return fract(sin(n * 91.17) * 47453.5453); }
void main() {
	float i = float(gl_VertexID) + (burst > 0. ? 500. : 0.) + from.x * 7.;
	float a = hash(i), b = hash(i + 17.), c = hash(i + 41.);
	vec3 at;
	float alpha;
	float love = step(1. - sweet * .55, hash(i + 73.));
	if (from.w >= 0.) {
		// Tim bay lên từ chỗ vừa chạm
		float age = from.w - a * .25;
		at = from.xyz + vec3((b - .5) * 1.5 * (1. - exp(-age * 2.5)) + sin(age * 5. + i) * .06, max(0., age) * (1. + c * .9), (a - .5) * .5);
		alpha = smoothstep(1.35, .7, age) * smoothstep(0., .12, age);
		love = 1.;
	} else if (burst > 0.) {
		// Pháo hoa lúc thắng: bung lên từ hai mép bàn rồi rơi lả tả
		float side = a < .5 ? -1. : 1.;
		float v = 1. - exp(-burst * 2.6);
		at = vec3(side * (4.3 - v * (1. + b * 5.)), .3 + v * (2.2 + c * 3.) - burst * burst * .55, 2.4 - v * (b - .3) * 7. + sin(burst * 3. + i) * .3);
		alpha = smoothstep(3.4, 2.2, burst) * smoothstep(-.6, -.2, at.y);
	} else {
		float life = fract(a + time * (.045 + b * .03));
		at = vec3(b * 26. - 13. + life * 3.4 + sin(time * .7 + i) * .4, 5.4 - life * 6., c * 15. - 9.5 + sin(time * .5 + i * 2.) * .3);
		alpha = smoothstep(0., .08, life) * smoothstep(1., .93, life);
	}
	float depth;
	place(at, depth);
	gl_PointSize = (.15 + c * .1 + love * (burst > 0. || from.w >= 0. ? .1 : .03)) * scale / depth;
	look = love > .5 ? vec4(sin(time * 1.6 + i) * .45, 1., alpha, 1. + hash(i + 5.)) : vec4(i * 1.7 + time * (1. + b * 1.6), abs(sin(time * (1.2 + a) + i)) * .75 + .25, alpha, 0.);
}`;
const MOTE = `#version 300 es
precision mediump float;
in vec4 look;
out vec4 color;
${HEART}
void main() {
	vec2 q = gl_PointCoord * 2. - 1.;
	q = mat2(cos(look.x), -sin(look.x), sin(look.x), cos(look.x)) * q;
	if (look.w > .5) {
		float h = heart(q * .62);
		float a = smoothstep(.04, -.02, h) * look.z;
		vec3 c = look.w < 1.4 ? vec3(1., .42, .62) : look.w < 1.75 ? vec3(1., .68, .8) : vec3(1., .95, .93);
		color = vec4((c + smoothstep(.3, 0., length(q - vec2(-.35, -.4))) * .35) * a, a);
		return;
	}
	q.y /= look.y;
	float d = length(vec2(q.x, q.y * (1.5 + q.x * .55)));
	float a = smoothstep(.95, .8, d) * look.z;
	color = vec4(mix(vec3(1., .85, .93), vec3(1., .56, .76), q.x * .5 + .5) * a, a);
}`;
/** Khói cà phê: hai sợi uốn lượn trên mỗi tách. */
const STEAM_VERTEX = `${COMMON}${PLACE}
in vec4 cup;
out vec2 look;
void main() {
	float depth;
	place(cup.xyz + vec3(0., .38, 0.), depth);
	gl_PointSize = .8 * scale / depth;
	look = vec2(cup.w, float(gl_VertexID) * 1.7);
}`;
const STEAM = `${COMMON}
in vec2 look;
out vec4 color;
void main() {
	vec2 q = vec2(gl_PointCoord.x * 2. - 1., 1. - gl_PointCoord.y);
	float a = 0.;
	for (int i = 0; i < 2; i++) {
		float k = look.y + float(i) * 2.4;
		float x = (float(i) - .5) * .22 + sin(q.y * 6.5 - time * 1.9 + k) * (.05 + .2 * q.y);
		a += smoothstep(.05 + q.y * .16, 0., abs(q.x - x)) * smoothstep(0., .14, q.y) * smoothstep(1., .35, q.y + .12 * sin(time * .8 + k));
	}
	a = min(1., a) * .5 * look.x;
	color = vec4(vec3(1., .96, .94) * a, a);
}`;

interface Picture {
	readonly plate: WebGLTexture;
	readonly ground: WebGLTexture;
	readonly dark: WebGLTexture;
	readonly front: WebGLTexture | null;
	/** Chỗ này có thuộc mặt sàn không, hỏi theo tọa độ ảnh 0 tới 1. */
	readonly isFloor: (u: number, v: number) => boolean;
}
interface Tap { x: number; z: number; at: number }
/** Vừa chạm trúng chỗ nào; `flat` là mặt sàn, không thì một món đồ. */
export interface Touched { readonly x: number; readonly z: number; readonly flat: boolean }

export interface ArenaMoment {
	readonly arena: ArenaId;
	readonly view: ArenaView;
	readonly mood: Mood;
	/** Dương là chuỗi thắng, âm là chuỗi thua. */
	readonly streak: number;
	/** Số Credit Cafe sẽ sinh ra, cũng là số tách bốc khói hay số pudding trên khay. */
	readonly interest: number;
	readonly width: number;
	readonly height: number;
	/** Số điểm ảnh thật cho một điểm CSS. */
	readonly ratio: number;
	/** Chỉ sân bãi biển mới có. */
	readonly beach: Beach | null;
}

export class ArenaPainter {
	readonly #gl: WebGL2RenderingContext;
	readonly #floors = new Map<ArenaId, Program>();
	readonly #motes: Program;
	readonly #steam: Program;
	readonly #cups: WebGLBuffer;
	/** Sân không có đèn thì dùng tấm trắng này thay cho ảnh tắt đèn. */
	readonly #white: WebGLTexture;
	#shoreline: BeachPainter | null = null;
	readonly #pictures = new Map<SceneKey, Picture | null>();
	/** Đèn nào người xem đã tắt, và độ sáng đang có của từng đèn. */
	readonly #lamps = new Map<SceneKey, { off: boolean; level: number }[]>();
	readonly #drops: Tap[] = Array.from({ length: TAPS }, () => ({ x: 0, z: 0, at: -1e9 }));
	readonly #pokes: Tap[] = Array.from({ length: TAPS }, () => ({ x: 0, z: 0, at: -1e9 }));
	readonly #puffs: { at: Point; since: number }[] = [];
	#taps = 0;
	#shown: SceneKey | null = null;
	#show = 0;
	#last = 0;
	#mood: Mood = 'plan';
	/** Bao lâu rồi từ lúc trận đấu đổi trạng thái (giây). */
	#since = 1e9;
	#fight = 0;
	#luck = 0;
	#hot: number[] = [];

	constructor(gl: WebGL2RenderingContext) {
		this.#gl = gl;
		this.#motes = new Program(gl, MOTE_VERTEX, MOTE);
		this.#steam = new Program(gl, STEAM_VERTEX, STEAM);
		this.#cups = gl.createBuffer();
		gl.bindVertexArray(gl.createVertexArray());
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#cups);
		this.#white = textureOf(gl, new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1));
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	}

	/** Sân nào chưa mở tới thì chưa biên dịch. */
	#floorOf(id: ArenaId): Program {
		const it = this.#floors.get(id) ?? new Program(this.#gl, FLOOR_VERTEX, FLOOR.replace('//SCENE', SCENE[id]));
		this.#floors.set(id, it);
		return it;
	}
	#pictureOf(key: SceneKey): Picture | null {
		if (!this.#pictures.has(key)) {
			this.#pictures.set(key, null);
			void this.#load(key).then((it) => this.#pictures.set(key, it), () => {});
		}
		return this.#pictures.get(key)!;
	}
	async #load(key: SceneKey): Promise<Picture> {
		const gl = this.#gl;
		const spots = spotsOf(key);
		const read = (part: string) => readImage(`/san-dau/${key}${part}.webp`);
		const [plate, ground, dark, front] = await Promise.all([read(''), read('-san'), spots.lamps.length ? read('-den') : null, spots.shore ? read('-sau') : null]);
		const small = document.createElement('canvas');
		[small.width, small.height] = [256, Math.round((256 * ground.naturalHeight) / ground.naturalWidth)];
		const pen = small.getContext('2d', { willReadFrequently: true })!;
		pen.drawImage(ground, 0, 0, small.width, small.height);
		const { data } = pen.getImageData(0, 0, small.width, small.height);
		return {
			plate: textureOf(gl, plate, { mip: true }),
			ground: textureOf(gl, ground),
			dark: dark ? textureOf(gl, dark) : this.#white,
			front: front && textureOf(gl, front),
			isFloor: (u, v) => data[(Math.min(small.height - 1, Math.floor(v * small.height)) * small.width + Math.min(small.width - 1, Math.floor(u * small.width))) * 4] > 127
		};
	}
	#lampsOf(key: SceneKey): { off: boolean; level: number }[] {
		return this.#lamps.get(key) ?? this.#lamps.set(key, spotsOf(key).lamps.map(() => ({ off: false, level: 1 }))).get(key)!;
	}

	/** Điểm (`tx`, `ty`) của khung hình có phải mặt sàn trống không; ngoài ảnh hoặc chưa tải xong cũng là không. */
	isFloor(layout: ArenaLayout, tx: number, ty: number): boolean {
		const picture = this.#shown?.endsWith(layout) && this.#pictures.get(this.#shown);
		const { x: half, top, bottom } = POSE[layout].span;
		const [u, v] = [(tx + half) / half / 2, (top - ty) / (top - bottom)];
		return !!picture && u >= 0 && v >= 0 && u <= 1 && v <= 1 && picture.isFloor(u, v);
	}

	/** Người xem chạm vào sân ở điểm (`tx`, `ty`) tính theo tan. Chạm trúng bàn cờ hay đèn thì trả về null. */
	touch(layout: ArenaLayout, tx: number, ty: number): Touched | null {
		const key = this.#shown;
		if (!key || !this.#pictures.get(key) || !key.endsWith(layout)) return null;
		const now = performance.now();
		const { x: wing, z: row, bench } = LAYOUT[layout];
		const top = onPlane(layout, tx, ty, 0);
		if (Math.abs(top.x) < COLS / 2 + 0.7 && top.z > -Math.max(BACK_Z, layout === 'tall' ? row : 0) - 0.7 && top.z < bench + 0.6) return null;
		if (Math.hypot(Math.abs(top.x) - wing, Math.abs(top.z) - row) < 0.8) return null;

		// Đèn: chạm vào bóng hay thân đèn đều được
		const depth = POSE[layout].y / Math.sin(POSE[layout].pitch);
		const lamp = spotsOf(key).lamps.findIndex(([x, y, z]) => {
			const a = project(layout, x, y, z);
			const b = project(layout, x, FLOOR_Y, z);
			const k = Math.max(0, Math.min(1, ((tx - a.x) * (b.x - a.x) + (ty - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2)));
			return Math.hypot(tx - a.x - (b.x - a.x) * k, ty - a.y - (b.y - a.y) * k) < 0.42 / depth;
		});
		if (lamp >= 0) {
			const it = this.#lampsOf(key)[lamp];
			it.off = !it.off;
			return null;
		}
		const { x: half, top: high, bottom } = POSE[layout].span;
		if (Math.abs(tx) > half || ty > high || ty < bottom) return null;
		const flat = this.isFloor(layout, tx, ty);
		const at = onPlane(layout, tx, ty, flat ? FLOOR_Y : 0.1);
		if (flat) this.#drops[this.#taps++ % TAPS] = { ...at, at: now };
		else this.#pokes[this.#taps++ % TAPS] = { x: tx, z: ty, at: now };
		if (key.startsWith('cafe')) this.#puffs.push({ at: [at.x, flat ? FLOOR_Y : 0.1, at.z], since: now });
		return { ...at, flat };
	}

	/** Sân đang hiện rõ trên màn hình; đang tối đi để đổi cảnh thì chưa có. */
	get showing(): ArenaId | null {
		return this.#shown && this.#show > 0.6 ? (this.#shown.slice(0, this.#shown.indexOf('-')) as ArenaId) : null;
	}

	/** Vẽ một khung; trả về false khi ảnh của sân chưa tải xong. */
	paint({ arena, view, mood, streak, interest, width, height, ratio, beach }: ArenaMoment, now: number): boolean {
		const gl = this.#gl;
		const dt = Math.min(0.1, (now - this.#last) / 1000);
		this.#last = now;
		// Đổi sân thì tối dần, thay cảnh rồi sáng lại
		const wanted: SceneKey = `${arena}-${view.layout}`;
		const ready = this.#pictureOf(wanted);
		const swap = this.#shown !== null && !this.#shown.startsWith(arena);
		if (swap) this.#show = Math.max(0, this.#show - dt * 4.5);
		if (ready && this.#shown !== wanted && (!swap || this.#show === 0)) this.#shown = wanted;
		const key = this.#shown;
		const picture = key && this.#pictures.get(key);
		if (!key || !picture || !key.endsWith(view.layout)) return false;
		if (!swap) this.#show = Math.min(1, this.#show + dt * 2.6);
		const id = key.slice(0, key.indexOf('-')) as ArenaId;

		this.#since += dt;
		if (mood !== this.#mood) [this.#mood, this.#since] = [mood, mood === 'plan' ? 1e9 : 0];
		this.#luck += (Math.max(-1, Math.min(1, streak / 5)) - this.#luck) * Math.min(1, dt * 1.5);
		this.#fight += ((mood === 'fight' ? 1 : 0) - this.#fight) * Math.min(1, dt * 2.5);

		const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
		if (gl.canvas.width !== w || gl.canvas.height !== h) [gl.canvas.width, gl.canvas.height] = [w, h];
		gl.viewport(0, 0, w, h);
		const pose = POSE[view.layout];
		const use = (it: Program): Program => {
			it.use();
			it.set('size', w, h);
			it.set('axis', view.x * ratio, view.y * ratio);
			it.set('scale', view.scale * ratio);
			it.set('eye', 0, pose.y, pose.z);
			it.set('turn', Math.sin(pose.pitch), Math.cos(pose.pitch));
			it.set('time', (now / 1000) % 3600);
			return it;
		};

		gl.disable(gl.BLEND);
		const floor = use(this.#floorOf(id));
		floor.set('span', pose.span.x, pose.span.top, pose.span.bottom);
		floor.set('ring', ...RING[key]);
		floor.set('rim', ...rgb(ARENAS[id].rim));
		floor.set('show', this.#show);
		floor.set('fight', this.#fight);
		floor.set('luck', this.#luck);
		this.#drops.forEach(({ x, z, at }, i) => floor.set(`drop[${i}]`, x, z, Math.min(9, (now - at) / 1000)));
		this.#pokes.forEach(({ x, z, at }, i) => floor.set(`poke[${i}]`, x, z, Math.min(9, (now - at) / 1000)));
		floor.set('wave', this.#since / (mood === 'fight' ? 1.3 : 2.2));
		floor.set('waveTint', ...WAVE[mood === 'won' || mood === 'lost' ? mood : 'fight']);
		const { shore, cups } = spotsOf(key);
		if (shore) {
			floor.set('shore', ...shore);
			floor.set('gloom', mood === 'lost' ? Math.min(1, this.#since * 1.4) * Math.max(0, Math.min(1, (6 - this.#since) / 2)) : 0);
		}
		this.#lightLamps(floor, key, view.layout, dt, now);
		([['plate', picture.plate], ['ground', picture.ground], ['dark', picture.dark]] as const).forEach(([name, texture], i) => {
			gl.activeTexture(gl.TEXTURE0 + i);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			floor.unit(name, i);
		});
		gl.drawArrays(gl.TRIANGLES, 0, GRID[0] * GRID[1] * 6);

		if (this.#show < 0.6) return true;
		gl.enable(gl.BLEND);
		if (picture.front) {
			this.#shoreline ??= new BeachPainter(gl, this.#cups);
			if (beach?.layout === view.layout) this.#shoreline.paint(use, { beach, layout: view.layout, front: picture.front, cups, interest, won: mood === 'won' ? this.#since : -1 }, now, dt);
			return true;
		}
		this.#drawSteam(use, key, interest, dt);
		const motes = use(this.#motes);
		motes.set('sweet', id === 'cafe' ? 1 : 0);
		motes.set('burst', 0);
		motes.set('from', 0, 0, 0, -1);
		gl.drawArrays(gl.POINTS, 0, MOTES);
		while (this.#puffs.length && now - this.#puffs[0].since > 1700) this.#puffs.shift();
		for (const { at, since } of this.#puffs) {
			motes.set('from', ...at, (now - since) / 1000);
			gl.drawArrays(gl.POINTS, 0, PUFF);
		}
		if (mood === 'won' && this.#since < 3.4) {
			motes.set('from', 0, 0, 0, -1);
			motes.set('burst', this.#since + 0.001);
			gl.drawArrays(gl.POINTS, 0, BURST);
		}
		return true;
	}

	/** Đèn người xem tắt thì tối hẳn; thua thì cả quán lần lượt tắt rồi sáng lại, thắng thì đèn rực lên. */
	#lightLamps(floor: Program, key: SceneKey, layout: ArenaLayout, dt: number, now: number): void {
		const state = this.#lampsOf(key);
		for (let i = 0; i < MAX_LAMPS; i++) {
			const spot = spotsOf(key).lamps[i];
			if (!spot) {
				floor.set(`lamps[${i}]`, 0, 0, -1);
				break;
			}
			const it = state[i];
			const gone = this.#mood === 'lost' && this.#since > 0.2 + i * 0.13 && this.#since < 1.7 + i * 0.16;
			const party = this.#mood === 'won' && this.#since < 3 ? 0.45 * Math.sin(this.#since * 9 + i * 1.7) ** 2 * (1 - this.#since / 3) : 0;
			const goal = it.off || gone ? 0 : 1 + party;
			it.level += (goal - it.level) * Math.min(1, dt * (goal ? 9 : 14));
			// Lúc mới bật thì chớp vài cái
			const flicker = goal && it.level < 0.85 && Math.sin(now * 0.05 + i) > 0.2 ? 0.45 : 1;
			const at = project(layout, spot[0], (spot[1] + FLOOR_Y) / 2, spot[2]);
			floor.set(`lamps[${i}]`, at.x, -at.y, it.level * flicker);
		}
	}

	#drawSteam(use: (it: Program) => Program, key: SceneKey, interest: number, dt: number): void {
		const { cups, steam } = spotsOf(key);
		if (!cups.length && !steam.length) return;
		const gl = this.#gl;
		const all = [...cups, ...steam];
		const data = new Float32Array(all.length * 4);
		all.forEach((at, i) => {
			const goal = i < cups.length ? (interest > i ? 1.25 : 0) : 0.7;
			this.#hot[i] = (this.#hot[i] ?? 0) + (goal - (this.#hot[i] ?? 0)) * Math.min(1, dt * 2);
			data.set([...at, this.#hot[i]], i * 4);
		});
		use(this.#steam);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#cups);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
		gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
		gl.enableVertexAttribArray(0);
		gl.drawArrays(gl.POINTS, 0, all.length);
		gl.disableVertexAttribArray(0);
	}

	dispose(): void {
		this.#gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}

const WAVE = { fight: [1, 0.62, 0.85], won: [1, 0.82, 0.4], lost: [0.35, 0.5, 1] } as const;
