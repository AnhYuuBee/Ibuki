export type Lang = 'vi' | 'ja';

/** Một nhãn có sẵn ở cả hai ngôn ngữ của trang. */
export interface Text {
	readonly vi: string;
	readonly ja: string;
}

export const LANGS: readonly { readonly code: Lang; readonly short: string; readonly name: string }[] = [
	{ code: 'vi', short: 'Việt', name: 'Tiếng Việt' },
	{ code: 'ja', short: '日本語', name: '日本語' }
];

export const DEFAULT_LANG: Lang = 'vi';
export const LANG_COOKIE = 'lang';

export function parseLang(value: string | null | undefined): Lang {
	return value === 'ja' ? 'ja' : DEFAULT_LANG;
}
