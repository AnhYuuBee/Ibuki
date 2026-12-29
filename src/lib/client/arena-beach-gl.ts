import { FLOOR_Y, POSE, type ArenaLayout } from './arena';
import { BALL, RIPPLE_LIFE, STEP_LIFE, type Beach, type PuffKind } from './arena-beach';
import { COMMON, HEART, PLACE, Program, readImage, textureOf } from './gl-program';

/** Khoảng cách tới mép nước, dương là ngoài biển. Phải trùng với hàm `sea` trong scripts/san-dau/ibuki/canh.py. */
export const SEA = `
uniform vec3 shore;
float sea(vec2 p) {
	vec2 d = p - shore.xy;
	float s = p.x < shore.x ? -d.y - shore.z + .12 * d.x : p.y > shore.y ? d.x - shore.z - .12 * d.y : length(d) - shore.z;
	return s + .2 * sin(p.x * .9 + p.y * .7) + .1 * sin(p.x * 2.1 - p.y * 1.7 + 1.3);
}
`;

/** Mặt sàn của sân bãi biển, ghép vào shader FLOOR trong arena-gl.ts. */
export const BEACH = `${SEA}
const float DIM = .3, WAVE = .75;
uniform float gloom;
float tide;
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
/** Bọt nước kết thành lưới: nhỏ dần khi tới gần sợi bọt. */
float lace(vec2 p) {
	vec2 cell = floor(p), f = p - cell;
	float a = 9., b = 9.;
	for (int i = 0; i < 9; i++) {
		vec2 g = vec2(i % 3, i / 3) - 1.;
		vec2 o = .5 + .4 * sin(time * .6 + 6.283 * vec2(hash(cell + g), hash(cell + g + 19.)));
		float d = length(g + o - f);
		b = min(b, max(a, d));
		a = min(a, d);
	}
	return b - a;
}
vec2 sway(vec2 p, float open) {
	tide = sea(p);
	flow = vec2(
		sin(p.y * 2.1 + time * .9 + sin(p.x * 1.3 + time * .4) * 1.4) + .5 * sin(p.y * 4.7 - time * 1.4 + p.x * 2.),
		cos(p.x * 1.8 - time * .7 + sin(p.y * 1.6 - time * .5) * 1.3) + .5 * sin(p.x * 4.3 + time * 1.2 - p.y * 2.2)
	);
	return flow * open * smoothstep(.2, 1.6, tide) * vec2(.0007, .0015);
}
/** Vầng halo của Ibuki: chiếc vương miện răng cưa màu cam, chạy vòng quanh bàn. */
vec4 crown(vec2 p) {
	vec2 o = (p - vec2(0., ring.x)) * vec2(1., ring.y / ring.z);
	float r = length(o) - ring.y;
	if (abs(r) > .75) return vec4(0.);
	float a = atan(o.y, o.x) * 51. / 6.28318 + time * .16;
	float tooth = abs(fract(a) - .5) * 2.;
	float high = mod(floor(a), 3.) < .5 ? .42 : .22;
	float zig = abs(r - (1. - tooth) * high) * (high > .3 ? .64 : .85);
	// Hai nét vành dưới và hạt ngọc trên mỗi răng cao
	float line = min(min(zig, abs(r + .1)), abs(r + .24) + .02);
	if (high > .3) line = min(line, length(vec2((fract(a) - .5) * .72, r - .53)) - .025);
	float beat = .72 + .28 * sin(a * 6.28318 / 17. - time * 1.7);
	vec3 tint = mix(vec3(1., .5, .26), vec3(1., .42, .62), .5 + .5 * sin(a * 6.28318 / 17. + time * .5));
	tint = mix(tint, luck > 0. ? vec3(1., .72, .12) : vec3(.36, .6, 1.), min(1., abs(luck)) * .9);
	// Cát đã sáng sẵn nên nét phải đậm màu, chỉ quầng ngoài mới trắng
	float core = smoothstep(.05, .022, line);
	return vec4(mix(vec3(1., .95, .82), tint, core), max(core * (.72 + .28 * beat), smoothstep(.26, .05, line) * .5 * beat));
}
/** Sóng dồn vào bờ, mép nước tiến lùi trên cát ướt, bọt tan dần thành lưới. */
vec3 surf(vec3 c, vec2 p, float open) {
	float along = p.x * .45 + p.y * .38;
	float swing = .5 + .5 * sin(time * .8 + sin(along) * 1.2);
	float edge = tide + mix(-.1, 1., swing * swing) + .26 * noise(p * 1.6) - .13;
	float film = smoothstep(0., .1, edge) * smoothstep(1.4, -.1, tide) * open;
	c = mix(c, c * vec3(.74, .95, 1.) + vec3(.0, .07, .085), film * .7);
	float web = lace(p * 2.4 + vec2(time * .05, 0.));
	// Mép nước viền bọt trắng, phía sau bọt vỡ ra thành ren
	float rim = smoothstep(.17, .03, abs(edge - .07));
	float foam = rim * (.62 + .38 * noise(p * 7.)) + smoothstep(.17, .02, web) * smoothstep(.95, .1, edge) * step(0., edge) * .7;
	// Ba lớp sóng nối nhau đi vào; càng gần bờ càng trắng
	float roll = fract(tide * .4 + time * .1 + .22 * noise(p * .7));
	float crest = smoothstep(0., .05, roll) * smoothstep(.4, .05, roll) * smoothstep(.25, .9, tide) * smoothstep(5., 1.2, tide);
	foam += crest * (.16 + smoothstep(.24, .02, web) * .62);
	return mix(c, vec3(1., .998, .985), clamp(foam, 0., 1.) * open * .86);
}
vec3 floorAt(vec3 c, vec2 p, float open, float far) {
	float wet = smoothstep(.1, .5, tide) * open;
	if (wet > 0.) {
		// Nắng xuyên nước thành lưới sáng
		vec2 q = p * 1.1 + flow * .1;
		float web = 0.;
		for (int i = 0; i < 3; i++) {
			float k = time * .4 + float(i) * 2.1;
			q += vec2(cos(k - q.x) + sin(k + q.y), sin(k - q.y) + cos(k + q.x)) * .42;
			web += 1. / (1. + 26. * abs(sin(q.x + k) * cos(q.y - k * .6)));
		}
		c += pow(web / 3., 2.) * wet * vec3(.6, .95, .9) * .3;
	}
	if (tide > -1.4 && tide < 5.2) c = surf(c, p, open);
	vec4 halo = crown(p);
	c = mix(c, halo.rgb, halo.a * open * (.82 + fight * .18));
	for (int i = 0; i < 3; i++) {
		float age = drop[i].z;
		if (age > 1.6) continue;
		vec2 to = p - drop[i].xy;
		float d = length(to), fade = smoothstep(1.6, .2, age) * open;
		// Biển thì gợn vòng, cát thì lún xuống một hố nông rồi gió san phẳng
		c += wet * fade * (band(d, age * 1.5, .1) + band(d, age * 1.05, .07) * .7) * vec3(.75, .95, 1.) * .55;
		float side = dot(to / max(d, .01), vec2(.75, .66));
		c *= 1. + (1. - wet) * fade * smoothstep(0., .1, age) * (band(d, .3, .16) * side * .2 - smoothstep(.3, .05, d) * .12);
	}
	// Sóng lóng lánh nắng, cát lấp lánh mica
	c += star(p * 1.25, .62) * wet * 1.1 + star(p * 1.6, .16) * open * (1. - wet) * .4;
	return c;
}
/** Hai con hải âu bay ngang, chỉ thấy bóng lướt trên cát. */
float gulls(vec2 p) {
	float dark = 0.;
	for (int i = 0; i < 2; i++) {
		float n = float(i), u = fract(time / 23. + n * .43) * 1.7;
		vec2 at = vec2(mix(-15., 15., u), mix(5. - n * 3., -5. + n * 6.5, u) + sin(u * 5. + n) * 1.2);
		vec2 q = p - at;
		if (dot(q, q) > 1.) continue;
		q = mat2(.94, -.34, .34, .94) * q;
		float w = abs(q.y), beat = sin(time * 6.5 + n * 2.) * smoothstep(.2, .6, sin(time * .9 + n * 3.));
		float wing = abs(q.x + w * w * .55 - .06 + w * beat * .16) - .1 * (1. - w / .72);
		dark = max(dark, smoothstep(.05, -.03, wing) * smoothstep(.74, .66, w));
		dark = max(dark, smoothstep(1., .7, length(q / vec2(.26, .08))));
	}
	return dark;
}
vec3 over(vec3 c, vec2 p) {
	float cloud = smoothstep(.5, .82, noise(p * .13 + time * vec2(.04, .015)));
	c *= 1. - cloud * vec3(.13, .1, .06);
	c *= 1. - gulls(p) * .26;
	// Thua thì mây kéo qua che nắng một lúc
	return mix(c, c * vec3(.6, .7, .86), gloom * (.65 + .35 * noise(p * .3 + time * .12)));
}`;

/** Mọi món rời trên bãi vẽ bằng một lượt điểm vuông; `more` là loại, bề rộng (mét), góc xoay và tuổi hoặc độ cao. */
const KIND = { step: 8, shade: 9, ball: 10, glint: 11, ripple: 12 } as const;
const THING_VERTEX = `${COMMON}${PLACE}
in vec4 cup;
in vec4 more;
flat out vec4 look;
flat out vec2 away;
void main() {
	float depth;
	place(cup.xyz, depth);
	gl_PointSize = more.y * scale / depth;
	look = vec4(more.x, cup.w, more.zw);
	away = vec2(depth, more.y);
}`;
const THING = `${COMMON}
uniform sampler2D things, front;
uniform vec3 span;
uniform vec4 spin;
flat in vec4 look;
flat in vec2 away;
out vec4 color;
vec3 back(vec3 v) { return v + 2. * cross(-spin.xyz, cross(-spin.xyz, v) + spin.w * v); }
void main() {
	vec2 q = gl_PointCoord * 2. - 1.;
	// Tia nhìn chỗ này đụng cảnh ở xa bao nhiêu; món đồ nằm sau thì giấu đi
	vec2 t = vec2(gl_FragCoord.x - axis.x, axis.y - size.y + gl_FragCoord.y) / scale;
	vec2 uv = vec2(t.x + span.x, span.y - t.y) / vec2(2. * span.x, span.y - span.z);
	float scene = (${FLOOR_Y} - eye.y) / (t.y * turn.y - turn.x) - texture(front, uv).r * 6.;
	float seen = look.y * smoothstep(.5, .36, away.x - scene);
	// Tọa độ trên mặt đất, 1 là nửa bề rộng
	vec2 g = vec2(q.x, q.y / turn.x);
	vec4 c = vec4(0.);
	if (look.x < 7.5) {
		q = mat2(cos(look.z), -sin(look.z), sin(look.z), cos(look.z)) * q * .5 + .5;
		if (all(greaterThan(q, vec2(.01))) && all(lessThan(q, vec2(.99)))) c = texture(things, (vec2(mod(look.x, 4.), floor(look.x / 4.)) + q) / vec2(4., 2.));
	} else if (look.x < 8.5) {
		vec2 f = vec2(sin(look.z), cos(look.z));
		vec2 s = vec2(dot(g, vec2(f.y, -f.x)), dot(g, f));
		float d = min(length((s - vec2(0., .3)) / vec2(.5, .56)), length((s + vec2(0., .52)) / vec2(.38, .36)));
		float hole = smoothstep(1.05, .75, d);
		c = vec4(vec3(.42, .27, .15) * hole, hole) * .34;
		c += vec4(1., .96, .86, 1.) * smoothstep(.22, 0., abs(d - 1.15)) * step(0., dot(g, vec2(.7, .7))) * .3;
	} else if (look.x < 9.5) {
		float a = smoothstep(1., .35 - look.w * .3, length(g * vec2(1., 1.08))) * .42 / (1. + look.w * 1.6);
		c = vec4(vec3(.27, .17, .16) * a, a);
	} else if (look.x < 10.5) {
		float r = length(q);
		vec3 n = vec3(q.x, -q.y, sqrt(max(0., 1. - r * r)));
		n = vec3(n.x, n.y * turn.y + n.z * turn.x, -n.y * turn.x + n.z * turn.y);
		vec3 l = back(n);
		float a = atan(l.z, l.x) / 6.28318 * 6. + 3., k = floor(a);
		vec3 paint = mod(k, 2.) > .5 ? vec3(1., .98, .96) : k < 1.5 ? vec3(1., .5, .43) : k < 3.5 ? vec3(1., .82, .28) : vec3(.36, .82, .76);
		float seam = min(fract(a), 1. - fract(a)) * length(l.xz);
		paint *= mix(.86, 1., smoothstep(0., .035, seam));
		paint = mix(paint, vec3(1., .98, .96), smoothstep(.93, .955, abs(l.y)));
		vec3 sun = normalize(vec3(-5., 9., -4.4));
		float lit = max(0., dot(n, sun));
		paint *= mix(vec3(.66, .62, .72), vec3(1.05, 1.02, .97), smoothstep(-.1, .75, lit)) + vec3(.16, .1, .04) * max(0., -n.y);
		paint += pow(max(0., dot(n, normalize(sun + vec3(0., .7, .7)))), 60.) * .7;
		float edge = smoothstep(1., .955, r);
		c = vec4(min(paint, 1.) * edge, edge);
	} else if (look.x < 11.5) {
		float a = .012 / (abs(q.x * q.y) + .012) * smoothstep(1., .1, length(q)) + smoothstep(.28, 0., length(q));
		c = vec4(vec3(1., .97, .8) * min(1., a), a * .4);
	} else {
		float d = length(g), at = .15 + look.w * .8;
		float a = (smoothstep(.13, 0., abs(d - at)) + smoothstep(.1, 0., abs(d - at * .6)) * .5) * (1. - look.w) * .75;
		c = vec4(a);
	}
	color = c * seen;
}`;

/** Bong bóng xà phòng bay quanh năm, giọt nước, cát, tim và sao bắn lên, pháo giấy lúc thắng. */
const BUBBLES = 13;
const PUFF = 14;
const BURST = 120;
const STUFF: Readonly<Record<PuffKind, number>> = { water: 1, sand: 2, heart: 3, star: 4 };
const SPARK_VERTEX = `${COMMON}${PLACE}
uniform vec4 from;
uniform float stuff;
out vec4 look;
float hash(float n) { return fract(sin(n * 91.17) * 47453.5453); }
void main() {
	float i = float(gl_VertexID) + stuff * 40. + from.x * 7.;
	float a = hash(i), b = hash(i + 17.), c = hash(i + 41.), age = from.w;
	vec3 at = from.xyz;
	float big, alpha, turning = 0., kind = stuff;
	vec2 out_ = vec2(cos(a * 6.283), sin(a * 6.283));
	if (stuff < .5) {
		float life = fract(a + time * (.03 + b * .02));
		at = vec3(b * 22. - 13. + life * 6. + sin(time * .8 + i) * .35, -.3 + life * 4.2, c * 13. - 7.5 + sin(time * .5 + i * 2.) * .3);
		big = .13 + c * .2;
		alpha = smoothstep(0., .1, life) * smoothstep(1., .96, life) * .85;
	} else if (stuff < 1.5) {
		float up = 1.5 + b * 1.7;
		at += vec3(out_ * (.25 + c * .75) * age, up * age - 3.4 * age * age).xzy;
		big = .05 + c * .07;
		alpha = step(${FLOOR_Y}, at.y) * smoothstep(1., .6, age);
	} else if (stuff < 2.5) {
		at += vec3(out_ * (.2 + c * .5) * (1. - exp(-age * 4.)), max(0., (.7 + b * .7) * age - 2.6 * age * age)).xzy;
		big = .04 + c * .05;
		alpha = smoothstep(.75, .3, age);
	} else if (stuff < 3.5) {
		float late = age - a * .3;
		at += vec3((b - .5) * 1.2 * (1. - exp(-late * 2.5)) + sin(late * 5. + i) * .06, max(0., late) * (.8 + c * .7), (a - .5) * .4);
		big = .18 + c * .1;
		alpha = smoothstep(1.35, .7, late) * smoothstep(0., .12, late);
		turning = sin(time * 2. + i) * .4;
	} else if (stuff < 4.5) {
		at += vec3(out_ * (.3 + c * .55) * (1. - exp(-age * 4.)), (.3 + b * .6) * (1. - exp(-age * 3.)) - age * age * .35).xzy;
		big = .13 + c * .12;
		alpha = smoothstep(1.1, .5, age);
		turning = age * (b - .5) * 6. + i;
	} else {
		// Thắng: pháo giấy, sao và tim bung lên từ hai mép bàn
		float side = b < .5 ? -1. : 1., v = 1. - exp(-age * 2.6);
		at = vec3(side * (4.3 - v * (1. + a * 5.)), .3 + v * (2.2 + c * 3.) - age * age * .55, 2.4 - v * (hash(i + 5.) - .3) * 7. + sin(age * 3. + i) * .3);
		big = .15 + c * .13;
		alpha = smoothstep(3.4, 2.2, age) * smoothstep(-.6, -.2, at.y);
		turning = age * (a - .5) * 7. + i;
		kind = hash(i + 9.) < .3 ? 3. : hash(i + 9.) < .62 ? 4. : 5.;
	}
	float depth;
	place(at, depth);
	gl_PointSize = big * scale / depth;
	look = vec4(kind, turning, alpha, hash(i + 73.));
}`;
const SPARK = `#version 300 es
precision mediump float;
in vec4 look;
out vec4 color;
${HEART}
void main() {
	vec2 q = gl_PointCoord * 2. - 1.;
	float r = length(q), a = 0.;
	vec3 c = vec3(1.);
	q = mat2(cos(look.y), -sin(look.y), sin(look.y), cos(look.y)) * q;
	vec3 sweet = look.w < .25 ? vec3(1., .45, .64) : look.w < .5 ? vec3(1., .8, .24) : look.w < .75 ? vec3(.4, .76, 1.) : vec3(.72, .58, 1.);
	if (look.x < .5) {
		// Màng xà phòng: trong veo ở giữa, óng bảy sắc ở viền
		vec3 film = .72 + .28 * cos(vec3(0., 2.1, 4.2) + atan(q.y, q.x) * 1.5 + r * 3. + look.w * 6.);
		float edge = smoothstep(.62, .93, r) * smoothstep(1., .94, r);
		float shine = smoothstep(.3, .05, length(q - vec2(-.42, -.45))) + smoothstep(.16, .02, length(q - vec2(.45, .5))) * .7;
		a = edge * .75 + smoothstep(1., .95, r) * .1;
		color = vec4(film * a + shine * .9, max(a, shine * .9)) * look.z;
		return;
	} else if (look.x < 1.5) {
		a = smoothstep(1., .5, r) * .9;
		c = mix(vec3(.72, .95, 1.), vec3(1.), smoothstep(.5, 0., length(q + .3)));
	} else if (look.x < 2.5) {
		a = smoothstep(1., .6, r) * .85;
		c = mix(vec3(.86, .7, .48), vec3(1., .92, .76), look.w);
	} else if (look.x < 3.5) {
		a = smoothstep(.04, -.02, heart(q * .62));
		c = (look.w < .5 ? vec3(1., .42, .62) : vec3(1., .68, .8)) + smoothstep(.3, 0., length(q - vec2(-.35, -.4))) * .35;
	} else if (look.x < 4.5) {
		float k = abs(fract(atan(q.x, -q.y) / 1.256637 + .5) - .5) * 1.256637;
		float d = r * cos(k) + r * sin(k) * .55 - .52;
		a = smoothstep(.05, -.03, d);
		c = mix(vec3(1., .78, .2), vec3(1., .97, .75), smoothstep(.5, 0., r));
	} else {
		a = step(abs(q.x), .72) * step(abs(q.y), .3 + .14 * sin(look.y * 3.));
		c = sweet;
	}
	color = vec4(min(c, 1.) * a, a) * look.z;
}`;

/** Nhịp hiện ra: nảy lên quá đà một chút rồi về đúng cỡ. */
const pop = (t: number) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);
const ease = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

export interface BeachMoment {
	readonly beach: Beach;
	readonly layout: ArenaLayout;
	readonly front: WebGLTexture;
	readonly cups: readonly (readonly number[])[];
	readonly interest: number;
	/** Bao lâu rồi từ lúc thắng (giây), âm là không phải vừa thắng. */
	readonly won: number;
}

/** Vẽ những gì Beach đang giữ, chồng lên mặt sàn. */
export class BeachPainter {
	readonly #gl: WebGL2RenderingContext;
	readonly #things: Program;
	readonly #sparks: Program;
	readonly #buffer: WebGLBuffer;
	readonly #hot: number[] = [];
	#atlas: WebGLTexture | null = null;

	constructor(gl: WebGL2RenderingContext, buffer: WebGLBuffer) {
		this.#gl = gl;
		this.#buffer = buffer;
		this.#things = new Program(gl, THING_VERTEX, THING);
		this.#sparks = new Program(gl, SPARK_VERTEX, SPARK);
		void readImage('/san-dau/ibuki-vat.webp').then((image) => (this.#atlas = textureOf(gl, image, { mip: true, cut: true })), () => {});
	}

	paint(use: (it: Program) => Program, { beach, layout, front, cups, interest, won }: BeachMoment, now: number, dt: number): void {
		const gl = this.#gl;
		const { span } = POSE[layout];
		if (this.#atlas) {
			const list = this.#gather(beach, cups, interest, now, dt);
			const it = use(this.#things);
			it.set('span', span.x, span.top, span.bottom);
			it.set('spin', ...beach.ball.turn);
			([['things', this.#atlas], ['front', front]] as const).forEach(([name, texture], i) => {
				gl.activeTexture(gl.TEXTURE0 + i);
				gl.bindTexture(gl.TEXTURE_2D, texture);
				it.unit(name, i);
			});
			gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
			for (const i of [0, 1]) {
				gl.enableVertexAttribArray(i);
				gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
			}
			gl.drawArrays(gl.POINTS, 0, list.length / 8);
			for (const i of [0, 1]) gl.disableVertexAttribArray(i);
		}
		const sparks = use(this.#sparks);
		sparks.set('stuff', 0);
		sparks.set('from', 0, 0, 0, 0);
		gl.drawArrays(gl.POINTS, 0, BUBBLES);
		for (const { at: [x, y, z], kind, since } of beach.puffs) {
			sparks.set('stuff', STUFF[kind]);
			sparks.set('from', x, FLOOR_Y + y, z, (now - since) / 1000);
			gl.drawArrays(gl.POINTS, 0, PUFF);
		}
		if (won >= 0 && won < 3.4) {
			sparks.set('stuff', 5);
			sparks.set('from', 0, 0, 0, won);
			gl.drawArrays(gl.POINTS, 0, BURST);
		}
	}

	/** Xếp mọi món theo thứ tự vẽ: vệt trên mặt đất trước, đồ vật sau, xa trước gần sau. */
	#gather(beach: Beach, cups: BeachMoment['cups'], interest: number, now: number, dt: number): number[] {
		const list: number[] = [];
		const add = (x: number, y: number, z: number, alpha: number, kind: number, size: number, turn = 0, more = 0) => list.push(x, y, z, alpha, kind, size, turn, more);
		for (const it of beach.steps) add(it.x, FLOOR_Y, it.z, Math.min(1, (STEP_LIFE - now + it.at) / 4000), KIND.step, 0.17, it.turn);
		for (const it of beach.ripples) add(it.x, FLOOR_Y - 0.04, it.z, 1, KIND.ripple, 1.1 * it.big, 0, (now - it.at) / RIPPLE_LIFE);
		const { ball } = beach;
		const high = ball.y - BALL;
		add(ball.x + (high + 0.24) * 0.55, FLOOR_Y, ball.z + (high + 0.24) * 0.49, 1, KIND.shade, BALL * 2.3 * (1 + high * 0.25), 0, high);

		const things: { z: number; draw: () => void }[] = [{ z: ball.z, draw: () => add(ball.x, FLOOR_Y + ball.y, ball.z, 1, KIND.ball, BALL * 2.06) }];
		for (const it of beach.shells) {
			const age = (now - it.born) / 1000;
			const drift = it.from ? 1 - ease(age / 1.8) : 0;
			const [x, z] = it.from ? [it.x + (it.from.x - it.x) * drift, it.z + (it.from.z - it.z) * drift] : [it.x, it.z];
			const gone = it.taken ? Math.min(1, (now - it.taken) / 320) : 0;
			const size = 0.72 * it.size * (it.from ? 1 : pop(age / 0.5)) * (1 - gone);
			things.push({ z, draw: () => {
				add(x, FLOOR_Y + gone * 0.5, z, Math.min(1, age * 2.5), it.kind, size, it.turn + drift * 2.2 * Math.sin(age * 3));
				// Thỉnh thoảng lóe lên cho dễ thấy
				const wink = Math.sin(now / 620 + it.born) ** 24;
				if (wink > 0.02 && !it.taken) add(x + 0.1, FLOOR_Y + 0.16, z, wink, KIND.glint, 0.42);
			} });
		}
		beach.shelf.forEach(({ kind, at }, i) => {
			const [x, y, z] = beach.shelves[i];
			things.push({ z, draw: () => add(x, y, z, 1, kind, 0.6 * pop((now - at) / 450), (i % 2 ? -1 : 1) * 0.2) });
		});
		cups.forEach(([x, y, z], i) => {
			this.#hot[i] = Math.max(0, Math.min(1, (this.#hot[i] ?? 0) + (interest > i ? dt * 2.4 : -dt * 4)));
			if (this.#hot[i]) things.push({ z, draw: () => add(x, y, z, 1, 7, 0.76 * pop(this.#hot[i])) });
		});
		for (const it of things.sort((a, b) => a.z - b.z)) it.draw();
		return list;
	}
}
