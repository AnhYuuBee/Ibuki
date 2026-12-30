import type { Battle } from './battle';
import { isGhost } from './fighter';
import { living, type Game } from './game';
import type { Star } from './rules';

/** Số liệu của một trận: bảng sát thương trong lúc đánh và bảng kết quả đều đọc từ đây. */

export interface Score {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	readonly dealt: number;
	readonly taken: number;
	readonly healed: number;
}
export interface Report {
	/** Trận kéo dài mấy giây. */
	readonly time: number;
	/** Còn đứng mấy em trên tổng số ra sân, phe Sensei trước, phe địch sau. */
	readonly stood: readonly [mine: Side, theirs: Side];
	/** Em đóng góp nhiều nhất đứng đầu. */
	readonly scores: readonly Score[];
	/** Cấp của Sensei trước khi nhận EXP. */
	readonly level: number;
	/** Hạng theo AP trong số người còn lại, và còn lại mấy người. */
	readonly rank: number;
	readonly left: number;
	/** Những người vừa bị loại ở nhiệm vụ này. */
	readonly out: readonly number[];
}
interface Side {
	readonly alive: number;
	readonly all: number;
}

/** Đóng góp của từng em phe Sensei; phần của quân được gọi ra bằng EX tính cho em đã gọi. */
export function scoresOf(battle: Battle): Score[] {
	const team = [...battle.fighters, ...battle.specials].filter((it) => it.side === 0);
	return team
		.filter((it) => !it.owner)
		.map((it) => {
			const sum = (key: 'dealt' | 'taken' | 'healed') => team.reduce((total, o) => (o.owner === it ? total + o[key] : total), it[key]);
			return { uid: it.uid, id: it.id, star: it.star, dealt: sum('dealt'), taken: sum('taken'), healed: sum('healed') };
		})
		.sort((a, b) => b.dealt + b.healed - a.dealt - a.healed);
}
/** Lập báo cáo sau khi đã `settle`; `before` là ván lúc ra trận, để biết ai vừa rời cuộc chơi. */
export function reportOf(battle: Battle, before: Game, game: Game, level: number): Report {
	const side = (no: 0 | 1): Side => {
		const all = battle.fighters.filter((it) => it.side === no && !isGhost(it) && !it.owner);
		return { alive: all.filter((it) => it.hp > 0).length, all: all.length };
	};
	const rest = living(game);
	return {
		time: battle.time, stood: [side(0), side(1)], scores: scoresOf(battle), level,
		rank: 1 + rest.filter((it) => it.no > 0 && it.hp > game.players[0].hp).length,
		left: rest.length,
		out: game.players.filter((it) => it.no > 0 && it.place !== null && before.players[it.no].place === null).map((it) => it.no)
	};
}
