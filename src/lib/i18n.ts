import { page } from '$app/state';
import { DEFAULT_LANG, type Lang, type Text } from '#lib/core/lang';

/** Ngôn ngữ đang xem, lấy từ cookie qua +layout.server.ts. */
export function lang(): Lang {
	return (page.data.lang as Lang | undefined) ?? DEFAULT_LANG;
}

/** Câu chữ của giao diện, viết cả hai thứ tiếng ngay tại chỗ dùng. */
export function t(vi: string, ja: string): string {
	return lang() === 'ja' ? ja : vi;
}

/** Nhãn dùng chung khai báo trong core (hệ, giáp, vai trò…). */
export function tx(text: Text): string {
	return text[lang()];
}

export function num(value: number): string {
	return value.toLocaleString(lang() === 'ja' ? 'ja-JP' : 'vi-VN');
}
