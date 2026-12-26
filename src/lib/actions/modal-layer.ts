import type { Action } from 'svelte/action';

/**
 * Lớp nổi modal/lightbox: khóa cuộn nền, hỗ trợ nhấn ESC để đóng và trả lại focus khi đóng.
 */
export const modalLayer: Action<HTMLElement, { onClose: () => void }> = (node, params) => {
	if (typeof window === 'undefined') return {};

	const previousActive = document.activeElement as HTMLElement | null;
	const prevOverflow = document.body.style.overflow;
	document.body.style.overflow = 'hidden';

	let onClose = params.onClose;

	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			onClose();
		}
	};

	window.addEventListener('keydown', onKeyDown);
	node.focus?.();

	return {
		update(next) {
			onClose = next.onClose;
		},
		destroy() {
			window.removeEventListener('keydown', onKeyDown);
			document.body.style.overflow = prevOverflow;
			previousActive?.focus?.();
		}
	};
};
