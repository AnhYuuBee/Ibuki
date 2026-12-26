import type { EquipmentTable, Trainee } from '#lib/core/stat-calculator';
import type { FilterOptions, StudentDetail, StudentSummary } from '#lib/core/types';

export interface StudentRepository {
	getAllSummaries(): readonly StudentSummary[];
	/** Dữ liệu tính chỉ số của mọi học sinh, cùng thứ tự với getAllSummaries(). */
	getTrainees(): readonly Trainee[];
	getEquipmentTable(): EquipmentTable;
	getBySlugOrId(slugOrId: string): StudentDetail | null;
	getFilterOptions(): FilterOptions;
	getFeaturedSlugs(): readonly string[];
}
