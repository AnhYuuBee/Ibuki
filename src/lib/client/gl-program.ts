/** Mấy thứ dùng chung khi vẽ WebGL thuần: chương trình tô bóng, tấm ảnh, phần đầu của mọi shader. */

/** Khung hình, máy quay và giờ giấc; xem ArenaView và POSE trong arena.ts. */
export const COMMON = `#version 300 es
precision highp float;
uniform vec2 size, axis;
uniform vec3 eye;
uniform vec2 turn;
uniform float scale, time;
`;
/** Chiếu điểm `at` ra khung; `depth` là khoảng cách tới máy quay đo dọc theo trục máy. */
export const PLACE = `
void place(vec3 at, out float depth) {
	vec3 d = at - eye;
	depth = -d.y * turn.x - d.z * turn.y;
	vec2 px = axis + vec2(d.x, -d.y * turn.y + d.z * turn.x) / depth * scale;
	gl_Position = vec4(px / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}
`;
/** Trái tim đặt đứng, tâm ở gốc, cao chừng 1; âm là bên trong. */
export const HEART = `
float heart(vec2 q) {
	q = vec2(abs(q.x), .55 - q.y);
	if (q.x + q.y > 1.) return length(q - vec2(.25, .75)) - .35355;
	vec2 a = q - vec2(0., 1.), b = q - .5 * max(q.x + q.y, 0.);
	return sqrt(min(dot(a, a), dot(b, b))) * sign(q.x - q.y);
}
`;

export async function readImage(url: string): Promise<HTMLImageElement> {
	const image = new Image();
	image.src = url;
	await image.decode();
	return image;
}
/** Đưa ảnh lên card đồ họa. `mip` cho ảnh hay bị thu nhỏ, `cut` cho ảnh có phần trong suốt. */
export function textureOf(gl: WebGL2RenderingContext, image: TexImageSource, { mip = false, cut = false } = {}): WebGLTexture {
	const texture = gl.createTexture();
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, cut);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	if (mip) gl.generateMipmap(gl.TEXTURE_2D);
	else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	return texture;
}

export function rgb(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Một cặp shader và các biến của nó. */
export class Program {
	readonly #gl: WebGL2RenderingContext;
	readonly #it: WebGLProgram;
	readonly #places = new Map<string, WebGLUniformLocation | null>();

	constructor(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
		this.#gl = gl;
		const it = (this.#it = gl.createProgram());
		for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
			const shader = gl.createShader(kind)!;
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			gl.attachShader(it, shader);
		}
		gl.bindAttribLocation(it, 0, 'cup');
		gl.bindAttribLocation(it, 1, 'more');
		gl.linkProgram(it);
		if (!gl.getProgramParameter(it, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(it)!.map((o) => gl.getShaderInfoLog(o)).join('\n') || gl.getProgramInfoLog(it)!);
	}
	#place(name: string): WebGLUniformLocation | null {
		if (!this.#places.has(name)) this.#places.set(name, this.#gl.getUniformLocation(this.#it, name));
		return this.#places.get(name)!;
	}
	use(): void {
		this.#gl.useProgram(this.#it);
	}
	set(name: string, ...v: number[]): void {
		const { uniform1f, uniform2f, uniform3f, uniform4f } = this.#gl;
		([uniform1f, uniform2f, uniform3f, uniform4f][v.length - 1] as (at: WebGLUniformLocation | null, ...v: number[]) => void).call(this.#gl, this.#place(name), ...v);
	}
	unit(name: string, i: number): void {
		this.#gl.uniform1i(this.#place(name), i);
	}
}
