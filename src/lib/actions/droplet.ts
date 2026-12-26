import type { Action } from 'svelte/action';
import { liquidRefraction } from './liquid-refraction';

/**
 * Giọt kính chọn mục, dùng cho mọi thanh chuyển mục (thanh tab, segmented control).
 * Gắn vào thanh chứa; mục đang chọn là phần tử con có aria-current="page", aria-selected="true" hoặc aria-pressed="true".
 * - Hai mép trái/phải là hai lò xo riêng: mép dẫn đi trước, mép kia theo sau nên giọt kéo dài ra khi chạy.
 * - Nhấn giữ thì giọt phồng lên; kéo ngang rồi thả ở mục nào thì chọn mục đó.
 */
const ACTIVE = '[aria-current="page"], [aria-selected="true"], [aria-pressed="true"]';

export const droplet: Action<HTMLElement, { lens?: boolean } | undefined> = (node, options) => {
	const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const drop = document.createElement('span');
	drop.className = 'lg-droplet';
	drop.setAttribute('aria-hidden', 'true');
	node.append(drop);
	node.classList.add('lg-droplet-track');
	const lens = options?.lens ? liquidRefraction(drop, { bevel: 18, strength: 6, blur: 0 }) : undefined;

	const left = { at: 0, to: 0, v: 0 };
	const right = { at: 0, to: 0, v: 0 };
	const lift = { at: 0, to: 0, v: 0 };
	let shown = false;
	let raf = 0;
	let last = 0;
	let drag: { id: number; startX: number; moved: boolean } | null = null;
	let swallowClick = false;

	const items = () => [...node.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.matches('a, button'));

	function spring(s: typeof left, response: number, bounce: number, dt: number): boolean {
		const omega = (2 * Math.PI) / response;
		s.v += (omega * omega * (s.to - s.at) - 2 * (1 - bounce) * omega * s.v) * dt;
		s.at += s.v * dt;
		return Math.abs(s.to - s.at) > 0.02 || Math.abs(s.v) > 0.5;
	}

	function paint(): void {
		const width = Math.max(0, right.at - left.at);
		// Chạy nhanh thì dẹt lại một chút để giữ "thể tích"
		const speed = Math.min(1, Math.abs(left.v + right.v) / 2 / 2600);
		drop.style.width = `${width.toFixed(2)}px`;
		drop.style.transform = `translate3d(${left.at.toFixed(2)}px, 0, 0) scale(${(1 + lift.at * 0.1).toFixed(4)}, ${(1 + lift.at * 0.2 - speed * 0.14).toFixed(4)})`;
		drop.classList.toggle('held', lift.at > 0.04);
		drop.style.setProperty('--lift', Math.max(0, Math.min(1, lift.at)).toFixed(3));
	}

	function frame(now: number): void {
		const dt = Math.min(0.032, (now - last) / 1000) / 4;
		last = now;
		const forward = right.to - right.at + (left.to - left.at) > 0;
		let busy = false;
		for (let i = 0; i < 4; i++) {
			busy = spring(left, drag?.moved ? 0.16 : forward ? 0.46 : 0.3, 0.16, dt) || busy;
			busy = spring(right, drag?.moved ? 0.16 : forward ? 0.3 : 0.46, 0.16, dt) || busy;
			busy = spring(lift, 0.34, 0.3, dt) || Math.abs(lift.to - lift.at) > 0.002 || busy;
		}
		paint();
		raf = busy ? requestAnimationFrame(frame) : 0;
	}
	function wake(): void {
		if (raf) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	}

	function jump(): void {
		for (const s of [left, right]) {
			s.at = s.to;
			s.v = 0;
		}
		paint();
	}

	function settle(instant = false): void {
		if (drag?.moved) return;
		const active = node.querySelector<HTMLElement>(ACTIVE);
		drop.classList.toggle('on', Boolean(active));
		if (!active) {
			shown = false;
			return;
		}
		left.to = active.offsetLeft;
		right.to = active.offsetLeft + active.offsetWidth;
		drop.style.top = `${active.offsetTop}px`;
		drop.style.height = `${active.offsetHeight}px`;
		if (instant || !shown || calm) jump();
		else wake();
		shown = true;
	}

	function nearest(x: number): HTMLElement | null {
		let best: HTMLElement | null = null;
		let distance = Infinity;
		for (const item of items()) {
			const d = Math.abs(item.offsetLeft + item.offsetWidth / 2 - x);
			if (d < distance) {
				distance = d;
				best = item;
			}
		}
		return best;
	}

	function onDown(event: PointerEvent): void {
		// Thanh cuộn ngang được thì để ngón tay cuộn, không kéo giọt
		if (event.button !== 0 || calm || !shown || node.scrollWidth > node.clientWidth + 2) return;
		drag = { id: event.pointerId, startX: event.clientX, moved: false };
		lift.to = 1;
		wake();
	}
	function onMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.id) return;
		if (!drag.moved) {
			if (Math.abs(event.clientX - drag.startX) < 6) return;
			drag.moved = true;
			node.setPointerCapture(event.pointerId);
		}
		const x = event.clientX - node.getBoundingClientRect().left - node.clientLeft;
		const all = items();
		const first = all[0];
		const end = all[all.length - 1];
		const target = nearest(x);
		if (!target || !first || !end) return;
		const half = target.offsetWidth / 2;
		const min = first.offsetLeft + half;
		const max = end.offsetLeft + end.offsetWidth - half;
		// Ra khỏi hai đầu thì giọt bị níu lại như dây chun
		const over = x < min ? (x - min) * 0.18 : x > max ? (x - max) * 0.18 : 0;
		const center = Math.max(min, Math.min(max, x)) + over;
		left.to = center - half;
		right.to = center + half;
		wake();
	}
	function onUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.id) return;
		const moved = drag.moved;
		drag = null;
		lift.to = 0;
		if (moved) {
			const x = event.clientX - node.getBoundingClientRect().left - node.clientLeft;
			const target = event.type === 'pointerup' ? nearest(x) : null;
			swallowClick = true;
			setTimeout(() => (swallowClick = false), 0);
			if (target && !target.matches(ACTIVE)) {
				left.to = target.offsetLeft;
				right.to = target.offsetLeft + target.offsetWidth;
				swallowClick = false;
				target.click();
				swallowClick = true;
			} else settle();
		}
		wake();
	}
	function onClick(event: MouseEvent): void {
		if (!swallowClick) return;
		event.preventDefault();
		event.stopPropagation();
	}
	const noNativeDrag = (event: DragEvent) => event.preventDefault();

	settle(true);
	const mutations = new MutationObserver(() => settle());
	mutations.observe(node, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'aria-pressed'] });
	const resize = new ResizeObserver(() => settle(true));
	resize.observe(node);
	node.addEventListener('pointerdown', onDown);
	node.addEventListener('dragstart', noNativeDrag);
	node.addEventListener('click', onClick, true);
	window.addEventListener('pointermove', onMove);
	window.addEventListener('pointerup', onUp);
	window.addEventListener('pointercancel', onUp);

	return {
		destroy() {
			cancelAnimationFrame(raf);
			if (lens) lens.destroy?.();
			mutations.disconnect();
			resize.disconnect();
			node.removeEventListener('pointerdown', onDown);
			node.removeEventListener('dragstart', noNativeDrag);
			node.removeEventListener('click', onClick, true);
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onUp);
			drop.remove();
		}
	};
};
