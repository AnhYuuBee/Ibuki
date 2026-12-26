import { json } from '@sveltejs/kit';
import type { Roster } from '#lib/client/roster';
import { getStudentRepository } from '#lib/infrastructure/schaledb-student-repository';

let roster: Roster | undefined;

function buildRoster(): Roster {
	const vi = getStudentRepository('vi');
	const ja = getStudentRepository('ja').getAllSummaries();
	return {
		names: vi.getAllSummaries().map((s, i) => ({ vi: s.name, ja: ja[i].name })),
		// Bảng so sánh chỉ dùng bốn chỉ số chính
		trainees: vi.getTrainees().map((who) => ({ ...who, flat: {} })),
		equipment: vi.getEquipmentTable()
	};
}

/** Dữ liệu tính chỉ số của mọi học sinh, để trang chi tiết so sánh và xếp hạng ngay trên máy người xem. */
export function GET() {
	roster ??= buildRoster();
	return json(roster, { headers: { 'cache-control': 'public, max-age=3600' } });
}
