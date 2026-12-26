import type { Handle } from '@sveltejs/kit/hooks';
import { LANG_COOKIE, parseLang } from '#lib/core/lang';

export const handle: Handle = ({ event, resolve }) => {
	event.locals.lang = parseLang(event.cookies.get(LANG_COOKIE));
	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('<html lang="vi"', `<html lang="${event.locals.lang}"`)
	});
};
