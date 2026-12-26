import type * as ThreeNS from 'three';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import pickupIds from '#lib/core/pickup-models.json';
import { toAnimeMaterial } from './three-chibi';

export type ThreeModule = typeof ThreeNS;

/** Bề cao khung nhìn, tính theo mét trong trò chơi; học sinh cao chừng 1,1–1,4 m kể cả vầng sáng. */
export const VIEW = 3.4;
const MAX_CACHED = 18;
const AVAILABLE = new Set<number>(pickupIds);

export interface Chibi {
	readonly root: ThreeNS.Group;
	readonly mixer: ThreeNS.AnimationMixer;
	readonly pickup: ThreeNS.AnimationAction;
	readonly idle: ThreeNS.AnimationAction;
	/** Vị trí cổ khi đang bị nhấc và khi đứng; con trỏ luôn nắm ở cổ. */
	readonly heldAt: ThreeNS.Vector3;
	readonly standAt: ThreeNS.Vector3;
	readonly switches: Switches;
	readonly dispose: () => void;
}

/** Nét viền mảnh quanh nhân vật như trong trò chơi: vẽ lại mặt sau, đẩy ra ngoài một khoảng cố định theo điểm ảnh. */
function createOutline(THREE: ThreeModule, source: ThreeNS.MeshToonMaterial, resolution: ThreeNS.Vector2, width: { value: number }): ThreeNS.Material {
	// Lambert luôn tính pháp tuyến theo khung xương, thứ mà việc đẩy viền cần tới
	const material = new THREE.MeshLambertMaterial({
		color: 0x000000,
		map: source.map,
		alphaTest: source.alphaTest,
		// Viền lấy chính màu chỗ đó rồi làm đậm lại; viền đen đều trông như bị cắt dán
		emissive: 0x9a7f8e,
		emissiveMap: source.map,
		side: THREE.BackSide
	});
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, { uWidth: width, uRes: { value: resolution } });
		shader.vertexShader = shader.vertexShader
			.replace('void main() {', 'uniform float uWidth;\nuniform vec2 uRes;\nvoid main() {')
			.replace(
				'#include <project_vertex>',
				`#include <project_vertex>
				vec2 outward = (projectionMatrix * vec4(normalize(normalMatrix * objectNormal), 0.0)).xy;
				if (dot(outward, outward) > 1e-8) gl_Position.xy += normalize(outward) * (2.0 * uWidth / uRes) * gl_Position.w;`
			);
	};
	return material;
}

/** Các phần có công tắc ẩn/hiện (miệng, nét mặt): morph `k` ở mức 1 là ẩn. */
export type Switches = readonly { readonly mesh: ThreeNS.Mesh; readonly k: number }[];

/** Tô màu kiểu anime và thêm nét viền cho một mô hình vừa đọc từ tệp. */
export function dressUp(THREE: ThreeModule, model: ThreeNS.Object3D, resolution: ThreeNS.Vector2, width: { value: number }) {
	const meshes: ThreeNS.Mesh[] = [];
	model.traverse((node) => {
		if ((node as ThreeNS.Mesh).isMesh) meshes.push(node as ThreeNS.Mesh);
	});
	const switches: { mesh: ThreeNS.Mesh; k: number }[] = [];
	const outlines: ThreeNS.Material[] = [];
	for (const mesh of meshes) {
		mesh.frustumCulled = false;
		const material = mesh.material as ThreeNS.Material;
		const name = `${mesh.name} ${material.name}`;
		let halo = false;
		for (let a: ThreeNS.Object3D | null = mesh; a; a = a.parent) halo ||= /halo/i.test(a.name);
		const detail = halo || /eye|mouth|brow/i.test(name);
		mesh.material = toAnimeMaterial(THREE, material, detail, halo);
		const k: unknown = mesh.userData.cong_tac ?? mesh.parent?.userData.cong_tac;
		if (typeof k === 'number' && mesh.morphTargetInfluences) switches.push({ mesh, k });
		if (detail) continue;
		const outline = createOutline(THREE, mesh.material as ThreeNS.MeshToonMaterial, resolution, width);
		outlines.push(outline);
		mesh.add(outlineMesh(THREE, mesh, outline));
	}
	return { meshes, switches, outlines };
}
/** Bản vẽ viền của một phần, dùng chung khung xương và morph với phần đó. */
export function outlineMesh(THREE: ThreeModule, mesh: ThreeNS.Mesh, outline: ThreeNS.Material): ThreeNS.Mesh {
	let line: ThreeNS.Mesh;
	if ((mesh as ThreeNS.SkinnedMesh).isSkinnedMesh) {
		const source = mesh as ThreeNS.SkinnedMesh;
		const skinned = new THREE.SkinnedMesh(source.geometry, outline);
		skinned.bind(source.skeleton, source.bindMatrix);
		line = skinned;
	} else line = new THREE.Mesh(mesh.geometry, outline);
	line.name = OUTLINE;
	line.morphTargetInfluences = mesh.morphTargetInfluences;
	line.frustumCulled = false;
	return line;
}
export const OUTLINE = 'vien';

/**
 * Kho nhân vật 3D của trang xếp đội: tải mỗi em một lần, dùng chung cho sân đứng và cho em đang được nhấc.
 * Bỏ bớt em lâu không đụng tới, trừ những em đang được giữ bằng `keep`.
 */
export class ChibiLibrary {
	readonly three: ThreeModule;
	readonly #loader: GLTFLoader;
	readonly #cache = new Map<number, Promise<Chibi>>();
	readonly #kept = new Map<number, number>();
	/** Nét viền tính theo điểm ảnh của khung đang vẽ, nên mỗi khung đặt lại trước khi vẽ. */
	readonly #resolution: ThreeNS.Vector2;
	readonly #width = { value: 1 };

	static async create(): Promise<ChibiLibrary> {
		const [THREE, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
			import('three'),
			import('three/addons/loaders/GLTFLoader.js'),
			import('three/addons/libs/meshopt_decoder.module.js')
		]);
		return new ChibiLibrary(THREE, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
	}

	static has(id: number): boolean {
		return AVAILABLE.has(id);
	}

	private constructor(three: ThreeModule, loader: GLTFLoader) {
		this.three = three;
		this.#loader = loader;
		this.#resolution = new three.Vector2(1, 1);
	}

	keep(id: number): void {
		this.#kept.set(id, (this.#kept.get(id) ?? 0) + 1);
	}
	release(id: number): void {
		const left = (this.#kept.get(id) ?? 1) - 1;
		if (left > 0) this.#kept.set(id, left);
		else this.#kept.delete(id);
	}

	/** Gọi lại bao nhiêu lần cũng chỉ tải một lần. */
	load(id: number): Promise<Chibi> {
		const cached = this.#cache.get(id);
		if (cached) {
			// Đưa về cuối hàng để em hay dùng không bị bỏ trước
			this.#cache.delete(id);
			this.#cache.set(id, cached);
			return cached;
		}
		const loading = this.#fetch(id);
		this.#cache.set(id, loading);
		loading.catch(() => this.#cache.delete(id));
		for (const [old, chibi] of this.#cache) {
			if (this.#cache.size <= MAX_CACHED) break;
			if (old === id || this.#kept.has(old)) continue;
			this.#cache.delete(old);
			chibi.then((it) => it.dispose()).catch(() => {});
		}
		return loading;
	}

	async #fetch(id: number): Promise<Chibi> {
		const response = await fetch(`/nhac-len/${id}.glb`);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return this.#prepare(await this.#loader.parseAsync(await response.arrayBuffer(), ''));
	}

	#prepare(gltf: GLTF): Chibi {
		const THREE = this.three;
		const model = gltf.scene;
		const { meshes, switches, outlines } = dressUp(THREE, model, this.#resolution, this.#width);

		const mixer = new THREE.AnimationMixer(model);
		const clip = (name: string) => gltf.animations.find((it) => it.name === name) ?? gltf.animations[0];
		const pickup = mixer.clipAction(clip('pickup'));
		const idle = mixer.clipAction(clip('idle'));

		// Điểm nắm: cổ, hoặc xương nào gần nhất với nó
		let neck: ThreeNS.Object3D = model;
		for (const pattern of [/^Bip001_Head$/i, /^Bip001_Spine1?$/i, /^Bip001_Neck$/i]) model.traverse((node) => (neck = pattern.test(node.name) ? node : neck));
		const neckDuring = (action: ThreeNS.AnimationAction): ThreeNS.Vector3 => {
			const sum = new THREE.Vector3();
			mixer.stopAllAction();
			action.play();
			for (let i = 0; i < 8; i++) {
				mixer.setTime((action.getClip().duration * i) / 8);
				model.updateMatrixWorld(true);
				sum.add(neck.getWorldPosition(new THREE.Vector3()));
			}
			return sum.divideScalar(8);
		};
		const standAt = neckDuring(idle);
		const heldAt = neckDuring(pickup);
		mixer.stopAllAction();

		const root = new THREE.Group();
		root.add(model);
		return {
			root,
			mixer,
			pickup,
			idle,
			heldAt,
			standAt,
			switches,
			dispose: () => {
				mixer.stopAllAction();
				mixer.uncacheRoot(model);
				for (const outline of outlines) outline.dispose();
				for (const mesh of meshes) {
					mesh.geometry.dispose();
					for (const material of [mesh.material].flat()) {
						if ('map' in material) (material.map as ThreeNS.Texture | null)?.dispose();
						material.dispose();
					}
				}
			}
		};
	}

	/** Khung vẽ trong suốt, đủ đèn và máy quay; mọi khung cùng một góc nhìn nên nhân vật chuyển qua lại không lệch. */
	createView(canvas?: HTMLCanvasElement) {
		const THREE = this.three;
		const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
		// Nhân vật khá nhỏ mà nhiều chi tiết: màn hình thường cũng vẽ gấp đôi rồi thu lại cho nét khỏi răng cưa
		const ratio = 2;
		renderer.setPixelRatio(ratio);
		// Chưa vẽ gì mà đã xóa khung thì three dùng nền đen đặc
		renderer.setClearColor(0x000000, 0);
		const camera = new THREE.PerspectiveCamera(20, 1, 1, 30);
		camera.position.set(0, 0, VIEW / 2 / Math.tan(THREE.MathUtils.degToRad(10)));
		const scene = new THREE.Scene();
		scene.add(new THREE.HemisphereLight(0xfff8fc, 0xf7d6e7, 1.45));
		const key = new THREE.DirectionalLight(0xffffff, 1.55);
		key.position.set(2.5, 4.5, 6);
		scene.add(key);
		const pivot = new THREE.Group();
		scene.add(pivot);
		return {
			renderer,
			pivot,
			/** Vẽ khung vuông cạnh `size` điểm ảnh. */
			render: (size: number) => {
				this.#resolution.set(size * ratio, size * ratio);
				this.#width.value = 0.7 * ratio;
				renderer.render(scene, camera);
			},
			/** Đưa ảnh và chương trình tô bóng lên card đồ họa trước, để lần vẽ đầu không bị khựng. */
			warm: async (chibi: Chibi) => {
				if (chibi.root.parent) return;
				chibi.root.traverse((node) => {
					const mesh = node as ThreeNS.Mesh;
					if (mesh.isMesh) for (const material of [mesh.material].flat()) if ('map' in material && material.map) renderer.initTexture(material.map as ThreeNS.Texture);
				});
				// Biên dịch cả khi đang giấu, để không lọt vào hình của em khác đang được vẽ
				chibi.root.visible = false;
				pivot.add(chibi.root);
				await renderer.compileAsync(scene, camera);
				chibi.root.visible = true;
			}
		};
	}

	dispose(): void {
		for (const chibi of this.#cache.values()) chibi.then((it) => it.dispose()).catch(() => {});
		this.#cache.clear();
	}
}

/** Chạy hoạt ảnh thêm `dt` giây; miệng và nét mặt nào đang thu về một điểm thì giấu hẳn. */
export function animate(chibi: Chibi, dt: number): void {
	chibi.mixer.update(dt);
	applySwitches(chibi.switches);
}
export function applySwitches(switches: Switches): void {
	for (const { mesh, k } of switches) mesh.visible = (mesh.morphTargetInfluences?.[k] ?? 0) < 0.999;
}

/** Đặt cổ về gốc tọa độ; `stand` 0 là đang bị nhấc, 1 là đứng. `squash` nén người quanh bàn chân. */
export function pose(chibi: Chibi, stand: number, squash: number): void {
	const squeeze = 1 + (squash - 1) * stand;
	chibi.root.position.lerpVectors(chibi.heldAt, chibi.standAt, stand).negate();
	chibi.root.scale.set(1 / Math.sqrt(squeeze), squeeze, 1);
}

export type ChibiView = ReturnType<ChibiLibrary['createView']>;
