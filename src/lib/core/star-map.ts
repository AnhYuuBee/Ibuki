import type { StudentSummary } from './types';

/** Bố cục bầu trời: trường = thiên hà, câu lạc bộ = chòm sao, học sinh = ngôi sao. */

export interface StarNode {
	readonly id: number;
	readonly x: number;
	readonly y: number;
	readonly z: number;
	readonly school: number;
	readonly club: number;
}

export interface ClubNode {
	readonly label: string;
	readonly school: number;
	readonly x: number;
	readonly y: number;
	readonly r: number;
	readonly count: number;
}

export interface SchoolNode {
	readonly key: string;
	readonly label: string;
	readonly x: number;
	readonly y: number;
	readonly r: number;
	readonly count: number;
	readonly clubCount: number;
	readonly color: readonly [number, number, number];
}

export interface StarMapLayout {
	readonly stars: readonly StarNode[];
	readonly clubs: readonly ClubNode[];
	readonly schools: readonly SchoolNode[];
	/** Cặp chỉ số ngôi sao được nối thành chòm sao. */
	readonly edges: readonly (readonly [number, number])[];
	readonly halfWidth: number;
	readonly halfHeight: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Bộ sinh số có hạt giống: cùng dữ liệu luôn cho cùng một bầu trời. */
function seeded(seed: string): () => number {
	let h = 2166136261;
	for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
	return () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
	const f = (n: number) => {
		const k = (n + h / 30) % 12;
		return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
	};
	return [f(0), f(8), f(4)];
}

/** Đẩy các sao quá gần nhau ra xa để chân dung không che nhau khi nhìn gần. */
function separate(points: { x: number; y: number }[], minDist: number): void {
	for (let pass = 0; pass < 40; pass++) {
		let moved = false;
		for (let i = 0; i < points.length; i++) {
			for (let j = i + 1; j < points.length; j++) {
				const dx = points[j].x - points[i].x;
				const dy = points[j].y - points[i].y;
				const dist = Math.hypot(dx, dy) || 0.001;
				if (dist >= minDist) continue;
				const push = (minDist - dist) / 2 / dist;
				points[i].x -= dx * push;
				points[i].y -= dy * push;
				points[j].x += dx * push;
				points[j].y += dy * push;
				moved = true;
			}
		}
		if (!moved) return;
	}
}

/** Xếp các hình tròn không chồng nhau theo đường xoắn ốc, hình lớn ở giữa. */
function packCircles(
	radii: readonly number[],
	gap: number,
	stretchX: number,
	startAngle: number
): { x: number; y: number }[] {
	const placed: { x: number; y: number; r: number }[] = [];
	for (const r of radii) {
		let found = { x: 0, y: 0, r };
		for (let dist = 0; placed.length > 0 && dist < 400; dist += 0.5) {
			let ok = false;
			for (let step = 0; step < 48; step++) {
				const angle = startAngle + placed.length * GOLDEN_ANGLE + (step / 48) * Math.PI * 2;
				const x = Math.cos(angle) * dist * stretchX;
				const y = Math.sin(angle) * dist;
				if (placed.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + r + gap)) {
					found = { x, y, r };
					ok = true;
					break;
				}
			}
			if (ok) break;
		}
		placed.push(found);
	}
	return placed;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): [string, T[]][] {
	const map = new Map<string, T[]>();
	for (const item of items) {
		const k = key(item);
		const list = map.get(k);
		if (list) list.push(item);
		else map.set(k, [item]);
	}
	return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

const schoolHue = (rank: number) => hslToRgb((332 + rank * 137.5) % 360, 0.78, 0.68);

/** Màu thiên hà của từng trường, trùng với màu trên bản đồ ở trang chủ. */
export function getSchoolColor(students: readonly StudentSummary[], school: string): string | null {
	const rank = groupBy(students, (s) => s.school).findIndex(([key]) => key === school);
	return rank < 0 ? null : `rgb(${schoolHue(rank).map((c) => Math.round(c * 255)).join(' ')})`;
}

/** `stretch` > 1 trải ngang cho màn hình rộng, < 1 trải dọc cho điện thoại. */
export function buildStarMap(students: readonly StudentSummary[], stretch = 1.75): StarMapLayout {
	const stars: StarNode[] = [];
	const clubs: ClubNode[] = [];
	const edges: [number, number][] = [];

	const schoolDrafts = groupBy(students, (s) => s.school).map(([key, members], schoolIndex) => {
		const clubDrafts = groupBy(members, (s) => s.club).map(([clubKey, list]) => {
			const rand = seeded(`${key}/${clubKey}`);
			const oval = list.length > 2 ? 1.05 + rand() * 0.35 : 1;
			const tilt = rand() * Math.PI;
			const points = list.map((student, i) => {
				const radius = 0.9 * Math.sqrt(i + (list.length > 1 ? 0.5 : 0));
				const angle = i * GOLDEN_ANGLE + tilt;
				const px = Math.cos(angle) * radius * oval + (rand() - 0.5) * 0.3;
				const py = (Math.sin(angle) * radius) / Math.sqrt(oval) + (rand() - 0.5) * 0.3;
				return {
					student,
					x: px * Math.cos(tilt) - py * Math.sin(tilt),
					y: px * Math.sin(tilt) + py * Math.cos(tilt),
					z: (rand() - 0.5) * 0.9
				};
			});
			separate(points, 1.5);
			const r = Math.max(...points.map((p) => Math.hypot(p.x, p.y))) + 0.75;
			return { label: list[0].clubLabel, points, r };
		});

		const spots = packCircles(
			clubDrafts.map((c) => c.r),
			0.55,
			1.1,
			schoolIndex
		);
		const r = Math.max(...clubDrafts.map((c, i) => Math.hypot(spots[i].x, spots[i].y) + c.r)) + 0.5;
		return { key, label: members[0].schoolLabel, count: members.length, clubDrafts, spots, r };
	});

	const centers = packCircles(
		schoolDrafts.map((s) => s.r),
		2.2,
		stretch,
		0.4
	);

	const schools: SchoolNode[] = schoolDrafts.map((draft, schoolIndex) => {
		const center = centers[schoolIndex];
		draft.clubDrafts.forEach((club, i) => {
			const clubIndex = clubs.length;
			const cx = center.x + draft.spots[i].x;
			const cy = center.y + draft.spots[i].y;
			clubs.push({
				label: club.label,
				school: schoolIndex,
				x: cx,
				y: cy,
				r: club.r,
				count: club.points.length
			});
			const first = stars.length;
			for (const p of club.points) {
				stars.push({
					id: p.student.id,
					x: cx + p.x,
					y: cy + p.y,
					z: p.z,
					school: schoolIndex,
					club: clubIndex
				});
			}
			edges.push(...spanningTree(stars, first, stars.length));
		});
		return {
			key: draft.key,
			label: draft.label,
			x: center.x,
			y: center.y,
			r: draft.r,
			count: draft.count,
			clubCount: draft.clubDrafts.length,
			color: schoolHue(schoolIndex)
		};
	});

	return {
		stars,
		clubs,
		schools,
		edges,
		halfWidth: Math.max(...schools.map((s) => Math.abs(s.x) + s.r)),
		halfHeight: Math.max(...schools.map((s) => Math.abs(s.y) + s.r))
	};
}

/** Cây khung nhỏ nhất (Prim): nối các sao gần nhau mà đường không rối. */
function spanningTree(stars: readonly StarNode[], from: number, to: number): [number, number][] {
	const result: [number, number][] = [];
	const inside = new Set([from]);
	while (inside.size < to - from) {
		let best: [number, number] | null = null;
		let bestDist = Infinity;
		for (const a of inside) {
			for (let b = from; b < to; b++) {
				if (inside.has(b)) continue;
				const dist = Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y);
				if (dist < bestDist) {
					bestDist = dist;
					best = [a, b];
				}
			}
		}
		if (!best) break;
		inside.add(best[1]);
		result.push(best);
	}
	return result;
}
