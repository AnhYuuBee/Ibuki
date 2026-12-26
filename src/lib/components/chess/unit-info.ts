import type { Text } from '#lib/core/lang';
import { ENTRY, TRAIT, type Entry, type TraitRule } from '#lib/core/chess/rules';
import type { StudentSummary } from '#lib/core/types';
import { tx } from '#lib/i18n';

/** Một quân cờ: hồ sơ học sinh kèm tên kỹ năng EX thật. */
export interface UnitInfo {
	readonly student: StudentSummary;
	readonly ex: string;
	readonly exIcon: string;
}
export type Units = ReadonlyMap<number, UnitInfo>;

export const entryOf = (id: number): Entry => ENTRY.get(id)!;
export const jobLabel = (id: number): string => tx(TRAIT.get(entryOf(id).job)!.label as Text);

export function traitName(rule: TraitRule, units: Units): string {
	if (rule.label) return tx(rule.label);
	for (const { student } of units.values()) if (student.school === rule.key) return student.schoolLabel;
	return rule.key;
}
/** Điền giá trị của từng mốc vào câu mô tả: "12/28/50%". `tier` là mốc đang có hiệu lực. */
export function traitText(rule: TraitRule, tier = 0): string {
	const values = tier > 0 ? String(rule.values[tier - 1]) : rule.values.join('/');
	return tx(rule.text).replaceAll('{}', values);
}
