/**
 * Rút từ mỗi mô hình .glb đầy đủ (2–28 MB) một gói nhỏ cho trang xếp đội: chỉ giữ hoạt ảnh "nhấc lên" và "đứng chờ",
 * bỏ những phần không hiện ra trong hai hoạt ảnh đó, nén ảnh và hình khối.
 *
 *   npm run pack-pickup              đóng gói những em chưa có (chạy sau `npm run sync-data` khi game thêm học sinh)
 *   npm run pack-pickup -- --all     đóng gói lại tất cả
 *   npm run pack-pickup -- 16014     chỉ các mã học sinh này
 *   npm run pack-pickup -- --co      gói cho cờ Kivotos (mọi em trong src/lib/core/chess/students.json), thêm động
 *                                    tác chạy, ngắm, bắn, tung EX, gục và ăn mừng, cùng mô hình phụ của các chiêu EX
 *                                    (quân được gọi ra, máy móc, xe cộ, dạng biến hình); ghi vào static/co/.
 *                                    Special đứng ngoài bàn nên chỉ cần động tác chờ, tung EX và ăn mừng
 *
 * Đặt biến MODELS_DIR tới thư mục đã tải sẵn các tệp .glb gốc thì khỏi tải lại.
 *
 * Kết quả: static/nhac-len/<mã>.glb và danh sách src/lib/core/pickup-models.json.
 * Cách nhận ra bộ phận thay thế và đạo cụ không dùng dựa theo trình xem của kotonbu/ba-motion-swap (giấy phép MIT).
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SNAPSHOT = new URL('../src/lib/infrastructure/data/schaledb-snapshot.json', import.meta.url);
const CHESS = process.argv.includes('--co');
const OUT_DIR = new URL(CHESS ? '../static/co/' : '../static/nhac-len/', import.meta.url);
const ROSTER = new URL('../src/lib/core/chess/students.json', import.meta.url);
const INDEX = new URL('../src/lib/core/pickup-models.json', import.meta.url);

const MOUTH = /^Mouth\d*_\d+/i;
const PROP_NAME =
	/weapon|prop|gun|grenade|bomb|book|cake|gamepad|mouse|bag|food|shield|wheelchair|bike|cycle|mount|cockpit|bullet|brush|health|toggle|diary|flowerpot|balloon|parchment|pike|chain|dron|calculator|instrument|tank|truck|car_|drill|turret|rocket|firework|cheer|paper|letter|leaflet|pad|item|coin|ticket|punch|fist|stamp|candy|dessert|pie|milk|hotdog|corndog|hamburger|macaron|bowl|fish|cat|rabbit|telescope|spanner|shuriken|frypan|hipflask|firecracker|gohei|hagoita|dango|tube|tapwater|haniwa|pillow|parts|platform|map_|banana|seahouse|hive|magazine|amp|bass|mike|ex\d|trail|star/i;
const BODY_NAME = /body|face|hair|eyemouth|eyebrow|^mouth_|halo|_eye|_mesh$/i;

/** Ba em (Chinatsu, Hatsune Miku, Saten Ruiko) không có động tác nhấc lên thì dùng dáng đứng, trang tự đung đưa thêm. */
const chooseClips = (names, prefix, special) => {
	if (prefix) names = [...names.filter((name) => name.startsWith(prefix)), ...names.filter((name) => !/^\d\d_/.test(name))];
	/** Tên thật của động tác, bỏ phần đầu "01_" của em có hai dạng khi so mẫu. */
	const pick = (list, patterns) => {
		for (const pattern of patterns) {
			const found = list.find((name) => pattern.test(name) || (prefix && name.startsWith(prefix) && pattern.test(name.slice(prefix.length))));
			if (found) return found;
		}
		return null;
	};
	const idle = pick(names, [/^Formation_Idle$/i, /Formation_Idle$/i, /^Cafe_Idle$/i, /Idle/i]) ?? names[0];
	const pickup = pick(names, [/^Fo?r?mation[ _]Pickup$/i, /Pickup$/i]) ?? idle;
	if (!CHESS) return { idle, pickup };
	const win = pick(names, [/^(Normal01_)?Victory_Start(01)?$/i, /^Formation_Pickup$/i]) ?? idle;
	// Em không có động tác EX riêng thì dùng động tác ra trận
	if (special) return { idle, pickup, win, ex: pick(names, [/^Exs?$/i, /^Exs?_?01$/i, /^Tactical_Start$/i]) ?? idle };
	// Em có hai dạng (đổi súng, đổi thế) thì đánh bằng dạng đầu
	return {
		idle,
		pickup,
		run: pick(names, [/^Move_Ing(01)?$/i, /^(Normal01_Move|Move01)_Ing$/i, /^Cafe_Walk$/i]) ?? idle,
		aim: pick(names, [/^Normal_Attack_Delay(01)?$/i, /^Normal_Attack01_Delay$/i, /^Normal01_(Attack_)?Delay$/i, /^Normal(01)?_Idle$/i]) ?? idle,
		attack: pick(names, [/^Normal_Attack_Ing(01)?$/i, /^Normal_Attack01_Ing$/i, /^Normal01_Attack_Ing$/i]) ?? idle,
		death: pick(names, [/^(Normal01_)?Vital_Death(01)?$/i, /Vital_Dying/i]) ?? idle,
		win,
		ex: pick(names, [/^Exs$/i, /^Exs_?01$/i]) ?? idle
	};
};
/** Em có nhiều động tác EX: theo thứ tự `ex`, `ex2`, `ex3`… mà `actOf` trong cast.ts và sự kiện `pose` gọi tới. */
const EX_CLIPS = {
	10086: ['Exs01', 'Exs02', 'Exs03', 'Exs04'], 10100: ['Exs04'], 10109: ['Exs_01', 'Exs_02'], 10111: ['Exs01', 'Exs02'], 10122: ['Exs01', 'Exs02'],
	10134: ['Exs01', 'Exs02_01'], 10145: ['Exs01', 'Exs02'], 10149: ['Exs01', 'Exs02'], 16002: ['Exs_02'], 16018: ['Exs', 'Exs2'],
	// Năm em có động tác EX quay ở chỗ khác hẳn trong cảnh phim, đặt lên bàn thì lệch ra ngoài ô
	20002: ['Tactical_Start'], 20014: ['Public'], 20040: ['Tactical_Start'], 20055: ['Tactical_Start'], 20065: ['Public01_04'],
	20030: ['Exs_Spawn'], 20032: ['Exs_Spawn'], 20038: ['Exs_Spawn'], 20043: ['Exs_Idle'], 20052: ['Exs_Spawn'], 20057: ['Public01'], 20058: ['Public01'], 20059: ['Public01'],
	20060: ['Exs03'], 26008: ['Exs_Spawn']
};
const soldier = (kind) => {
	const name = `Soldier_Helmet_${kind}_`;
	return { idle: `${name}Normal_Idle`, rise: `${name}Appear`, run: `${name}Move_Ing`, aim: `${name}Normal_Attack_Delay`, attack: `${name}Normal_Attack_Ing`, death: `${name}Vital_Death` };
};
/** Tên các động tác của một chiếc xe, từ phần đầu tên và những chỗ đặt tên khác lệ. */
const vehicle = (name, more = {}) =>
	Object.fromEntries(Object.entries({ idle: 'Normal_Idle', rise: 'Appearance', run: 'Move_Ing', aim: 'Normal_Attack_Delay', attack: 'Normal_Attack_Ing', ex: 'Public01', death: 'Vital_Destroy', ...more }).flatMap(([key, clip]) => (clip ? [[key, name + clip]] : [])));
const NO_GUN = { run: null, aim: null, attack: null };
/**
 * Mô hình phụ của các chiêu EX, mã trùng với LOOK, GANG và rideLook trong ex.ts. `only` chỉ giữ các bộ phận có tên khớp;
 * `still` là đồ vật không có động tác, ghi hướng trên và hướng trước của nó trong tệp gốc để dựng đứng rồi đặt xuống mặt đất.
 * `shift` và `scale` dời vật về giữa ô và phóng cho vừa bàn cờ.
 */
const EXTRAS = [
	{ id: 90001, name: 'Búp bê Peroro của Hifumi', file: 'bosses/perorozilla_peroro_smallsize03.glb', only: /Peroro_Mini002/, still: { up: [-0.544, 0.078, -0.835], front: [0, 1, 0] } },
	{ id: 90002, name: 'Bệ phóng pháo hoa của Umika', file: 'summons/sm011001.glb', scale: 0.75, clips: { idle: 'SM011001_Normal_Idle', rise: 'SM011001_Appearance', attack: 'SM011001_Public01', death: 'SM011001_Vital_Death' } },
	{ id: 90003, name: 'Băng Mũ Bảo Hiểm: súng săn', file: 'npcs/soldier_helmet_sg.glb', clips: soldier('SG') },
	{ id: 90004, name: 'Băng Mũ Bảo Hiểm: súng trường', file: 'npcs/soldier_helmet_ar.glb', clips: soldier('AR') },
	{ id: 90005, name: 'Băng Mũ Bảo Hiểm: súng ngắm', file: 'npcs/soldier_helmet_sr.glb', clips: soldier('SR') },
	{ id: 90062, name: 'Toki mặc Abi-Eshuh', file: 'Toki.glb', only: /CH0187_(B_Body|Body|Machine|Halo)|Mouth/, scale: 0.86, clips: { idle: 'Normal_Idle02', run: 'Move_Ing02', aim: 'Normal_Attack_Delay02', attack: 'Normal_Attack_Ing02', ex: 'Exs02', death: 'Vital_Death02' } },
	{ id: 90100, name: 'Shiroko*Terror có drone', file: 'Shiroko＊Terror.glb', clips: { idle: 'Normal02_Idle', run: 'Normal02_Move_Ing', aim: 'Normal02_Attack_Delay', attack: 'Normal02_Attack_Ing', ex: 'Exs04', death: 'Normal02_Vital_Death', win: 'Normal01_Victory_Start' } },
	{ id: 90114, name: 'Panchan của Juri', file: 'Juri (Part-Timer).glb', only: /Panchan/, scale: 1.7, clips: { idle: 'Exs_Panchan_Move_Ing' } },
	{ id: 90135, name: 'Máy khuếch đại của Kei', file: 'Kei.glb', only: /_Prop_/, shift: [0, 0, -1.32], scale: 2.2, clips: { idle: 'Exs_Prop_Ing', rise: 'Exs_Prop_Start', death: 'Exs_Prop_End' } },
	{ id: 90148, name: 'Vali của Iroha', file: 'Iroha (Swimsuit).glb', only: /SuitCase/, still: { up: [0, 1, 0], front: [0, 0, 1] } },
	// Xe cộ và chỗ ngồi của các Special: chính em ấy ngồi trên đó ra trận
	{ id: 120005, name: 'Xe tăng Crusader của Hifumi', file: 'Hifumi (Swimsuit).glb', scale: 0.56, clips: vehicle('Tank_') },
	{ id: 120009, name: 'Xe tăng của Cherino', file: 'Cherino (Hot Spring).glb', scale: 0.43, clips: vehicle('Tank_', { idle: 'Idle' }) },
	{ id: 120010, name: 'Bàn trà của Nodoka', file: 'Nodoka (Hot Spring).glb', scale: 0.9, clips: vehicle('SM016501_', { ...NO_GUN, idle: 'Idle', rise: 'Appear', ex: 'Public', death: 'Vital_Death' }) },
	{ id: 120012, name: 'Xe cứu thương của Sena', file: 'Sena.glb', scale: 0.66, clips: vehicle('SM008101_', { ex: null }) },
	{ id: 120016, name: 'Toramaru của Iroha', file: 'Iroha.glb', scale: 0.48, clips: vehicle('Tank_') },
	{ id: 120034, name: 'Xe cơm hộp của Akari', file: 'Akari (New Year).glb', scale: 0.64, clips: vehicle('SM019601_', { ...NO_GUN, death: null }) },
	{ id: 120047, name: 'Kikyou nằm nghỉ', file: 'Kikyou (Swimsuit).glb', scale: 1, clips: vehicle('', { ...NO_GUN, rise: 'Appear', ex: null, death: 'Vital_Death' }) },
	{ id: 120051, name: 'Reisa phép thuật', file: 'summons/sm032601.glb', scale: 1.05, clips: vehicle('SM032601_', { ...NO_GUN, rise: 'Appear', death: 'Vital_Death' }) },
	{ id: 120054, name: 'Xe bay của Himari', file: 'Himari (Battle).glb', scale: 0.8, clips: vehicle('SM033201_', { ex: 'Public' }) },
	{ id: 123004, name: 'Pháo tự động của Utaha', file: 'summons/utaha_original_turret.glb', scale: 1.15, clips: vehicle('Utaha_Original_Turret_', { run: null, rise: 'Appear', ex: null, death: 'Vital_Death' }) },
	{ id: 126007, name: 'Trực thăng của Ayane', file: 'Ayane (Swimsuit).glb', shift: [0, 0.4, 0], scale: 0.38, clips: vehicle('') },
	{ id: 126017, name: 'Xe tăng của Rana', file: 'Rana.glb', scale: 0.56, clips: vehicle('SM032201_', { ex: 'Ex01' }) },
	{ id: 120029, name: 'Ô và ghế dài của Mimori', file: 'Mimori (Swimsuit).glb', only: /CH0183_Prop/, scale: 0.72, clips: { rise: 'Exs_prop' } },
	{ id: 126012, name: 'Ghế cứu hộ của Kirino', file: 'Kirino (Swimsuit).glb', scale: 0.72, clips: { idle: 'Normal_Ilde', rise: 'Appear', death: 'Vital_Death' } },
	// Ibuki dạo chơi quanh sân đấu bãi biển, xem arena-ibuki.ts
	{
		id: 320060, name: 'Ibuki trên bãi biển', file: 'Ibuki (Swimsuit).glb',
		clips: { idle: 'Cafe_Idle', walk: 'Cafe_Walk', joy: 'Cafe_Reaction', dig: 'Cafe_my_event094_sandbath_01', shell: 'Exs02', picnic: 'Exs03', sit: 'Victory_End_Interaction', wave: 'Formation_Idle', fan: 'Tactical_Start' }
	}
];

/**
 * Quái và boss, mã trùng với mobs.ts và bosses.ts. Động tác ghi `[tên, từ giây, đến giây]` thì chỉ lấy khúc đó: động tác trong
 * trò chơi gốc dài cả chục giây, lên bàn cờ chỉ cần khúc ra đòn.
 */
const mob = (name, more = {}) => {
	const all = { idle: 'Normal_Idle', rise: 'Appear', run: 'Move_Ing', aim: 'Normal_Attack_Delay', attack: 'Normal_Attack_Ing', death: 'Vital_Death', ...more };
	return Object.fromEntries(Object.entries(all).flatMap(([key, clip]) => (!clip ? [] : [[key, Array.isArray(clip) ? [name + clip[0], ...clip.slice(1)] : name + clip]])));
};
const SWEEPER = mob('Sweeper_Decagram_Taser_', { rise: null });
const RIFLE = mob('TechSoldier_Decagram_AR_Original_', { aim: 'Normal01_Attack_Delay', attack: 'Normal01_Attack_Ing' });
const RAILGUN = mob('HeavyTank_Decagram_Railgun_', { ex: ['Exs', 0.4, 4.4] });
const FOES = [
	// Robot hoang
	{ id: 700001, name: 'Sweeper cải tiến', file: 'npcs/sweeper_decagram_taser_yellow.glb', scale: 1.5, clips: SWEEPER },
	{ id: 700002, name: 'Sweeper', file: 'npcs/sweeper_decagram_taser_white.glb', scale: 1.5, clips: SWEEPER },
	{ id: 700231, name: 'Sweeper neon xanh', file: 'npcs/sweeper_neon_taser_blue.glb', scale: 1.5, clips: SWEEPER },
	{ id: 700232, name: 'Sweeper neon đỏ', file: 'npcs/sweeper_neon_taser_red.glb', scale: 1.5, clips: SWEEPER },
	{ id: 700233, name: 'Sweeper neon vàng', file: 'npcs/sweeper_neon_taser_yellow.glb', scale: 1.5, clips: SWEEPER },
	{ id: 700237, name: 'Cá sấu máy', file: 'bosses/meca_crocodile.glb', scale: 0.46, clips: mob('Meca_Crocodile_', { attack: ['Normal_Attack_Ing', 0.4, 2.8], ex: ['Ex02', 0, 5] }) },
	// PMC của Kaiser
	{ id: 700003, name: 'Drone súng máy', file: 'npcs/drone_kaiserpmc_vulcan.glb', scale: 1.15, clips: mob('Drone_Decagram_Vulcan_') },
	{ id: 700004, name: 'Drone tên lửa', file: 'npcs/drone_kaiserpmc_missile.glb', scale: 1.15, clips: mob('Drone_Decagram_Missile_') },
	{ id: 700005, name: 'Automata súng trường', file: 'npcs/droid_kaiserpmc_ar.glb', scale: 1.12, clips: RIFLE },
	{ id: 700006, name: 'Automata cầm khiên', file: 'npcs/droid_kaiserpmc_shield.glb', scale: 0.86, clips: mob('Droid_Yoheki_Shield_') },
	{ id: 700007, name: 'Automata phóng lựu', file: 'npcs/droid_kaiserpmc_rl.glb', scale: 1.12, clips: mob('Droid_Yoheki_RL_') },
	{ id: 700011, name: 'Xe tăng hạng nặng', file: 'npcs/heavytank_kaiserpmc_cannon.glb', scale: 0.62, clips: mob('HeavyTank_Decagram_Cannon_', { ex: ['Exs', 0, 3.4] }) },
	{ id: 700012, name: 'Power Loader', file: 'npcs/enemytss_powerloader_pmc.glb', scale: 0.72, clips: mob('EnemyTSS_PowerLoader_PMC_', { ex: ['Exs3', 0, 3.6] }) },
	{ id: 700013, name: 'Goliath', file: 'npcs/goliath_decagram_vulcan.glb', scale: 0.62, clips: mob('Goliath_Decagram_Vulcan_', { attack: ['Normal_Attack_Ing', 0, 1.2], ex: ['Normal_Attack_Ing', 1.2, 4.2] }) },
	{ id: 700021, name: 'Crusader của PMC', file: 'npcs/enemytss_crusader_pmc.glb', scale: 0.66, clips: mob('EnemyTSS_Crusader_PMC_', { rise: 'Appearance_Level', aim: 'Normal_attack_Dealy', attack: 'Normal_attack_Ing', ex: 'Exs01', death: 'Destory' }) },
	{ id: 700022, name: 'Kether', file: 'npcs/kether_decagram_cannon.glb', scale: 0.36, clips: mob('Kether_Decagram_Cannon_', { rise: ['Appear', 3.4, 7.2], ex: ['Exs1', 0.4, 5.4] }) },
	// Robot thử nghiệm của Decagrammaton
	{ id: 700101, name: 'Automata thử nghiệm: súng trường', file: 'npcs/droid_decagram_ar.glb', scale: 1.12, clips: RIFLE },
	{ id: 700102, name: 'Automata thử nghiệm: phóng lựu', file: 'npcs/droid_decagram_rl.glb', scale: 1.12, clips: mob('Droid_Yoheki_RL_') },
	{ id: 700103, name: 'Automata thử nghiệm: khiên', file: 'npcs/droid_decagram_shield.glb', scale: 0.86, clips: mob('Droid_Yoheki_Shield_') },
	{ id: 700104, name: 'Drone thử nghiệm: súng máy', file: 'npcs/drone_decagram_vulcan.glb', scale: 1.15, clips: mob('Drone_Decagram_Vulcan_') },
	{ id: 700105, name: 'Drone thử nghiệm: tên lửa', file: 'npcs/drone_decagram_missile.glb', scale: 1.15, clips: mob('Drone_Decagram_Missile_') },
	{ id: 700107, name: 'Xe tăng thử nghiệm: pháo điện từ', file: 'npcs/heavytank_decagram_railgun.glb', scale: 0.62, clips: RAILGUN },
	{ id: 700109, name: 'Kether Type.V', file: 'bosses/kether_decagram_vulcan.glb', scale: 0.36, clips: mob('Kether_Decagram_Vulcan_', { rise: ['Appear', 3.4, 7.2], ex: ['Exs1', 0.4, 5.4] }) },
	// Hội Mũ Bảo Hiểm
	{ id: 700111, name: 'Mũ Bảo Hiểm: súng trường', file: 'npcs/soldier_helmet_ar.glb', clips: soldier('AR') },
	{ id: 700112, name: 'Mũ Bảo Hiểm: súng săn', file: 'npcs/soldier_helmet_sg.glb', clips: soldier('SG') },
	{ id: 700113, name: 'Mũ Bảo Hiểm: súng ngắm', file: 'npcs/soldier_helmet_sr.glb', clips: soldier('SR') },
	{ id: 700114, name: 'Automata Mũ Bảo Hiểm', file: 'npcs/droid_helmet_ar.glb', scale: 1.05, clips: mob('Droid_Helmet_AR_') },
	{ id: 700117, name: 'Đội trưởng xung kích Mũ Bảo Hiểm', file: 'npcs/droid_helmetboss_smg.glb', scale: 0.82, clips: mob('Droid_HelmetBoss_SMG_', { ex: 'Exs01' }) },
	{ id: 700118, name: 'Xe tăng nhẹ Mũ Bảo Hiểm', file: 'npcs/lighttank_helmet_vulcan.glb', scale: 0.8, clips: mob('LightTank_Helmet_Vulcan_', { ex: 'Exs', death: 'Vital_Destroy' }) },
	{ id: 700119, name: 'Xe tăng hạng nặng Mũ Bảo Hiểm', file: 'npcs/heavytank01_helmet_cannon.glb', scale: 0.66, clips: mob('HeavyTank01_Helmet_Cannon_', { ex: ['Exs', 0, 4.6], death: 'Vital_Destroy' }) },
	// Chợ Đen
	{ id: 700121, name: 'Automata Chợ Đen: súng trường', file: 'npcs/droid_blackmarket_ar.glb', scale: 1.12, clips: RIFLE },
	{ id: 700122, name: 'Automata Chợ Đen: phóng lựu', file: 'npcs/droid_blackmarket_rl.glb', scale: 1.12, clips: mob('Droid_Yoheki_RL_') },
	{ id: 700123, name: 'Automata Chợ Đen: khiên', file: 'npcs/droid_blackmarket_shield.glb', scale: 0.86, clips: mob('Droid_Yoheki_Shield_') },
	{ id: 700124, name: 'Drone Chợ Đen: súng máy', file: 'npcs/drone_blackmarket_vulcan.glb', scale: 1.15, clips: mob('Drone_Decagram_Vulcan_') },
	{ id: 700125, name: 'Drone Chợ Đen: tên lửa', file: 'npcs/drone_blackmarket_missile.glb', scale: 1.15, clips: mob('Drone_Decagram_Missile_') },
	{ id: 700127, name: 'Xe tăng Chợ Đen: pháo điện từ', file: 'npcs/heavytank_blackmarket_railgun.glb', scale: 0.62, clips: RAILGUN },
	{ id: 700129, name: 'Trực thăng Apache Chợ Đen', file: 'npcs/enemytss_aparche_blackmarket.glb', scale: 0.68, shift: [0, 0.9, 0], clips: mob('Heli_Apache_01_', { rise: 'Appearance_Level', aim: 'Normal_Attack_Dealay', ex: 'Exs', death: 'Exit' }) },
	// Sukeban và băng mô tô
	{ id: 700131, name: 'Sukeban: tiểu liên', file: 'npcs/schoolgirl01_sukeban_smg.glb', clips: mob('SchoolGirl01_Sukeban_SMG_', { rise: null }) },
	{ id: 700132, name: 'Sukeban: súng ngắm', file: 'npcs/schoolgirl02_sukeban_sr.glb', clips: mob('SchoolGirl02_Sukeban_SR_', { rise: null, ex: 'Exs' }) },
	{ id: 700133, name: 'Sukeban: súng máy', file: 'npcs/schoolgirl03_sukeban_hmg.glb', clips: mob('SchoolGirl03_Sukeban_HMG_', { rise: null }) },
	{ id: 700134, name: 'Băng mô tô: súng săn', file: 'npcs/ladies_biker_sg.glb', clips: mob('Ladies_Biker_SG_', { rise: null }) },
	{ id: 700137, name: 'Trùm băng mô tô', file: 'npcs/ladiesboss_biker_ar.glb', scale: 1.15, clips: mob('LadiesBoss_Biker_AR_', { rise: null, ex: ['Ex02', 0, 4.4] }) },
	// AMAS của Millennium
	{ id: 700141, name: 'AMAS: súng trường', file: 'npcs/amas_millenium_ar.glb', scale: 1.1, clips: mob('Amas_Millenium_AR_') },
	{ id: 700142, name: 'AMAS: tiểu liên', file: 'npcs/amas_millenium_smg.glb', scale: 1.05, clips: mob('Amas_Millenium_SMG_') },
	{ id: 700143, name: 'AMAS: súng máy', file: 'npcs/amas_millenium_vulcan.glb', scale: 1.1, clips: mob('Amas_Millenium_Vulcan_') },
	{ id: 700147, name: 'Avant-Garde-kun', file: 'npcs/avantgardekun_millenium_ar.glb', scale: 0.6, clips: mob('Avantgardekun_Millenium_AR_', { ex: ['Public01', 0, 4] }) },
	{ id: 700149, name: 'Track Crusher', file: 'npcs/balltank_millenium_vulcan.glb', scale: 0.62, clips: mob('Balltank_Millenium_Vulcan_', { ex: ['Ex02', 0, 5] }) },
	// Trường cảnh sát Valkyrie
	{ id: 700151, name: 'Valkyrie: súng trường', file: 'npcs/police_valkyrie_ar.glb', clips: mob('Police_Valkyrie_AR_', { ex: ['Exs', 0, 3] }) },
	{ id: 700152, name: 'Valkyrie: khiên và súng săn', file: 'npcs/police_valkyrie_sg.glb', clips: mob('Police_Valkyrie_SG_') },
	{ id: 700153, name: 'Valkyrie: súng ngắm', file: 'npcs/police_valkyrie_sr.glb', clips: mob('Police_Valkyrie_SR_', { ex: 'Exs' }) },
	{ id: 700157, name: 'Xe bọc thép Valkyrie', file: 'npcs/armoredcar_valkyrie_mg.glb', scale: 0.68, clips: mob('ArmoredCar_Valkyrie_MG_', { ex: 'EX02' }) },
	// Justina
	{ id: 700161, name: 'Justina: súng trường', file: 'npcs/terror_nun_yustina_ar.glb', clips: mob('Terror_Nun_Yustina_AR_') },
	{ id: 700162, name: 'Justina: tiểu liên', file: 'npcs/terror_nun_yustina_smg.glb', clips: mob('Terror_Nun_Yustina_SMG_') },
	{ id: 700163, name: 'Justina: súng ngắm', file: 'npcs/terror_nun_yustina_sr.glb', clips: mob('Terror_Nun_Yustina_SR_') },
	{ id: 700167, name: 'Barbara', file: 'bosses/terror_barbara_yustina_mg.glb', scale: 1, clips: mob('Terror_Barbara_Yustina_MG_', { ex: 'Ex01' }) },
	{ id: 700169, name: 'Ambrosius', file: 'bosses/terror_ambrosius_communio_staff.glb', scale: 0.62, clips: mob('Terror_Ambrosius_Communio_Staff_', { rise: ['Appear', 2.4, 6.3], ex: ['Exs1', 0.4, 5.2] }) },
	// Công viên Slumpia
	{ id: 700171, name: 'Robot thỏ', file: 'bosses/usagibot_slumpia_ar.glb', scale: 0.95, clips: mob('Usagibot_Slumpia_AR_', { ex: 'Exs' }) },
	{ id: 700172, name: 'Nero ban ngày', file: 'npcs/boxcat_01_lightarmor.glb', scale: 0.44, clips: { idle: 'BoxCat_Normal_Idle', rise: ['BoxCat_Appear', 1.6, 3.9], death: 'Boxcat_Vital_Death2' } },
	{ id: 700173, name: 'Nero', file: 'npcs/boxcat_01_machine.glb', scale: 0.44, clips: { idle: 'BoxCat_Normal_Idle', rise: ['BoxCat_Appear', 1.6, 3.9], death: 'Boxcat_Vital_Death2' } },
	{ id: 700177, name: 'Robot gấu', file: 'bosses/kumabotpapa_slumpia_sg.glb', scale: 1.35, clips: mob('KumabotPapa_Slumpia_SG_', { ex: 'Exs' }) },
	// Yêu quái Hyakkiyako
	{ id: 700181, name: 'Yêu quái Daruma', file: 'bosses/haunted_daruma_doll.glb', scale: 1.7, clips: mob('Haunted_Daruma_Doll_', { ex: ['Exs', 0, 3.4] }) },
	{ id: 700182, name: 'Yêu quái đèn lồng', file: 'bosses/haunted_lantern.glb', scale: 1.3, clips: mob('Haunted_Lantern_', { ex: 'Exs' }) },
	{ id: 700183, name: 'Yêu quái ô giấy', file: 'bosses/haunted_umbrella.glb', scale: 1.05, clips: mob('Haunted_Umbrella_', { ex: ['Exs', 0, 3.4] }) },
	{ id: 700189, name: 'Katashiro Vô Diện', file: 'npcs/ghosttales_katashiro.glb', scale: 0.38, shift: [0, 1.6, 0], clips: mob('GhostTales_KataShiro_', { rise: ['Appear', 8.7, 12.7], run: null, ex: ['Ex01', 1, 6] }) },
	// Mimi Ichiza
	{ id: 700191, name: 'Mimi Ichiza: súng săn', file: 'npcs/yukata_streetghostes_sg.glb', clips: mob('Yukata_StreetGhostes_SG_', { rise: null, ex: 'Exs' }) },
	{ id: 700192, name: 'Mimi Ichiza: súng máy', file: 'npcs/yukata_streetghostes_mg.glb', clips: mob('Yukata_StreetGhostes_MG_', { rise: null }) },
	{ id: 700193, name: 'Mimi Ichiza: phóng pháo hoa', file: 'npcs/yukata_streetghostes_rl.glb', clips: mob('Yukata_StreetGhostes_RL_', { rise: null }) },
	{ id: 700197, name: 'Mimi Ichiza đeo mặt nạ Hannya', file: 'npcs/yukatahanya_streetghostes_sr.glb', scale: 1, clips: mob('YukataHanya_StreetGhostes_SR_', { rise: null, attack: ['Normal_Attack_Ing', 0, 2.2], ex: 'Exs1' }) },
	// Cận vệ Red Winter
	{ id: 700201, name: 'Cận vệ Red Winter: súng trường', file: 'npcs/royalguard_redwinter_ar.glb', clips: mob('RoyalGuard_RedWinter_AR_', { rise: null }) },
	{ id: 700202, name: 'Cận vệ Red Winter: phóng lựu', file: 'npcs/royalguard_redwinter_gl.glb', clips: mob('RoyalGuard_RedWinter_GL_', { rise: null, ex: ['Exs', 0, 3.6] }) },
	{ id: 700203, name: 'Cận vệ Red Winter: tiểu liên', file: 'npcs/royalguard_redwinter_smg.glb', clips: mob('RoyalGuard_RedWinter_SMG_', { rise: null }) },
	{ id: 700207, name: 'Đội trưởng cận vệ Red Winter', file: 'npcs/royalguard_redwintersergeant_ar.glb', scale: 1.2, clips: mob('RoyalGuard_RedWinterSergeant_AR_', { rise: null, ex: 'Exs1' }) },
	// Kaitenger
	{ id: 700211, name: 'Kaitenger Đỏ', file: 'bosses/kaitenranger_red_ar.glb', clips: mob('Kaitenranger_Red_AR_', { rise: null }) },
	{ id: 700212, name: 'Kaitenger Hồng', file: 'bosses/kaitenranger_pink_rl.glb', clips: mob('Kaitenranger_Pink_RL_', { rise: null }) },
	{ id: 700213, name: 'Kaitenger Vàng', file: 'bosses/kaitenranger_yellow_sr.glb', clips: mob('Kaitenranger_Yellow_SR_', { ex: 'Exs' }) },
	{ id: 700214, name: 'Kaitenger Xanh Lá', file: 'bosses/kaitenranger_green_hmg.glb', clips: mob('Kaitenranger_Green_HMG_', { rise: null }) },
	{ id: 700215, name: 'Kaitenger Đen', file: 'bosses/kaitenranger_black_hg.glb', clips: mob('Kaitenranger_Black_HG_', { rise: null }) },
	{ id: 700219, name: 'KAITEN FX Mk.1', file: 'bosses/kaitenfx01_kaitenranger_ar.glb', scale: 0.62, clips: mob('KaitenFX01_Kaitenranger_AR_', { ex: ['Exs02', 0, 5] }) },
	// Kẻ bảo vệ vô danh
	{ id: 700221, name: 'Kẻ bảo vệ vô danh Type.F', file: 'bosses/unnamedguardian_front.glb', scale: 1.3, clips: mob('UnNamedGuardian_Front_') },
	{ id: 700222, name: 'Kẻ bảo vệ vô danh Type.M', file: 'bosses/unnamedguardian_middle.glb', scale: 0.7, clips: mob('UnNamedGuardian_Middle_', { ex: 'Ex01' }) },
	{ id: 700227, name: 'Kẻ bảo vệ vô danh Type.B', file: 'bosses/unnamedguardian_back.glb', scale: 0.48, clips: mob('UnNamedGuardian_Back_', { ex: ['Exs02', 0, 4.4] }) },

	// Quân do boss gọi ra
	{ id: 700031, name: 'Peroro cỡ vừa', file: 'npcs/perorozilla_peroro_middlesize.glb', scale: 0.4, clips: mob('Perorozilla_Peroro_MiddleSize_', { run: null, death: 'Vital_Death' }) },
	{ id: 700032, name: 'Tháp dựng tạm của Hod', file: 'bosses/hod_temporarytower.glb', scale: 0.38, clips: mob('HOD_TemporaryTower_', { run: null, ex: 'Exs' }) },
	{ id: 700033, name: 'Ca đoàn của Gregorius', file: 'bosses/en0005_choir.glb', scale: 1, clips: mob('EN0005_choir_', { rise: null, run: null }) },

	{ id: 700034, name: 'Hóa thân của Kurokage', file: 'bosses/en0006_soldier.glb', scale: 0.8, clips: mob('EN0006_Soldier_', { rise: null }) },

	{ id: 701001, name: 'Perorodzilla', file: 'bosses/perorozilla_original.glb', scale: 0.125, clips: mob('Perorozilla_Original_', { rise: null, run: null, attack: 'Normal_Attack_Ing', ex: ['Exs01', 0.6, 7.4], ex2: 'Exs04', ex3: ['Exs02', 1, 4.6], ex4: 'Exs05', groggy: ['Groggy', 0.6, 9.6] }) },
	{ id: 701002, name: 'KAITEN FX Mk.0', file: 'bosses/kaitenfx_mk0.glb', scale: 0.66, clips: mob('KaitenFX_MK0_', { rise: null, run: null, ex: 'Exs_01', ex2: 'Exs_02', ex3: 'Exs_03', ex4: ['Exs_04', 0.3, 9.4], groggy: 'Vital_Groggy' }) },
	{ id: 701003, name: 'Goz', file: 'bosses/goz_original.glb', scale: 0.78, clips: mob('Goz_Original_', { rise: null, run: null, ex: 'Exs_01', ex2: ['Exs_03', 0.4, 5.6], ex3: ['Exs_04', 0.4, 5.4], ex4: ['Exs_02', 0, 6.6], groggy: 'Vital_Groggy' }) },
	{ id: 701011, name: 'Chesed', file: 'bosses/chesed_original.glb', scale: 0.46, clips: mob('Chesed_Original_', { idle: 'Exs03', rise: null, run: null, aim: null, attack: null, ex: 'Exs01', ex2: 'Exs02', ex4: 'Exs03', groggy: ['Groggy', 0.3, 9] }) },
	{ id: 701012, name: 'Hod', file: 'bosses/hod_original.glb', scale: 0.082, shift: [0, 26, 0], clips: mob('HOD_Original_', { idle: 'Idle', rise: null, run: null, ex: ['Exs1', 0, 7.5], ex2: ['Exs2', 0.4, 8.6], ex3: 'Exs3', ex4: 'Exs5', groggy: ['Vital_Groggy', 0, 10] }) },
	{ id: 701013, name: 'Hieronymus', file: 'bosses/hieronymus_original.glb', scale: 0.36, clips: mob('Hieronymus_Original_', { idle: 'Idle', rise: null, run: null, ex: ['Exs01', 2, 9.6], ex2: ['Exs02', 1, 8.6], ex3: ['Exs03', 1, 8.6], ex4: 'Exs04', groggy: 'Groggy' }) },
	{ id: 701021, name: 'Binah', file: 'bosses/binah_original.glb', scale: 0.135, shift: [0, 9, 0], clips: mob('Binah_Original_', { idle: 'Idle', rise: null, run: null, aim: null, attack: 'Normal_Attack', ex: ['Exs_01', 0.4, 11], ex2: 'Exs_02', ex4: ['Intro_V2', 3.6, 9.2], groggy: 'Vital_Groggy' }) },
	{ id: 701022, name: 'Gregorius', file: 'bosses/en0005_original.glb', scale: 0.56, clips: mob('EN0005_Original_', { rise: null, run: null, ex: ['Exs01', 0.6, 9.4], ex2: ['Exs02', 1, 9], ex3: ['Exs03', 5, 10.6], ex4: ['Exs04', 5, 16], groggy: ['Groggy', 0.4, 10] }) },
	{ id: 701023, name: 'Geburah', file: 'bosses/en0010_original.glb', scale: 0.36, clips: mob('EN0010_Original_', { rise: null, run: null, ex: 'Exs1', ex2: ['Exs2', 0.4, 8.4], ex3: ['Exs3', 0.2, 8.2], ex4: 'Exs4', groggy: 'Vital_Groggy' }) },
	{ id: 701031, name: 'Shiro', file: 'bosses/shiro_original.glb', scale: 0.51, clips: mob('Shiro_Original_', { rise: null, run: null, ex: ['Exs1', 0, 5.4], ex2: 'Exs2', ex4: ['Exs1', 1.6, 7.3], groggy: ['Groggy', 0.3, 9.6] }) },
	{ id: 701032, name: 'Kuro', file: 'bosses/kuro_original.glb', scale: 0.58, clips: mob('Kuro_Original_', { rise: null, run: null, aim: null, ex: 'Exs1', ex2: ['Exs2', 0.2, 5.4], ex4: 'Exs2', groggy: ['Groggy', 0.3, 9.6] }) },
	{ id: 701033, name: 'Kurokage', file: 'bosses/en0006_original.glb', scale: 0.45, clips: mob('EN0006_Original_', { idle: 'Normal_Idle_02', rise: null, run: null, aim: null, attack: ['Normal_Attack_02', 0.6, 4.2], death: 'Vital_Groggy_Death_01_nochain', ex: ['Exs1_02', 0.4, 5.6], ex2: ['Exs2_02', 0.4, 5.6], ex3: ['Exs3_02', 0.6, 6], ex4: ['Exs5_02', 0.6, 9], groggy: ['Vital_Groggy_02', 0.2, 10] }) }
];

/* ---------- Đọc bằng three.js (không cần ảnh) để biết bộ phận nào thật sự hiện ra ---------- */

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

function bonesUsedBy(mesh) {
	const { skinIndex, skinWeight } = mesh.geometry.attributes;
	const set = new Set();
	if (!mesh.isSkinnedMesh || !skinIndex || !skinWeight) return set;
	for (let i = 0; i < skinIndex.count; i++) {
		for (let c = 0; c < 4; c++) if (skinWeight.getComponent(i, c) > 0.01) set.add(mesh.skeleton.bones[skinIndex.getComponent(i, c)]);
	}
	return set;
}
const partOf = (o) => (o.isMesh && o.parent?.type === 'Group' && o.parent.name && !o.parent.isBone ? o.parent : o);
const stemOf = (o) => partOf(o).name.replace(/_\d+$/, '').replace(/\d+(?=(?:_Mesh|_Outline)?$)/i, '');
const partNumber = (o) => Number(partOf(o).name.replace(/_\d+$/, '').match(/(\d+)(?:_Mesh|_Outline)?$/i)?.[1] ?? 0);
const isSwitch = (o) => Object.keys(o.userData ?? {}).some((key) => /^switch\d+$/.test(key));

function isProp(mesh) {
	if (MOUTH.test(mesh.name) || /halo/i.test(mesh.name)) return false;
	if (PROP_NAME.test(mesh.name) && !/body|face|hair/i.test(mesh.name)) return true;
	if (BODY_NAME.test(`${mesh.name} ${mesh.material?.name ?? ''}`)) return false;
	return !(/_mesh$/i.test(mesh.name) && [...bonesUsedBy(mesh)].some((bone) => /head$/i.test(bone.name)));
}

/** Tỉ lệ đỉnh của nhóm này nằm sát (3 mm) đỉnh của nhóm kia ở tư thế gốc. */
function overlapShare(group, others) {
	const CELL = 0.003;
	const cells = new Set();
	const v = new THREE.Vector3();
	for (const mesh of others) {
		const pos = mesh.geometry.attributes.position;
		for (let i = 0; i < pos.count; i++) {
			v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).divideScalar(CELL).round();
			cells.add(`${v.x},${v.y},${v.z}`);
		}
	}
	let total = 0;
	let near = 0;
	for (const mesh of group) {
		const pos = mesh.geometry.attributes.position;
		for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 300))) {
			v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).divideScalar(CELL).round();
			total++;
			search: for (let x = -1; x <= 1; x++)
				for (let y = -1; y <= 1; y++)
					for (let z = -1; z <= 1; z++)
						if (cells.has(`${v.x + x},${v.y + y},${v.z + z}`)) {
							near++;
							break search;
						}
		}
	}
	return total ? near / total : 0;
}

/** Bản sao thay thế (thân thứ hai, mặt thứ hai…) mà trò chơi chỉ hiện một trong hai. */
function findAlternates(root, meshes) {
	const hidden = new Set();
	const bonesOf = (list) => new Set(list.flatMap((mesh) => [...bonesUsedBy(mesh)]));
	root.traverse((node) => {
		if (!isSwitch(node)) return;
		const group = [];
		node.traverse((o) => o.isMesh && !MOUTH.test(o.name) && group.push(o));
		if (!group.length) return;
		const others = meshes.filter((mesh) => !group.includes(mesh) && !MOUTH.test(mesh.name));
		const theirs = bonesOf(others);
		if ([...bonesOf(group)].some((bone) => !theirs.has(bone))) return;
		const twins = others.filter((mesh) => stemOf(mesh) === stemOf(node));
		if (!twins.length || partNumber(node) <= Math.min(...twins.map(partNumber))) return;
		if (overlapShare(group, twins) >= 0.8) for (const mesh of group) hidden.add(mesh);
	});

	const bodies = new Map();
	for (const mesh of meshes) {
		if (hidden.has(mesh) || MOUTH.test(mesh.name)) continue;
		bodies.set(partOf(mesh), [...(bodies.get(partOf(mesh)) ?? []), mesh]);
	}
	const size = (list) => list.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0);
	let full = [...bodies].filter(([, list]) => {
		const names = list.map((mesh) => mesh.material?.name ?? '');
		return names.some((name) => /_Face\d*$/i.test(name)) && names.some((name) => /_(Hair|Body)\d*$/i.test(name));
	});
	const biggest = Math.max(0, ...full.map(([, list]) => size(list)));
	full = full.filter(([, list]) => {
		const names = [...bonesOf(list)].map((bone) => bone.name);
		return size(list) >= biggest * 0.3 && names.some((n) => /head/i.test(n)) && names.some((n) => /foot/i.test(n));
	});
	if (full.length > 1) {
		const keep = full.find(([part]) => /_Body$/i.test(stemOf(part)) && !/cut-?in/i.test(part.name)) ?? full[0];
		for (const [part, list] of full) if (part !== keep[0]) for (const mesh of list) hidden.add(mesh);
	}
	return hidden;
}

/** Arisu (Battle) có cả thân thường lẫn thân mang giáp; ở màn đội hình trò chơi chỉ vẽ thân mang giáp. */
function findPlainBodies(root, meshes, height) {
	const parts = [];
	root.traverse((node) => {
		if (!isSwitch(node)) return;
		const own = [];
		node.traverse((o) => o.isSkinnedMesh && meshes.includes(o) && !MOUTH.test(o.name) && own.push(o));
		if (own.length) parts.push(own);
	});
	const spanOf = (list) => {
		const box = new THREE.Box3();
		for (const mesh of list) box.union(new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(mesh.matrixWorld));
		return box.max.y - box.min.y;
	};
	const hidden = new Set();
	for (const plain of parts) {
		const mine = new Set(plain.flatMap((mesh) => [...bonesUsedBy(mesh)]));
		for (const geared of parts) {
			if (geared === plain || spanOf(geared) < 0.6 * height) continue;
			const theirs = new Set(geared.flatMap((mesh) => [...bonesUsedBy(mesh)]));
			if ([...mine].every((bone) => theirs.has(bone)) && overlapShare(plain, geared) >= 0.6) for (const mesh of plain) hidden.add(mesh);
		}
	}
	return hidden;
}

/** Chỉ số morph mà ở mức 1 thì gom cả lưới về một điểm: đó là công tắc ẩn/hiện. */
function collapsingMorph(geometry) {
	const pos = geometry.attributes.position;
	const base = new THREE.Vector3();
	return (geometry.morphAttributes.position ?? []).findIndex((target) => {
		const box = new THREE.Box3();
		const v = new THREE.Vector3();
		for (let i = 0; i < pos.count; i++) {
			v.fromBufferAttribute(target, i);
			if (geometry.morphTargetsRelative) v.add(base.fromBufferAttribute(pos, i));
			box.expandByPoint(v);
		}
		return box.getSize(v).length() < 1e-3;
	});
}

/** Hai dạng tấn công và chống chịu của Hoshino (Armed) nằm chung một tệp. */
/** Vài tệp có hai động tác trùng tên, một cái chỉ dành cho hiệu ứng; bản nhiều track hơn mới là của nhân vật. */
const richest = (list, nameOf, sizeOf, name) => list.filter((it) => nameOf(it) === name).reduce((best, it) => (!best || sizeOf(it) > sizeOf(best) ? it : best), null);

const CLIP_PREFIX = { 10099: '01_', 10098: '02_' };
/** Món đồ nằm lơ lửng xa người trong dáng nghỉ (bộ đàm của Nodoka): thu xương của nó về không. */
const HIDDEN_BONES = { 26006: ['bone_radio'] };

/** Trả về khóa "mesh:primitive" của những phần cần bỏ, và morph công tắc của những phần giữ lại. */
async function inspect(glb, { prefix, special, acts, only, still, shift, scale, clips: named }) {
	const gltf = await new GLTFLoader().parseAsync(withoutTextures(glb), '');
	const root = gltf.scene;
	root.updateMatrixWorld(true);
	const meshes = [];
	root.traverse((o) => o.isMesh && meshes.push(o));
	const height = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y;
	const chosen = still ? {} : (named ?? chooseClips(gltf.animations.map((clip) => clip.name), prefix, special));
	acts?.forEach((clip, i) => (chosen[i ? `ex${i + 1}` : 'ex'] = clip));
	const clipOf = (name) => richest(gltf.animations, (clip) => clip.name, (clip) => clip.tracks.length, name);
	for (const [key, clip] of Object.entries(chosen)) if (!clipOf(clip)) throw new Error(`không có động tác ${key}: ${clip}`);
	const plain = new Set(Object.entries(chosen).flatMap(([key, clip]) => (/^ex/.test(key) ? [] : [clip])));
	const exClips = [...new Set(Object.values(chosen))].filter((clip) => !plain.has(clip)).map(clipOf);
	const clips = [...[...plain].map(clipOf), ...exClips];
	const nodesOf = (clip) => new Set(clip.tracks.map((track) => THREE.PropertyBinding.parseTrackName(track.name).nodeName));

	const alternates = findAlternates(root, meshes);
	const drop = findPlainBodies(root, meshes.filter((mesh) => !alternates.has(mesh)), height);
	const driven = new Set(
		clips.flatMap((clip) => clip.tracks.filter((track) => track.name.endsWith('.morphTargetInfluences')).map((track) => THREE.PropertyBinding.parseTrackName(track.name).nodeName))
	);
	for (const mesh of alternates) if (!driven.has(mesh.name)) drop.add(mesh);
	const wanted = (mesh) => only.test(`${mesh.name} ${mesh.parent?.name ?? ''}`);
	if (only) {
		drop.clear();
		for (const mesh of meshes) if (!wanted(mesh)) drop.add(mesh);
	}

	// Đạo cụ có xương riêng mà hai hoạt ảnh này không hề động tới thì đang nằm vạ vật đâu đó, bỏ đi
	const props = only ? [] : meshes.filter(isProp);
	const trunk = new Set();
	for (const mesh of meshes) {
		if (props.includes(mesh) || MOUTH.test(mesh.name)) continue;
		for (const bone of bonesUsedBy(mesh)) for (let a = bone; a && a !== root; a = a.parent) trunk.add(a);
	}
	const clipNodes = gltf.animations.map(nodesOf);
	const usedNodes = clips.map(nodesOf);
	/** Phần chỉ hiện ra khi tung EX: động tác khác không đụng tới hoặc thu nó về một điểm. */
	const exOnly = new Set();
	for (const mesh of only ? [] : meshes) {
		const targets = new Set();
		let optional = null;
		for (let a = mesh; a && a !== root; a = a.parent) if (a.userData?.optional) optional = a;
		if (optional) for (let a = mesh; a && a !== optional.parent; a = a.parent) targets.add(a.name);
		else if (!props.includes(mesh)) continue;
		for (const start of mesh.isSkinnedMesh ? bonesUsedBy(mesh) : [mesh]) {
			for (let a = start; a && a !== root && !trunk.has(a); a = a.parent) if (a.name) targets.add(a.name);
		}
		if (!targets.size) continue;
		const touches = (nodes) => [...targets].some((name) => nodes.has(name));
		if (optional || clipNodes.some(touches)) {
			if (!usedNodes.some(touches)) drop.add(mesh);
			else if (exClips.length && !usedNodes.slice(0, plain.size).some(touches)) exOnly.add(mesh);
		}
	}

	// Chạy thử các hoạt ảnh; phần nào lúc nào cũng co về một điểm thì không cần
	const mixer = new THREE.AnimationMixer(root);
	const seen = new Set();
	const seenPlain = new Set();
	const v = new THREE.Vector3();
	const morphs = new Map(meshes.map((mesh) => [mesh, collapsingMorph(mesh.geometry)]));
	for (const clip of clips) {
		mixer.stopAllAction();
		mixer.clipAction(clip).play();
		for (let step = 0; step < 48; step++) {
			mixer.setTime((clip.duration * (step + 0.5)) / 48);
			root.updateMatrixWorld(true);
			for (const mesh of meshes) {
				if ((exClips.includes(clip) ? seen : seenPlain).has(mesh) || drop.has(mesh)) continue;
				const morph = morphs.get(mesh);
				if (morph >= 0 && mesh.morphTargetInfluences[morph] > 0.999) continue;
				const box = new THREE.Box3();
				const count = mesh.geometry.attributes.position.count;
				for (let i = 0; i < count; i += Math.max(1, Math.floor(count / 60))) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
				if (box.getSize(v).length() > height * 0.008) {
					seen.add(mesh);
					if (!exClips.includes(clip)) seenPlain.add(mesh);
				}
			}
		}
	}
	// Trả mọi xương về tư thế gốc, để các bước sau không bị lẫn khung hình cuối của lần chạy thử
	mixer.stopAllAction();
	root.updateMatrixWorld(true);
	let stand = scale ? { rotation: [0, 0, 0, 1], translation: (shift ?? [0, 0, 0]).map((n) => n * scale), scale } : null;
	if (still) {
		const up = new THREE.Vector3(...still.up).normalize();
		const front = new THREE.Vector3(...still.front).addScaledVector(up, -up.dot(new THREE.Vector3(...still.front))).normalize();
		root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(front), up, front).transpose());
		root.updateMatrixWorld(true);
		const box = new THREE.Box3();
		for (const mesh of meshes) if (!drop.has(mesh)) for (let i = 0; i < mesh.geometry.attributes.position.count; i++) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
		const middle = box.getCenter(new THREE.Vector3());
		stand = { rotation: root.quaternion.toArray(), translation: [-middle.x, -box.min.y, -middle.z], scale: 1 };
	}
	for (const mesh of meshes) {
		if (still) continue;
		if (!seen.has(mesh)) drop.add(mesh);
		else if (!seenPlain.has(mesh)) exOnly.add(mesh);
	}

	const keyOf = (mesh) => {
		const at = gltf.parser.associations.get(mesh);
		return `${at.meshes}:${at.primitives ?? 0}`;
	};
	return {
		chosen,
		stand,
		cut: tears(root, meshes.filter((mesh) => !drop.has(mesh)), clips),
		drop: new Set([...drop].map(keyOf)),
		exOnly: new Set([...exOnly].filter((mesh) => !drop.has(mesh)).map(keyOf)),
		kept: meshes.filter((mesh) => !drop.has(mesh)).map((mesh) => mesh.name + (exOnly.has(mesh) ? '(EX)' : '')),
		switches: new Map(meshes.filter((mesh) => !drop.has(mesh) && morphs.get(mesh) >= 0).map((mesh) => [Number(keyOf(mesh).split(':')[0]), morphs.get(mesh)]))
	};
}

/**
 * Có cặp động tác nào mà nối dần vào nhau thì hình bị kéo giãn không: đạo cụ được giấu ở rất xa, hoặc xương cha và
 * xương con dời ngược nhau hàng trăm mét. Khi đó trang chuyển thẳng sang động tác mới chứ không hòa hai động tác.
 */
function tears(root, meshes, clips) {
	const mixer = new THREE.AnimationMixer(root);
	const v = new THREE.Vector3();
	const reach = () => {
		root.updateMatrixWorld(true);
		return meshes.map((mesh) => {
			const box = new THREE.Box3();
			const count = mesh.geometry.attributes.position.count;
			for (let i = 0; i < count; i += Math.max(1, Math.floor(count / 24))) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
			const size = box.getSize(v).length();
			return size < 0.05 ? 0 : Math.max(size, box.getCenter(v).length());
		});
	};
	for (const from of clips) {
		for (const to of clips) {
			if (from === to) continue;
			for (const part of [0.3, 0.65, 0.999]) {
				mixer.stopAllAction();
				const [a, b] = [mixer.clipAction(from), mixer.clipAction(to)].map((action) => action.reset().play());
				a.time = from.duration * part;
				const [before, ...mid] = [0, 0.25, 0.5, 0.75, 1].map((weight) => {
					a.setEffectiveWeight(1 - weight);
					b.setEffectiveWeight(weight);
					mixer.update(0);
					return reach();
				});
				const after = mid.pop();
				if (before.some((size, i) => Math.max(...mid.map((it) => it[i])) > Math.max(2.2, size * 1.5, after[i] * 1.5))) return true;
			}
		}
	}
	return false;
}

/* ---------- Ghi gói nhỏ ---------- */

/** Vài tam giác có chiều ngược với pháp tuyến của chính nó, để nguyên thì bị tối. */
function matchWinding(primitive) {
	const index = primitive.getIndices();
	const position = primitive.getAttribute('POSITION');
	const normal = primitive.getAttribute('NORMAL');
	if (!index || !position || !normal) return;
	const array = index.getArray().slice();
	const [a, b, c, n, m] = Array.from({ length: 5 }, () => new THREE.Vector3());
	const read = (accessor, i, out) => out.fromArray(accessor.getElement(i, []));
	for (let i = 0; i + 2 < array.length; i += 3) {
		read(position, array[i], a);
		read(position, array[i + 1], b);
		read(position, array[i + 2], c);
		const face = c.sub(b).cross(a.sub(b));
		read(normal, array[i], n).add(read(normal, array[i + 1], m)).add(read(normal, array[i + 2], m));
		if (face.dot(n) < 0) [array[i + 1], array[i + 2]] = [array[i + 2], array[i + 1]];
	}
	index.setArray(array);
}

/**
 * Đổi đường cong CUBICSPLINE thành các khung hình nối thẳng, 30 khung mỗi giây.
 * Bộ nén meshopt mức cao coi mọi phần tử của track xoay là một quaternion đơn vị; với CUBICSPLINE thì hai phần ba
 * trong đó là tiếp tuyến, nén vào là hỏng và nhân vật lật ngược giữa chừng. Bước resample sau đó bỏ khung thừa.
 */
function bakeSpline(document, sampler, isRotation) {
	const times = sampler.getInput().getArray();
	const output = sampler.getOutput();
	const width = output.getElementSize();
	const values = output.getArray();
	const n = times.length;
	// Track weights lưu mỗi trọng số một phần tử, nên bề rộng của một khung phải tính từ số phần tử
	const size = values.length / (3 * n);
	// Giữ đúng mọi khung gốc, chỉ chèn thêm khung vào chỗ thưa: xương cha và xương con phải khớp nhau ở từng khung
	const newTimes = [times[0]];
	for (let k = 1; k < n; k++) {
		const gap = times[k] - times[k - 1];
		const parts = Math.max(1, Math.ceil(gap * 30 - 0.01));
		for (let i = 1; i <= parts; i++) newTimes.push(i === parts ? times[k] : times[k - 1] + (gap * i) / parts);
	}
	const count = newTimes.length;
	const baked = new Float32Array(count * size);
	let k = 0;
	for (let f = 0; f < count; f++) {
		const t = newTimes[f];
		while (k < n - 2 && times[k + 1] <= t) k++;
		const next = Math.min(k + 1, n - 1);
		const d = times[next] - times[k];
		const s = d > 0 ? Math.min(1, Math.max(0, (t - times[k]) / d)) : 0;
		const s2 = s * s;
		const s3 = s2 * s;
		let length = 0;
		for (let i = 0; i < size; i++) {
			const at = (key, part) => values[(key * 3 + part) * size + i];
			const v =
				(2 * s3 - 3 * s2 + 1) * at(k, 1) +
				(s3 - 2 * s2 + s) * d * at(k, 2) +
				(3 * s2 - 2 * s3) * at(next, 1) +
				(s3 - s2) * d * at(next, 0);
			baked[f * size + i] = v;
			length += v * v;
		}
		if (isRotation) for (let i = 0; i < size; i++) baked[f * size + i] /= Math.sqrt(length) || 1;
	}
	if (size % width !== 0) throw new Error('Track hoạt ảnh có bề rộng lạ');
	const buffer = output.getBuffer();
	sampler
		.setInput(document.createAccessor().setType('SCALAR').setArray(new Float32Array(newTimes)).setBuffer(buffer))
		.setOutput(document.createAccessor().setType(output.getType()).setArray(baked).setBuffer(buffer))
		.setInterpolation('LINEAR');
}

/** Dời hoặc phình ra hơn chừng này mét chỉ trong một khung thì không phải là cử động. */
const LEAP = 3;
/**
 * Đạo cụ được giấu bằng cách ném ra rất xa, hoặc gắn vào một xương đang co về không nên phải phóng lên hàng nghìn lần để bù.
 * Đúng khung thì khớp, còn nối thẳng giữa hai khung thì hình kéo dài ngang màn: ở những khung đó cả xương ấy lẫn các
 * xương cha đều giữ nguyên tới sát khung sau.
 */
function holdLeaps(document, animation) {
	const channels = new Map();
	for (const channel of animation.listChannels()) {
		if (channel.getTargetPath() === 'weights' || channel.getSampler().getInterpolation() !== 'LINEAR') continue;
		const node = channel.getTargetNode();
		if (!channels.has(node)) channels.set(node, []);
		channels.get(node).push(channel);
	}
	const holds = new Map();
	for (const [node, list] of channels) {
		// Xương cha đang co về không thì đừng tính vào, chỉ lấy tỉ lệ cố định của cả bộ xương
		let metre = 1;
		for (let a = node.getParentNode(); a; a = a.getParentNode()) if (!channels.get(a)?.some((it) => it.getTargetPath() === 'scale')) metre *= Math.max(...a.getScale().map(Math.abs));
		for (const channel of list) {
			if (channel.getTargetPath() === 'rotation') continue;
			const times = channel.getSampler().getInput().getArray();
			const values = channel.getSampler().getOutput().getArray();
			const unit = channel.getTargetPath() === 'scale' ? 1 : metre;
			for (let k = 1; k < times.length; k++) {
				if (Math.hypot(...[0, 1, 2].map((i) => values[k * 3 + i] - values[k * 3 - 3 + i])) * unit <= LEAP) continue;
				for (let a = node; a; a = a.getParentNode()) for (const it of channels.get(a) ?? []) holds.set(it, [...(holds.get(it) ?? []), [times[k - 1], times[k]]]);
			}
		}
	}
	for (const [channel, spans] of holds) {
		const sampler = channel.getSampler();
		const times = sampler.getInput().getArray();
		const values = sampler.getOutput().getArray();
		const size = sampler.getOutput().getElementSize();
		const at = (t) => {
			let k = 0;
			while (k < times.length - 1 && times[k + 1] <= t) k++;
			const next = Math.min(k + 1, times.length - 1);
			const s = next > k ? Math.min(1, Math.max(0, (t - times[k]) / (times[next] - times[k]))) : 0;
			const sign = size === 4 && [0, 1, 2, 3].reduce((sum, i) => sum + values[k * 4 + i] * values[next * 4 + i], 0) < 0 ? -1 : 1;
			const out = Array.from({ length: size }, (_, i) => values[k * size + i] * (1 - s) + values[next * size + i] * s * sign);
			const length = size === 4 ? Math.hypot(...out) || 1 : 1;
			return out.map((n) => n / length);
		};
		const keys = new Map([...times].filter((t) => !spans.some(([from, to]) => t > from && t < to)).map((t) => [t, at(t)]));
		for (const [from, to] of spans) {
			keys.set(from, at(from));
			keys.set(Math.fround(to - 0.001), at(from));
			keys.set(to, at(to));
		}
		const sorted = [...keys].sort((a, b) => a[0] - b[0]);
		const buffer = sampler.getOutput().getBuffer();
		const type = sampler.getOutput().getType();
		const held = document.createAnimationSampler()
			.setInterpolation('LINEAR')
			.setInput(document.createAccessor().setType('SCALAR').setArray(new Float32Array(sorted.map(([t]) => t))).setBuffer(buffer))
			.setOutput(document.createAccessor().setType(type).setArray(new Float32Array(sorted.flatMap(([, value]) => value))).setBuffer(buffer));
		animation.addSampler(held);
		channel.setSampler(held);
	}
}

function copyOf(document, animation) {
	const copy = document.createAnimation(animation.getName());
	const samplers = new Map();
	for (const sampler of animation.listSamplers()) {
		const twin = document.createAnimationSampler().setInput(sampler.getInput().clone()).setOutput(sampler.getOutput().clone()).setInterpolation(sampler.getInterpolation());
		samplers.set(sampler, twin);
		copy.addSampler(twin);
	}
	for (const channel of animation.listChannels()) copy.addChannel(document.createAnimationChannel().setTargetNode(channel.getTargetNode()).setTargetPath(channel.getTargetPath()).setSampler(samplers.get(channel.getSampler())));
	return copy;
}

/** Cắt lấy khúc từ giây `from` đến giây `to` của một động tác rồi đẩy về bắt đầu ở 0. */
function clipSpan(document, animation, from, to) {
	const seen = new Set();
	for (const channel of animation.listChannels()) {
		const sampler = channel.getSampler();
		if (seen.has(sampler)) continue;
		seen.add(sampler);
		const times = sampler.getInput().getArray();
		const values = sampler.getOutput().getArray();
		const size = values.length / times.length;
		const spin = channel.getTargetPath() === 'rotation';
		const step = sampler.getInterpolation() === 'STEP';
		const at = (t) => {
			let k = 0;
			while (k < times.length - 1 && times[k + 1] <= t) k++;
			const next = Math.min(k + 1, times.length - 1);
			const s = !step && next > k ? Math.min(1, Math.max(0, (t - times[k]) / (times[next] - times[k]))) : 0;
			const sign = spin && [0, 1, 2, 3].reduce((sum, i) => sum + values[k * 4 + i] * values[next * 4 + i], 0) < 0 ? -1 : 1;
			const out = Array.from({ length: size }, (_, i) => values[k * size + i] * (1 - s) + values[next * size + i] * s * sign);
			const length = spin ? Math.hypot(...out) || 1 : 1;
			return out.map((n) => n / length);
		};
		const keys = [from, ...[...times].filter((t) => t > from + 1e-4 && t < to - 1e-4), to];
		const buffer = sampler.getOutput().getBuffer();
		const type = sampler.getOutput().getType();
		sampler
			.setInput(document.createAccessor().setType('SCALAR').setArray(new Float32Array(keys.map((t) => t - from))).setBuffer(buffer))
			.setOutput(document.createAccessor().setType(type).setArray(new Float32Array(keys.flatMap(at))).setBuffer(buffer));
	}
}

async function pack(io, glb, how) {
	const { hidden = [] } = how;
	const named = how.clips && Object.fromEntries(Object.entries(how.clips).map(([key, clip]) => [key, Array.isArray(clip) ? clip[0] : clip]));
	const { chosen, stand, cut, drop, exOnly, kept, switches } = await inspect(glb, { ...how, clips: named });
	const document = await io.readBinary(new Uint8Array(glb));
	document.setLogger(new Logger(Logger.Verbosity.WARN));
	const root = document.getRoot();

	const animations = root.listAnimations();
	const find = (name) => richest(animations, (it) => it.getName(), (it) => it.listChannels().length, name);
	// Hai động tác lấy từ hai khúc của cùng một đoạn, hoặc dùng chung cả đoạn, thì chép ra thành hai
	const used = new Set();
	const twins = [];
	if (how.clips)
		for (const [key, name] of Object.entries(chosen)) {
			const clip = find(name);
			if (used.has(clip)) {
				twins.push([key, copyOf(document, clip)]);
				delete chosen[key];
			}
			used.add(clip);
		}
	const keep = new Map(
		Object.entries(chosen)
			.reverse()
			.map(([name, clip]) => [find(clip), name])
	);
	for (const [key, clip] of twins) {
		keep.set(clip, key);
		animations.push(clip);
	}
	root.listMeshes().forEach((mesh, m) => {
		mesh.listPrimitives().forEach((primitive, p) => {
			if (drop.has(`${m}:${p}`)) primitive.dispose();
			else {
				matchWinding(primitive);
				if (exOnly.has(`${m}:${p}`)) primitive.setExtras({ ...primitive.getExtras(), chi_ex: 1 });
			}
		});
		if (switches.has(m)) mesh.setExtras({ ...mesh.getExtras(), cong_tac: switches.get(m) });
		if (mesh.listPrimitives().length === 0) mesh.dispose();
	});
	for (const animation of animations) {
		const name = keep.get(animation);
		if (!name) {
			for (const channel of animation.listChannels()) channel.dispose();
			for (const sampler of animation.listSamplers()) sampler.dispose();
			animation.dispose();
			continue;
		}
		animation.setName(name).setExtras({});
		for (const channel of animation.listChannels()) {
			if (channel.getTargetPath() === 'weights' && !channel.getTargetNode()?.getMesh()) {
				channel.getSampler()?.dispose();
				channel.dispose();
				continue;
			}
			const sampler = channel.getSampler();
			if (sampler?.getInterpolation() === 'CUBICSPLINE') bakeSpline(document, sampler, channel.getTargetPath() === 'rotation');
		}
		if (Array.isArray(how.clips?.[name])) clipSpan(document, animation, how.clips[name][1], how.clips[name][2]);
		holdLeaps(document, animation);
	}
	if (cut) for (const scene of root.listScenes()) scene.setExtras({ ...scene.getExtras(), cat_thang: 1 });
	if (stand) {
		const foot = document.createNode('Stand').setRotation(stand.rotation).setTranslation(stand.translation).setScale([stand.scale, stand.scale, stand.scale]);
		for (const scene of root.listScenes()) {
			for (const child of scene.listChildren()) foot.addChild(child);
			scene.addChild(foot);
		}
	}
	for (const node of root.listNodes()) {
		if (!hidden.includes(node.getName())) continue;
		node.setScale([0, 0, 0]);
		for (const animation of root.listAnimations())
			for (const channel of animation.listChannels()) if (channel.getTargetNode() === node && channel.getTargetPath() === 'scale') channel.dispose();
	}
	await document.transform(
		prune({ keepAttributes: false, keepExtras: true }),
		dedup(),
		resample({ tolerance: 1e-3 }),
		textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 86 }),
		prune({ keepAttributes: false, keepExtras: true }),
		meshopt({ encoder: MeshoptEncoder, level: 'high' })
	);
	return { data: await io.writeBinary(document), chosen, kept };
}

/* ---------- Chạy ---------- */

const args = process.argv.slice(2);
const snapshot = JSON.parse(await readFile(SNAPSHOT, 'utf8'));
const { repo, commit } = snapshot.model3dSource;
const roster = CHESS && new Set(JSON.parse(await readFile(ROSTER, 'utf8')).flatMap(({ id, form }) => [id, form]));
const students = snapshot.students
	.filter((s) => s.Model3d && (!roster || roster.has(s.Id)))
	.map((s) => ({ id: s.Id, name: s.Name, file: s.Model3d.File, prefix: CLIP_PREFIX[s.Id], special: s.SquadType === 'Support', hidden: HIDDEN_BONES[s.Id], acts: CHESS ? EX_CLIPS[s.Id] : undefined }));
const wanted = args.filter((arg) => /^\d+$/.test(arg)).map(Number);
await mkdir(OUT_DIR, { recursive: true });
const present = new Set((await readdir(OUT_DIR)).map((name) => Number.parseInt(name, 10)));
const todo = [...students, ...(CHESS ? [...EXTRAS, ...FOES] : [])].filter(({ id }) => (wanted.length ? wanted.includes(id) : args.includes('--all') || !present.has(id)));

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
async function download(file) {
	const response = await fetch(`https://raw.githubusercontent.com/${repo}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`);
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	return Buffer.from(await response.arrayBuffer());
}
const failed = [];
let next = 0;
let done = 0;
async function worker() {
	while (next < todo.length) {
		const { id, name, file, ...how } = todo[next++];
		try {
			const local = process.env.MODELS_DIR && `${process.env.MODELS_DIR}/${file}`;
			const source = local && existsSync(local) ? await readFile(local) : await download(file);
			const { data, chosen, kept } = await pack(io, source, how);
			await writeFile(new URL(`${id}.glb`, OUT_DIR), data);
			const note = !chosen.pickup || /pickup/i.test(chosen.pickup) ? '' : `  (không có động tác nhấc lên, dùng ${chosen.pickup})`;
			console.log(`${++done}/${todo.length} ${id} ${name}: ${(source.length / 1e6).toFixed(1)} MB → ${Math.round(data.length / 1024)} KB${note}`);
			if (args.includes('--chi-tiet')) console.log('   giữ:', kept.join(', '));
		} catch (error) {
			failed.push(`${id} ${name}: ${error.message}`);
		}
	}
}
await Promise.all([worker(), worker(), worker()]);

const files = (await readdir(OUT_DIR)).filter((name) => /^\d+\.glb$/.test(name));
if (!CHESS) await writeFile(INDEX, `${JSON.stringify(files.map((name) => Number.parseInt(name, 10)).sort((a, b) => a - b))}\n`);
const bytes = (await Promise.all(files.map((name) => stat(new URL(name, OUT_DIR))))).reduce((sum, { size }) => sum + size, 0);
console.log(`Có ${files.length} gói, tổng ${(bytes / 1e6).toFixed(1)} MB.`);
if (failed.length) {
	console.error(`Lỗi ${failed.length} em:\n${failed.join('\n')}`);
	process.exitCode = 1;
}
