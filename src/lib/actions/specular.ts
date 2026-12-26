import type { Action } from 'svelte/action';

/**
 * Hiệu ứng vệt sáng phản chiếu theo trỏ chuột (Specular Sheen) cho tấm kính Liquid Glass.
 * - Có chuột: vệt sáng đi theo trỏ. Cảm ứng: kính sáng lên ngay dưới ngón tay khi chạm.
 * - `host: true`: nghe sự kiện trên phần tử cha (dùng cho GlassLayer nằm dưới nội dung).
 * - Tôn trọng prefers-reduced-motion.
 * - Dùng requestAnimationFrame tự ngủ ngay khi xong frame (không chạy vòng lặp rỗng).
 */
export const specular: Action<HTMLElement, { host?: boolean } | undefined> = (node, options) => {
	if (typeof window === 'undefined') return {};

	const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (prefersReduced) return {};
	const source = options?.host ? (node.parentElement ?? node) : node;

	let rafId = 0;
	let nextX = 50;
	let nextY = 50;

	const flush = () => {
		rafId = 0;
		node.style.setProperty('--lg-sx', `${nextX.toFixed(1)}%`);
		node.style.setProperty('--lg-sy', `${nextY.toFixed(1)}%`);
	};

	const onMove = (event: PointerEvent) => {
		const rect = node.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return;
		nextX = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
		nextY = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
		if (!rafId) {
			rafId = window.requestAnimationFrame(flush);
		}
	};

	const onEnter = (event: PointerEvent) => {
		onMove(event);
		node.style.setProperty('--lg-so', '1');
	};

	const onLeave = () => {
		node.style.setProperty('--lg-so', '0');
	};

	source.addEventListener('pointerenter', onEnter, { passive: true });
	source.addEventListener('pointermove', onMove, { passive: true });
	source.addEventListener('pointerleave', onLeave, { passive: true });

	return {
		destroy() {
			if (rafId) window.cancelAnimationFrame(rafId);
			source.removeEventListener('pointerenter', onEnter);
			source.removeEventListener('pointermove', onMove);
			source.removeEventListener('pointerleave', onLeave);
		}
	};
};
