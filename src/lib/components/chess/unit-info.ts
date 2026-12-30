import { type Entry, ENTRY, GROUP, type Line } from '#lib/core/chess/rules';
import type { Group } from '#lib/core/chess/groups';
import type { Text } from '#lib/core/lang';
import type { StudentSummary } from '#lib/core/types';
import { t, tx } from '#lib/i18n';

/** Một quân cờ: hồ sơ học sinh kèm tên kỹ năng EX thật. */
export interface UnitInfo {
	readonly student: StudentSummary;
	readonly ex: string;
	readonly exIcon: string;
}
/** HP và năng lượng ngay lúc này của một em đang giao chiến. */
export interface Gauge {
	readonly hp: number;
	readonly maxHp: number;
	readonly mana: number;
	readonly maxMana: number;
}
export type Units = ReadonlyMap<number, UnitInfo>;

/** Tuyến trên màu cam, tuyến dưới màu xanh: dùng chung cho thẻ tuyển và bảng thông tin. */
export const LINE_COLOR: Readonly<Record<Line, string>> = { front: '#ffb15e', back: '#83d2ff' };
export const LINE_NAME: Readonly<Record<Line, Text>> = { front: { vi: 'Tuyến trên', ja: '前衛' }, back: { vi: 'Tuyến dưới', ja: '後衛' } };
export const LINE_NOTE: Readonly<Record<Line, Text>> = {
	front: { vi: 'Hợp nhất ở 2 hàng đầu', ja: '前の2列が最適' },
	back: { vi: 'Hợp nhất ở 2 hàng sau', ja: '後ろの2列が最適' }
};

export const entryOf = (id: number): Entry => ENTRY.get(id)!;
export const groupsOfUnit = (id: number): readonly Group[] => entryOf(id).groups.map((key) => GROUP.get(key)!);

/** Cho tên dài như "Shiroko*Terror" xuống dòng sau dấu sao thay vì gãy giữa chữ. */
export const wrapName = (name = ''): string => name.replace(/[*＊]/, '$&\u200b');
/** Tên ngắn: "Bắn tỉa", "Gehenna". */
export function groupName(group: Group, units: Units): string {
	if (group.name) return tx(group.name);
	for (const { student } of units.values()) if (student.school === group.key) return student.schoolLabel;
	return group.key;
}
/** Tên đứng một mình: "Khoa Bắn tỉa"; trường thì giữ nguyên tên. */
export const groupTitle = (group: Group, units: Units): string => (group.kind === 'school' ? groupName(group, units) : t(`Khoa ${groupName(group, units)}`, groupName(group, units)));
