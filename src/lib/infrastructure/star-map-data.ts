import type { Lang } from '#lib/core/lang';
import { getStudentRepository } from './schaledb-student-repository';

/** Phiên bản khác của từng học sinh; tính một lần cho mỗi tiến trình server. */
let altIdsCache: Record<number, number[]> | null = null;

function getAltIds(): Record<number, number[]> {
	if (altIdsCache) return altIdsCache;
	const repository = getStudentRepository('ja');
	const map: Record<number, number[]> = {};
	for (const s of repository.getAllSummaries()) {
		const alts = repository.getBySlugOrId(s.slug)?.altVersions ?? [];
		const ids = alts.map((a) => a.id).filter((id) => id !== s.id);
		if (ids.length > 0) map[s.id] = ids;
	}
	altIdsCache = map;
	return map;
}

export function getStarMapData(lang: Lang) {
	return { students: getStudentRepository(lang).getAllSummaries(), altIds: getAltIds() };
}
