import type { PageServerLoad } from './$types';
import { parseCatalogUrl } from '#lib/core/catalog-url';
import { createListStudentsUseCase } from '#lib/application/use-cases/list-students';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

export const load: PageServerLoad = ({ url, locals }) => {
	const { filter } = parseCatalogUrl(url.searchParams);
	const { allStudents, options } = createListStudentsUseCase(getStudentRepository(locals.lang)).execute(filter);
	return { allStudents, options };
};
