import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Mẫu này đã thành trang chủ. */
export const load: PageServerLoad = () => redirect(308, '/');
