import type { Action } from 'svelte/action';

export interface RevealOptions {
	delay?: number;
}

/**
 * Dùng chung 1 IntersectionObserver cho toàn bộ phần tử reveal để tiết kiệm tài nguyên.
 * Đặt trực tiếp lên chính phần tử (hoặc tấm kính) — không làm mờ dần phần tử cha của kính.
 */
let sharedObserver: IntersectionObserver | null = null;
const delayMap = new WeakMap<Element, number>();

function getObserver(): IntersectionObserver | null {
	if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null;
	if (!sharedObserver) {
		sharedObserver = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					const target = entry.target as HTMLElement;
					const delay = delayMap.get(target) ?? 0;
					if (delay > 0) {
						target.style.transitionDelay = `${delay}ms`;
					}
					target.classList.remove('lg-reveal-pending');
					target.classList.add('lg-reveal-in');
					sharedObserver?.unobserve(target);
				}
			},
			{ threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
		);
	}
	return sharedObserver;
}

export const reveal: Action<HTMLElement, RevealOptions | undefined> = (node, options) => {
	if (typeof window === 'undefined') return {};

	const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (prefersReduced) {
		node.classList.add('lg-reveal-in');
		return {};
	}

	delayMap.set(node, options?.delay ?? 0);
	node.classList.add('lg-reveal-pending');
	const observer = getObserver();
	observer?.observe(node);

	return {
		update(next) {
			delayMap.set(node, next?.delay ?? 0);
		},
		destroy() {
			observer?.unobserve(node);
			delayMap.delete(node);
		}
	};
};
