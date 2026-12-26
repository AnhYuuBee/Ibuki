import type { PageServerLoad } from './$types';
import { getVietnamDateKey, pickDailyCafeVisitors } from '#lib/core/cafe-rotation';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

export const load: PageServerLoad = ({ url, locals }) => {
	const studentRepository = getStudentRepository(locals.lang);
	const allStudents = studentRepository.getAllSummaries();
	const cafeDateKey = getVietnamDateKey();
	const invitedSlug = url.searchParams.get('moi');
	return {
		allStudents,
		cafeDateKey,
		totalSchools: studentRepository.getFilterOptions().schools.length,
		dailyCafeVisitors: pickDailyCafeVisitors(allStudents, cafeDateKey, 5, 0),
		invited: allStudents.find((s) => s.slug === invitedSlug) ?? null
	};
};
