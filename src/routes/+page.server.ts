import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getStarMapData } from '#lib/infrastructure/star-map-data';

const OLD_FILTERS = ['q', 'school', 'squad', 'role', 'bullet', 'armor', 'star', 'position', 'limited', 'sort'];

export const load: PageServerLoad = ({ url, locals }) => {
	// Đường dẫn lọc cũ nằm ở trang chủ, nay danh bạ có trang riêng
	if (OLD_FILTERS.some((key) => url.searchParams.has(key))) redirect(308, `/danh-ba${url.search}`);
	return getStarMapData(locals.lang);
};
