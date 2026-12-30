import { Coffee, Hexagon, LayoutGrid, Telescope, UsersRound } from 'lucide-svelte';
import { invalidateAll } from '$app/navigation';
import { LANG_COOKIE, type Lang } from '#lib/core/lang';
import { lang, t } from '#lib/i18n';

/** Các trang chính của web. `search`: bộ lọc đang xem dở ở danh bạ. */
export const siteLinks = (search = '') => [
	{ href: '/', id: '/', label: t('Bầu trời', '星空'), icon: Telescope },
	{ href: `/danh-ba${search}`, id: '/danh-ba', label: t('Danh bạ', '生徒名簿'), icon: LayoutGrid },
	{ href: '/doi-hinh', id: '/doi-hinh', label: t('Đội hình', '編成'), icon: UsersRound },
	{ href: '/co', id: '/co', label: t('Đấu cờ', 'チェス'), icon: Hexagon },
	{ href: '/cafe', id: '/cafe', label: t('Cafe', 'カフェ'), icon: Coffee }
];

/** Ghi lựa chọn vào cookie để server trả đúng dữ liệu, rồi nạp lại dữ liệu mà vẫn ở nguyên chỗ đang xem. */
export async function setLang(code: Lang): Promise<void> {
	if (code === lang()) return;
	document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
	await invalidateAll();
	document.documentElement.lang = code;
}
