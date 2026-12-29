import type * as ThreeNS from 'three';
import type { StudentModel3D } from '#lib/core/types';
import { getStudentModelUrls } from '#lib/core/models-3d';

type ThreeModule = typeof ThreeNS;

export interface LoadedChibiPuppet {
	readonly root: ThreeNS.Group;
	readonly model: ThreeNS.Object3D;
	readonly mixer: ThreeNS.AnimationMixer;
	readonly clips: readonly ThreeNS.AnimationClip[];
	readonly propMeshes: readonly ThreeNS.Object3D[];
	readonly height: number;
	setPropsVisible: (visible: boolean) => void;
	playClip: (names: readonly string[], options?: { loop?: boolean; fade?: number }) => ThreeNS.AnimationAction | null;
	dispose: () => void;
}

const PROP_NAME =
	/weapon|prop|gun|grenade|bomb|shield|wheelchair|bike|cycle|mount|cockpit|bullet|tank|truck|car_|drill|turret|rocket|firework|magazine|ex\d|trail|rifle|pistol|shotgun|sniper|cannon|launcher|minigun|sword|spear|halberd|umbrella|suitcase|bag|guitar|bass|drum|amp|mike|flag/i;
const BODY_NAME = /body|face|hair|eyemouth|eyebrow|^mouth_|halo|_eye|_mesh$/i;
const MOUTH_REGEX = /^Mouth\d*_(\d+(?:_Flipped|_flip)?)$/i;

const bufferCache = new Map<string, Promise<ArrayBuffer>>();
let sharedGradientMap: ThreeNS.DataTexture | null = null;

/**
 * Tạo bản đồ chuyển sắc Toon 3 nấc mềm giúp mô hình Blue Archive giữ đúng sắc anime tươi sáng.
 */
export function getAnimeGradientMap(THREE: ThreeModule): ThreeNS.DataTexture {
	if (sharedGradientMap) return sharedGradientMap;
	const data = new Uint8Array([
		186, 178, 192, 255, // Bóng nhẹ ánh hồng tím ấm (không xám đục)
		236, 232, 238, 255,
		255, 255, 255, 255
	]);
	const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
	tex.minFilter = THREE.NearestFilter;
	tex.magFilter = THREE.NearestFilter;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	sharedGradientMap = tex;
	return tex;
}

/** Đổi vật liệu của tệp .glb sang kiểu tô anime; `unlit` cho mắt, miệng, vầng sáng để không bị ám bóng. */
export function toAnimeMaterial(THREE: ThreeModule, src: ThreeNS.Material, unlit: boolean, halo: boolean): ThreeNS.Material {
	const std = src as ThreeNS.MeshStandardMaterial;
	if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;
	const shared = {
		map: std.map ?? null,
		color: std.color ? std.color.clone() : new THREE.Color(1, 1, 1),
		side: std.side,
		transparent: std.transparent,
		depthWrite: std.depthWrite
	};
	const converted = unlit
		? new THREE.MeshBasicMaterial({ ...shared, alphaTest: std.alphaTest > 0 ? std.alphaTest : halo ? 0.05 : 0 })
		: new THREE.MeshToonMaterial({ ...shared, gradientMap: getAnimeGradientMap(THREE), alphaTest: std.alphaTest });
	converted.name = src.name;
	src.dispose();
	return converted;
}

/**
 * Tải tệp .glb với cơ chế cache phiên và tự dự phòng jsDelivr -> raw.githubusercontent.com.
 */
export function fetchStudentGlbBuffer(model: StudentModel3D): Promise<ArrayBuffer> {
	const cacheKey = `${model.repo}@${model.commit}/${model.file}`;
	const existing = bufferCache.get(cacheKey);
	if (existing) return existing;

	const urls = getStudentModelUrls(model);
	const promise = (async () => {
		let lastErr: unknown = null;
		for (const url of urls) {
			try {
				const res = await fetch(url);
				if (!res.ok) {
					lastErr = new Error(`HTTP ${res.status} (${url})`);
					continue;
				}
				return await res.arrayBuffer();
			} catch (err) {
				lastErr = err;
			}
		}
		bufferCache.delete(cacheKey);
		throw lastErr ?? new Error(`Không tải được mô hình 3D: ${model.file}`);
	})();

	bufferCache.set(cacheKey, promise);
	return promise;
}

/**
 * Sửa chiều mặt tam giác bị lật ngược so với vector pháp tuyến trên một số trang phục Blue Archive.
 */
function fixInvertedWinding(THREE: ThreeModule, geometry: ThreeNS.BufferGeometry): void {
	const idx = geometry.index;
	const pos = geometry.attributes.position;
	const nrm = geometry.attributes.normal;
	if (!idx || !pos || !nrm) return;

	const a = new THREE.Vector3();
	const b = new THREE.Vector3();
	const c = new THREE.Vector3();
	const n = new THREE.Vector3();
	const tmp = new THREE.Vector3();
	let flipped = 0;

	for (let i = 0; i + 2 < idx.count; i += 3) {
		const i0 = idx.getX(i);
		const i1 = idx.getX(i + 1);
		const i2 = idx.getX(i + 2);
		a.fromBufferAttribute(pos, i0);
		b.fromBufferAttribute(pos, i1);
		c.fromBufferAttribute(pos, i2);
		const face = c.sub(b).cross(a.sub(b));
		n.fromBufferAttribute(nrm, i0)
			.add(tmp.fromBufferAttribute(nrm, i1))
			.add(tmp.fromBufferAttribute(nrm, i2));
		if (face.dot(n) < 0) {
			idx.setX(i + 1, i2);
			idx.setX(i + 2, i1);
			flipped += 1;
		}
	}

	if (flipped > 0) idx.needsUpdate = true;
}

function isUnderHalo(obj: ThreeNS.Object3D, stopAt: ThreeNS.Object3D): boolean {
	for (let cur: ThreeNS.Object3D | null = obj; cur && cur !== stopAt; cur = cur.parent) {
		if (/halo/i.test(cur.name)) return true;
	}
	return false;
}

function isWeaponOrPropMesh(mesh: ThreeNS.Mesh, root: ThreeNS.Object3D): boolean {
	if (MOUTH_REGEX.test(mesh.name) || isUnderHalo(mesh, root)) return false;
	if (PROP_NAME.test(mesh.name) && !/body|face|hair/i.test(mesh.name)) return true;
	const matNames = (Array.isArray(mesh.material) ? mesh.material : [mesh.material])
		.map((m) => m?.name ?? '')
		.join(' ');
	if (BODY_NAME.test(`${mesh.name} ${matNames}`)) return false;
	return PROP_NAME.test(matNames);
}

export function disposeObject3D(object: ThreeNS.Object3D): void {
	const disposedGeos = new Set<ThreeNS.BufferGeometry>();
	const disposedMats = new Set<ThreeNS.Material>();
	const disposedTex = new Set<ThreeNS.Texture>();

	object.traverse((node) => {
		const mesh = node as ThreeNS.Mesh;
		if (!mesh.isMesh) return;
		if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
			disposedGeos.add(mesh.geometry);
			mesh.geometry.dispose();
		}
		const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
		for (const mat of mats) {
			if (!mat || disposedMats.has(mat)) continue;
			disposedMats.add(mat);
			const anyMat = mat as ThreeNS.MeshStandardMaterial;
			if (anyMat.map && anyMat.map !== sharedGradientMap && !disposedTex.has(anyMat.map)) {
				disposedTex.add(anyMat.map);
				anyMat.map.dispose();
			}
			mat.dispose();
		}
	});
}

/**
 * Tải và chuẩn hóa một mô hình Chibi 3D Blue Archive sẵn sàng chạy animation trong Three.js.
 */
export async function loadBlueArchiveChibi(
	modelInfo: StudentModel3D,
	options: {
		readonly targetHeight?: number;
		readonly hideProps?: boolean;
	} = {}
): Promise<LoadedChibiPuppet> {
	const [THREE, { GLTFLoader }] = await Promise.all([
		import('three'),
		import('three/addons/loaders/GLTFLoader.js')
	]);

	const buffer = await fetchStudentGlbBuffer(modelInfo);
	const loader = new GLTFLoader();
	const gltf = await loader.parseAsync(buffer, '');

	const sceneRoot = gltf.scene;
	const propMeshes: ThreeNS.Object3D[] = [];
	const mouthMeshes: ThreeNS.Mesh[] = [];

	sceneRoot.traverse((node) => {
		const mesh = node as ThreeNS.Mesh;
		if (!mesh.isMesh) return;

		mesh.frustumCulled = false;
		if (mesh.geometry) {
			fixInvertedWinding(THREE, mesh.geometry);
		}

		if (MOUTH_REGEX.test(mesh.name)) {
			mouthMeshes.push(mesh);
		}

		const halo = isUnderHalo(mesh, sceneRoot);
		const prop = isWeaponOrPropMesh(mesh, sceneRoot);
		if (prop) {
			propMeshes.push(mesh);
		}

		mesh.castShadow = !halo && !MOUTH_REGEX.test(mesh.name);
		mesh.receiveShadow = false;

		const convertMaterial = (src: ThreeNS.Material) =>
			toAnimeMaterial(THREE, src, halo || /eye|mouth|brow/i.test(`${mesh.name} ${src.name}`), halo);

		if (Array.isArray(mesh.material)) {
			mesh.material = mesh.material.map(convertMaterial);
		} else if (mesh.material) {
			mesh.material = convertMaterial(mesh.material);
		}
	});

	// Giữ chỉ 1 mesh miệng mặc định nếu mô hình chứa nhiều lớp Mouth_xxx chồng lên nhau
	if (mouthMeshes.length > 1) {
		const defaultMouth =
			mouthMeshes.find((m) => /^Mouth\d*_0+$/i.test(m.name)) ??
			mouthMeshes.find((m) => /^Mouth\d*_0?1$/i.test(m.name)) ??
			mouthMeshes[0];
		for (const m of mouthMeshes) {
			m.visible = m === defaultMouth;
		}
	}

	const setPropsVisible = (visible: boolean) => {
		for (const p of propMeshes) {
			p.visible = visible;
		}
	};

	if (options.hideProps) {
		setPropsVisible(false);
	}

	// Chuẩn hóa chiều cao và đặt bàn chân đúng mặt sàn y = 0
	sceneRoot.updateMatrixWorld(true);
	const box = new THREE.Box3();
	sceneRoot.traverse((node) => {
		const mesh = node as ThreeNS.Mesh;
		if (!mesh.isMesh || !mesh.visible || isWeaponOrPropMesh(mesh, sceneRoot)) return;
		box.expandByObject(mesh);
	});
	if (box.isEmpty()) {
		box.setFromObject(sceneRoot);
	}

	const size = box.getSize(new THREE.Vector3());
	const rawHeight = Math.max(0.25, size.y);
	const desiredHeight = options.targetHeight ?? 1.18;
	const scaleFactor = desiredHeight / rawHeight;

	const wrapper = new THREE.Group();
	sceneRoot.scale.setScalar(scaleFactor);
	sceneRoot.position.set(
		-((box.min.x + box.max.x) / 2) * scaleFactor,
		-box.min.y * scaleFactor,
		-((box.min.z + box.max.z) / 2) * scaleFactor
	);
	wrapper.add(sceneRoot);

	const mixer = new THREE.AnimationMixer(sceneRoot);
	const clips = gltf.animations ?? [];
	let currentAction: ThreeNS.AnimationAction | null = null;

	const playClip = (
		preferredNames: readonly string[],
		playOptions?: { loop?: boolean; fade?: number }
	): ThreeNS.AnimationAction | null => {
		let clip: ThreeNS.AnimationClip | undefined;
		for (const want of preferredNames) {
			clip = clips.find((c) => c.name === want);
			if (clip) break;
		}
		if (!clip) {
			for (const want of preferredNames) {
				const lower = want.toLowerCase();
				clip = clips.find((c) => c.name.toLowerCase().includes(lower));
				if (clip) break;
			}
		}
		if (!clip) clip = clips[0];
		if (!clip) return null;

		const nextAction = mixer.clipAction(clip);
		const loop = playOptions?.loop ?? true;
		nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
		nextAction.clampWhenFinished = !loop;

		const fade = playOptions?.fade ?? 0.24;
		if (currentAction && currentAction !== nextAction) {
			nextAction.reset();
			nextAction.play();
			// Vài mô hình giấu đạo cụ ở rất xa, hòa hai động tác thì hình bị kéo giãn ngang màn
			if (gltf.scene.userData.cat_thang) currentAction.stop();
			else currentAction.crossFadeTo(nextAction, fade, false);
		} else if (!currentAction) {
			nextAction.reset();
			nextAction.play();
		} else if (!loop) {
			nextAction.reset();
			nextAction.play();
		}

		currentAction = nextAction;
		return nextAction;
	};

	return {
		root: wrapper,
		model: sceneRoot,
		mixer,
		clips,
		propMeshes,
		height: desiredHeight,
		setPropsVisible,
		playClip,
		dispose: () => {
			mixer.stopAllAction();
			mixer.uncacheRoot(sceneRoot);
			disposeObject3D(wrapper);
		}
	};
}
