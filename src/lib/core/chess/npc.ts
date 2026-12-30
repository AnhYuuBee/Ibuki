import { BOSSES } from './bosses';
import { MOBS } from './mobs';
import type { Npc } from './npc-kit';

/**
 * Quái và boss của các nhiệm vụ không đánh với Sensei khác. Mô hình, tên gọi và tuyệt kỹ đều lấy từ Blue Archive;
 * mã trùng với tệp trong static/co, xem FOES trong scripts/pack-pickup.mjs. Cách rút đội hình cho mỗi ván ở campaign.ts.
 */
export type { Deed, Look, Move, Npc, RaidKit, Strike } from './npc-kit';
export const NPC: ReadonlyMap<number, Npc> = new Map([...MOBS, ...BOSSES].map((it) => [it.id, it]));
