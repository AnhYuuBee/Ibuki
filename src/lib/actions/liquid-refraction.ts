import type { Action } from 'svelte/action';

/**
 * Khúc xạ ở viền kính: mỗi phần tử có một bản đồ dịch chuyển tính theo đúng hình bo góc của nó,
 * nên cảnh phía sau bị bẻ cong ở mép và giữ nguyên ở giữa, giống một thấu kính dày.
 * `backdrop-filter: url()` hiện chỉ chạy trên Chromium; Safari và Firefox dùng lớp mờ của .lg-glass.
 */
export interface LensOptions {
	/** Bề rộng phần mép bị bẻ cong (px). */
	readonly bevel?: number;
	/** Độ dịch lớn nhất ở sát mép (px). */
	readonly strength?: number;
	readonly blur?: number;
}

const SVG = 'http://www.w3.org/2000/svg';
const mapCache = new Map<string, string>();
let nextId = 0;
/** Bản đồ vẽ dày hơn kích thước thật để mép cong không bị bậc thang. */
const MAP_SCALE = 2;

function canRefract(): boolean {
	return (
		/ (Chrome|Chromium)\//.test(navigator.userAgent) &&
		CSS.supports('backdrop-filter', 'url(#a)') &&
		!window.matchMedia('(prefers-reduced-transparency: reduce)').matches
	);
}

function displacementMap(w: number, h: number, radius: number, bevel: number): string {
	const key = `${w}x${h}/${radius}/${bevel}`;
	const cached = mapCache.get(key);
	if (cached) return cached;

	const canvas = document.createElement('canvas');
	const W = w * MAP_SCALE;
	const H = h * MAP_SCALE;
	canvas.width = W;
	canvas.height = H;
	const ctx = canvas.getContext('2d');
	if (!ctx) return '';
	const image = ctx.createImageData(W, H);
	const px = image.data;
	for (let y = 0; y < H; y++) {
		for (let x = 0; x < W; x++) {
			// Khoảng cách tới mép của hình chữ nhật bo góc, và hướng từ mép vào trong
			const cx = (x + 0.5) / MAP_SCALE - w / 2;
			const cy = (y + 0.5) / MAP_SCALE - h / 2;
			const qx = Math.abs(cx) - (w / 2 - radius);
			const qy = Math.abs(cy) - (h / 2 - radius);
			let nx = 0;
			let ny = 0;
			let inside: number;
			if (qx > 0 && qy > 0) {
				const len = Math.hypot(qx, qy);
				inside = radius - len;
				nx = qx / len;
				ny = qy / len;
			} else if (qx > qy) {
				inside = radius - qx;
				nx = 1;
			} else {
				inside = radius - qy;
				ny = 1;
			}
			const t = Math.min(1, Math.max(0, 1 - inside / bevel));
			// Dốc vừa phải ở sát mép: đường cong tròn hoàn hảo dốc vô hạn tại mép và làm chữ bị răng cưa
			const bend = t * t;
			const i = (y * W + x) * 4;
			px[i] = 128 - Math.sign(cx) * nx * bend * 127;
			px[i + 1] = 128 - Math.sign(cy) * ny * bend * 127;
			px[i + 2] = 128;
			px[i + 3] = 255;
		}
	}
	ctx.putImageData(image, 0, 0);
	const url = canvas.toDataURL();
	if (mapCache.size > 60) mapCache.clear();
	mapCache.set(key, url);
	return url;
}

function svgEl(name: string, attrs: Record<string, string | number>): SVGElement {
	const el = document.createElementNS(SVG, name);
	for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
	return el;
}

export const liquidRefraction: Action<HTMLElement, LensOptions | undefined> = (node, options) => {
	const defs = document.getElementById('lg-lens-defs');
	if (!defs || !canRefract()) return;

	const { bevel = 18, strength = 20, blur = 4 } = options ?? {};
	const id = `lg-lens-${nextId++}`;
	const filter = svgEl('filter', {
		id,
		x: 0,
		y: 0,
		filterUnits: 'userSpaceOnUse',
		primitiveUnits: 'userSpaceOnUse',
		'color-interpolation-filters': 'sRGB'
	});
	const map = svgEl('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' });
	filter.append(
		map,
		svgEl('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: blur, edgeMode: 'duplicate', result: 'soft' }),
		svgEl('feDisplacementMap', {
			in: 'soft',
			in2: 'map',
			scale: strength * 2,
			xChannelSelector: 'R',
			yChannelSelector: 'G',
			result: 'bent'
		}),
		// Phép dịch chuyển lấy mẫu từng điểm một, làm mờ rất nhẹ để khử răng cưa
		svgEl('feGaussianBlur', { in: 'bent', stdDeviation: 0.45 })
	);
	defs.append(filter);

	let timer = 0;
	let drawn = '';
	function build(): void {
		const w = Math.round(node.offsetWidth);
		const h = Math.round(node.offsetHeight);
		if (w < 8 || h < 8) return;
		const radius = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, w / 2, h / 2);
		const key = `${w}/${h}/${radius}`;
		if (key === drawn) return;
		drawn = key;
		for (const el of [filter, map]) {
			el.setAttribute('width', String(w));
			el.setAttribute('height', String(h));
		}
		map.setAttribute('href', displacementMap(w, h, Math.round(radius), Math.min(bevel, h / 2)));
		node.style.setProperty('--lg-lens', `url(#${id})`);
		node.classList.add('lg-lens');
	}
	build();
	const observer = new ResizeObserver(() => {
		clearTimeout(timer);
		timer = window.setTimeout(build, 60);
	});
	observer.observe(node);

	return {
		destroy() {
			clearTimeout(timer);
			observer.disconnect();
			filter.remove();
		}
	};
};
