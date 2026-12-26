import type { StudentFilterQuery } from './types';

export const CATALOG_STEP = 36;

/** Mọi thứ quyết định danh bạ đang hiện những gì; nằm hết trong địa chỉ để quay lại hay làm mới vẫn y nguyên. */
export interface CatalogState {
	readonly filter: StudentFilterQuery;
	/** Số thẻ đã mở ra. */
	readonly limit: number;
	readonly view: 'grid' | 'table';
}

export const EMPTY_FILTER: StudentFilterQuery = {
	q: '', school: '', squad: '', role: '', bullet: '', armor: '', star: '', position: '', limited: '', sort: 'default'
};

const CHOICES: Partial<Record<keyof StudentFilterQuery, readonly string[]>> = {
	squad: ['Main', 'Support'],
	role: ['DamageDealer', 'Tanker', 'Supporter', 'Healer', 'Vehicle'],
	bullet: ['Explosion', 'Pierce', 'Mystic', 'Sonic'],
	armor: ['LightArmor', 'HeavyArmor', 'Unarmed', 'ElasticArmor', 'CompositeArmor'],
	star: ['1', '2', '3'],
	position: ['Front', 'Middle', 'Back'],
	limited: ['0', '1', '2', '3', '4'],
	sort: ['name', 'rarity', 'atk', 'hp']
};
const FIELDS = Object.keys(EMPTY_FILTER) as (keyof StudentFilterQuery)[];

/** Giá trị lạ trong địa chỉ thì bỏ qua, coi như không lọc. */
export function parseCatalogUrl(params: Pick<URLSearchParams, 'get'>): CatalogState {
	const picked = FIELDS.map((key) => {
		const value = params.get(key)?.trim().slice(0, 80) ?? '';
		const valid = value && (CHOICES[key]?.includes(value) ?? true);
		return [key, valid ? value : EMPTY_FILTER[key]];
	});
	const limit = Number(params.get('xem'));
	return {
		filter: Object.fromEntries(picked) as unknown as StudentFilterQuery,
		limit: Number.isInteger(limit) ? Math.min(999, Math.max(CATALOG_STEP, limit)) : CATALOG_STEP,
		view: params.get('dang') === 'bang' ? 'table' : 'grid'
	};
}

/** Phần `?…` của địa chỉ, rỗng khi mọi thứ ở mặc định. */
export function catalogSearch({ filter, limit, view }: CatalogState): string {
	const params = new URLSearchParams();
	for (const key of FIELDS) if (filter[key] !== EMPTY_FILTER[key]) params.set(key, filter[key]);
	if (limit > CATALOG_STEP) params.set('xem', String(limit));
	if (view === 'table') params.set('dang', 'bang');
	return params.size ? `?${params}` : '';
}
