import type { EquipmentTable, Trainee } from './stat-calculator';

export type BulletType = 'Explosion' | 'Pierce' | 'Mystic' | 'Sonic';

export type ArmorType =
	| 'LightArmor'
	| 'HeavyArmor'
	| 'Unarmed'
	| 'ElasticArmor'
	| 'CompositeArmor';

export type SquadType = 'Main' | 'Support';

export type TacticRole = 'DamageDealer' | 'Tanker' | 'Supporter' | 'Healer' | 'Vehicle';

export type PositionType = 'Front' | 'Middle' | 'Back';

export type EquipmentType =
	| 'Hat'
	| 'Gloves'
	| 'Shoes'
	| 'Bag'
	| 'Badge'
	| 'Hairpin'
	| 'Charm'
	| 'Watch'
	| 'Necklace';

export type TerrainKey = 'Street' | 'Outdoor' | 'Indoor';

export type TerrainGrade = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS';

export type LimitedCategory = 0 | 1 | 2 | 3 | 4;

export type SortKey = 'default' | 'name' | 'rarity' | 'atk' | 'hp';

/** Giá trị thật của từng mức cường hóa; mỗi ô là danh sách giá trị theo cấp kỹ năng, rỗng là không có. */
export interface SkillTierTable {
	readonly title: string;
	readonly cols?: readonly string[];
	readonly rows: readonly { readonly label: string; readonly values: readonly (readonly string[])[] }[];
}

export type SkillType = 'Ex' | 'Public' | 'GearPublic' | 'Passive' | 'ExtraPassive';

export interface SkillData {
	readonly name: string;
	readonly desc: string;
	readonly parameters: readonly (readonly string[])[];
	readonly icon: string;
	readonly cost?: readonly number[];
	readonly range?: number;
	readonly knockbacks?: readonly number[];
	readonly tiers?: readonly SkillTierTable[];
	/** Thẻ EX không có hiệu ứng riêng mà cho chọn một trong các `extraSkills`. */
	readonly selectable?: boolean;
	/** Dạng khác hoặc kỹ năng đi kèm. */
	readonly extraSkills?: readonly ExtraSkill[];
}

export interface ExtraSkill extends SkillData {
	readonly type: SkillType;
	/** Nơi kéo thẻ vào để dùng được dạng này. */
	readonly selection?: 'Self' | 'Enemy';
}

export interface StudentSkills {
	readonly ex: SkillData | null;
	readonly normal: SkillData | null;
	readonly gearNormal: SkillData | null;
	readonly passive: SkillData | null;
	readonly weaponPassive: SkillData | null;
	readonly sub: SkillData | null;
}

export interface UniqueWeapon {
	readonly name: string;
	readonly desc: string;
	readonly weaponImg: string;
	readonly weaponType: string;
	readonly adaptationType: TerrainKey | '';
	readonly adaptationValue: number;
}

export interface BondGear {
	readonly name: string;
	readonly desc: string;
	readonly statSummary: readonly string[];
}

export interface GiftAffinity {
	readonly id: number;
	readonly name: string;
	readonly desc: string;
	readonly rarity: 'SR' | 'SSR';
	readonly icon: string;
	readonly tier: 'adored' | 'loved' | 'liked';
	readonly expBonus: number;
}

export interface CafeFurniture {
	readonly id: number;
	readonly name: string;
	readonly desc: string;
	readonly rarity: string;
	readonly icon: string;
	readonly comfortBonus: number;
	readonly size: readonly [number, number];
}

export interface StudentModel3D {
	readonly repo: string;
	readonly commit: string;
	readonly file: string;
	readonly size: number;
}

export interface StudentSummary {
	readonly id: number;
	readonly defaultOrder: number;
	readonly slug: string;
	/** Tên theo ngôn ngữ đang xem, gồm cả phiên bản: "Azusa (Đồ bơi)" hoặc "アズサ（水着）". */
	readonly name: string;
	readonly baseName: string;
	readonly variant: string;
	/** Tên ở hệ chữ còn lại: tiếng Nhật khi xem tiếng Việt, chữ Latin khi xem tiếng Nhật. */
	readonly altName: string;
	readonly fullName: string;
	readonly altFullName: string;
	readonly school: string;
	readonly schoolLabel: string;
	readonly club: string;
	readonly clubLabel: string;
	readonly starGrade: 1 | 2 | 3;
	readonly isLimited: LimitedCategory;
	readonly squadType: SquadType;
	readonly tacticRole: TacticRole;
	readonly position: PositionType;
	readonly bulletType: BulletType;
	readonly armorType: ArmorType;
	readonly weaponType: string;
	readonly streetAdaptation: number;
	readonly outdoorAdaptation: number;
	readonly indoorAdaptation: number;
	readonly maxHp100: number;
	readonly attackPower100: number;
	readonly model3d: StudentModel3D | null;
	readonly searchKeywords: string;
}

export interface StudentDetail extends StudentSummary {
	readonly devName: string;
	readonly schoolLongLabel: string;
	readonly cover: boolean;
	readonly equipment: readonly EquipmentType[];
	readonly collectionBg: string;
	readonly schoolYear: string;
	readonly age: string;
	readonly birthday: string;
	readonly heightMetric: string;
	readonly hobby: string;
	readonly voiceActor: string;
	readonly illustrator: string;
	readonly designer: string;
	readonly introQuote: string;
	readonly profileIntroduction: string;
	/** Dữ liệu để tính chỉ số theo cấp, sao, trang bị… */
	readonly trainee: Trainee;
	readonly equipmentTable: EquipmentTable;
	readonly ammoCount: number;
	readonly ammoCost: number;
	readonly hasMemoryLobby: boolean;
	readonly skills: StudentSkills;
	readonly weapon: UniqueWeapon | null;
	readonly gear: BondGear | null;
	readonly gifts: readonly GiftAffinity[];
	readonly furniture: readonly CafeFurniture[];
	readonly altVersions: readonly StudentSummary[];
	readonly clubmates: readonly StudentSummary[];
	readonly buffNames: Readonly<Record<string, string>>;
}

export interface StudentFilterQuery {
	readonly q: string;
	readonly school: string;
	readonly squad: SquadType | '';
	readonly role: TacticRole | '';
	readonly bullet: BulletType | '';
	readonly armor: ArmorType | '';
	readonly star: '' | '1' | '2' | '3';
	readonly position: PositionType | '';
	readonly limited: '' | '0' | '1' | '2' | '3' | '4';
	readonly sort: SortKey;
}

export interface FilterOptions {
	readonly schools: readonly { readonly value: string; readonly label: string; readonly count: number }[];
	readonly totalStudents: number;
}

export type SkillToken =
	| { readonly kind: 'text'; readonly value: string }
	| { readonly kind: 'param'; readonly value: string }
	| { readonly kind: 'buff'; readonly value: string }
	| { readonly kind: 'debuff'; readonly value: string }
	| { readonly kind: 'cc'; readonly value: string }
	| { readonly kind: 'special'; readonly value: string }
	| { readonly kind: 'bold'; readonly value: string; readonly tone?: 'mystic' | 'explosive' | 'piercing' }
	| { readonly kind: 'italic'; readonly value: string }
	| { readonly kind: 'newline' };
