import type * as ThreeNS from 'three';
import { getStudentIconUrl } from '#lib/core/assets';
import type { StarMapLayout } from '#lib/core/star-map';

/**
 * Cảnh Three.js cho Bản đồ chòm sao.
 * - Mọi học sinh nằm trong 1 InstancedBufferGeometry + 1 atlas ảnh, nên chỉ tốn 1 draw call.
 * - Shader tự chuyển từ "ngôi sao" (nhìn xa) sang "chân dung" (nhìn gần) theo kích thước thật trên màn hình.
 */

export interface StarLabel {
	readonly el: HTMLElement;
	readonly kind: 'school' | 'club';
	readonly index: number;
}

export interface StarMapOptions {
	readonly canvas: HTMLCanvasElement;
	readonly container: HTMLElement;
	readonly nameLayer: HTMLElement;
	/** Các khối HUD mà nhãn không được đè lên. */
	readonly avoid: readonly HTMLElement[];
	/** Phần trên/dưới bị thanh nổi che; góc nhìn toàn cảnh sẽ tránh ra. */
	readonly pad: () => { top: number; bottom: number };
	readonly layout: StarMapLayout;
	readonly names: ReadonlyMap<number, string>;
	readonly reducedMotion: boolean;
	readonly onHover: (id: number | null, x: number, y: number) => void;
	readonly onPick: (id: number | null) => void;
	readonly onLocation: (school: number | null, club: number | null) => void;
}

export interface MapView {
	readonly x: number;
	readonly y: number;
	readonly d: number;
}

export interface StarMapScene {
	setLabels: (labels: readonly StarLabel[]) => void;
	setLit: (ids: ReadonlySet<number> | null) => void;
	setSelected: (id: number | null, altIds: readonly number[]) => void;
	setInset: (right: number, bottom: number) => void;
	flyHome: () => void;
	flyToSchool: (index: number) => void;
	flyToClub: (index: number) => void;
	flyToStudent: (id: number) => void;
	zoomBy: (factor: number) => void;
	/** Góc nhìn hiện tại (hoặc nơi đang bay tới); null khi đang ở toàn cảnh. */
	getView: () => MapView | null;
	/** Đặt thẳng góc nhìn, không bay. */
	setView: (view: MapView) => void;
	destroy: () => void;
}

const FOV = 40;
const STAR_RADIUS = 0.6;
const ATLAS_COLS = 17;
const CELL = 120;
const NAME_POOL = 44;
const HALF_TAN = Math.tan((FOV * Math.PI) / 360);

const STAR_VERT = /* glsl */ `
	attribute vec3 iPos;
	attribute vec2 iCell;
	attribute vec3 iColor;
	attribute vec4 iState; // x: sáng, y: hover/chọn, z: ảnh đã tải, w: pha nhấp nháy
	uniform float uResY;
	uniform float uTime;
	varying vec2 vP;
	varying vec2 vCell;
	varying vec3 vColor;
	varying vec4 vState;
	varying float vPx;
	void main() {
		vec4 mv = viewMatrix * vec4(iPos, 1.0);
		float radius = ${STAR_RADIUS.toFixed(2)} * (1.0 + iState.y * 0.18);
		float px = radius * projectionMatrix[1][1] * uResY / -mv.z;
		float grow = max(px, 6.0) / px;
		mv.xy += position.xy * 2.0 * radius * grow;
		vP = position.xy * 2.0;
		vCell = iCell;
		vColor = iColor;
		vState = iState;
		vPx = px;
		gl_Position = projectionMatrix * mv;
	}
`;

const STAR_FRAG = /* glsl */ `
	uniform sampler2D uAtlas;
	uniform float uTime;
	uniform float uFace;
	varying vec2 vP;
	varying vec2 vCell;
	varying vec3 vColor;
	varying vec4 vState;
	varying float vPx;
	void main() {
		float r = length(vP);
		if (r > 2.0) discard;
		float lit = vState.x;
		float focus = vState.y;
		float twinkle = 0.82 + 0.18 * sin(uTime * 1.7 + vState.w * 6.2831);
		float face = smoothstep(uFace, uFace * 1.8, vPx) * vState.z;
		float aa = 2.0 / max(vPx, 1.0);

		// Ngôi sao: lõi trắng + quầng màu của trường
		float core = exp(-r * r * 7.0);
		float halo = exp(-r * 2.3) * smoothstep(2.0, 0.9, r);
		vec3 star = (vec3(1.0, 0.97, 0.99) * core * 1.25 + vColor * halo * 0.95) * twinkle;

		// Chân dung: ảnh tròn + viền màu
		vec2 uv = (vCell + vec2(vP.x * 0.5 + 0.5, vP.y * 0.5 + 0.5)) / ${ATLAS_COLS.toFixed(1)};
		vec3 photo = texture2D(uAtlas, clamp(uv, vCell / ${ATLAS_COLS.toFixed(1)} + 0.0006, (vCell + 1.0) / ${ATLAS_COLS.toFixed(1)} - 0.0006)).rgb;
		float disk = 1.0 - smoothstep(1.0 - aa, 1.0, r);
		float ring = smoothstep(0.9 - aa, 0.9, r) * disk;
		vec3 portrait = mix(photo, mix(vColor, vec3(1.0), focus * 0.75), ring);
		float grey = dot(portrait, vec3(0.3, 0.55, 0.15));
		portrait = mix(vec3(grey) * vec3(0.24, 0.18, 0.3), portrait, lit);

		float alpha = disk * face;
		vec3 glow = mix(star, vColor * exp(-max(r - 1.0, 0.0) * 4.2) * (0.3 + focus * 0.6) * smoothstep(2.0, 1.1, r), face);
		glow *= mix(0.12, 1.0, lit);
		gl_FragColor = vec4(portrait * alpha + glow * (1.0 - alpha), alpha);
	}
`;

const LINE_VERT = /* glsl */ `
	attribute vec3 iA;
	attribute vec3 iB;
	attribute vec3 iColor;
	attribute vec3 iInfo; // x: vị trí đầu, y: vị trí cuối trên đường, z: độ sáng
	uniform vec2 uRes;
	uniform float uWidth;
	varying float vT;
	varying float vSide;
	varying vec3 vColor;
	varying float vLit;
	void main() {
		vec4 a = projectionMatrix * viewMatrix * vec4(iA, 1.0);
		vec4 b = projectionMatrix * viewMatrix * vec4(iB, 1.0);
		vec2 dir = normalize((b.xy / b.w - a.xy / a.w) * uRes + 1e-5);
		vec4 p = mix(a, b, position.x);
		p.xy += vec2(-dir.y, dir.x) * position.y * uWidth / uRes * p.w;
		vT = mix(iInfo.x, iInfo.y, position.x);
		vSide = position.y;
		vColor = iColor;
		vLit = iInfo.z;
		gl_Position = p;
	}
`;

const LINE_FRAG = /* glsl */ `
	uniform float uTime;
	uniform float uAlpha;
	uniform float uGrow;
	uniform float uPulse;
	varying float vT;
	varying float vSide;
	varying vec3 vColor;
	varying float vLit;
	void main() {
		if (vT > uGrow) discard;
		float edge = 1.0 - smoothstep(0.35, 1.0, abs(vSide));
		float pulse = uPulse * smoothstep(0.16, 0.0, abs(fract(vT - uTime * 0.35) - 0.5));
		float a = edge * vLit * (uAlpha + pulse);
		gl_FragColor = vec4(mix(vColor, vec3(1.0), 0.35 + pulse * 0.5) * a, 0.0);
	}
`;

const NEBULA_VERT = /* glsl */ `
	attribute vec4 iSpot; // xy: tâm, z: bán kính, w: hạt giống
	attribute vec3 iColor;
	varying vec2 vP;
	varying vec3 vColor;
	varying float vSeed;
	void main() {
		vP = position.xy;
		vColor = iColor;
		vSeed = iSpot.w;
		gl_Position = projectionMatrix * viewMatrix * vec4(iSpot.xy + position.xy * iSpot.z, -3.0, 1.0);
	}
`;

const NEBULA_FRAG = /* glsl */ `
	uniform float uTime;
	varying vec2 vP;
	varying vec3 vColor;
	varying float vSeed;
	// Băm số nguyên: bản dùng sin() cho sai số khác nhau giữa các ô nên tạo vệt vuông trên một số GPU
	float hash(vec2 p) {
		uvec2 q = uvec2(ivec2(p) + 4096) * uvec2(1597334673u, 3812015801u);
		return float((q.x ^ q.y) * 1597334673u) / 4294967295.0;
	}
	float noise(vec2 p) {
		vec2 i = floor(p), f = fract(p);
		f = f * f * (3.0 - 2.0 * f);
		return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
	}
	void main() {
		float r = length(vP);
		if (r > 1.0) discard;
		vec2 q = vP * 2.4 + vSeed * 17.0;
		float n = noise(q + uTime * 0.02) * 0.55 + noise(q * 2.3 - uTime * 0.015) * 0.3 + noise(q * 5.1) * 0.15;
		float body = pow(1.0 - r, 1.5) * smoothstep(0.24, 0.86, n + (1.0 - r) * 0.28);
		gl_FragColor = vec4(vColor * body * 0.46, 0.0);
	}
`;

const SKY_FRAG = /* glsl */ `
	varying vec2 vP;
	uniform vec2 uShift;
	float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
	void main() {
		vec2 p = vP + uShift;
		vec3 c = mix(vec3(0.052, 0.028, 0.098), vec3(0.102, 0.036, 0.12), smoothstep(0.7, -0.9, p.y));
		c += vec3(0.34, 0.07, 0.2) * pow(smoothstep(0.1, -1.5, p.y), 2.0) * 0.72;
		c += vec3(0.05, 0.05, 0.16) * smoothstep(1.3, 0.0, length(p - vec2(-0.6, 0.7)));
		c += (hash(gl_FragCoord.xy) - 0.5) * 0.012;
		gl_FragColor = vec4(c, 1.0);
	}
`;

const DUST_VERT = /* glsl */ `
	attribute float aSeed;
	uniform float uTime;
	uniform float uDpr;
	varying float vA;
	void main() {
		vec4 mv = viewMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = (1.0 + fract(aSeed * 7.3) * 1.9) * uDpr;
		vA = 0.22 + 0.5 * fract(aSeed * 3.1) * (0.7 + 0.3 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0));
	}
`;

const DUST_FRAG = /* glsl */ `
	varying float vA;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		gl_FragColor = vec4(vec3(1.0, 0.92, 0.98) * smoothstep(0.5, 0.1, d) * vA, 0.0);
	}
`;

export async function createStarMapScene(options: StarMapOptions): Promise<StarMapScene> {
	const THREE = await import('three');
	const { canvas, container, nameLayer, avoid, layout, names, reducedMotion } = options;
	const { stars, schools, clubs, edges } = layout;
	const indexById = new Map(stars.map((s, i) => [s.id, i]));

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 2000);
	const disposables: { dispose: () => void }[] = [];
	const time = { value: 0 };
	const resY = { value: 1 };
	const res = { value: new THREE.Vector2(1, 1) };
	const dprUniform = { value: 1 };
	/** Đường kính (px) mà từ đó ngôi sao bắt đầu hiện thành chân dung. */
	const faceFrom = { value: 8 };

	const premultiplied = {
		transparent: true,
		depthTest: false,
		depthWrite: false,
		blending: THREE.CustomBlending,
		blendSrc: THREE.OneFactor,
		blendDst: THREE.OneMinusSrcAlphaFactor
	} as const;

	function addMesh(geometry: ThreeNS.BufferGeometry, material: ThreeNS.Material, order: number) {
		const mesh = new THREE.Mesh(geometry, material);
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		scene.add(mesh);
		disposables.push(geometry, material);
		return mesh;
	}

	function quadGeometry(positions: readonly number[]) {
		const geo = new THREE.InstancedBufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute([...positions], 3));
		geo.setIndex([0, 1, 2, 0, 2, 3]);
		return geo;
	}
	const CENTERED = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
	const RIBBON = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0];

	const instanced = (data: number[] | Float32Array, size: number) =>
		new THREE.InstancedBufferAttribute(data instanceof Float32Array ? data : new Float32Array(data), size);

	/* ---------- Nền trời + bụi sao ---------- */
	const skyShift = { value: new THREE.Vector2() };
	addMesh(
		new THREE.BufferGeometry()
			.setAttribute('position', new THREE.Float32BufferAttribute(CENTERED, 3))
			.setIndex([0, 1, 2, 0, 2, 3]),
		new THREE.ShaderMaterial({
			vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
			fragmentShader: SKY_FRAG,
			uniforms: { uShift: skyShift },
			depthTest: false,
			depthWrite: false
		}),
		0
	);

	const dustCount = 1500;
	const dustPos = new Float32Array(dustCount * 3);
	const dustSeed = new Float32Array(dustCount);
	for (let i = 0; i < dustCount; i++) {
		dustPos[i * 3] = (Math.random() - 0.5) * layout.halfWidth * 6;
		dustPos[i * 3 + 1] = (Math.random() - 0.5) * layout.halfHeight * 7;
		dustPos[i * 3 + 2] = -8 - Math.random() * 70;
		dustSeed[i] = Math.random();
	}
	const dustGeo = new THREE.BufferGeometry();
	dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
	dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
	const dustMat = new THREE.ShaderMaterial({
		vertexShader: DUST_VERT,
		fragmentShader: DUST_FRAG,
		uniforms: { uTime: time, uDpr: dprUniform },
		...premultiplied
	});
	const dust = new THREE.Points(dustGeo, dustMat);
	dust.frustumCulled = false;
	dust.renderOrder = 1;
	scene.add(dust);
	disposables.push(dustGeo, dustMat);

	/* ---------- Tinh vân của từng trường ---------- */
	const nebulaGeo = quadGeometry(CENTERED);
	nebulaGeo.setAttribute('iSpot', instanced(schools.flatMap((s, i) => [s.x, s.y, s.r * 1.55 + 3, i + 1]), 4));
	nebulaGeo.setAttribute('iColor', instanced(schools.flatMap((s) => [...s.color]), 3));
	nebulaGeo.instanceCount = schools.length;
	addMesh(
		nebulaGeo,
		new THREE.ShaderMaterial({
			vertexShader: NEBULA_VERT,
			fragmentShader: NEBULA_FRAG,
			uniforms: { uTime: time },
			...premultiplied
		}),
		2
	);

	/* ---------- Đường nối chòm sao ---------- */
	function lineMaterial(width: number, alpha: number, pulse: number, grow: number) {
		return new THREE.ShaderMaterial({
			vertexShader: LINE_VERT,
			fragmentShader: LINE_FRAG,
			uniforms: {
				uTime: time,
				uRes: res,
				uWidth: { value: width },
				uAlpha: { value: alpha },
				uPulse: { value: pulse },
				uGrow: { value: grow }
			},
			side: THREE.DoubleSide,
			...premultiplied
		});
	}
	const edgeGeo = quadGeometry(RIBBON);
	edgeGeo.setAttribute('iA', instanced(edges.flatMap(([a]) => [stars[a].x, stars[a].y, stars[a].z]), 3));
	edgeGeo.setAttribute('iB', instanced(edges.flatMap(([, b]) => [stars[b].x, stars[b].y, stars[b].z]), 3));
	edgeGeo.setAttribute('iColor', instanced(edges.flatMap(([a]) => [...schools[stars[a].school].color]), 3));
	const edgeInfo = instanced(edges.flatMap(() => [0, 1, 1]), 3);
	edgeGeo.setAttribute('iInfo', edgeInfo);
	edgeGeo.instanceCount = edges.length;
	addMesh(edgeGeo, lineMaterial(1.6, 0.42, 0, 2), 3);

	/* ---------- Cung sáng nối các phiên bản của cùng một học sinh ---------- */
	const ARC_STEPS = 36;
	const ARC_MAX = ARC_STEPS * 8;
	const arcGeo = quadGeometry(RIBBON);
	const arcA = instanced(new Float32Array(ARC_MAX * 3), 3);
	const arcB = instanced(new Float32Array(ARC_MAX * 3), 3);
	const arcColor = instanced(new Float32Array(ARC_MAX * 3).fill(1), 3);
	const arcInfo = instanced(new Float32Array(ARC_MAX * 3), 3);
	arcGeo.setAttribute('iA', arcA);
	arcGeo.setAttribute('iB', arcB);
	arcGeo.setAttribute('iColor', arcColor);
	arcGeo.setAttribute('iInfo', arcInfo);
	arcGeo.instanceCount = 0;
	const arcMat = lineMaterial(3.2, 0.5, 0.6, 0);
	addMesh(arcGeo, arcMat, 4);

	/* ---------- Ngôi sao / chân dung ---------- */
	const atlasCanvas = document.createElement('canvas');
	atlasCanvas.width = atlasCanvas.height = ATLAS_COLS * CELL;
	const atlasCtx = atlasCanvas.getContext('2d');
	const atlas = new THREE.CanvasTexture(atlasCanvas);
	atlas.colorSpace = THREE.NoColorSpace;
	atlas.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
	disposables.push(atlas);

	const starState = instanced(new Float32Array(stars.length * 4), 4);
	starState.setUsage(THREE.DynamicDrawUsage);
	const starGeo = quadGeometry(CENTERED);
	starGeo.setAttribute('iPos', instanced(stars.flatMap((s) => [s.x, s.y, s.z]), 3));
	starGeo.setAttribute(
		'iCell',
		instanced(stars.flatMap((_, i) => [i % ATLAS_COLS, ATLAS_COLS - 1 - Math.floor(i / ATLAS_COLS)]), 2)
	);
	starGeo.setAttribute('iColor', instanced(stars.flatMap((s) => [...schools[s.school].color]), 3));
	starGeo.setAttribute('iState', starState);
	starGeo.instanceCount = stars.length;
	addMesh(
		starGeo,
		new THREE.ShaderMaterial({
			vertexShader: STAR_VERT,
			fragmentShader: STAR_FRAG,
			uniforms: { uAtlas: { value: atlas }, uTime: time, uResY: resY, uFace: faceFrom },
			...premultiplied
		}),
		5
	);

	const litTarget = new Float32Array(stars.length).fill(1);
	const lit = new Float32Array(stars.length).fill(reducedMotion ? 1 : 0);
	const focus = new Float32Array(stars.length);
	const ready = new Uint8Array(stars.length);
	const phase = Float32Array.from(stars, () => Math.random());

	/* ---------- Tải ảnh vào atlas, nhiều luồng nhưng cập nhật GPU theo nhịp ---------- */
	let destroyed = false;
	let atlasDirty = false;
	const pendingReady: number[] = [];
	const loadQueue = stars.map((_, i) => i);
	function loadNext(): void {
		const i = loadQueue.shift();
		if (i === undefined || destroyed || !atlasCtx) return;
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => {
			if (destroyed) return;
			const x = (i % ATLAS_COLS) * CELL;
			const y = Math.floor(i / ATLAS_COLS) * CELL;
			const [r, g, b] = schools[stars[i].school].color;
			const tint = (c: number) => Math.round((c * 0.35 + 0.62) * 255);
			atlasCtx.fillStyle = `rgb(${tint(r)} ${tint(g)} ${tint(b)})`;
			atlasCtx.fillRect(x, y, CELL, CELL);
			atlasCtx.drawImage(img, x, y, CELL, CELL);
			pendingReady.push(i);
			atlasDirty = true;
			loadNext();
		};
		img.onerror = () => loadNext();
		img.src = getStudentIconUrl(stars[i].id);
	}
	for (let i = 0; i < 10; i++) loadNext();
	let lastFlush = 0;

	/* ---------- Camera ---------- */
	let width = 1;
	let height = 1;
	let insetRight = 0;
	let insetBottom = 0;
	const view = { x: 0, y: 0, d: 200 };
	const goal = { x: 0, y: 0, d: 200 };
	const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
	/**
	 * Mỗi chuyến bay là một lò xo tắt dần tới hạn. Nó nhận luôn vận tốc hiện có của camera (vx, vy, vd),
	 * nên đổi hướng giữa chừng không bị khựng.
	 */
	let flight: {
		from: typeof view;
		to: typeof view;
		start: number;
		omega: number;
		hop: number;
		vx: number;
		vy: number;
		vd: number;
	} | null = null;
	const speed = { x: 0, y: 0, d: 0 };
	let glide: { x: number; y: number } | null = null;
	let home = { x: 0, y: 0, d: 200 };
	let atHome = true;

	const worldPerPx = (d: number) => (2 * d * HALF_TAN) / height;
	const MIN_D = 5.5;
	const maxD = () => home.d * 1.25;

	function fitDistance(halfW: number, halfH: number): number {
		const usableW = Math.max(200, width - insetRight) / width;
		const usableH = Math.max(200, height - insetBottom) / height;
		return Math.max(halfH / (HALF_TAN * usableH), halfW / (HALF_TAN * camera.aspect * usableW));
	}
	function framed(x: number, y: number, d: number) {
		const k = worldPerPx(d);
		return { x: x + (insetRight / 2) * k, y: y - (insetBottom / 2) * k, d };
	}
	function homeView() {
		const { top, bottom } = options.pad();
		const usable = Math.max(200, height - top - bottom) / height;
		const d = Math.max((layout.halfHeight * 0.99) / (HALF_TAN * usable), (layout.halfWidth * 0.98) / (HALF_TAN * camera.aspect));
		return { x: 0, y: -((bottom - top) / 2) * worldPerPx(d), d };
	}

	function flyTo(to: typeof view): void {
		glide = null;
		atHome = to === home;
		if (reducedMotion) {
			Object.assign(view, to);
			Object.assign(goal, to);
			flight = null;
			return;
		}
		const travel = Math.hypot(to.x - view.x, to.y - view.y);
		const span = Math.max(view.d, to.d);
		flight = {
			from: { ...view },
			to,
			start: performance.now(),
			omega: 9.4 / (1 + Math.min(0.9, (travel / span) * 0.55 + Math.abs(Math.log(to.d / view.d)) * 0.24)),
			vx: speed.x,
			vy: speed.y,
			vd: speed.d,
			hop: Math.max(0, travel * 0.75 - span * 0.35)
		};
	}

	/** Máy không giữ nổi nhịp thì hạ độ nét của cảnh sao từng nấc; chữ và kính vẫn nét như cũ. */
	let dprCap = 2;
	let slowFrames = 0;
	let watched = 0;
	function watchPace(frameMs: number): void {
		// Bỏ qua khoảng nghỉ (đổi tab, đang tải ảnh vào atlas)
		if (frameMs > 120 || loadQueue.length > 0 || dprUniform.value <= 1) return;
		watched++;
		if (frameMs > 22) slowFrames++;
		if (watched < 60) return;
		if (slowFrames > 12) {
			dprCap = Math.max(1, dprUniform.value - 0.35);
			resize();
		}
		watched = slowFrames = 0;
	}

	function resize(): void {
		width = Math.max(1, container.clientWidth);
		height = Math.max(1, container.clientHeight);
		const dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.75 : 2, dprCap);
		renderer.setPixelRatio(dpr);
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		resY.value = height;
		res.value.set(width, height);
		dprUniform.value = dpr;
		home = homeView();
		faceFrom.value = Math.max(8, (2.6 * STAR_RADIUS) / worldPerPx(home.d));
		if (atHome) {
			if (flight) flight.to = home;
			else Object.assign(goal, home);
		}
	}
	resize();
	Object.assign(goal, home);
	Object.assign(view, goal);
	if (!reducedMotion) {
		view.d = goal.d * 2.1;
		view.y = -layout.halfHeight * 0.5;
		flyTo(home);
		if (flight) (flight as { omega: number }).omega = 3.6;
	}

	function placeCamera(): void {
		camera.position.set(view.x + tilt.x * view.d * 0.07, view.y - view.d * (0.13 - tilt.y * 0.05), view.d);
		camera.lookAt(view.x, view.y, 0);
		camera.updateMatrixWorld();
	}

	const scratch = new THREE.Vector3();
	function project(x: number, y: number, z: number): { x: number; y: number; scale: number } {
		scratch.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
		const depth = -scratch.z;
		scratch.applyMatrix4(camera.projectionMatrix);
		return {
			x: (scratch.x * 0.5 + 0.5) * width,
			y: (-scratch.y * 0.5 + 0.5) * height,
			scale: height / (2 * HALF_TAN * Math.max(depth, 0.01))
		};
	}

	function groundPoint(px: number, py: number): { x: number; y: number } {
		scratch.set((px / width) * 2 - 1, -(py / height) * 2 + 1, 0.5).unproject(camera).sub(camera.position);
		const t = -camera.position.z / scratch.z;
		return { x: camera.position.x + scratch.x * t, y: camera.position.y + scratch.y * t };
	}

	function pickAt(px: number, py: number, slack: number): number | null {
		let best: number | null = null;
		let bestDist = Infinity;
		for (let i = 0; i < stars.length; i++) {
			if (litTarget[i] < 0.5) continue;
			const p = project(stars[i].x, stars[i].y, stars[i].z);
			const dist = Math.hypot(p.x - px, p.y - py);
			if (dist < Math.max(p.scale * STAR_RADIUS, slack) && dist < bestDist) {
				bestDist = dist;
				best = i;
			}
		}
		return best;
	}

	function zoomAt(px: number, py: number, factor: number): void {
		flight = null;
		glide = null;
		atHome = false;
		const before = groundPoint(px, py);
		const next = Math.max(MIN_D, Math.min(maxD(), goal.d * factor));
		const ratio = next / goal.d;
		goal.x = before.x + (goal.x - before.x) * ratio;
		goal.y = before.y + (goal.y - before.y) * ratio;
		goal.d = next;
		clampGoal();
	}
	function clampGoal(): void {
		goal.x = Math.max(-layout.halfWidth, Math.min(layout.halfWidth, goal.x));
		goal.y = Math.max(-layout.halfHeight, Math.min(layout.halfHeight, goal.y));
	}

	/* ---------- Tương tác ---------- */
	const pointers = new Map<number, { x: number; y: number }>();
	let dragged = 0;
	let pinch = 0;
	/** Vận tốc ngón tay (đơn vị bản đồ mỗi giây) để camera trôi tiếp khi thả. */
	const flick = { x: 0, y: 0, t: 0 };
	let hovered: number | null = null;
	let selected: number | null = null;

	const local = (e: PointerEvent | WheelEvent) => {
		const rect = canvas.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	};
	function setHover(index: number | null, x: number, y: number): void {
		hovered = index;
		canvas.style.cursor = index === null ? 'grab' : 'pointer';
		options.onHover(index === null ? null : stars[index].id, x, y);
	}
	function onDown(e: PointerEvent): void {
		canvas.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, local(e));
		glide = null;
		if (pointers.size === 1) {
			dragged = 0;
			flick.x = flick.y = 0;
		}
		if (pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			pinch = Math.hypot(a.x - b.x, a.y - b.y);
			dragged = 99;
		}
	}
	function onMove(e: PointerEvent): void {
		const p = local(e);
		tilt.tx = (p.x / width) * 2 - 1;
		tilt.ty = 1 - (p.y / height) * 2;
		const prev = pointers.get(e.pointerId);
		if (!prev) {
			if (e.pointerType === 'mouse') setHover(pickAt(p.x, p.y, 9), p.x, p.y);
			return;
		}
		pointers.set(e.pointerId, p);
		if (pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			const now = Math.hypot(a.x - b.x, a.y - b.y);
			if (pinch > 0 && now > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch / now);
			pinch = now;
			return;
		}
		dragged += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
		if (dragged < 5) return;
		flight = null;
		atHome = false;
		canvas.style.cursor = 'grabbing';
		const k = worldPerPx(view.d);
		// Kéo quá rìa bầu trời thì nặng tay dần như dây chun, thả ra sẽ tự về
		const dx = -(p.x - prev.x) * k * (Math.abs(goal.x) > layout.halfWidth ? 0.32 : 1);
		const dy = (p.y - prev.y) * k * (Math.abs(goal.y) > layout.halfHeight ? 0.32 : 1);
		goal.x += dx;
		goal.y += dy;
		const gap = Math.max(1, e.timeStamp - flick.t) / 1000;
		flick.t = e.timeStamp;
		flick.x += (dx / gap - flick.x) * 0.35;
		flick.y += (dy / gap - flick.y) * 0.35;
		if (hovered !== null) setHover(null, 0, 0);
	}
	function onUp(e: PointerEvent): void {
		const wasTap = pointers.size === 1 && dragged < 5 && e.type === 'pointerup';
		pointers.delete(e.pointerId);
		pinch = 0;
		canvas.style.cursor = 'grab';
		if (!pointers.size && dragged >= 5 && dragged !== 99 && e.timeStamp - flick.t < 70 && !reducedMotion) {
			glide = { x: flick.x, y: flick.y };
		}
		if (!wasTap) return;
		const p = local(e);
		const hit = pickAt(p.x, p.y, e.pointerType === 'mouse' ? 9 : 20);
		options.onPick(hit === null ? null : stars[hit].id);
	}
	function onLeave(): void {
		tilt.tx = tilt.ty = 0;
		setHover(null, 0, 0);
	}
	function onWheel(e: WheelEvent): void {
		e.preventDefault();
		const p = local(e);
		const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
		zoomAt(p.x, p.y, Math.exp(Math.max(-160, Math.min(160, delta)) * 0.0022));
	}
	canvas.style.cursor = 'grab';
	canvas.addEventListener('pointerdown', onDown);
	canvas.addEventListener('pointermove', onMove);
	canvas.addEventListener('pointerup', onUp);
	canvas.addEventListener('pointercancel', onUp);
	canvas.addEventListener('pointerleave', onLeave);
	canvas.addEventListener('wheel', onWheel, { passive: false });
	const observer = new ResizeObserver(resize);
	observer.observe(container);

	/* ---------- Nhãn HTML ---------- */
	let labels: readonly (StarLabel & { readonly w: number })[] = [];
	type Box = readonly [left: number, top: number, right: number, bottom: number];
	let blocked: Box[] = [];
	let blockedAt = -Infinity;
	function measureBlocked(now: number): void {
		if (now - blockedAt < 200) return;
		blockedAt = now;
		const origin = container.getBoundingClientRect();
		blocked = avoid
			.map((el) => el.getBoundingClientRect())
			.filter((r) => r.width > 0)
			.map((r) => [r.left - origin.left - 8, r.top - origin.top - 6, r.right - origin.left + 8, r.bottom - origin.top + 6]);
	}
	const namePool = Array.from({ length: NAME_POOL }, () => {
		const el = document.createElement('span');
		el.className = 'star-name';
		nameLayer.appendChild(el);
		return el;
	});

	function setLabel(el: HTMLElement, x: number, y: number, opacity: number): void {
		const visible = opacity > 0.03 && x > -160 && x < width + 160 && y > -60 && y < height + 60;
		el.style.opacity = visible ? opacity.toFixed(2) : '0';
		el.style.pointerEvents = visible && opacity > 0.5 ? 'auto' : 'none';
		el.style.visibility = visible ? 'visible' : 'hidden';
		if (visible) el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
	}
	const nudge = schools.map(() => ({ x: 0, y: 0 }));
	const NUDGES = [
		[0, 0],
		[0, -18],
		[0, 18],
		[-0.4, -8],
		[0.4, -8],
		[0, -34],
		[0, 38]
	] as const;
	const ramp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

	function updateLabels(now: number): void {
		measureBlocked(now);
		const taken: Box[] = [...blocked];
		// Nhãn xếp trước (trường đông hơn) được ưu tiên; nhãn đến sau mà đè thì ẩn
		const claim = (x: number, y: number, w: number, opacity: number): number => {
			if (opacity <= 0.03) return 0;
			const box: Box = [x - w / 2 - 3, y - 15, x + w / 2 + 3, y + 15];
			if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return 0;
			taken.push(box);
			return opacity;
		};
		// Nhãn trường bị chạm thì nhích lên/xuống/sang bên một chút trước khi phải ẩn; độ nhích trôi mềm chứ không nhảy
		const placeSchool = (index: number, x: number, y: number, w: number, opacity: number): number => {
			const n = nudge[index];
			for (const [dx, dy] of NUDGES) {
				const shown = claim(x + dx * w, y + dy, w, opacity);
				if (!shown) continue;
				n.x += (dx * w - n.x) * 0.16;
				n.y += (dy - n.y) * 0.16;
				return shown;
			}
			return 0;
		};
		const nameShift = ramp((STAR_RADIUS * height) / (2 * view.d * HALF_TAN), 24, 34) * 30;
		for (const { el, kind, index, w } of labels) {
			if (kind === 'school') {
				const s = schools[index];
				const p = project(s.x, s.y + s.r * 0.9, 0);
				const px = p.scale * s.r;
				// Trường nằm sát mép thì nhãn lùi vào trong để không bị cắt
				const half = w / 2 + 6;
				const x = p.x + Math.min(half, Math.max(0, half - p.x)) - Math.min(half, Math.max(0, p.x + half - width));
				const opacity = placeSchool(index, x, p.y, w, 1 - ramp(px, height * 0.42, height * 0.62));
				setLabel(el, x + nudge[index].x, p.y + nudge[index].y, opacity);
			} else {
				const c = clubs[index];
				const p = project(c.x, c.y - c.r * 0.96, 0);
				const px = p.scale * c.r;
				const y = p.y + 10 + nameShift;
				setLabel(el, p.x, y, claim(p.x, y, w, ramp(px, 44, 60) * ramp(home.d / view.d, 1.3, 1.8) * (1 - ramp(px, height * 0.9, height * 1.3))));
			}
		}
		let used = 0;
		if (worldPerPx(view.d) < STAR_RADIUS / 24) {
			for (let i = 0; i < stars.length && used < NAME_POOL; i++) {
				const p = project(stars[i].x, stars[i].y, stars[i].z);
				if (p.x < -40 || p.x > width + 40 || p.y < -40 || p.y > height + 40) continue;
				const nameY = p.y + p.scale * STAR_RADIUS * 1.08 + 10;
				if (blocked.some((b) => p.x + 40 > b[0] && p.x - 40 < b[2] && nameY + 10 > b[1] && nameY - 10 < b[3])) continue;
				const el = namePool[used++];
				const text = names.get(stars[i].id) ?? '';
				if (el.textContent !== text) el.textContent = text;
				el.style.opacity = String((ramp(p.scale * STAR_RADIUS, 24, 34) * (0.25 + lit[i] * 0.75)).toFixed(2));
				el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${(p.y + p.scale * STAR_RADIUS * (1.08 + focus[i] * 0.18)).toFixed(1)}px, 0) translate(-50%, 0)`;
			}
		}
		for (let i = used; i < NAME_POOL; i++) namePool[i].style.opacity = '0';
	}

	/* ---------- Vị trí hiện tại (để HUD hiện tên trường / câu lạc bộ) ---------- */
	let lastSchool: number | null = null;
	let lastClub: number | null = null;
	function updateLocation(): void {
		const k = worldPerPx(view.d);
		const cx = view.x - (insetRight / 2) * k;
		const cy = view.y + (insetBottom / 2) * k;
		const halfView = view.d * HALF_TAN;
		let school: number | null = null;
		let club: number | null = null;
		const nearest = schools.findIndex((s) => Math.hypot(s.x - cx, s.y - cy) < s.r * 1.08);
		if (nearest >= 0 && halfView < schools[nearest].r * 1.9) {
			school = nearest;
			const c = clubs.findIndex((n) => n.school === nearest && Math.hypot(n.x - cx, n.y - cy) < n.r * 1.05);
			if (c >= 0 && halfView < clubs[c].r * 2.1) club = c;
		}
		if (school !== lastSchool || club !== lastClub) {
			lastSchool = school;
			lastClub = club;
			options.onLocation(school, club);
		}
	}

	/* ---------- Vòng lặp vẽ ---------- */
	let raf = 0;
	let lastTime = performance.now();
	const startedAt = lastTime;

	function frame(now: number): void {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(0.05, (now - lastTime) / 1000);
		watchPace(now - lastTime);
		lastTime = now;
		if (!reducedMotion) time.value = (now - startedAt) / 1000;
		const before = { x: view.x, y: view.y, d: view.d };

		if (flight) {
			const t = (now - flight.start) / 1000;
			const wt = flight.omega * t;
			const decay = Math.exp(-wt);
			const e = 1 - (1 + wt) * decay;
			view.x = flight.from.x + (flight.to.x - flight.from.x) * e + flight.vx * t * decay;
			view.y = flight.from.y + (flight.to.y - flight.from.y) * e + flight.vy * t * decay;
			view.d =
				Math.exp(Math.log(flight.from.d) + Math.log(flight.to.d / flight.from.d) * e + flight.vd * t * decay) +
				flight.hop * Math.sin(Math.PI * e);
			const landed = wt > 12;
			Object.assign(goal, landed ? flight.to : view);
			if (landed) flight = null;
		} else {
			if (glide) {
				goal.x += glide.x * dt;
				goal.y += glide.y * dt;
				const slow = Math.exp(-dt * 3.4);
				glide.x *= slow;
				glide.y *= slow;
				if (Math.hypot(glide.x, glide.y) < worldPerPx(view.d) * 6) glide = null;
			}
			if (!pointers.size) clampGoal();
			// Đang giữ tay thì bám sát ngón tay, còn lại thì mềm hơn
			const k = reducedMotion ? 1 : 1 - Math.exp(-dt * (pointers.size ? 34 : 11));
			view.x += (goal.x - view.x) * k;
			view.y += (goal.y - view.y) * k;
			view.d += (goal.d - view.d) * k;
		}
		if (dt > 0) {
			speed.x = (view.x - before.x) / dt;
			speed.y = (view.y - before.y) / dt;
			speed.d = Math.log(view.d / before.d) / dt;
		}
		const tk = reducedMotion ? 0 : 1 - Math.exp(-dt * 3);
		tilt.x += (tilt.tx - tilt.x) * tk;
		tilt.y += (tilt.ty - tilt.y) * tk;
		skyShift.value.set(view.x * 0.002 + tilt.x * 0.03, view.y * 0.004 + tilt.y * 0.03);

		if (atlasDirty && (now - lastFlush > 450 || loadQueue.length === 0)) {
			atlas.needsUpdate = true;
			atlasDirty = false;
			lastFlush = now;
			for (const i of pendingReady.splice(0)) ready[i] = 1;
		}

		const fade = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
		const intro = reducedMotion ? 1 : ramp(now - startedAt, 200, 900);
		const arr = starState.array as Float32Array;
		for (let i = 0; i < stars.length; i++) {
			lit[i] += (litTarget[i] * intro - lit[i]) * fade;
			const wantFocus = i === selected ? 1 : i === hovered ? 0.7 : 0;
			focus[i] += (wantFocus - focus[i]) * Math.min(1, fade * 1.8);
			arr[i * 4] = lit[i];
			arr[i * 4 + 1] = focus[i];
			arr[i * 4 + 2] = ready[i];
			arr[i * 4 + 3] = phase[i];
		}
		starState.needsUpdate = true;
		const info = edgeInfo.array as Float32Array;
		for (let e = 0; e < edges.length; e++) info[e * 3 + 2] = 0.12 + 0.88 * Math.min(lit[edges[e][0]], lit[edges[e][1]]);
		edgeInfo.needsUpdate = true;
		const grow = arcMat.uniforms.uGrow;
		grow.value = reducedMotion ? 2 : Math.min(2, grow.value + dt * 1.5);

		placeCamera();
		updateLabels(now);
		updateLocation();
		renderer.render(scene, camera);
	}
	raf = requestAnimationFrame(frame);

	function onVisibility(): void {
		cancelAnimationFrame(raf);
		if (!document.hidden) {
			lastTime = performance.now();
			raf = requestAnimationFrame(frame);
		}
	}
	document.addEventListener('visibilitychange', onVisibility);

	return {
		setLabels(next) {
			labels = next.map((l) => ({ ...l, w: l.el.offsetWidth }));
		},
		setLit(ids) {
			for (let i = 0; i < stars.length; i++) litTarget[i] = !ids || ids.has(stars[i].id) ? 1 : 0;
		},
		setSelected(id, altIds) {
			selected = id === null ? null : (indexById.get(id) ?? null);
			let n = 0;
			if (selected !== null) {
				const from = stars[selected];
				for (const altId of altIds.slice(0, 8)) {
					const to = stars[indexById.get(altId) ?? -1];
					if (!to) continue;
					const lift = Math.hypot(to.x - from.x, to.y - from.y) * 0.22 + 0.5;
					const at = (t: number): [number, number, number] => [
						from.x + (to.x - from.x) * t,
						from.y + (to.y - from.y) * t + Math.sin(Math.PI * t) * lift * 0.6,
						from.z + (to.z - from.z) * t + Math.sin(Math.PI * t) * lift * 0.4
					];
					for (let s = 0; s < ARC_STEPS; s++, n++) {
						arcA.set(at(s / ARC_STEPS), n * 3);
						arcB.set(at((s + 1) / ARC_STEPS), n * 3);
						arcInfo.set([s / ARC_STEPS, (s + 1) / ARC_STEPS, 1], n * 3);
						arcColor.set(schools[from.school].color, n * 3);
					}
				}
			}
			arcA.needsUpdate = arcB.needsUpdate = arcInfo.needsUpdate = arcColor.needsUpdate = true;
			arcGeo.instanceCount = n;
			arcMat.uniforms.uGrow.value = 0;
		},
		setInset(right, bottom) {
			insetRight = right;
			insetBottom = bottom;
		},
		flyHome() {
			home = homeView();
			flyTo(home);
		},
		flyToSchool(index) {
			const s = schools[index];
			if (s) flyTo(framed(s.x, s.y, fitDistance(s.r * 1.05, s.r * 1.16)));
		},
		flyToClub(index) {
			const c = clubs[index];
			if (c) flyTo(framed(c.x, c.y, Math.max(9, fitDistance(c.r * 1.25, c.r * 1.45))));
		},
		flyToStudent(id) {
			const s = stars[indexById.get(id) ?? -1];
			if (s) flyTo(framed(s.x, s.y, 11));
		},
		zoomBy: (factor) => zoomAt(width / 2, height / 2, factor),
		getView: () => (atHome ? null : { ...(flight ? flight.to : goal) }),
		setView(to) {
			flight = glide = null;
			atHome = false;
			Object.assign(view, to);
			Object.assign(goal, to);
		},
		destroy() {
			destroyed = true;
			cancelAnimationFrame(raf);
			observer.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
			canvas.removeEventListener('pointerdown', onDown);
			canvas.removeEventListener('pointermove', onMove);
			canvas.removeEventListener('pointerup', onUp);
			canvas.removeEventListener('pointercancel', onUp);
			canvas.removeEventListener('pointerleave', onLeave);
			canvas.removeEventListener('wheel', onWheel);
			for (const el of namePool) el.remove();
			for (const d of disposables) d.dispose();
			renderer.dispose();
		}
	};
}
