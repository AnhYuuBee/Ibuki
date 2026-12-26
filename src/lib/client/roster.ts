import type { Text } from '#lib/core/lang';
import type { EquipmentTable, Trainee } from '#lib/core/stat-calculator';

export interface Roster {
	readonly names: readonly Text[];
	/** Cùng thứ tự với `names`. */
	readonly trainees: readonly Trainee[];
	readonly equipment: EquipmentTable;
}

let pending: Promise<Roster> | undefined;

/** Tải một lần cho cả phiên xem; hỏng mạng thì lần sau thử lại. */
export function loadRoster(): Promise<Roster> {
	pending ??= fetch('/chi-so.json')
		.then((res) => {
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			return res.json() as Promise<Roster>;
		})
		.catch((error) => {
			pending = undefined;
			throw error;
		});
	return pending;
}
