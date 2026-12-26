import type { PageServerLoad } from './$types';
import { parseBook, parseSharedTeam, TEAMS_COOKIE } from '#lib/core/formation';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

/** Đội hình nằm trong cookie để server vẽ đúng ngay, làm mới trang không bị chớp sân trống. */
export const load: PageServerLoad = ({ cookies, locals, url }) => {
	const repository = getStudentRepository(locals.lang);
	const students = repository.getAllSummaries();
	const byId = new Map(students.map((s) => [s.id, s]));
	return {
		students,
		schools: repository.getFilterOptions().schools,
		book: parseBook(cookies.get(TEAMS_COOKIE), byId),
		shared: parseSharedTeam(url.searchParams, byId)
	};
};
