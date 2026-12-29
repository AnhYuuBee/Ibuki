import type { PageServerLoad } from './$types';
import { RIVALS } from '#lib/core/chess/game';
import { ENTRY } from '#lib/core/chess/rules';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

/** Ván cờ nằm hết ở trình duyệt; server chỉ gửi hồ sơ của các quân và của hội trưởng đối thủ. */
export const load: PageServerLoad = ({ locals }) => {
	const repository = getStudentRepository(locals.lang);
	const byId = new Map(repository.getAllSummaries().map((s) => [s.id, s]));
	return {
		units: [...ENTRY.keys()].flatMap((id) => {
			const student = byId.get(id);
			const ex = repository.getBySlugOrId(String(id))?.skills.ex;
			return student ? [{ student, ex: ex?.name ?? '', exIcon: ex?.icon ?? '' }] : [];
		}),
		rivals: RIVALS.map(({ id }) => byId.get(id)!)
	};
};
