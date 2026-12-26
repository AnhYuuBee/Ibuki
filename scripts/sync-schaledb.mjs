/**
 * Đồng bộ dữ liệu học sinh Blue Archive từ SchaleDB và tinh gọn thành snapshot JSON nhẹ
 * dùng trực tiếp trong lớp Infrastructure (tương thích Cloudflare Workers).
 *
 * Văn bản lấy từ bản tiếng Nhật; bản tiếng Anh chỉ dùng cho tên viết bằng chữ Latin.
 * Bản dịch tiếng Việt nằm riêng ở src/lib/infrastructure/data/vi/ nên đồng bộ lại không làm mất.
 * Nội dung nào chưa có bản dịch sẽ được liệt kê khi chạy xong, và trên web tạm hiện tiếng Nhật.
 *
 * Chạy: npm run sync-data
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILL_TIERS, buildTiers, missingTiers } from './skill-tiers.mjs';

const BASE = 'https://schaledb.com/data';
const MODELS_3D_URL =
	'https://raw.githubusercontent.com/kotonbu/ba-motion-swap/main/models.json';
const __dirname = dirname(fileURLToPath(import.meta.url));
const VI_DIR = resolve(__dirname, '../src/lib/infrastructure/data/vi');
const OUT_PATH = resolve(__dirname, '../src/lib/infrastructure/data/schaledb-snapshot.json');

async function fetchJson(path) {
	const url = path.startsWith('http') ? path : `${BASE}/${path}`;
	const res = await fetch(url, { headers: { 'User-Agent': 'KivotosArchive/1.0' } });
	if (!res.ok) {
		throw new Error(`Không thể tải ${url}: HTTP ${res.status}`);
	}
	return res.json();
}

function buildPrimaryModelMap(modelsData) {
	const map = new Map();
	const subFileRegex = /\((Carrier|Cut-in|Scenario|Cafe|Vehicle|Mount|Turret|Drone|Bike)\)/i;

	for (const entry of modelsData.models || []) {
		if (typeof entry.icon !== 'number' || !entry.file) continue;
		const existing = map.get(entry.icon);
		if (!existing) {
			map.set(entry.icon, entry);
			continue;
		}
		// Ưu tiên tệp nhân vật chính (không phải Carrier / Cut-in / Scenario phụ)
		const existingIsSub = subFileRegex.test(existing.file);
		const candidateIsSub = subFileRegex.test(entry.file);
		if (existingIsSub && !candidateIsSub) {
			map.set(entry.icon, entry);
		} else if (existingIsSub === candidateIsSub && entry.file.length < existing.file.length) {
			map.set(entry.icon, entry);
		}
	}
	return map;
}

const usedTiers = new Set();
const untiered = [];

/** `key` là "PathName.Slot", dạng phụ thêm ".1", ".2"… */
function slimSkill(skill, key) {
	if (!skill || typeof skill !== 'object') return null;
	const out = {
		Name: skill.Name ?? '',
		Desc: skill.Desc ?? '',
		Parameters: Array.isArray(skill.Parameters) ? skill.Parameters : [],
		Icon: skill.Icon ?? ''
	};
	const tiers = buildTiers(key, skill.Effects);
	if (tiers) {
		out.Tiers = tiers;
		usedTiers.add(key);
	} else if (missingTiers(key, skill)) {
		untiered.push(`${key} (${skill.Name})`);
	}
	if (skill.Selectable) out.Selectable = true;
	if (Array.isArray(skill.Cost)) out.Cost = skill.Cost;
	if (typeof skill.Range === 'number') out.Range = skill.Range;
	if (Array.isArray(skill.Effects)) {
		const knockbacks = skill.Effects.filter((e) => e && e.Type === 'Knockback' && Array.isArray(e.Scale))
			.map((e) => (typeof e.Scale[0] === 'number' ? e.Scale[0] * 10 : 0))
			.filter((n) => n > 0);
		if (knockbacks.length > 0) out.Knockbacks = knockbacks;
	}
	if (Array.isArray(skill.ExtraSkills) && skill.ExtraSkills.length > 0) {
		out.ExtraSkills = skill.ExtraSkills.map((extra, i) => ({
			...slimSkill(extra, `${key}.${i + 1}`),
			Type: extra.Type ?? '',
			...(extra.Selection ? { Selection: extra.Selection } : {})
		}));
	}
	return out;
}

function extractFurnitureIds(interaction) {
	const ids = new Set();
	if (!Array.isArray(interaction)) return [];
	for (const group of interaction) {
		if (!Array.isArray(group)) continue;
		for (const pair of group) {
			if (Array.isArray(pair) && typeof pair[0] === 'number') {
				ids.add(pair[0]);
			} else if (typeof pair === 'number') {
				ids.add(pair);
			}
		}
	}
	return [...ids];
}

/** Liệt kê nội dung chưa có bản dịch tiếng Việt để bổ sung vào data/vi/. */
async function reportMissingVietnamese(snapshot) {
	const read = async (name) => JSON.parse(await readFile(resolve(VI_DIR, `${name}.json`), 'utf8'));
	const [glossary, skills, students, items] = await Promise.all(
		['glossary', 'skills', 'students', 'items'].map(read)
	);
	const missing = [];
	for (const s of snapshot.students) {
		if (!students[s.PathName]) missing.push(`students.json: ${s.PathName} (${s.NameJp})`);
		const variant = s.NameJp.match(/（(.+)）/)?.[1];
		if (variant && !glossary.Variant[variant]) missing.push(`glossary.json > Variant: ${variant}`);
		if (s.Club && !glossary.Club[s.Club]) missing.push(`glossary.json > Club: ${s.Club}`);
		for (const skill of Object.values(s.Skills)) {
			for (const part of skill ? [skill, ...(skill.ExtraSkills ?? [])] : []) {
				const name = part.Name.replace(/[+＋]+$/, '');
				if (name && !skills.names[name]) missing.push(`skills.json > names: ${name}`);
				for (const line of part.Desc.split('\n')) {
					const key = skillLineKey(line);
					if (key && !skills.lines[key]) missing.push(`skills.json > lines: ${key}`);
				}
			}
		}
	}
	for (const gift of snapshot.gifts) {
		if (!items.gifts[gift.Id]) missing.push(`items.json > gifts: ${gift.Id} (${gift.Name})`);
	}
	for (const item of Object.values(snapshot.furniture)) {
		if (!items.furniture[item.Id]) missing.push(`items.json > furniture: ${item.Id} (${item.Name})`);
	}
	const unique = [...new Set(missing)];
	if (unique.length === 0) {
		console.log('Bản dịch tiếng Việt: đủ.');
		return;
	}
	console.log(`Bản dịch tiếng Việt: còn thiếu ${unique.length} mục (web tạm hiện tiếng Nhật):`);
	for (const line of unique) console.log(`  - ${line}`);
}

/** Khóa tra bản dịch của một dòng mô tả kỹ năng; phải khớp với infrastructure/vietnamese.ts. */
function skillLineKey(line) {
	let n = 0;
	return line
		.trim()
		.replace(/\s*\/$/, '')
		.replace(/&times;/g, '×')
		.replace(/<(?:\?\d+|kb:\d+|[bdcs]:[^>]+)>|\d+(?:\.\d+)?/g, () => `{${++n}}`);
}

async function main() {
	console.log('Đang tải dữ liệu mới nhất từ SchaleDB & danh mục 3D GLB...');
	const [enStudentsRaw, jpStudentsRaw, itemsRaw, furnitureRaw, equipmentRaw, locRaw, models3dRaw] =
		await Promise.all([
			fetchJson('en/students.min.json'),
			fetchJson('jp/students.min.json'),
			fetchJson('jp/items.min.json'),
			fetchJson('jp/furniture.min.json'),
			fetchJson('jp/equipment.min.json'),
			fetchJson('jp/localization.min.json'),
			fetchJson(MODELS_3D_URL)
		]);

	const model3dByStudentId = buildPrimaryModelMap(models3dRaw);

	// Em mới ra mắt chưa có mã trong danh mục 3D thì dò theo tên
	const model3dByName = new Map(
		(models3dRaw.models ?? []).filter((m) => m.student && typeof m.icon !== 'number').map((m) => [m.name, m])
	);

	const enList = Array.isArray(enStudentsRaw) ? enStudentsRaw : Object.values(enStudentsRaw);
	const jpMap = new Map(
		(Array.isArray(jpStudentsRaw) ? jpStudentsRaw : Object.values(jpStudentsRaw)).map((s) => [
			s.Id,
			s
		])
	);

	const usedFurnitureIds = new Set();

	const students = enList
		.map((s) => {
			// Bản JP phát hành trước nên luôn đủ học sinh; chỉ dự phòng khi thiếu
			const jp = jpMap.get(s.Id) ?? s;
			const furnitureIds = extractFurnitureIds(s.FurnitureInteraction);
			for (const fid of furnitureIds) usedFurnitureIds.add(fid);

			const skillsObj = jp.Skills && typeof jp.Skills === 'object' ? jp.Skills : {};

			// Hai dạng của Hoshino (Armed) là hai mã học sinh nhưng dùng chung một mô hình
			const twin = enList.find((other) => other.Name === s.Name && model3dByStudentId.has(other.Id));
			const modelEntry = model3dByStudentId.get(s.Id) ?? model3dByName.get(s.Name) ?? model3dByStudentId.get(twin?.Id);

			return {
				Id: s.Id,
				DefaultOrder: s.DefaultOrder ?? s.Id,
				PathName: s.PathName ?? String(s.Id),
				DevName: s.DevName ?? '',
				Model3d: modelEntry
					? {
							File: modelEntry.file,
							Size: modelEntry.size ?? 0
						}
					: null,
				Name: s.Name ?? '',
				NameJp: jp.Name ?? '',
				FamilyName: s.FamilyName ?? '',
				PersonalName: s.PersonalName ?? '',
				FamilyNameJp: jp.FamilyName ?? '',
				PersonalNameJp: jp.PersonalName ?? '',
				SearchTags: [...new Set([...(s.SearchTags ?? []), ...(jp.SearchTags ?? [])])],
				School: s.School ?? 'ETC',
				Club: s.Club ?? '',
				StarGrade: s.StarGrade ?? 3,
				IsLimited: Array.isArray(s.IsLimited) ? (s.IsLimited[0] ?? 0) : (s.IsLimited ?? 0),
				SquadType: s.SquadType ?? 'Main',
				TacticRole: s.TacticRole ?? 'DamageDealer',
				Position: s.Position ?? 'Middle',
				BulletType: s.BulletType ?? 'Explosion',
				ArmorType: s.ArmorType ?? 'LightArmor',
				StreetBattleAdaptation: s.StreetBattleAdaptation ?? 0,
				OutdoorBattleAdaptation: s.OutdoorBattleAdaptation ?? 0,
				IndoorBattleAdaptation: s.IndoorBattleAdaptation ?? 0,
				WeaponType: s.WeaponType ?? '',
				WeaponImg: s.WeaponImg ?? '',
				Cover: Boolean(s.Cover),
				Equipment: Array.isArray(s.Equipment) ? s.Equipment : [],
				CollectionBG: s.CollectionBG ?? '',
				SchoolYear: jp.SchoolYear ?? '',
				CharacterAge: jp.CharacterAge ?? '',
				BirthDay: s.BirthDay ?? '',
				CharHeightMetric: jp.CharHeightMetric ?? '',
				Hobby: jp.Hobby ?? '',
				CharacterVoice: s.CharacterVoice ?? '',
				CharacterVoiceJp: jp.CharacterVoice ?? '',
				Illustrator: s.Illustrator ?? '',
				IllustratorJp: jp.Illustrator ?? '',
				Designer: s.Designer ?? '',
				DesignerJp: jp.Designer ?? '',
				CharacterSSRNew: jp.CharacterSSRNew ?? '',
				ProfileIntroduction: jp.ProfileIntroduction ?? '',
				MaxHP1: s.MaxHP1 ?? 0,
				MaxHP100: s.MaxHP100 ?? 0,
				AttackPower1: s.AttackPower1 ?? 0,
				AttackPower100: s.AttackPower100 ?? 0,
				DefensePower1: s.DefensePower1 ?? 0,
				DefensePower100: s.DefensePower100 ?? 0,
				HealPower1: s.HealPower1 ?? 0,
				HealPower100: s.HealPower100 ?? 0,
				AccuracyPoint: s.AccuracyPoint ?? 0,
				DodgePoint: s.DodgePoint ?? 0,
				CriticalPoint: s.CriticalPoint ?? 0,
				CriticalDamageRate: s.CriticalDamageRate ?? 20000,
				StabilityPoint: s.StabilityPoint ?? 0,
				Range: s.Range ?? 0,
				AmmoCount: s.AmmoCount ?? 0,
				AmmoCost: s.AmmoCost ?? 0,
				RegenCost: s.RegenCost ?? 700,
				MemoryLobby: Array.isArray(s.MemoryLobby) ? (s.MemoryLobby[0] ?? 0) : 0,
				FavorStatType: s.FavorStatType ?? [],
				FavorStatValue: s.FavorStatValue ?? [],
				DefensePenetration: s.DefensePenetration1 ?? 0,
				FavorAlts: Array.isArray(s.FavorAlts) ? s.FavorAlts : [],
				FavorItemTags: Array.isArray(s.FavorItemTags) ? s.FavorItemTags : [],
				FavorItemUniqueTags: Array.isArray(s.FavorItemUniqueTags) ? s.FavorItemUniqueTags : [],
				FurnitureIds: furnitureIds,
				Skills: {
					Ex: slimSkill(skillsObj.Ex, `${s.PathName}.Ex`),
					Public: slimSkill(skillsObj.Public, `${s.PathName}.Public`),
					GearPublic: slimSkill(skillsObj.GearPublic, `${s.PathName}.GearPublic`),
					Passive: slimSkill(skillsObj.Passive, `${s.PathName}.Passive`),
					WeaponPassive: slimSkill(skillsObj.WeaponPassive, `${s.PathName}.WeaponPassive`),
					ExtraPassive: slimSkill(skillsObj.ExtraPassive, `${s.PathName}.ExtraPassive`)
				},
				Weapon:
					s.Weapon && s.Weapon.Name
						? {
								Name: jp.Weapon?.Name ?? s.Weapon.Name,
								Desc: jp.Weapon?.Desc ?? '',
								AdaptationType: s.Weapon.AdaptationType ?? '',
								AdaptationValue: s.Weapon.AdaptationValue ?? 0,
								AttackPower1: s.Weapon.AttackPower1 ?? 0,
								AttackPower100: s.Weapon.AttackPower100 ?? 0,
								MaxHP1: s.Weapon.MaxHP1 ?? 0,
								MaxHP100: s.Weapon.MaxHP100 ?? 0,
								HealPower1: s.Weapon.HealPower1 ?? 0,
								HealPower100: s.Weapon.HealPower100 ?? 0,
								Growth: s.Weapon.StatLevelUpType ?? 'Standard'
							}
						: null,
				Gear:
					s.Gear && s.Gear.Name
						? {
								Name: jp.Gear?.Name ?? s.Gear.Name,
								Desc: jp.Gear?.Desc ?? '',
								StatType: Array.isArray(s.Gear.StatType) ? s.Gear.StatType : [],
								StatValue: Array.isArray(s.Gear.StatValue) ? s.Gear.StatValue : []
							}
						: null
			};
		})
		.sort((a, b) => a.DefaultOrder - b.DefaultOrder);

	const itemsList = Array.isArray(itemsRaw) ? itemsRaw : Object.values(itemsRaw);
	const gifts = itemsList
		.filter((item) => item.Category === 'Favor')
		.map((item) => ({
			Id: item.Id,
			Name: item.Name ?? '',
			Desc: item.Desc ?? '',
			Rarity: item.Rarity ?? 'SR',
			Icon: item.Icon ?? '',
			ExpValue: item.ExpValue ?? 20,
			Tags: Array.isArray(item.Tags) ? item.Tags : []
		}));

	const furnitureList = Array.isArray(furnitureRaw) ? furnitureRaw : Object.values(furnitureRaw);
	const furniture = {};
	for (const f of furnitureList) {
		if (!usedFurnitureIds.has(f.Id)) continue;
		furniture[String(f.Id)] = {
			Id: f.Id,
			Name: f.Name ?? '',
			Desc: f.Desc ?? '',
			Rarity: f.Rarity ?? 'SSR',
			Icon: f.Icon ?? '',
			ComfortBonus: f.ComfortBonus ?? 0,
			Size: Array.isArray(f.Size) ? f.Size : [1, 1]
		};
	}

	// Mỗi loại trang bị có T1–T10; lấy giá trị ở cấp tối đa của từng bậc
	const equipment = {};
	for (const item of Object.values(equipmentRaw)) {
		if (item.Id >= 100000 || !item.Tier || !item.StatType?.length) continue;
		(equipment[item.Category] ??= [])[item.Tier - 1] = item.StatType.map((type, i) => [type, item.StatValue[i][1]]);
	}

	const localization = {
		School: locRaw.School ?? {},
		SchoolLong: locRaw.SchoolLong ?? {},
		Club: locRaw.Club ?? {},
		BuffName: locRaw.BuffName ?? {},
		Stat: locRaw.Stat ?? {}
	};

	const snapshot = {
		syncedAt: new Date().toISOString(),
		source: 'https://schaledb.com',
		model3dSource: {
			repo: models3dRaw.repo ?? 'kotonbu/BlueArchiveModels',
			commit: models3dRaw.commit ?? 'main'
		},
		studentCount: students.length,
		students,
		gifts,
		furniture,
		equipment,
		localization
	};

	await mkdir(dirname(OUT_PATH), { recursive: true });
	const serialized = JSON.stringify(snapshot);
	await writeFile(OUT_PATH, serialized, 'utf8');

	const with3dCount = students.filter((s) => Boolean(s.Model3d)).length;
	const sizeKb = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
	console.log(
		`Hoàn tất đồng bộ: ${students.length} học sinh (${with3dCount} có mô hình 3D GLB), ${gifts.length} quà tặng, ${Object.keys(furniture).length} nội thất Cafe (${sizeKb} KB) -> ${OUT_PATH}`
	);
	await reportMissingVietnamese(snapshot);
	const stale = Object.keys(SKILL_TIERS).filter((key) => !usedTiers.has(key));
	if (stale.length > 0) console.log(`skill-tiers.mjs: không còn kỹ năng ${stale.join(', ')}`);
	console.log(
		untiered.length === 0
			? 'Số liệu cường hóa của kỹ năng: đủ.'
			: `Số liệu cường hóa còn thiếu trong skill-tiers.mjs:\n  - ${untiered.join('\n  - ')}`
	);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
