import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import type { Ex, Fx, Op, Stats } from './ex';
import type { baseStats, Entry, JobKey, UnitFacts } from './rules';

/** Khuôn chung của quái và boss. Danh sách quái ở mobs.ts, danh sách boss ở bosses.ts. */

/** Cách một tuyệt kỹ của boss hiện ra trên sân. */
export type Look = 'beam' | 'fire' | 'bubble' | 'missile' | 'bullet' | 'coin' | 'bomb' | 'slash' | 'light' | 'water' | 'ice' | 'spiral' | 'curse' | 'card';
/** Một đòn có báo trước: vùng đỏ hiện dưới sàn rồi mới nổ. */
export interface Strike {
	readonly area: 'line' | 'fan' | 'circle' | 'all';
	/** Phần trăm sức tấn công của boss. */
	readonly pct: number;
	readonly look: Look;
	/** Bán kính vòng tròn; `w` là nửa bề ngang của tia, `deg` là góc quét. */
	readonly r?: number;
	readonly w?: number;
	readonly deg?: number;
	/** Đánh mấy chỗ khác nhau, cách nhau mấy giây; `beats` là mấy nhịp ở cùng một chỗ. */
	readonly count?: number;
	readonly gap?: number;
	readonly beats?: number;
	/** Nhắm chỗ đông nhất, em yếu máu nhất, em mạnh nhất, em gần nhất hoặc xa nhất. */
	readonly aim?: 'crowd' | 'weak' | 'strong' | 'near' | 'far';
	/** Càng ít máu càng đau, tối đa bấy nhiêu lần. */
	readonly low?: number;
	/** Chừa lại một vòng an toàn có bán kính này. */
	readonly safe?: number;
	readonly fx?: readonly Fx[];
	/** Để lại lửa cháy trên sàn: phần trăm mỗi nhịp và mấy giây. */
	readonly burn?: readonly [number, number];
	/** Trúng học sinh Phòng thủ thì đòn dội ngược lại, làm đầy bấy nhiêu điểm thanh Choáng. */
	readonly bounce?: number;
}
export type Deed =
	| Strike
	/** Gọi quân: mã, mấy con, HP và sức bắn so với `bulk` và sức bắn của boss. */
	| { readonly call: number; readonly count: number; readonly hp: number; readonly atk: number }
	/** Dựng khiên bằng bấy nhiêu phần HP trong mấy giây. */
	| { readonly ward: number; readonly s: number }
	/** Tiếp sức cho boss và mọi quân nó gọi ra; `clean` là gạt bỏ hiệu ứng xấu trên người boss. */
	| { readonly rally: Stats; readonly s: number; readonly clean?: boolean };
export interface Move {
	readonly name: Text;
	readonly note: Text;
	/** Động tác thứ mấy trong mô hình. */
	readonly act: 0 | 1 | 2 | 3;
	/** Báo trước mấy giây rồi mới trúng, và cả động tác dài bao lâu. */
	readonly wind: number;
	readonly last: number;
	readonly does: readonly Deed[];
}
/** Thứ làm đầy thanh Choáng: sát thương EX, khống chế, hạ quân nó gọi, phá khiên, hồi máu cho đội. */
export interface Shake {
	readonly ex: number;
	readonly cc: number;
	readonly minion?: number;
	readonly ward?: number;
	readonly heal?: number;
}
export interface RaidKit {
	readonly title: Text;
	/** Mẹo đánh, viết theo cơ chế riêng của nó. */
	readonly hint: Text;
	readonly tint: string;
	readonly shake: Shake;
	/** Giảm sát thương khi chưa choáng, và nhận thêm khi đã choáng. */
	readonly shell?: number;
	readonly soft: number;
	/** Mỗi quân nó gọi ra còn đứng thì đỡ bớt bấy nhiêu phần sát thương. */
	readonly cover?: number;
	readonly moves: readonly Move[];
	readonly ult: Move;
}
export interface Npc {
	readonly id: number;
	readonly name: Text;
	readonly entry: Entry;
	readonly facts: UnitFacts;
	readonly hp: number;
	readonly atk: number;
	readonly rate: number;
	readonly range: number;
	readonly armor: number;
	/** Không có chiêu EX, chỉ bắn thường. */
	readonly mute: boolean;
	/** Đứng yên một chỗ. */
	readonly fixed: boolean;
	/** Thân to che thêm mấy ô quanh mình. */
	readonly girth: 0 | 1;
	/** Cao bao nhiêu trên sân, để đặt thanh máu. */
	readonly tall: number;
	/** Bệ dưới chân rộng gấp mấy lần của một học sinh. */
	readonly wide: number;
	/** Là học sinh: ngã xuống thì rút lui, không nổ tung như robot. */
	readonly person: boolean;
	readonly raid: RaidKit | null;
}

export const x = (vi: string, ja: string): Text => ({ vi, ja });
export interface Skill {
	readonly cost: number;
	readonly frames: number;
	readonly ops: readonly Op[];
}
export interface Body {
	readonly hp: number;
	readonly atk: number;
	readonly rate: number;
	readonly range: number;
	readonly armor: number;
	readonly bullet: BulletType;
	readonly plate: ArmorType;
	readonly job?: JobKey;
	readonly tall?: number;
	readonly fixed?: boolean;
	readonly wide?: number;
	readonly person?: boolean;
	/** Loại súng, quyết định đạn bay ra trông thế nào; xem GUNS trong gun-fx.ts. */
	readonly gun: string;
	readonly skill?: Skill;
}
export function make(id: number, name: Text, body: Body, raid: RaidKit | null = null): Npc {
	const { bullet, plate, job = 'assault', skill, tall = 1.05, fixed = false, person = false, wide = raid ? 2.7 : 1, gun, hp, atk, rate, range, armor } = body;
	const ex: Ex = { id, cost: skill?.cost ?? 1, atk: 1, care: 1, crit: 0, frames: skill?.frames ?? 60, ops: skill?.ops ?? [{ op: 'hit', pct: 0 }] };
	return {
		id, name, hp, atk, rate, range, armor, raid, tall, wide, person, mute: !skill, fixed: fixed || !!raid, girth: raid ? 1 : 0,
		entry: { id, squad: 'striker', cost: raid ? 5 : skill ? 3 : 1, job, line: null, school: '', groups: [], ex, person: `npc-${id}` },
		facts: { bulletType: bullet, armorType: plate, weaponType: gun }
	};
}
/** Chỉ số thật của quái: số gốc nhân với sức của nhiệm vụ. */
export function npcStats({ hp, atk, rate, range, armor }: Npc, [body, force]: readonly [number, number] = [1, 1]): ReturnType<typeof baseStats> {
	return { hp: hp * body, atk: atk * force, rate, range, armor, exAtk: atk * force, care: (hp * body) / 10 };
}
