import { type Entry, ENTRY, GROUP } from '#lib/core/chess/rules';
import type { Group } from '#lib/core/chess/groups';
import type { StudentSummary } from '#lib/core/types';
import { t, tx } from '#lib/i18n';

/** Một quân cờ: hồ sơ học sinh kèm tên kỹ năng EX thật. */
export interface UnitInfo {
	readonly student: StudentSummary;
	readonly ex: string;
	readonly exIcon: string;
}
export type Units = ReadonlyMap<number, UnitInfo>;

export const entryOf = (id: number): Entry => ENTRY.get(id)!;
export const groupsOfUnit = (id: number): readonly Group[] => entryOf(id).groups.map((key) => GROUP.get(key)!);

/** Tên ngắn: "Bắn tỉa", "Gehenna". */
export function groupName(group: Group, units: Units): string {
	if (group.name) return tx(group.name);
	for (const { student } of units.values()) if (student.school === group.key) return student.schoolLabel;
	return group.key;
}
/** Tên đứng một mình: "Khoa Bắn tỉa"; trường thì giữ nguyên tên. */
export const groupTitle = (group: Group, units: Units): string => (group.kind === 'school' ? groupName(group, units) : t(`Khoa ${groupName(group, units)}`, groupName(group, units)));
