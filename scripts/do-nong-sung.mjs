/**
 * Đo đầu nòng súng và nhịp giật của từng mô hình trên bàn cờ, để đạn bay ra đúng miệng súng và đúng lúc súng giật.
 *
 *   node scripts/do-nong-sung.mjs            đo mọi tệp trong static/co có động tác bắn
 *   node scripts/do-nong-sung.mjs 10000 -v   chỉ xem số đo của vài em, không ghi tệp
 *
 * Kết quả: src/lib/client/muzzles.json. Chạy lại sau `npm run pack-pickup -- --co`.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

const DIR = new URL('../static/co/', import.meta.url);
const OUT = new URL('../src/lib/client/muzzles.json', import.meta.url);
const picked = process.argv.slice(2).filter((it) => /^\d+$/.test(it));
const verbose = process.argv.includes('-v');
const STEP = 1 / 60;
const SNAPSHOT = new URL('../src/lib/infrastructure/data/schaledb-snapshot.json', import.meta.url);
/** Ba mô hình không có xương súng rõ ràng thì chỉ tay: vòi phun lửa của Megu, tay máy của Toki, mũi xe bay của Himari. */
const BY_HAND = { 10060: [-0.12, 0.42, 0.34], 90062: [0.08, 0.76, 1.08], 120054: [0, 0.31, 1.13] };
const round = (value, unit = 1000) => Math.round(value * unit) / unit;

await MeshoptDecoder.ready;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function withoutTextures(glb) {
	const jsonLength = glb.readUInt32LE(12);
	const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
	delete json.images;
	delete json.textures;
	delete json.samplers;
	json.materials = (json.materials ?? []).map(({ name }) => ({ name }));
	let text = JSON.stringify(json);
	text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
	const body = Buffer.from(text);
	const rest = glb.subarray(20 + jsonLength);
	const head = Buffer.alloc(20);
	glb.copy(head, 0, 0, 20);
	head.writeUInt32LE(20 + body.length + rest.length, 8);
	head.writeUInt32LE(body.length, 12);
	const all = Buffer.concat([head, body, rest]);
	return all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength);
}

const WEAPON = /weapon|(^|_)gun(?!.?strap)|rifle|pistol|muzzle|^fire_|turret|barrel|cannon/i;
const NOT_BARREL = /strap|string|ribb?on|chain|cos\d|decor|acc|bullet/i;

/** Mỗi khẩu súng là một chùm xương; trả về các đỉnh bám chắc vào nó. */
function gunsOf(root) {
	const guns = new Map();
	const top = (bone) => {
		let found = null;
		for (let a = bone; a && a !== root; a = a.parent) if (WEAPON.test(a.name) && !NOT_BARREL.test(a.name)) found = a;
		return found;
	};
	root.traverse((mesh) => {
		if (!mesh.isSkinnedMesh || mesh.geometry.userData.chi_ex) return;
		const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
		const tops = mesh.skeleton.bones.map((bone) => (NOT_BARREL.test(bone.name) ? null : top(bone)));
		for (let i = 0; i < position.count; i++) {
			let best = 0;
			for (let c = 1; c < 4; c++) if (skinWeight.getComponent(i, c) > skinWeight.getComponent(i, best)) best = c;
			const gun = tops[skinIndex.getComponent(i, best)];
			if (gun) guns.set(gun, [...(guns.get(gun) ?? []), { mesh, i }]);
		}
	});
	return guns;
}

async function measure(id) {
	const gltf = await loader.parseAsync(withoutTextures(await readFile(new URL(`${id}.glb`, DIR))), '');
	const clip = gltf.animations.find((it) => it.name === 'attack');
	if (!clip) return null;
	const root = gltf.scene;
	const mixer = new THREE.AnimationMixer(root);
	mixer.clipAction(clip).play();
	const at = (time) => {
		mixer.setTime(Math.min(time, clip.duration - 1e-4));
		root.updateMatrixWorld(true);
	};
	const where = ({ mesh, i }, v) => {
		mesh.getVertexPosition(i, v);
		return v.applyMatrix4(mesh.matrixWorld);
	};
	at(0);
	const v = new THREE.Vector3();
	const barrels = [];
	for (const [bone, list] of gunsOf(root)) {
		if (list.length < 12) continue;
		const spots = list.map((it) => ({ it, p: where(it, new THREE.Vector3()) }));
		const box = new THREE.Box3().setFromPoints(spots.map((s) => s.p));
		const front = spots.filter((s) => s.p.z > box.max.z - 0.02);
		barrels.push({ bone: bone.name, many: list.length, long: box.max.z - box.min.z, tip: box.max.z, front: front.filter((_, i) => i % Math.ceil(front.length / 12) === 0).map((s) => s.it) });
	}
	if (BY_HAND[id]) return { id, seconds: clip.duration, guns: [{ bone: 'chỉ tay', at: BY_HAND[id], long: 0 }], kicks: [] };
	if (!barrels.length) return { id, seconds: clip.duration, guns: [], kicks: [] };
	barrels.sort((a, b) => b.tip - a.tip);
	const guns = barrels.filter((it, i) => i === 0 || (it.tip > barrels[0].tip - 0.22 && it.long > barrels[0].long * 0.6 && it.many > barrels[0].many * 0.4)).slice(0, 2);

	const paths = guns.map(() => []);
	for (let time = 0; time < clip.duration; time += STEP) {
		at(time);
		for (const [n, { front }] of guns.entries()) {
			const mid = new THREE.Vector3();
			for (const it of front) mid.add(where(it, v));
			paths[n].push(mid.divideScalar(front.length));
		}
	}
	// Súng giật: miệng súng bật lùi hoặc hất lên thật nhanh rồi mới từ từ trở về
	const jolt = paths[0].map((_, i) => (i ? Math.max(...paths.map((path) => Math.max(0, path[i - 1].z - path[i].z) + Math.max(0, path[i].y - path[i - 1].y) * 0.7)) / STEP : 0));
	const peak = Math.max(...jolt);
	const kicks = [];
	for (let i = 1; i < jolt.length; i++) {
		if (jolt[i] < Math.max(0.25, peak * 0.3) || jolt[i] < jolt[i - 1] || jolt[i] < (jolt[i + 1] ?? 0)) continue;
		if (kicks.length && i - kicks.at(-1) < 3) continue;
		let from = i;
		while (from > 0 && jolt[from - 1] > jolt[i] * 0.2 && i - from < 3) from--;
		kicks.push(from);
	}
	return {
		id, seconds: clip.duration, peak,
		guns: guns.map((gun, n) => ({ bone: gun.bone, at: paths[n][Math.min(paths[n].length - 1, kicks[0] ?? 0)].toArray().map((it) => round(it)), long: gun.long })),
		kicks: kicks.map((i) => round(i * STEP))
	};
}

const ids = picked.length ? picked : (await readdir(DIR)).map((name) => name.match(/^(\d+)\.glb$/)?.[1]).filter(Boolean);
const found = {};
for (const id of ids) {
	const it = await measure(id).catch((error) => (console.warn(id, error.message), null));
	if (!it) continue;
	if (verbose) console.log(id, it.seconds.toFixed(2), it.guns.map((gun) => `${gun.bone} ${gun.at} dài ${gun.long.toFixed(2)}`).join(' | '), 'giật', it.peak?.toFixed(1), it.kicks.join(' '));
	found[id] = it;
}
/** Mỗi lần bắn mấy viên là số thật của trò chơi; nhịp giật đo được trùng số viên thì dùng nguyên, không thì chia đều vào quãng đó. */
const ammo = new Map(Object.values(JSON.parse(await readFile(SNAPSHOT, 'utf8')).students).map((it) => [it.Id, it.AmmoCost]));
function shotsOf({ id, seconds, kicks }) {
	const clear = kicks.filter((at, i) => !i || at - kicks[i - 1] > 0.045);
	const many = ammo.get(Number(id)) ?? Math.max(1, clear.length);
	if (clear.length === many) return clear;
	const first = clear[0] ?? 0.05;
	const gap = Math.min(0.13, Math.max(0.045, many > 1 && clear.length > 1 ? (clear.at(-1) - first) / (many - 1) : 0.08), many > 1 ? (seconds - first) / many : 1);
	return Array.from({ length: many }, (_, i) => round(first + i * gap));
}
if (!picked.length && !verbose) {
	const lines = Object.values(found).map((it) => `"${it.id}":${JSON.stringify([round(it.seconds, 100), it.guns.map((gun) => gun.at.map((n) => round(n, 100))), shotsOf(it).map((n) => round(n, 100))])}`);
	await writeFile(OUT, `{\n${lines.join(',\n')}\n}\n`);
	console.log('Đã ghi', lines.length, 'em; không thấy súng:', Object.values(found).filter((it) => !it.guns.length).map((it) => it.id).join(' ') || 'không có');
	console.log('Nhịp giật trùng số viên thật:', Object.values(found).filter((it) => ammo.has(Number(it.id)) && it.kicks.filter((at, i) => !i || at - it.kicks[i - 1] > 0.045).length === ammo.get(Number(it.id))).length);
}
