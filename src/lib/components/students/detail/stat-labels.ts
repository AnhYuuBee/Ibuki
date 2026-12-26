import { num, t } from '#lib/i18n';
import type { StatBonus } from '#lib/core/stat-calculator';

const LABELS: Readonly<Record<string, readonly [vi: string, ja: string]>> = {
	MaxHP: ['HP', '最大HP'],
	AttackPower: ['Tấn công', '攻撃力'],
	DefensePower: ['Phòng thủ', '防御力'],
	HealPower: ['Hồi phục', '治癒力'],
	AccuracyPoint: ['Chính xác', '命中値'],
	DodgePoint: ['Né tránh', '回避値'],
	CriticalPoint: ['Chí mạng', '会心値'],
	CriticalDamageRate: ['Sát thương chí mạng', '会心ダメージ率'],
	StabilityPoint: ['Ổn định', '安定値'],
	Range: ['Tầm bắn', '射程距離'],
	RegenCost: ['Hồi Cost', 'コスト回復力'],
	AttackSpeed: ['Tốc độ đánh', '攻撃速度'],
	MoveSpeed: ['Tốc độ di chuyển', '移動速度'],
	OppressionPower: ['Sức khống chế', 'CC強化力'],
	OppressionResist: ['Kháng khống chế', 'CC抵抗力'],
	CriticalChanceResistPoint: ['Kháng chí mạng', '会心抵抗値'],
	CriticalDamageResistRate: ['Kháng sát thương chí mạng', '会心ダメージ抵抗率'],
	HealEffectivenessRate: ['Hiệu quả được hồi máu', '被回復率'],
	HealRate: ['Hiệu quả hồi máu', '与回復率'],
	DefensePenetration: ['Xuyên phòng thủ', '防御貫通値'],
	EnhanceExplosionRate: ['Hiệu quả Nổ', '爆発特効'],
	EnhanceMysticRate: ['Hiệu quả Huyền bí', '神秘特効']
};
/** Các chỉ số này ghi theo phần vạn. */
const isRate = (stat: string) => stat.endsWith('Rate') || stat === 'AttackSpeed';

export const statLabel = (stat: string) => (LABELS[stat] ? t(...LABELS[stat]) : stat);
export const statText = (stat: string, value: number) => (isRate(stat) ? `${num(value / 100)}%` : num(value));

export function bonusText([type, value]: StatBonus): string {
	const [stat, kind] = type.split('_');
	// Dấu cách không ngắt, để con số không rớt một mình xuống dòng
	return `${statLabel(stat)}\u00a0+${kind === 'Coefficient' ? `${num(value / 100)}%` : statText(stat, value)}`;
}
