import { TYPE_CHART } from './type-chart';
import type { ArmorType, BulletType, SquadType, StudentSummary } from './types';

/** Sáu chỗ của một đội như trong trò chơi: 4 Striker rồi 2 Special. */
export const SLOTS: readonly SquadType[] = ['Main', 'Main', 'Main', 'Main', 'Support', 'Support'];
export const TEAM_COUNT = 4;
export const NAME_MAX = 18;
export const TEAMS_COOKIE = 'doi-hinh';

export interface Team {
	/** Rỗng thì giao diện tự gọi là "Đội 1", "Đội 2"… */
	readonly name: string;
	/** Luôn đủ 6 phần tử; `null` là chỗ trống. */
	readonly ids: readonly (number | null)[];
}

export interface TeamBook {
	readonly teams: readonly Team[];
	readonly current: number;
}

export const EMPTY_TEAM: Team = { name: '', ids: SLOTS.map(() => null) };

const joinIds = (ids: Team['ids']) => ids.map((id) => id ?? 0).join('-');

/** Bỏ mã lạ, mã trùng và em đứng sai loại chỗ, nên dữ liệu cũ hay liên kết hỏng không làm vỡ trang. */
function parseIds(text: unknown, byId: ReadonlyMap<number, StudentSummary>): Team['ids'] {
	const parts = String(text ?? '').split('-').map(Number);
	return SLOTS.map((squad, i) => {
		const id = parts[i];
		return byId.get(id)?.squadType === squad && parts.indexOf(id) === i ? id : null;
	});
}
const parseName = (text: unknown) => (typeof text === 'string' ? text.trim().slice(0, NAME_MAX) : '');

export function serializeBook({ teams, current }: TeamBook): string {
	return JSON.stringify([current, ...teams.map((team) => [team.name, joinIds(team.ids)])]);
}

export function parseBook(text: string | undefined, byId: ReadonlyMap<number, StudentSummary>): TeamBook {
	let raw: unknown;
	try {
		raw = JSON.parse(text ?? '[]');
	} catch {
		raw = [];
	}
	const [current, ...saved] = Array.isArray(raw) ? raw : [];
	return {
		current: Number.isInteger(current) && current >= 0 && current < TEAM_COUNT ? current : 0,
		teams: Array.from({ length: TEAM_COUNT }, (_, i) => {
			const entry = saved[i];
			return Array.isArray(entry) ? { name: parseName(entry[0]), ids: parseIds(entry[1], byId) } : EMPTY_TEAM;
		})
	};
}

/** Phần `?…` của liên kết chia sẻ. */
export function teamSearch(team: Team): string {
	const params = new URLSearchParams({ doi: joinIds(team.ids) });
	if (team.name) params.set('ten', team.name);
	return `?${params}`;
}

export function parseSharedTeam(params: URLSearchParams, byId: ReadonlyMap<number, StudentSummary>): Team | null {
	const ids = parseIds(params.get('doi'), byId);
	return ids.some(Boolean) ? { name: parseName(params.get('ten')), ids } : null;
}

const average = (values: readonly number[]) =>
	values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

/** Những em tính vào sát thương gây ra: vai trò tấn công, hoặc cả đội khi chưa có ai tấn công. */
export function damageDealers(members: readonly StudentSummary[]): readonly StudentSummary[] {
	const dealers = members.filter((s) => s.tacticRole === 'DamageDealer');
	return dealers.length > 0 ? dealers : members;
}

export function damageDealt(members: readonly StudentSummary[], armor: ArmorType): number {
	return average(damageDealers(members).map((s) => TYPE_CHART[s.bulletType][armor]));
}

/** Chỉ tính các Striker, vì Special không ra trận. */
export function damageTaken(members: readonly StudentSummary[], bullet: BulletType): number {
	return average(members.filter((s) => s.squadType === 'Main').map((s) => TYPE_CHART[bullet][s.armorType]));
}

export function averageTerrain(
	members: readonly StudentSummary[],
	field: 'streetAdaptation' | 'outdoorAdaptation' | 'indoorAdaptation'
): number {
	return average(members.map((s) => s[field]));
}

/**
 * Điền các chỗ trống để đánh một loại giáp: đủ một em chống chịu và một em hồi phục, còn lại là sát thương khắc hệ.
 * Chỉ dựa trên hệ, HP và tấn công cấp 100, chưa biết gì về kỹ năng.
 */
export function autoFill(
	students: readonly StudentSummary[],
	ids: Team['ids'],
	armor: ArmorType,
	taken: ReadonlySet<number>
): Team['ids'] {
	const next = [...ids];
	const team = () => next.map((id) => students.find((s) => s.id === id)).filter((s) => s !== undefined);
	const power = (s: StudentSummary) => s.attackPower100 * TYPE_CHART[s.bulletType][armor];

	SLOTS.forEach((squad, i) => {
		if (next[i] !== null) return;
		const members = team();
		const role =
			squad === 'Main' && !members.some((s) => s.tacticRole === 'Tanker')
				? 'Tanker'
				: squad === 'Support' && !members.some((s) => s.tacticRole === 'Healer')
					? 'Healer'
					: 'DamageDealer';
		const score = role === 'Tanker' ? (s: StudentSummary) => s.maxHp100 : power;
		const best = students
			.filter(
				(s) =>
					s.squadType === squad &&
					s.tacticRole === role &&
					!taken.has(s.id) &&
					// Gợi ý thì tránh hai phiên bản của cùng một em
					!members.some((m) => m.altFullName === s.altFullName)
			)
			.reduce<StudentSummary | null>((top, s) => (!top || score(s) > score(top) ? s : top), null);
		next[i] = best?.id ?? null;
	});
	return next;
}
