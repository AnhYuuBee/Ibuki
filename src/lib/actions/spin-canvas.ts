import type { Action } from 'svelte/action';

const RAINBOW = ['#ff8fc8', '#ffd98a', '#9dffd2', '#7fd0ff', '#b79bff', '#ff8fc8'];
let rays: Promise<HTMLImageElement> | undefined;

function loadRays(): Promise<HTMLImageElement> {
	return (rays ??= (async () => {
		const image = new Image();
		image.src = '/tia-sang.webp';
		await image.decode();
		return image;
	})());
}

/**
 * Vẽ sẵn hình sẽ xoay (tia sáng hoặc vòng cầu vồng) lên canvas.
 * Không dùng nền CSS vì trình duyệt chia lớp lớn đang xoay thành nhiều ô, ô nào vẽ chậm thì hiện thành mảng khuyết;
 * canvas luôn là một mảnh nguyên.
 */
export const spinCanvas: Action<HTMLCanvasElement, 'rays' | 'rainbow'> = (canvas, shape) => {
	const pen = canvas.getContext('2d');
	if (!pen) return;
	const { width, height } = canvas;
	if (shape === 'rainbow') {
		const gradient = pen.createConicGradient(0, width / 2, height / 2);
		RAINBOW.forEach((color, i) => gradient.addColorStop(i / (RAINBOW.length - 1), color));
		pen.fillStyle = gradient;
		pen.fillRect(0, 0, width, height);
		return;
	}
	loadRays().then(
		(image) => pen.drawImage(image, 0, 0, width, height),
		// Thiếu tia sáng thì thẻ vẫn còn viền và quầng màu; thẻ sau sẽ thử tải lại
		() => (rays = undefined)
	);
};
