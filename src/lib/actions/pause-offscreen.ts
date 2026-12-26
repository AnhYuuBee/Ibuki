import type { Action } from 'svelte/action';

let observer: IntersectionObserver | undefined;

/** Dừng mọi chuyển động CSS bên trong khi phần tử ra khỏi màn hình (dùng chung một bộ quan sát cho cả trang). */
export const pauseOffscreen: Action<HTMLElement> = (node) => {
	observer ??= new IntersectionObserver(
		(entries) => {
			for (const { target, isIntersecting } of entries) target.toggleAttribute('data-paused', !isIntersecting);
		},
		{ rootMargin: '80px' }
	);
	observer.observe(node);
	return { destroy: () => observer?.unobserve(node) };
};
