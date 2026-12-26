import type { StudentDetail } from '#lib/core/types';
import type { StudentRepository } from '#lib/application/ports/student-repository';

export function createGetStudentDetailUseCase(repository: StudentRepository) {
	return {
		execute(slugOrId: string): StudentDetail | null {
			return repository.getBySlugOrId(slugOrId);
		}
	};
}
