import type { BondCurve, EquipmentTable, StatBonus, Trainee } from '#lib/core/stat-calculator';
import type { StudentRepository } from '#lib/application/ports/student-repository';
import { matchFavoriteGifts, type RawGiftItem } from '#lib/core/gift-matcher';
import type {
	ArmorType,
	BondGear,
	BulletType,
	CafeFurniture,
	EquipmentType,
	ExtraSkill,
	FilterOptions,
	LimitedCategory,
	PositionType,
	SkillData,
	SkillType,
	SquadType,
	StudentDetail,
	StudentSummary,
	TacticRole,
	TerrainKey
} from '#lib/core/types';
import type { Lang, Text } from '#lib/core/lang';
import * as vi from './vietnamese';
import rawSnapshot from './data/schaledb-snapshot.json';

interface RawSkill {
	readonly Name: string;
	readonly Desc: string;
	readonly Parameters: readonly (readonly string[])[];
	readonly Icon: string;
	readonly Cost?: readonly number[];
	readonly Range?: number;
	readonly Knockbacks?: readonly number[];
	readonly Tiers?: readonly {
		readonly Title: Text;
		readonly Cols?: readonly Text[];
		readonly Rows: readonly { readonly Label: Text; readonly Values: readonly (readonly string[])[] }[];
	}[];
	readonly Selectable?: boolean;
	readonly ExtraSkills?: readonly RawExtraSkill[];
}

interface RawExtraSkill extends RawSkill {
	readonly Type: SkillType;
	readonly Selection?: ExtraSkill['selection'];
}

interface RawStudent {
	readonly Id: number;
	readonly DefaultOrder: number;
	readonly PathName: string;
	readonly DevName: string;
	readonly Model3d?: {
		readonly File: string;
		readonly Size: number;
	} | null;
	readonly Name: string;
	readonly NameJp: string;
	readonly FamilyName: string;
	readonly PersonalName: string;
	readonly FamilyNameJp: string;
	readonly PersonalNameJp: string;
	readonly SearchTags: readonly string[];
	readonly School: string;
	readonly Club: string;
	readonly StarGrade: number;
	readonly IsLimited: number;
	readonly SquadType: string;
	readonly TacticRole: string;
	readonly Position: string;
	readonly BulletType: string;
	readonly ArmorType: string;
	readonly StreetBattleAdaptation: number;
	readonly OutdoorBattleAdaptation: number;
	readonly IndoorBattleAdaptation: number;
	readonly WeaponType: string;
	readonly WeaponImg: string;
	readonly Cover: boolean;
	readonly Equipment: readonly string[];
	readonly CollectionBG: string;
	readonly SchoolYear: string;
	readonly CharacterAge: string;
	readonly BirthDay: string;
	readonly CharHeightMetric: string;
	readonly Hobby: string;
	readonly CharacterVoice: string;
	readonly CharacterVoiceJp: string;
	readonly Illustrator: string;
	readonly IllustratorJp: string;
	readonly Designer: string;
	readonly DesignerJp: string;
	readonly CharacterSSRNew: string;
	readonly ProfileIntroduction: string;
	readonly MaxHP1: number;
	readonly MaxHP100: number;
	readonly AttackPower1: number;
	readonly AttackPower100: number;
	readonly DefensePower1: number;
	readonly DefensePower100: number;
	readonly HealPower1: number;
	readonly HealPower100: number;
	readonly AccuracyPoint: number;
	readonly DodgePoint: number;
	readonly CriticalPoint: number;
	readonly CriticalDamageRate: number;
	readonly StabilityPoint: number;
	readonly Range: number;
	readonly AmmoCount: number;
	readonly AmmoCost: number;
	readonly RegenCost: number;
	readonly MemoryLobby: number;
	readonly FavorStatType: readonly [string, string];
	readonly FavorStatValue: readonly (readonly [number, number])[];
	readonly DefensePenetration: number;
	readonly FavorAlts: readonly number[];
	readonly FavorItemTags: readonly string[];
	readonly FavorItemUniqueTags: readonly string[];
	readonly FurnitureIds: readonly number[];
	readonly Skills: {
		readonly Ex: RawSkill | null;
		readonly Public: RawSkill | null;
		readonly GearPublic: RawSkill | null;
		readonly Passive: RawSkill | null;
		readonly WeaponPassive: RawSkill | null;
		readonly ExtraPassive: RawSkill | null;
	};
	readonly Weapon: {
		readonly Name: string;
		readonly Desc: string;
		readonly AdaptationType: string;
		readonly AdaptationValue: number;
		readonly AttackPower1: number;
		readonly AttackPower100: number;
		readonly MaxHP1: number;
		readonly MaxHP100: number;
		readonly HealPower1: number;
		readonly HealPower100: number;
		readonly Growth: string;
	} | null;
	readonly Gear: {
		readonly Name: string;
		readonly Desc: string;
		readonly StatType: readonly string[];
		readonly StatValue: readonly (readonly number[])[];
	} | null;
}

interface RawFurniture {
	readonly Id: number;
	readonly Name: string;
	readonly Desc: string;
	readonly Rarity: string;
	readonly Icon: string;
	readonly ComfortBonus: number;
	readonly Size: readonly number[];
}

interface RawSnapshot {
	readonly model3dSource?: {
		readonly repo: string;
		readonly commit: string;
	};
	readonly students: readonly RawStudent[];
	readonly gifts: readonly RawGiftItem[];
	readonly furniture: Readonly<Record<string, RawFurniture>>;
	readonly equipment: Readonly<Record<string, readonly (readonly StatBonus[])[]>>;
	readonly localization: {
		readonly School: Readonly<Record<string, string>>;
		readonly SchoolLong: Readonly<Record<string, string>>;
		readonly Club: Readonly<Record<string, string>>;
		readonly BuffName: Readonly<Record<string, string>>;
		readonly Stat: Readonly<Record<string, string>>;
	};
}

const snapshot = rawSnapshot as unknown as RawSnapshot;

/** Chỉ số mọi học sinh đều như nhau nên dữ liệu gốc không ghi; tỉ lệ tính theo phần vạn. */
const COMMON_STATS = {
	OppressionPower: 100,
	OppressionResist: 100,
	AttackSpeed: 10000,
	MoveSpeed: 200,
	CriticalChanceResistPoint: 100,
	CriticalDamageResistRate: 5000,
	HealRate: 10000,
	HealEffectivenessRate: 10000,
	EnhanceExplosionRate: 10000,
	EnhanceMysticRate: 10000
};

/** Bảng chữ dùng chung của từng ngôn ngữ; tiếng Việt thiếu mục nào thì lấy tiếng Nhật. */
const { localization } = snapshot;
const LABELS: Readonly<Record<Lang, RawSnapshot['localization']>> = {
	ja: { ...localization, Club: { ...localization.Club, EmptyClub: '無所属' } },
	vi: {
		School: { ...localization.School, ...vi.glossary.School },
		SchoolLong: { ...localization.SchoolLong, ...vi.glossary.SchoolLong },
		Club: { ...localization.Club, ...vi.glossary.Club },
		BuffName: vi.buffNames(localization.BuffName),
		Stat: { ...localization.Stat, ...vi.glossary.Stat }
	}
};

/** SchaleDB ghi "-" cho mục chưa công bố. */
const known = (value: string) => (value === '-' ? '' : value.trim());

function mapSkill(raw: RawSkill, lang: Lang): SkillData {
	const isVi = lang === 'vi';
	return {
		name: isVi ? vi.skillName(raw.Name) : raw.Name,
		// Dấu "/" cuối dòng là ký hiệu ngắt câu riêng của SchaleDB
		desc: isVi ? vi.skillDesc(raw.Desc) : raw.Desc.replace(/\s*\/[ \t]*(?=\n|$)/g, '').replace(/^\//gm, ''),
		parameters: raw.Parameters.map((levels) =>
			levels.map((value) => (isVi ? vi.skillParam(value) : value.replace(/^\/\n/, '\n')))
		),
		icon: raw.Icon,
		cost: raw.Cost,
		range: raw.Range,
		knockbacks: raw.Knockbacks,
		tiers: raw.Tiers?.map((table) => ({
			title: table.Title[lang],
			cols: table.Cols?.map((col) => col[lang]),
			rows: table.Rows.map((row) => ({
				label: row.Label[lang],
				values: isVi ? row.Values.map((levels) => levels.map(vi.skillParam)) : row.Values
			}))
		})),
		selectable: raw.Selectable,
		extraSkills: raw.ExtraSkills?.map((extra) => ({ ...mapSkill(extra, lang), type: extra.Type, selection: extra.Selection }))
	};
}

function mapGear(raw: RawStudent, lang: Lang): BondGear | null {
	const gear = raw.Gear;
	if (!gear || !gear.Name) return null;
	const text = lang === 'vi' ? vi.studentText(raw.PathName) : {};
	const statSummary = gear.StatType.map((type, idx) => {
		const maxVal = gear.StatValue[idx]?.at(-1) ?? 0;
		const key = type.replace(/_(Base|Coefficient)$/i, '');
		const label = LABELS[lang].Stat[key] ?? key;
		return `${label} ${type.endsWith('_Coefficient') ? `+${(maxVal / 100).toFixed(1)}%` : `+${maxVal}`}`;
	});
	return { name: text.gearName ?? gear.Name, desc: text.gearDesc ?? gear.Desc, statSummary };
}

function normalizeSlug(pathName: string): string {
	return pathName.toLowerCase();
}

const toHiragana = (s: string) =>
	s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const stripAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd');

/** Phiên bản mới thường chưa có tên lồng tiếng chữ Latin; mượn từ phiên bản khác cùng người lồng tiếng. */
const LATIN_VOICES = new Map(
	snapshot.students.filter((s) => /^[\x20-\x7e]+$/.test(s.CharacterVoice)).map((s) => [s.CharacterVoiceJp, s.CharacterVoice])
);
const latinVoice = (raw: RawStudent) => LATIN_VOICES.get(raw.CharacterVoiceJp) ?? raw.CharacterVoice;

/** Tìm được bằng cả hai ngôn ngữ, gõ không dấu và gõ hiragana cũng ra. */
function toSearchKeywords(raw: RawStudent, variantVi: string): string {
	const labels = (lang: Lang) => [LABELS[lang].School[raw.School], LABELS[lang].Club[raw.Club]];
	const viWords = [...labels('vi'), variantVi].filter(Boolean).join(' ');
	return [
		raw.Name,
		raw.NameJp,
		toHiragana(raw.NameJp),
		raw.FamilyName,
		raw.PersonalName,
		raw.FamilyNameJp,
		viWords,
		stripAccents(viWords),
		...labels('ja'),
		raw.WeaponType,
		...raw.SearchTags
	]
		.join(' ')
		.toLowerCase();
}

function toSummary(raw: RawStudent, lang: Lang): StudentSummary {
	const isVi = lang === 'vi';
	const latin = vi.splitName(raw.Name, raw.NameJp);
	const jaVariant = raw.NameJp.match(/（(.+)）$/)?.[1] ?? '';
	const jaBase = raw.NameJp.replace(/（.+）$/, '');
	const latinFull = [raw.FamilyName, raw.PersonalName].filter(Boolean).join(' ') || latin.base;
	const jaFull = [raw.FamilyNameJp, raw.PersonalNameJp].filter(Boolean).join(' ') || jaBase;

	return {
		id: raw.Id,
		defaultOrder: raw.DefaultOrder,
		slug: normalizeSlug(raw.PathName),
		name: isVi ? (latin.variant ? `${latin.base} (${latin.variant})` : latin.base) : raw.NameJp,
		baseName: isVi ? latin.base : jaBase,
		variant: isVi ? latin.variant : jaVariant,
		altName: isVi ? raw.NameJp : latin.base,
		fullName: isVi ? latinFull : jaFull,
		altFullName: isVi ? jaFull : latinFull,
		school: raw.School,
		schoolLabel: LABELS[lang].School[raw.School] ?? raw.School,
		club: raw.Club,
		clubLabel: LABELS[lang].Club[raw.Club] ?? raw.Club,
		starGrade: (Math.max(1, Math.min(3, raw.StarGrade)) as 1 | 2 | 3),
		isLimited: (Math.max(0, Math.min(4, raw.IsLimited)) as LimitedCategory),
		squadType: (raw.SquadType === 'Support' ? 'Support' : 'Main') as SquadType,
		tacticRole: raw.TacticRole as TacticRole,
		position: raw.Position as PositionType,
		bulletType: raw.BulletType as BulletType,
		armorType: raw.ArmorType as ArmorType,
		weaponType: raw.WeaponType,
		streetAdaptation: raw.StreetBattleAdaptation,
		outdoorAdaptation: raw.OutdoorBattleAdaptation,
		indoorAdaptation: raw.IndoorBattleAdaptation,
		maxHp100: raw.MaxHP100,
		attackPower100: raw.AttackPower100,
		model3d:
			raw.Model3d && snapshot.model3dSource
				? {
						repo: snapshot.model3dSource.repo,
						commit: snapshot.model3dSource.commit,
						file: raw.Model3d.File,
						size: raw.Model3d.Size
					}
				: null,
		searchKeywords: toSearchKeywords(raw, latin.variant)
	};
}

const toBondCurve = (raw: RawStudent): BondCurve => ({ stats: raw.FavorStatType, perLevel: raw.FavorStatValue });

function toTrainee(raw: RawStudent, rawById: ReadonlyMap<number, RawStudent>): Trainee {
	const { Weapon: weapon, Gear: gear } = raw;
	return {
		starGrade: raw.StarGrade as Trainee['starGrade'],
		main: {
			MaxHP: [raw.MaxHP1, raw.MaxHP100],
			AttackPower: [raw.AttackPower1, raw.AttackPower100],
			DefensePower: [raw.DefensePower1, raw.DefensePower100],
			HealPower: [raw.HealPower1, raw.HealPower100]
		},
		flat: {
			AccuracyPoint: raw.AccuracyPoint,
			DodgePoint: raw.DodgePoint,
			CriticalPoint: raw.CriticalPoint,
			CriticalDamageRate: raw.CriticalDamageRate,
			StabilityPoint: raw.StabilityPoint,
			Range: raw.Range,
			RegenCost: raw.RegenCost,
			DefensePenetration: raw.DefensePenetration,
			...COMMON_STATS
		},
		weapon: weapon && {
			growth: weapon.Growth,
			main: {
				MaxHP: [weapon.MaxHP1, weapon.MaxHP100],
				AttackPower: [weapon.AttackPower1, weapon.AttackPower100],
				HealPower: [weapon.HealPower1, weapon.HealPower100]
			}
		},
		equipment: raw.Equipment as readonly EquipmentType[],
		gear: gear?.StatType.map((type, i) => [type, gear.StatValue[i]?.at(-1) ?? 0] as const) ?? [],
		bond: toBondCurve(raw),
		altBonds: raw.FavorAlts.map((id) => rawById.get(id))
			.filter((alt): alt is RawStudent => Boolean(alt))
			.map(toBondCurve)
	};
}

function formatBirthday(monthDay: string, lang: Lang): string {
	const [month, day] = monthDay.split('/');
	if (!day) return '';
	return lang === 'vi' ? `${day} tháng ${month}` : `${month}月${day}日`;
}

class SchaleDbStudentRepository implements StudentRepository {
	private readonly summaries: readonly StudentSummary[];
	private readonly rawBySlug = new Map<string, RawStudent>();
	private readonly rawById = new Map<number, RawStudent>();
	private readonly summaryById = new Map<number, StudentSummary>();
	private readonly filterOptions: FilterOptions;

	constructor(private readonly lang: Lang) {
		const summaries: StudentSummary[] = [];
		const schoolCounts = new Map<string, number>();

		for (const raw of snapshot.students) {
			const summary = toSummary(raw, lang);
			summaries.push(summary);
			this.rawBySlug.set(summary.slug, raw);
			this.rawById.set(raw.Id, raw);
			this.summaryById.set(raw.Id, summary);
			schoolCounts.set(raw.School, (schoolCounts.get(raw.School) ?? 0) + 1);
		}

		this.summaries = summaries;

		const schools = [...schoolCounts.entries()]
			.map(([value, count]) => ({
				value,
				label: LABELS[lang].School[value] ?? value,
				count
			}))
			.sort((a, b) => b.count - a.count);

		this.filterOptions = {
			schools,
			totalStudents: summaries.length
		};
	}

	getAllSummaries(): readonly StudentSummary[] {
		return this.summaries;
	}

	getTrainees(): readonly Trainee[] {
		return snapshot.students.map((raw) => toTrainee(raw, this.rawById));
	}

	getEquipmentTable(): EquipmentTable {
		return snapshot.equipment;
	}

	getFilterOptions(): FilterOptions {
		return this.filterOptions;
	}

	getFeaturedSlugs(): readonly string[] {
		return [
			'ibuki_swimsuit',
			'ibuki',
			'hina_swimsuit',
			'mika_swimsuit',
			'mika',
			'hoshino_battle_dealer',
			'shiroko_terror',
			'kisaki',
			'seia_swimsuit',
			'rio'
		];
	}

	getBySlugOrId(slugOrId: string): StudentDetail | null {
		const normalized = slugOrId.trim().toLowerCase();
		const numericId = /^\d+$/.test(normalized) ? Number(normalized) : null;
		const raw =
			this.rawBySlug.get(normalized) ??
			(numericId !== null ? this.rawById.get(numericId) : undefined);

		if (!raw) return null;
		const summary = this.summaryById.get(raw.Id);
		if (!summary) return null;

		const altVersions = raw.FavorAlts.map((altId) => this.summaryById.get(altId)).filter(
			(s): s is StudentSummary => Boolean(s)
		);

		const clubmates = this.summaries
			.filter(
				(s) =>
					s.id !== raw.Id &&
					!raw.FavorAlts.includes(s.id) &&
					s.school === raw.School &&
					(raw.Club ? s.club === raw.Club : true)
			)
			.slice(0, 6);

		const { lang } = this;
		const isVi = lang === 'vi';
		const text = isVi ? vi.studentText(raw.PathName) : {};

		const gifts = matchFavoriteGifts(raw.FavorItemTags, raw.FavorItemUniqueTags, snapshot.gifts).map(
			(gift) => ({ ...gift, ...(isVi ? vi.giftText(gift.id) : null) })
		);

		const furniture: CafeFurniture[] = raw.FurnitureIds.map((fid) => snapshot.furniture[String(fid)])
			.filter((f): f is RawFurniture => Boolean(f))
			.map((f) => ({
				id: f.Id,
				name: (isVi && vi.furnitureText(f.Id)?.name) || f.Name,
				desc: (isVi && vi.furnitureText(f.Id)?.desc) || f.Desc,
				rarity: f.Rarity,
				icon: f.Icon,
				comfortBonus: f.ComfortBonus,
				size: [f.Size[0] ?? 1, f.Size[1] ?? 1] as const
			}));

		return {
			...summary,
			devName: raw.DevName,
			schoolLongLabel: LABELS[lang].SchoolLong[raw.School] ?? summary.schoolLabel,
			cover: raw.Cover,
			equipment: raw.Equipment as readonly EquipmentType[],
			collectionBg: raw.CollectionBG,
			schoolYear: known(isVi ? vi.schoolYear(raw.SchoolYear) : raw.SchoolYear),
			age: known(isVi ? vi.age(raw.CharacterAge) : raw.CharacterAge),
			birthday: formatBirthday(raw.BirthDay, lang),
			heightMetric: known(isVi ? vi.height(raw.CharHeightMetric) : raw.CharHeightMetric),
			hobby: known(text.hobby ?? raw.Hobby),
			voiceActor: known(isVi ? latinVoice(raw) : raw.CharacterVoiceJp),
			illustrator: known(isVi ? raw.Illustrator : raw.IllustratorJp),
			designer: known(isVi ? raw.Designer : raw.DesignerJp),
			introQuote: text.quote ?? raw.CharacterSSRNew,
			profileIntroduction: text.intro ?? raw.ProfileIntroduction,
			trainee: toTrainee(raw, this.rawById),
			equipmentTable: Object.fromEntries(raw.Equipment.map((type) => [type, snapshot.equipment[type]])),
			ammoCount: raw.AmmoCount,
			ammoCost: raw.AmmoCost,
			hasMemoryLobby: raw.MemoryLobby > 0,
			skills: {
				ex: raw.Skills.Ex && mapSkill(raw.Skills.Ex, lang),
				normal: raw.Skills.Public && mapSkill(raw.Skills.Public, lang),
				gearNormal: raw.Skills.GearPublic && mapSkill(raw.Skills.GearPublic, lang),
				passive: raw.Skills.Passive && mapSkill(raw.Skills.Passive, lang),
				weaponPassive: raw.Skills.WeaponPassive && mapSkill(raw.Skills.WeaponPassive, lang),
				sub: raw.Skills.ExtraPassive && mapSkill(raw.Skills.ExtraPassive, lang)
			},
			weapon: raw.Weapon
				? {
						name: text.weaponName ?? raw.Weapon.Name,
						desc: text.weaponDesc ?? raw.Weapon.Desc,
						weaponImg: raw.WeaponImg,
						weaponType: raw.WeaponType,
						adaptationType: (raw.Weapon.AdaptationType || '') as TerrainKey | '',
						adaptationValue: raw.Weapon.AdaptationValue
					}
				: null,
			gear: mapGear(raw, lang),
			gifts,
			furniture,
			altVersions,
			clubmates,
			buffNames: LABELS[lang].BuffName
		};
	}
}

const repositories = new Map<Lang, StudentRepository>();

export function getStudentRepository(lang: Lang): StudentRepository {
	let repository = repositories.get(lang);
	if (!repository) repositories.set(lang, (repository = new SchaleDbStudentRepository(lang)));
	return repository;
}
