import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { studentSlugSchema } from '#lib/application/schemas/student-slug-schema';
import { createGetStudentDetailUseCase } from '#lib/application/use-cases/get-student-detail';
import { getSchoolColor } from '#lib/core/star-map';
import type { StudentSummary } from '#lib/core/types';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

const toNeighbor = ({ id, slug, name }: StudentSummary) => ({ id, slug, name });

export const load: PageServerLoad = ({ params, locals }) => {
	const repository = getStudentRepository(locals.lang);
	const notFound = locals.lang === 'ja' ? 'この生徒は見つかりませんでした。' : 'Không tìm thấy học sinh này trong hồ sơ Kivotos.';
	const parsed = studentSlugSchema.safeParse(params.slug);
	if (!parsed.success) {
		error(404, notFound);
	}

	const student = createGetStudentDetailUseCase(repository).execute(parsed.data);
	if (!student) {
		error(404, notFound);
	}

	const roster = repository.getAllSummaries();
	const at = roster.findIndex((s) => s.id === student.id);

	return {
		student,
		schoolColor: getSchoolColor(roster, student.school) ?? '#d94f9b',
		prev: toNeighbor(roster[(at - 1 + roster.length) % roster.length]),
		next: toNeighbor(roster[(at + 1) % roster.length])
	};
};
