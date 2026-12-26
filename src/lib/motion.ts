/**
 * Lò xo theo cách mô tả của iOS: `response` (giây) là nhịp, `bounce` là độ nảy (0 = không nảy).
 * Các đường cong --lg-spring-* trong layout.css được lấy mẫu từ đúng ba lò xo này.
 */
export interface Spring {
	/** Thời gian (ms) để lò xo dừng hẳn. */
	readonly duration: number;
	readonly easing: (t: number) => number;
}

export function createSpring(response: number, bounce: number): Spring {
	const omega = (2 * Math.PI) / response;
	const zeta = 1 - bounce;
	const seconds = (zeta < 1 ? 6.9 / zeta : 9.2) / omega;
	return {
		duration: Math.round(seconds * 1000),
		easing(t) {
			if (t <= 0) return 0;
			if (t >= 1) return 1;
			const wt = omega * seconds * t;
			if (zeta >= 1) return 1 - Math.exp(-wt) * (1 + wt);
			const damped = Math.sqrt(1 - zeta * zeta);
			return 1 - Math.exp(-zeta * wt) * (Math.cos(damped * wt) + (zeta / damped) * Math.sin(damped * wt));
		}
	};
}

export const SPRING_SMOOTH = createSpring(0.5, 0);
export const SPRING_SNAPPY = createSpring(0.4, 0.15);
export const SPRING_POP = createSpring(0.5, 0.3);

export const prefersReducedMotion = (): boolean =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
