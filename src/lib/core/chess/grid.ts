import { COLS, ROWS } from './rules';

/** Một ô trên bàn. */
export interface Spot {
	readonly c: number;
	readonly r: number;
}
const FIELD_ROWS = ROWS * 2;
/** Mọi ô của bàn chung. */
export const FIELD: readonly Spot[] = Array.from({ length: FIELD_ROWS * COLS }, (_, i) => ({ c: i % COLS, r: Math.floor(i / COLS) }));
export const inField = ({ r }: Spot) => r >= 0 && r < FIELD_ROWS;

/** Ô của một quân trên bàn chung 7×8; bên 1 là hình quay ngược của bên 0. */
export const fieldSpot = ({ c, r }: Spot, side: 0 | 1): Spot => (side === 0 ? { c, r: ROWS + r } : { c: COLS - 1 - c, r: ROWS - 1 - r });

/** Chỗ đứng của một Special: phía sau hàng cuối, ngoài bàn cờ. */
export const wingSpot = (seat: number, side: 0 | 1): Spot => {
	const c = seat ? COLS - 2 : 1;
	return side === 0 ? { c, r: FIELD_ROWS } : { c: COLS - 1 - c, r: -1 };
};

export function distance(a: Spot, b: Spot): number {
	const ax = a.c - (a.r - (a.r & 1)) / 2;
	const bx = b.c - (b.r - (b.r & 1)) / 2;
	const dx = ax - bx;
	const dz = a.r - b.r;
	return (Math.abs(dx) + Math.abs(dz) + Math.abs(dx + dz)) / 2;
}
/** Vị trí thật trên mặt bàn, một đơn vị là bề ngang một ô. */
export const place = ({ c, r }: Spot) => ({ x: c + (r & 1) * 0.5 - (COLS - 0.5) / 2, z: (r - (FIELD_ROWS - 1) / 2) * 0.866 });

/** Các ô kề bên còn nằm trong bàn. */
export function around({ c, r }: Spot): Spot[] {
	const odd = r & 1;
	return [
		{ c: c - 1, r }, { c: c + 1, r },
		{ c: c - 1 + odd, r: r - 1 }, { c: c + odd, r: r - 1 },
		{ c: c - 1 + odd, r: r + 1 }, { c: c + odd, r: r + 1 }
	].filter((s) => s.c >= 0 && s.c < COLS && s.r >= 0 && s.r < FIELD_ROWS);
}
export const cell = ({ c, r }: Spot) => r * COLS + c;
