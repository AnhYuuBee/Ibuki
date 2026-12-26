import type { Lang } from './lang';
import type { StudentSummary } from './types';

/**
 * Lấy chuỗi ngày YYYY-MM-DD theo múi giờ Việt Nam (UTC+7)
 * để đảm bảo toàn bộ người dùng thấy cùng 5 học sinh trong ngày.
 */
export function getVietnamDateKey(date: Date = new Date()): string {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Asia/Ho_Chi_Minh',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(date);
}

/**
 * Ngày hiện trên thanh thông tin của tiệm Cafe: 26/12/2026 hoặc 2026年12月26日.
 */
export function formatCafeDate(dateKey: string, lang: Lang): string {
	const [year, month, day] = dateKey.split('-');
	if (!year || !month || !day) return dateKey;
	return lang === 'ja' ? `${year}年${Number(month)}月${Number(day)}日` : `${day}/${month}/${year}`;
}

function hashSeed(input: string): number {
	let h = 2166136261 >>> 0;
	for (let i = 0; i < input.length; i++) {
		h ^= input.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

function createMulberry32(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Chọn ra đúng `count` (mặc định 5) học sinh ghé tiệm Cafe theo hạt giống ngày.
 * Đảm bảo không chọn trùng 2 phiên bản trang phục của cùng 1 nhân vật trong cùng lượt.
 */
export function pickDailyCafeVisitors(
	allStudents: readonly StudentSummary[],
	dateKey: string,
	count: number = 5,
	rotationOffset: number = 0
): StudentSummary[] {
	if (allStudents.length === 0) return [];

	const rand = createMulberry32(hashSeed(`KIVOTOS-CAFE:${dateKey}:${rotationOffset}`));
	const pool = [...allStudents];

	// Fisher-Yates shuffle có hạt giống cố định
	for (let i = pool.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		const tmp = pool[i];
		pool[i] = pool[j];
		pool[j] = tmp;
	}

	const picked: StudentSummary[] = [];
	const seenIdentity = new Set<string>();

	for (const student of pool) {
		const identityKey = (student.fullName || student.name).toLowerCase();
		if (seenIdentity.has(identityKey)) continue;
		seenIdentity.add(identityKey);
		picked.push(student);
		if (picked.length >= count) break;
	}

	return picked;
}
