import type {
	ArmorType,
	BulletType,
	EquipmentType,
	LimitedCategory,
	PositionType,
	SquadType,
	TacticRole,
	TerrainGrade,
	TerrainKey
} from './types';
import type { Text } from './lang';

export interface CombatMeta {
	readonly label: Text;
	/** Màu đặc của biểu tượng, theo bảng màu trong trò chơi nhưng sáng hơn cho hợp nền tối. */
	readonly solid: string;
	readonly badgeClass: string;
	readonly dotClass: string;
	readonly barClass: string;
}

export const BULLET_META: Record<BulletType, CombatMeta> = {
	Explosion: {
		label: { vi: 'Nổ', ja: '爆発' },
		solid: '#d0233a',
		badgeClass: 'bg-combat-explosive/12 text-combat-explosive border-combat-explosive/25',
		dotClass: 'bg-combat-explosive',
		barClass: 'bg-combat-explosive'
	},
	Pierce: {
		label: { vi: 'Xuyên giáp', ja: '貫通' },
		solid: '#c9791c',
		badgeClass: 'bg-combat-piercing/12 text-combat-piercing border-combat-piercing/25',
		dotClass: 'bg-combat-piercing',
		barClass: 'bg-combat-piercing'
	},
	Mystic: {
		label: { vi: 'Huyền bí', ja: '神秘' },
		solid: '#2580b8',
		badgeClass: 'bg-combat-mystic/12 text-combat-mystic border-combat-mystic/25',
		dotClass: 'bg-combat-mystic',
		barClass: 'bg-combat-mystic'
	},
	Sonic: {
		label: { vi: 'Chấn động', ja: '振動' },
		solid: '#a63cba',
		badgeClass: 'bg-combat-sonic/12 text-combat-sonic border-combat-sonic/25',
		dotClass: 'bg-combat-sonic',
		barClass: 'bg-combat-sonic'
	}
};

export const ARMOR_META: Record<ArmorType, CombatMeta> = {
	LightArmor: {
		label: { vi: 'Giáp nhẹ', ja: '軽装備' },
		solid: '#d0233a',
		badgeClass: 'bg-combat-explosive/12 text-combat-explosive border-combat-explosive/25',
		dotClass: 'bg-combat-explosive',
		barClass: 'bg-combat-explosive'
	},
	HeavyArmor: {
		label: { vi: 'Giáp nặng', ja: '重装甲' },
		solid: '#c9791c',
		badgeClass: 'bg-combat-piercing/12 text-combat-piercing border-combat-piercing/25',
		dotClass: 'bg-combat-piercing',
		barClass: 'bg-combat-piercing'
	},
	Unarmed: {
		label: { vi: 'Giáp đặc biệt', ja: '特殊装甲' },
		solid: '#2580b8',
		badgeClass: 'bg-combat-mystic/12 text-combat-mystic border-combat-mystic/25',
		dotClass: 'bg-combat-mystic',
		barClass: 'bg-combat-mystic'
	},
	ElasticArmor: {
		label: { vi: 'Giáp đàn hồi', ja: '弾力装甲' },
		solid: '#a63cba',
		badgeClass: 'bg-combat-sonic/12 text-combat-sonic border-combat-sonic/25',
		dotClass: 'bg-combat-sonic',
		barClass: 'bg-combat-sonic'
	},
	CompositeArmor: {
		label: { vi: 'Giáp hỗn hợp', ja: '複合装甲' },
		solid: '#15908a',
		badgeClass: 'bg-teal-500/12 text-teal-300 border-teal-500/25',
		dotClass: 'bg-teal-400',
		barClass: 'bg-teal-400'
	}
};

export const SQUAD_META: Record<SquadType, { readonly label: Text; readonly badgeClass: string }> =
	{
		Main: {
			label: { vi: 'Striker', ja: 'STRIKER' },
			badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/25'
		},
		Support: {
			label: { vi: 'Special', ja: 'SPECIAL' },
			badgeClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/25'
		}
	};

export const ROLE_META: Record<TacticRole, { readonly label: Text }> = {
	DamageDealer: { label: { vi: 'Tấn công', ja: 'アタッカー' } },
	Tanker: { label: { vi: 'Chống chịu', ja: 'タンク' } },
	Supporter: { label: { vi: 'Hỗ trợ', ja: 'サポーター' } },
	Healer: { label: { vi: 'Hồi phục', ja: 'ヒーラー' } },
	Vehicle: { label: { vi: 'Chi viện cơ giới', ja: 'T.S.' } }
};

export const POSITION_META: Record<PositionType, { readonly label: Text }> =
	{
		Front: { label: { vi: 'Tuyến đầu', ja: 'FRONT' } },
		Middle: { label: { vi: 'Tuyến giữa', ja: 'MIDDLE' } },
		Back: { label: { vi: 'Tuyến sau', ja: 'BACK' } }
	};

export const LIMITED_META: Record<
	LimitedCategory,
	{ readonly label: Text; readonly badgeClass: string }
> = {
	0: { label: { vi: 'Thường trực', ja: '恒常' }, badgeClass: 'bg-muted text-muted-foreground border-border' },
	1: {
		label: { vi: 'Giới hạn', ja: '限定' },
		badgeClass: 'bg-amber-500/14 text-amber-700 dark:text-amber-300 border-amber-500/35'
	},
	2: {
		label: { vi: 'Sự kiện', ja: 'イベント' },
		badgeClass: 'bg-teal-500/14 text-teal-700 dark:text-teal-300 border-teal-500/35'
	},
	3: {
		label: { vi: 'Giới hạn lễ hội', ja: 'フェス限定' },
		badgeClass: 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30'
	},
	4: {
		label: { vi: 'Lưu trữ', ja: 'アーカイブ' },
		badgeClass: 'bg-muted text-foreground border-border'
	}
};

/** Các nhóm có hiệu ứng riêng trên thẻ; thường trực và lưu trữ thì để yên. */
export type ShinyTier = 'event' | 'limited' | 'fes';
export const SHINY_TIER: Readonly<Partial<Record<LimitedCategory, ShinyTier>>> = { 1: 'limited', 2: 'event', 3: 'fes' };

export const TERRAIN_META: Record<TerrainKey, { readonly label: Text }> =
	{
		Street: { label: { vi: 'Đô thị', ja: '市街地' } },
		Outdoor: { label: { vi: 'Ngoài trời', ja: '屋外' } },
		Indoor: { label: { vi: 'Trong nhà', ja: '屋内' } }
	};

export const EQUIPMENT_META: Record<EquipmentType, { readonly label: Text }> =
	{
		Hat: { label: { vi: 'Mũ', ja: '帽子' } },
		Gloves: { label: { vi: 'Găng tay', ja: 'グローブ' } },
		Shoes: { label: { vi: 'Giày', ja: 'シューズ' } },
		Bag: { label: { vi: 'Túi xách', ja: 'バッグ' } },
		Badge: { label: { vi: 'Huy hiệu', ja: 'バッジ' } },
		Hairpin: { label: { vi: 'Kẹp tóc', ja: 'ヘアピン' } },
		Charm: { label: { vi: 'Bùa hộ mệnh', ja: 'お守り' } },
		Watch: { label: { vi: 'Đồng hồ', ja: '腕時計' } },
		Necklace: { label: { vi: 'Vòng cổ', ja: 'ネックレス' } }
	};

const TERRAIN_GRADES: readonly TerrainGrade[] = ['D', 'C', 'B', 'A', 'S', 'SS'];

export function getTerrainGrade(value: number): TerrainGrade {
	const clamped = Math.max(0, Math.min(5, Math.round(value)));
	return TERRAIN_GRADES[clamped] ?? 'B';
}

export function getTerrainGradeClass(grade: TerrainGrade): string {
	switch (grade) {
		case 'SS':
			return 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/35';
		case 'S':
			return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
		case 'A':
			return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
		case 'B':
			return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25';
		case 'C':
			return 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25';
		case 'D':
			return 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';
	}
}
