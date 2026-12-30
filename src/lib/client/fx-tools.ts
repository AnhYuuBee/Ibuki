import type * as ThreeNS from 'three';
import type { Sprite, Vec } from './fx-sprites';
import type { Mark, Palette } from './gun-fx';

export const TAU = Math.PI * 2;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
export const DUST = '#d9c9b4';

export interface Ground {
	readonly x: number;
	readonly z: number;
}
/** Đặt vật vào chỗ theo tuổi tính bằng giây; trả về `false` khi bay xong. */
export type Move = (age: number, body: ThreeNS.Object3D, dt: number) => boolean;
/** Các vật dựng trong Blender, xem scripts/hieu-ung/vat.py. */
export type ThingName = 'ten-lua' | 'luu-dan' | 'dan-coi' | 'tau-dau' | 'tau-toa' | 'thung' | 'du' | 'bao-cat' | 'min' | 'go' | 'banh' | 'song' | 'hop-qua' | 'dong-xu' | 'ca-moi' | 'tang-bang';

/** Những nét vẽ cơ bản của trận đấu, để các tệp hiệu ứng dùng chung một bộ hạt và một đồng hồ. */
export interface Brush {
	readonly calm: boolean;
	/** Hạt trên không, vết trên mặt sân, và hạt chỉ sống trong một khung hình. */
	put(it: Sprite): void;
	mark(it: Sprite): void;
	live(it: Sprite): void;
	glow(at: Vec, size: number, tint: string, life: number, more?: Partial<Sprite>): void;
	smoke(at: Vec, size: number, tone: string, more?: Partial<Sprite>): void;
	sparks(at: Vec, many: number, tint: string, fast: number, size?: number, way?: Vec): void;
	ring(at: Ground, from: number, to: number, tint: string, life: number, more?: Partial<Sprite>): void;
	lamp(at: Vec, color: string, power: number, life: number): void;
	sign(at: Vec, mark: Mark, many: number, power?: number): void;
	blast(at: Ground, r: number, pal: Palette, sign: Mark | null, near?: number): void;
	thing(name: ThingName): ThreeNS.Group;
	send(body: ThreeNS.Object3D, move: Move, done?: () => void): void;
	after(seconds: number, run: () => void): void;
}
