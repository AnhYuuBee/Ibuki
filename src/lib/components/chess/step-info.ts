import { Bot, Gift, Layers, Swords, UserPlus } from 'lucide-svelte';
import { getNpcIconUrl, getStudentIconUrl } from '#lib/core/assets';
import { LOOT, type Prize } from '#lib/core/chess/campaign';
import { kindOf, momentOf, roundName, type StepKind } from '#lib/core/chess/economy';
import { foesOf, rivalAt, type Game, type Offer, type Player, type Result } from '#lib/core/chess/game';
import { CLANS } from '#lib/core/chess/mobs';
import { NPC } from '#lib/core/chess/npc';
import { t, tx } from '#lib/i18n';
import type { Units } from './unit-info';

/** Biểu tượng của từng loại nhiệm vụ; quái trung, quái lớn và boss thì dùng ảnh chân dung. */
export const STEP_ICON: Readonly<Record<StepKind, typeof Gift>> = {
	mob: Bot, card: Layers, bot: Swords, bonus: Gift, recruit: UserPlus, elite: Bot, titan: Bot, boss: Bot
};
export function stepName(kind: StepKind): string {
	switch (kind) {
		case 'mob': return t('Quái nhỏ', '小型の敵');
		case 'card': return t('Rút thẻ', 'カード選択');
		case 'bot': return t('Đấu đối thủ', 'ライバル戦');
		case 'bonus': return t('Điểm thưởng + đấu đối thủ', 'ボーナス＋ライバル戦');
		case 'recruit': return t('Chiêu mộ', '特別募集');
		case 'elite': return t('Quái trung', '中型の敵');
		case 'titan': return t('Quái lớn', '大型の敵');
		case 'boss': return t('Đánh boss', 'ボス戦');
	}
}
export const offerName = (kind: Offer['kind']): string => (kind === 'bonus' ? t('Điểm thưởng', 'ボーナス') : stepName(kind));

/** Biểu tượng vật phẩm của từng món quà, và số lượng viết ngắn. */
export const PRIZE_ICON = { gold: 'credit', xp: 'report', rolls: 'ticket', ap: 'ap' } as const;
export const prizeText = (prize: Prize, units: Units): string =>
	prize.kind === 'unit' ? (units.get(prize.id)?.student.baseName ?? '') : prize.kind === 'gold' ? `+${prize.n}` : prize.kind === 'xp' ? `+${prize.n} EXP` : prize.kind === 'rolls' ? t(`+${prize.n} vé`, `+${prize.n}枚`) : `+${prize.n} AP`;

/** Một nhiệm vụ trên thanh vòng đấu: việc gì, gặp ai, kết quả ra sao. */
export interface StepView {
	readonly round: number;
	/** Kiểu "2-6". */
	readonly name: string;
	readonly kind: StepKind;
	readonly result?: Result;
	readonly state: 'done' | 'now' | 'next' | 'later';
	/** Còn mấy nhiệm vụ nữa thì tới. */
	readonly away: number;
	/** Ảnh và tên của người, đội quái hoặc boss sẽ gặp. Vòng nghỉ thì không có ảnh; đối thủ chưa bốc thì tên cũng để trống. */
	readonly face: string | null;
	readonly title: string;
	readonly rival: Player | null;
	readonly foes: readonly { readonly id: number; readonly many: number }[];
	/** Số hộp quà đang chờ. */
	readonly boxes: number;
}
/** Con to nhất của một đội quái, để làm ảnh đại diện. */
const leader = (ids: readonly number[]) => ids.reduce((top, id) => (NPC.get(id)!.hp > NPC.get(top)!.hp ? id : top));

/** `now` là vòng đang hiện trên màn hình; `rivals` là hồ sơ của các đối thủ theo thứ tự. */
export function stepAt(game: Game, round: number, now: number, rivals: readonly { readonly id: number; readonly baseName: string }[]): StepView {
	const kind = kindOf(round);
	const name = roundName(round);
	const no = rivalAt(game, round);
	const ids = foesOf(game, round)?.units.map((it) => it.id) ?? [];
	const top = ids.length ? leader(ids) : null;
	const wave = game.waves[name];
	return {
		round, name, kind,
		result: game.players[0].results[round - 1],
		state: round < now ? 'done' : round === now ? 'now' : round === now + 1 ? 'next' : 'later',
		away: round - now,
		face: no !== null ? getStudentIconUrl(rivals[no - 1].id) : top !== null ? getNpcIconUrl(top) : null,
		title: no !== null ? rivals[no - 1].baseName : wave ? tx(CLANS[wave.clan].name) : top !== null ? tx(NPC.get(top)!.name) : kind === 'card' || kind === 'recruit' ? stepName(kind) : '',
		rival: no === null ? null : game.players[no],
		foes: [...new Set(ids)].sort((a, b) => NPC.get(b)!.hp - NPC.get(a)!.hp).map((id) => ({ id, many: ids.filter((it) => it === id).length })),
		boxes: LOOT[name]?.length ?? 0
	};
}
/** Việc phải làm ở một nhiệm vụ, kèm tên người, phe quái hoặc boss. */
export const stepGoal = ({ kind, rival, foes, title }: StepView): string =>
	rival ? t(`Đấu với ${title}`, `${title}と対戦`) : kind === 'boss' ? t(`Đánh boss ${title}`, `ボス「${title}」戦`) : foes.length ? t(`${stepName(kind)}: ${title}`, `${stepName(kind)}：${title}`) : stepName(kind);
export const stageOf = (round: number) => momentOf(round).stage;
