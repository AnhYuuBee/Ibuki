/**
 * Bộ máy mô phỏng AI di chuyển 2.5D thuần cho 5 học sinh trong Tiệm Cafe Kivotos.
 * - Hệ tọa độ chuẩn hóa: x ∈ [8, 92] (% chiều rộng sàn), y ∈ [40, 88] (% chiều cao sân khấu).
 * - Tránh đi xuyên qua vùng bàn ghế chính giữa và tự chọn góc nghỉ, lật hướng, bong bóng thoại.
 */

import type { Text } from './lang';

export type CafeActorMood = 'walking' | 'idle' | 'happy';

export interface CafeObstacle {
	readonly x: number;
	readonly y: number;
	readonly rx: number;
	readonly ry: number;
}

export interface CafeActorState {
	readonly id: number;
	x: number;
	y: number;
	targetX: number;
	targetY: number;
	facing: 1 | -1;
	mood: CafeActorMood;
	timer: number;
	stridePhase: number;
	speed: number;
	bubble: Text | null;
	bubbleTimer: number;
	happyTimer: number;
}

/**
 * Các cụm bàn ghế chính giữa sàn để học sinh tránh đi đè lên trực tiếp.
 */
export const CAFE_OBSTACLES: readonly CafeObstacle[] = [
	{ x: 27, y: 63, rx: 10, ry: 7.5 }, // Cụm sofa & bàn trà trái
	{ x: 72, y: 65, rx: 10, ry: 7.5 }, // Cụm bàn bánh ngọt phải
	{ x: 50, y: 46, rx: 11, ry: 6 } // Bàn giữa gần quầy
];

const CAFE_CHATTER: readonly Text[] = [
	{ vi: 'Sensei đến rồi kìa!', ja: 'あっ、先生が来た！' },
	{ vi: 'Bánh ngọt hôm nay ngon quá~', ja: '今日のケーキ、おいしい～' },
	{ vi: 'Trà dâu thơm thật đó!', ja: 'いちごティー、いい香り！' },
	{ vi: 'Hôm nay quán ấm cúng quá~', ja: '今日のカフェ、居心地いいなぁ～' },
	{ vi: 'Nghỉ ngơi một chút thôi nào...', ja: 'ちょっとひと休み……' },
	{ vi: 'Sensei uống cà phê cùng nhé?', ja: '先生も一緒にコーヒーどうですか？' },
	{ vi: 'Ngồi góc cửa sổ thích ghê!', ja: '窓際の席、最高！' },
	{ vi: 'Hôm nay làm nhiệm vụ vất vả rồi!', ja: '今日の任務、お疲れさま！' },
	{ vi: 'Mùi bánh mới ra lò kìa~', ja: '焼きたてのいい匂い～' },
	{ vi: 'Quán trang trí xinh quá luôn!', ja: 'お店の飾りつけ、かわいい！' }
];

const HEADPAT_REACTIONS: readonly Text[] = [
	{ vi: 'Hehe, cảm ơn Sensei nha!', ja: 'えへへ、先生ありがとう！' },
	{ vi: 'Sensei vỗ đầu thích quá~', ja: '先生のなでなで、好き～' },
	{ vi: 'Hả?! Bất ngờ quá đi mất!', ja: 'えっ！？びっくりした！' },
	{ vi: 'Lại muốn được khen nữa rồi~', ja: 'もっとほめてほしいな～' },
	{ vi: 'Cảm ơn Sensei nhiều lắm!', ja: '先生、ありがとうございます！' },
	{ vi: 'Hôm nay tâm trạng tốt hẳn lên!', ja: '今日はいい気分になれそう！' }
];

/**
 * Vị trí khởi tạo phân bố đẹp mắt cho 5 học sinh (tránh tụm 1 chỗ).
 */
const INITIAL_SPAWNS: readonly { readonly x: number; readonly y: number; readonly facing: 1 | -1 }[] =
	[
		{ x: 18, y: 78, facing: 1 },
		{ x: 37, y: 55, facing: 1 },
		{ x: 52, y: 76, facing: -1 },
		{ x: 66, y: 53, facing: -1 },
		{ x: 84, y: 79, facing: -1 }
	];

function isBlocked(x: number, y: number): boolean {
	for (const obs of CAFE_OBSTACLES) {
		const dx = (x - obs.x) / obs.rx;
		const dy = (y - obs.y) / obs.ry;
		if (dx * dx + dy * dy < 1) return true;
	}
	return false;
}

export function pickWalkablePoint(
	otherActors: readonly CafeActorState[],
	selfId: number
): { x: number; y: number } {
	for (let attempt = 0; attempt < 24; attempt++) {
		const x = 11 + Math.random() * 78;
		const y = 44 + Math.random() * 44;
		if (isBlocked(x, y)) continue;

		const tooClose = otherActors.some(
			(a) => a.id !== selfId && Math.hypot(a.x - x, (a.y - y) * 1.4) < 13
		);
		if (!tooClose) return { x, y };
	}

	return {
		x: 15 + Math.random() * 70,
		y: 74 + Math.random() * 14
	};
}

export function createCafeActors(studentIds: readonly number[]): CafeActorState[] {
	return studentIds.map((id, idx) => {
		const spawn = INITIAL_SPAWNS[idx % INITIAL_SPAWNS.length];
		return {
			id,
			x: spawn.x,
			y: spawn.y,
			targetX: spawn.x,
			targetY: spawn.y,
			facing: spawn.facing,
			mood: 'idle',
			timer: 0.7 + idx * 0.65,
			stridePhase: idx * 1.3,
			speed: 7.4 + (idx % 3) * 1.1,
			bubble: idx === 0 ? { vi: 'Chào mừng Sensei tới Cafe~', ja: '先生、カフェへようこそ～' } : null,
			bubbleTimer: idx === 0 ? 3.8 : 0,
			happyTimer: 0
		};
	});
}

export function triggerActorHeadpat(actor: CafeActorState): void {
	actor.mood = 'happy';
	actor.happyTimer = 1.9;
	actor.timer = 2.4;
	actor.bubble = HEADPAT_REACTIONS[Math.floor(Math.random() * HEADPAT_REACTIONS.length)];
	actor.bubbleTimer = 3.4;
}

/**
 * Tiến 1 bước mô phỏng cho toàn bộ 5 học sinh (dt tính bằng giây, giới hạn <= 0.05s).
 */
export function stepCafeSimulation(actors: CafeActorState[], rawDt: number): void {
	const dt = Math.min(0.05, Math.max(0, rawDt));

	for (const actor of actors) {
		if (actor.bubbleTimer > 0) {
			actor.bubbleTimer -= dt;
			if (actor.bubbleTimer <= 0) {
				actor.bubble = null;
				actor.bubbleTimer = 0;
			}
		}

		if (actor.mood === 'happy') {
			actor.happyTimer -= dt;
			actor.stridePhase += dt * 11;
			if (actor.happyTimer <= 0) {
				actor.mood = 'idle';
				actor.timer = 1.2 + Math.random() * 1.6;
			}
			continue;
		}

		if (actor.mood === 'idle') {
			actor.timer -= dt;
			actor.stridePhase += dt * 2.2;

			if (actor.timer <= 0) {
				const next = pickWalkablePoint(actors, actor.id);
				actor.targetX = next.x;
				actor.targetY = next.y;
				if (Math.abs(next.x - actor.x) > 1.2) {
					actor.facing = next.x >= actor.x ? 1 : -1;
				}
				actor.mood = 'walking';
			}
			continue;
		}

		// Trạng thái đang đi dạo
		const dx = actor.targetX - actor.x;
		const dy = actor.targetY - actor.y;
		const dist = Math.hypot(dx, dy);

		if (dist < 0.8) {
			actor.x = actor.targetX;
			actor.y = actor.targetY;
			actor.mood = 'idle';
			actor.timer = 2.6 + Math.random() * 3.8;

			// Xác suất hiện bong bóng thoại khi vừa dừng chân
			if (!actor.bubble && Math.random() < 0.42) {
				actor.bubble = CAFE_CHATTER[Math.floor(Math.random() * CAFE_CHATTER.length)];
				actor.bubbleTimer = 3.4;
			}
		} else {
			const step = Math.min(dist, actor.speed * dt);
			actor.x += (dx / dist) * step;
			actor.y += (dy / dist) * step;
			actor.stridePhase += dt * 9.5;
		}
	}
}
