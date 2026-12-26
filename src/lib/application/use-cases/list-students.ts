import type { StudentFilterQuery, StudentSummary } from '#lib/core/types';
import type { StudentRepository } from '#lib/application/ports/student-repository';

export function filterAndSortStudents(
	students: readonly StudentSummary[],
	filter: StudentFilterQuery
): StudentSummary[] {
	const needle = filter.q.toLowerCase();

	const filtered = students.filter((student) => {
		if (needle && !student.searchKeywords.includes(needle)) return false;
		if (filter.school && student.school !== filter.school) return false;
		if (filter.squad && student.squadType !== filter.squad) return false;
		if (filter.role && student.tacticRole !== filter.role) return false;
		if (filter.bullet && student.bulletType !== filter.bullet) return false;
		if (filter.armor && student.armorType !== filter.armor) return false;
		if (filter.star && String(student.starGrade) !== filter.star) return false;
		if (filter.position && student.position !== filter.position) return false;
		if (filter.limited !== '' && String(student.isLimited) !== filter.limited) return false;
		return true;
	});

	const sorted = [...filtered];
	switch (filter.sort) {
		case 'name':
			sorted.sort((a, b) => a.name.localeCompare(b.name));
			break;
		case 'rarity':
			sorted.sort((a, b) => b.starGrade - a.starGrade || b.defaultOrder - a.defaultOrder);
			break;
		case 'atk':
			sorted.sort((a, b) => b.attackPower100 - a.attackPower100);
			break;
		case 'hp':
			sorted.sort((a, b) => b.maxHp100 - a.maxHp100);
			break;
		case 'default':
		default:
			sorted.sort((a, b) => b.defaultOrder - a.defaultOrder);
			break;
	}

	return sorted;
}

export function createListStudentsUseCase(repository: StudentRepository) {
	return {
		execute(filter: StudentFilterQuery) {
			const allSummaries = repository.getAllSummaries();
			const filtered = filterAndSortStudents(allSummaries, filter);
			const options = repository.getFilterOptions();
			const featuredSlugs = repository.getFeaturedSlugs();
			const featured = featuredSlugs
				.map((slug) => allSummaries.find((s) => s.slug === slug))
				.filter((s): s is StudentSummary => Boolean(s));

			return {
				allStudents: allSummaries,
				filteredStudents: filtered,
				options,
				featured
			};
		}
	};
}
