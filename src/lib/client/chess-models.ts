import type * as ThreeNS from 'three';
import { applySwitches, dressUp, OUTLINE, type Switches, type ThreeModule } from './chibi-library';

/** Em có nhiều động tác EX thì đánh số tiếp theo; `rise` là lúc vật triệu hồi vào sân, `groggy` là lúc boss bị choáng. */
export type ClipName = 'groggy' | 'idle' | 'run' | 'aim' | 'attack' | 'death' | 'win' | 'pickup' | 'rise' | 'ex' | 'ex2' | 'ex3' | 'ex4';

interface Template {
	readonly scene: ThreeNS.Group;
	readonly clips: ReadonlyMap<string, ThreeNS.AnimationClip>;
	readonly switches: Switches;
	/** Hòa hai động tác vào nhau thì hình bị kéo giãn, nên phải chuyển thẳng. */
	readonly cut: boolean;
	/** Đạo cụ chỉ hiện ra lúc tung EX. */
	readonly props: readonly ThreeNS.Mesh[];
	readonly dispose: () => void;
	users: number;
}

/** Một quân đang đứng trên bàn: khung xương riêng, còn hình khối và ảnh dùng chung với các bản khác của cùng một em. */
export interface Puppet {
	readonly scene: ThreeNS.Object3D;
	/** `seconds` là thời gian muốn diễn xong; `fastest` giới hạn độ tua, dài quá thì cắt đoạn cuối; `from` là bỏ qua mấy giây đầu của động tác. */
	play(name: ClipName, options?: { seconds?: number; from?: number; fastest?: number; once?: boolean; fade?: number; restart?: boolean }): void;
	has(name: ClipName): boolean;
	/** Phủ màu bóng ma cho riêng bản này. */
	haunt(): void;
	update(dt: number): void;
	dispose(): void;
}

type Parse = (data: ArrayBuffer) => Promise<{ scene: ThreeNS.Group; animations: ThreeNS.AnimationClip[] }>;
type Clone = (source: ThreeNS.Object3D) => ThreeNS.Object3D;

const MAX_IDLE_TEMPLATES = 26;

/** Kho mô hình của bàn cờ: mỗi em tải một lần, dựng ra bao nhiêu bản cũng được. */
export class ChessModels {
	readonly #three: ThreeModule;
	readonly #parse: Parse;
	readonly #clone: Clone;
	readonly #cache = new Map<number, Promise<Template>>();
	readonly resolution: ThreeNS.Vector2;
	readonly width = { value: 1 };

	static async create(three: ThreeModule): Promise<ChessModels> {
		const [{ GLTFLoader }, { MeshoptDecoder }, { clone }] = await Promise.all([
			import('three/addons/loaders/GLTFLoader.js'),
			import('three/addons/libs/meshopt_decoder.module.js'),
			import('three/addons/utils/SkeletonUtils.js')
		]);
		const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
		return new ChessModels(three, (data) => loader.parseAsync(data, ''), clone);
	}
	private constructor(three: ThreeModule, parse: Parse, clone: Clone) {
		this.#three = three;
		this.#parse = parse;
		this.#clone = clone;
		this.resolution = new three.Vector2(1, 1);
	}

	/** Đọc một tệp mô hình đứng yên, không tô màu lại. */
	async things(url: string): Promise<ThreeNS.Group> {
		const response = await fetch(url);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return (await this.#parse(await response.arrayBuffer())).scene;
	}
	/** Tải trước, không dựng gì. */
	preload(id: number): Promise<unknown> {
		return this.#template(id);
	}
	#template(id: number): Promise<Template> {
		const cached = this.#cache.get(id);
		if (cached) {
			this.#cache.delete(id);
			this.#cache.set(id, cached);
			return cached;
		}
		const loading = this.#fetch(id);
		this.#cache.set(id, loading);
		loading.catch(() => this.#cache.delete(id));
		void this.#trim();
		return loading;
	}
	async #trim(): Promise<void> {
		for (const [id, loading] of [...this.#cache]) {
			if (this.#cache.size <= MAX_IDLE_TEMPLATES) return;
			const template = await loading.catch(() => null);
			if (!template || template.users > 0 || this.#cache.get(id) !== loading) continue;
			this.#cache.delete(id);
			template.dispose();
		}
	}
	async #fetch(id: number): Promise<Template> {
		const response = await fetch(`/co/${id}.glb`);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		const gltf = await this.#parse(await response.arrayBuffer());
		const { meshes, switches, outlines } = dressUp(this.#three, gltf.scene, this.resolution, this.width);
		return {
			scene: gltf.scene,
			clips: new Map(gltf.animations.map((clip) => [clip.name, clip])),
			switches,
			cut: Boolean(gltf.scene.userData.cat_thang),
			props: meshes.filter((mesh) => mesh.geometry.userData.chi_ex),
			users: 0,
			dispose: () => {
				for (const outline of outlines) outline.dispose();
				for (const mesh of meshes) {
					mesh.geometry.dispose();
					const material = mesh.material as ThreeNS.MeshToonMaterial;
					material.map?.dispose();
					material.dispose();
				}
			}
		};
	}

	async puppet(id: number): Promise<Puppet> {
		const THREE = this.#three;
		const template = await this.#template(id);
		template.users++;
		const scene = this.#clone(template.scene);

		// `clone` tạo cho mỗi phần một khung xương riêng; gộp lại để mỗi em chỉ phải tính xương một lần
		const originals: ThreeNS.Object3D[] = [];
		const copies: ThreeNS.Object3D[] = [];
		template.scene.traverse((node) => originals.push(node));
		scene.traverse((node) => copies.push(node));
		const twin = new Map(originals.map((node, i) => [node, copies[i]]));
		const skeletons = new Map<ThreeNS.Skeleton, ThreeNS.Skeleton>();
		originals.forEach((node, i) => {
			const source = node as ThreeNS.SkinnedMesh;
			const copy = copies[i] as ThreeNS.SkinnedMesh;
			if (source.isSkinnedMesh) {
				const shared = skeletons.get(source.skeleton);
				if (shared) copy.skeleton = shared;
				else skeletons.set(source.skeleton, copy.skeleton);
			}
			if (copy.name === OUTLINE) copy.morphTargetInfluences = (copy.parent as ThreeNS.Mesh).morphTargetInfluences;
		});
		const switches = template.switches.map(({ mesh, k }) => ({ mesh: twin.get(mesh) as ThreeNS.Mesh, k }));

		const props = template.props.map((mesh) => twin.get(mesh) as ThreeNS.Mesh);
		const switched = new Set(switches.map((it) => it.mesh));
		const tinted: ThreeNS.Material[] = [];

		const mixer = new THREE.AnimationMixer(scene);
		let playing: ClipName | null = null;
		let current: ThreeNS.AnimationAction | null = null;
		let gone = false;
		return {
			scene,
			play(name, { seconds, from = 0, fastest = Infinity, once = false, fade = 0.16, restart = false } = {}) {
				if (name.startsWith('ex') && !template.clips.has(name)) name = 'ex';
				const clip = template.clips.get(name) ?? template.clips.get('idle');
				if (!clip) return;
				playing = name;
				const action = mixer.clipAction(clip);
				if (action === current && !restart) return;
				action.reset();
				action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
				action.clampWhenFinished = once;
				action.timeScale = seconds ? Math.min(fastest, Math.max(1, (clip.duration - from) / seconds)) : 1;
				action.time = from;
				action.setEffectiveWeight(1).play();
				if (current && current !== action) {
					if (template.cut) current.stop();
					else current.crossFadeTo(action, fade, false);
				}
				// Nhịp thở lệch nhau, không thì cả hàng cử động đều tăm tắp
				else if (!current && !once) action.time = Math.random() * clip.duration;
				current = action;
			},
			has: (name) => template.clips.has(name),
			update(dt) {
				mixer.update(dt);
				applySwitches(switches);
				for (const mesh of props) {
					if (!playing?.startsWith('ex')) mesh.visible = false;
					else if (!switched.has(mesh)) mesh.visible = true;
				}
			},
			haunt() {
				scene.traverse((node) => {
					const mesh = node as ThreeNS.Mesh;
					if (!mesh.isMesh || mesh.name === OUTLINE) return;
					const material = (mesh.material as ThreeNS.MeshBasicMaterial).clone();
					material.color.set(0x9a86ff);
					material.transparent = true;
					material.opacity = 0.72;
					mesh.material = material;
					tinted.push(material);
				});
			},
			dispose() {
				if (gone) return;
				gone = true;
				template.users--;
				for (const material of tinted) material.dispose();
				mixer.stopAllAction();
				mixer.uncacheRoot(scene);
				scene.removeFromParent();
				for (const skeleton of skeletons.values()) skeleton.dispose();
			}
		};
	}

	dispose(): void {
		for (const loading of this.#cache.values()) loading.then((it) => it.dispose()).catch(() => {});
		this.#cache.clear();
	}
}
