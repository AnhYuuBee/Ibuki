import { COLS, ROWS } from '#lib/core/chess/rules';
import type { Text } from '#lib/core/lang';

/** Các sân đấu chọn được. Ảnh và cảnh dựng của mỗi sân nằm trong thư mục cùng tên ở scripts/san-dau. */
export const ARENAS = {
	shittim: {
		name: { vi: 'Lớp học Hộp Shittim', ja: 'シッテムの箱の教室' },
		about: { vi: 'Bàn cờ nổi giữa lớp học ngập nước. Chạm mặt nước để tạo gợn sóng, chạm đèn để bật tắt.', ja: '水に沈んだ教室に浮かぶ盤。水面に触れると波紋が広がり、灯りは触れるとつきます。' },
		rim: '#0b0d26',
		place: '#54c4ff',
		hot: '#d8f6ff',
		shut: '#0d0a2a'
	},
	cafe: {
		name: { vi: 'Cafe của Schale', ja: 'シャーレのカフェ' },
		about: { vi: 'Bàn cờ là chiếc bánh kem dâu và sô-cô-la. Số tách bốc khói trên bàn trà bên phải là số Credit Cafe sẽ sinh ra. Chạm vào đèn, bánh trái và sàn quán thử nhé.', ja: '盤はいちごとチョコのケーキ。右のティーテーブルで湯気の立つカップの数が、カフェの収益です。灯りやお菓子、床にも触れてみてください。' },
		rim: '#2a0f22',
		place: '#ffe9c4',
		hot: '#ffffff',
		shut: '#2a0f22'
	},
	ibuki: {
		name: { vi: 'Bãi biển của Ibuki', ja: 'イブキのビーチ' },
		about: { vi: 'Ibuki (Đồ bơi) chạy quanh sân nhặt vỏ sò rồi đem về trang trí lâu đài cát. Số pudding trên khay là số Credit Cafe sẽ sinh ra. Chạm vào cát, nước biển, quả bóng và cả Ibuki thử nhé.', ja: 'イブキ(水着)が貝がらを集めて、砂のお城を飾ります。お皿のプリンの数が、カフェの収益です。砂や海、ビーチボール、そしてイブキにも触れてみてください。' },
		rim: '#0e3a4c',
		place: '#ff6fa6',
		hot: '#ffffff',
		shut: '#43230f'
	}
} as const satisfies Record<string, { readonly name: Text; readonly about: Text; readonly rim: string; readonly place: string; readonly hot: string; readonly shut: string }>;
export type ArenaId = keyof typeof ARENAS;

/**
 * Góc nhìn chung của sân đấu dựng sẵn và bàn cờ 3D vẽ chồng lên nó.
 * Mọi số đo trong khung hình đều tính theo tan của góc lệch so với trục máy, nên đổi cỡ màn chỉ là phóng to và dời đi.
 * Đổi POSE hay LAYOUT thì phải dựng lại ảnh: xem scripts/san-dau/dung.py.
 */
export type ArenaLayout = 'wide' | 'tall';

/** Mặt sàn, mặt nước hay mặt cát quanh bàn nằm thấp hơn mặt bàn chừng này. */
export const FLOOR_Y = -0.62;
export const BACK_Z = ((ROWS * 2 - 1) / 2) * 0.866;
/**
 * Màn ngang còn thừa hai bên nên Special đứng hai bên sườn đội mình; màn dọc thì đứng một hàng giữa bàn và hàng chờ.
 * `x` và `z` là khoảng cách từ tâm bàn tới chỗ đứng, `bench` là hàng chờ.
 */
export const LAYOUT = { wide: { x: 4.78, z: 2.3, bench: BACK_Z + 1.32 }, tall: { x: 1.15, z: BACK_Z + 1.05, bench: BACK_Z + 2.08 } } as const;

/** Máy quay cách điểm nhìn `d`, chúc xuống `pitch`; `x`, `top`, `bottom` là phần ảnh dựng sẵn phủ được. */
const pose = (degrees: number, d: number, look: number) => {
	const pitch = (degrees * Math.PI) / 180;
	return { pitch, look, y: Math.sin(pitch) * d, z: look + Math.cos(pitch) * d };
};
export const POSE = {
	wide: { ...pose(46, 16.44, 0.69), span: { x: 0.88, top: 0.37, bottom: -0.48 } },
	tall: { ...pose(60, 22, 0.71), span: { x: 0.47, top: 0.4, bottom: -0.59 } }
} as const;

/** Trục máy rơi vào điểm (`x`, `y`) của khung, một đơn vị tan dài `scale` điểm ảnh. */
export interface ArenaView {
	readonly layout: ArenaLayout;
	readonly scale: number;
	readonly x: number;
	readonly y: number;
}

/** Chiếu một điểm của bàn cờ ra mặt phẳng tan. */
export function project(layout: ArenaLayout, x: number, y: number, z: number): { x: number; y: number } {
	const { pitch, y: up, z: back } = POSE[layout];
	const [dy, dz] = [y - up, z - back];
	const depth = -dy * Math.sin(pitch) - dz * Math.cos(pitch);
	return { x: x / depth, y: (dy * Math.cos(pitch) - dz * Math.sin(pitch)) / depth };
}

/** Ngược lại với `project`: điểm (`tx`, `ty`) của khung hình kéo xuống mặt phẳng cao `y`. */
export function onPlane(layout: ArenaLayout, tx: number, ty: number, y: number): { x: number; z: number } {
	const { pitch, y: up, z } = POSE[layout];
	const k = (y - up) / (ty * Math.cos(pitch) - Math.sin(pitch));
	return { x: tx * k, z: z - k * (Math.cos(pitch) + ty * Math.sin(pitch)) };
}

/** Phóng to hết mức mà cả bàn, hàng chờ và thanh máu hàng sau cùng vẫn nằm gọn trong khung `w` × `h`. */
export function viewFor(w: number, h: number): ArenaView {
	const layout = w / h < 1.2 ? 'tall' : 'wide';
	const { x: wing, z, bench } = LAYOUT[layout];
	const points = [
		[3.6, 1.85, -BACK_Z], [COLS / 2 + 0.55, 0, -BACK_Z - 0.5], [COLS / 2 + 0.55, 0, bench], [0, 0, bench + 0.55], [wing + 0.5, 0, z], [wing + 0.42, 1.75, -z]
	].map(([a, b, c]) => project(layout, a, b, c));
	const side = Math.max(...points.map((it) => it.x));
	const top = Math.max(...points.map((it) => it.y));
	const bottom = Math.min(...points.map((it) => it.y));
	const scale = Math.min((w * 0.985) / 2 / side, (h * 0.97) / (top - bottom));
	return { layout, scale, x: w / 2, y: h / 2 + ((top + bottom) / 2) * scale };
}
