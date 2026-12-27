import type { PageServerLoad } from './$types';
import dual from '#lib/core/chess/dual.json' with { type: 'json' };
import { PERSON } from '#lib/core/chess/groups';
import type { Cost } from '#lib/core/chess/rules';
import ranked from '#lib/core/chess/students.json' with { type: 'json' };
import { getSchoolColor } from '#lib/core/star-map';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

export const load: PageServerLoad = ({ locals }) => {
	const all = getStudentRepository(locals.lang).getAllSummaries();
	const byId = new Map(all.map((s) => [s.id, s]));
	const why = new Map(dual.map((it) => [it.id, it.why[locals.lang]]));
	return {
		students: ranked.flatMap(({ id, squad, school, khoa, cost }) => {
			const s = byId.get(id);
			return s ? [{ id, school, khoa, why: why.get(id) ?? null, cost: cost as Cost, special: squad === 'special', slug: s.slug, name: s.name, baseName: s.baseName, person: PERSON[id] ?? s.fullName, home: s.schoolLabel }] : [];
		}),
		colors: Object.fromEntries([...new Set(all.map((s) => s.school))].map((key) => [key, getSchoolColor(all, key)]))
	};
};
