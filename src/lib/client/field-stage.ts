import { animate, pose, VIEW, type Chibi, type ChibiLibrary, type ChibiView } from './chibi-library';

interface Actor {
	readonly id: number;
	/** Phần tử đánh dấu chỗ bàn chân; bề ngang của nó là một mét. */
	anchor: HTMLElement;
	chibi: Chibi | null;
	/** Tâm bàn chân theo khung vẽ và số điểm ảnh của một mét, đo lần cuối. */
	x: number;
	y: number;
	metre: number;
	/** Còn cách mặt sân bao nhiêu mét, dùng cho lúc mới vào sân. */
	height: number;
	speed: number;
	squash: { at: number; speed: number };
	size: number;
	leaving: boolean;
}

/**
 * Cả đội đứng nghỉ bằng nhân vật 3D ngay trên sân. Một khung WebGL phủ cả sân; mỗi em được vẽ vào ô vuông riêng
 * với cùng góc máy như lúc bị nhấc lên, nên em vừa thả xuống đứng luôn tại chỗ, không phải đổi hình.
 */
export class FieldStage {
	readonly #library: ChibiLibrary;
	readonly #view: ChibiView;
	readonly #canvas: HTMLCanvasElement;
	readonly #calm: boolean;
	readonly #onReady: (id: number, ok: boolean) => void;
	readonly #actors: Actor[] = [];
	readonly #watcher: IntersectionObserver;
	#away: number | null = null;
	#hover: number | null = null;
	#frame = 0;
	#last = 0;
	#seen = '';

	constructor(library: ChibiLibrary, canvas: HTMLCanvasElement, options: { calm: boolean; onReady: (id: number, ok: boolean) => void }) {
		this.#library = library;
		this.#canvas = canvas;
		this.#calm = options.calm;
		this.#onReady = options.onReady;
		this.#view = library.createView(canvas);
		this.#view.renderer.autoClear = false;
		// Cuộn khuất khỏi màn hình thì ngừng vẽ
		this.#watcher = new IntersectionObserver(([entry]) => {
			cancelAnimationFrame(this.#frame);
			if (!entry.isIntersecting) return;
			this.#last = performance.now();
			this.#frame = requestAnimationFrame(this.#tick);
		});
		this.#watcher.observe(canvas);
	}

	add(id: number, anchor: HTMLElement): void {
		const known = this.#actors.find((actor) => actor.id === id);
		if (known) {
			known.anchor = anchor;
			known.leaving = false;
			if (known.chibi) this.#onReady(id, true);
			return;
		}
		const fromAbove = !this.#calm && this.#away !== id;
		const actor: Actor = {
			id,
			anchor,
			chibi: null,
			x: 0,
			y: 0,
			metre: 1,
			height: fromAbove ? 0.55 : 0,
			speed: 0,
			squash: { at: 1, speed: 0 },
			size: fromAbove ? 0.7 : 1,
			leaving: false
		};
		this.#library.keep(id);
		this.#actors.push(actor);
		void this.#enter(actor);
	}

	async #enter(actor: Actor): Promise<void> {
		try {
			const chibi = await this.#library.load(actor.id);
			await this.#view.warm(chibi);
			if (!this.#actors.includes(actor)) {
				if (chibi.root.parent === this.#view.pivot) chibi.root.removeFromParent();
				return;
			}
			actor.chibi = chibi;
			this.#seen = '';
			this.#onReady(actor.id, true);
		} catch (error) {
			console.warn('Không tải được nhân vật 3D', actor.id, error);
			this.#drop(actor);
			this.#onReady(actor.id, false);
		}
	}

	/** `anchor` để không gỡ nhầm khi cùng một em vừa được gắn vào chỗ mới. */
	remove(id: number, anchor: HTMLElement): void {
		const actor = this.#actors.find((it) => it.id === id && it.anchor === anchor);
		if (!actor) return;
		if (this.#calm || !actor.chibi || this.#away === id) this.#drop(actor);
		else actor.leaving = true;
	}

	#drop(actor: Actor): void {
		const at = this.#actors.indexOf(actor);
		if (at < 0) return;
		this.#actors.splice(at, 1);
		if (actor.chibi?.root.parent === this.#view.pivot) actor.chibi.root.removeFromParent();
		this.#library.release(actor.id);
		this.#seen = '';
	}

	/** Em đang ở trên tay người chơi thì sân không vẽ em đó. */
	set away(id: number | null) {
		if (id === this.#away) return;
		const back = this.#actors.find((actor) => actor.id === this.#away);
		if (back?.leaving) this.#drop(back);
		else if (back) Object.assign(back, { height: 0, speed: 0, size: 1, squash: { at: 1, speed: 0 } });
		this.#away = id;
		this.#seen = '';
	}
	set hover(id: number | null) {
		this.#hover = id;
	}

	readonly #tick = (now: number): void => {
		const dt = Math.min(0.05, (now - this.#last) / 1000);
		this.#last = now;
		this.draw(dt);
		this.#frame = requestAnimationFrame(this.#tick);
	};

	draw(dt: number): void {
		const { renderer, pivot } = this.#view;
		const box = this.#canvas.getBoundingClientRect();
		for (const actor of this.#actors) {
			if (!actor.anchor.isConnected) continue;
			const spot = actor.anchor.getBoundingClientRect();
			actor.x = spot.x + spot.width / 2 - box.x;
			actor.y = spot.y + spot.height / 2 - box.y;
			actor.metre = spot.width;
		}
		const shown = this.#actors.filter((actor) => actor.chibi && actor.id !== this.#away);
		if (this.#calm) {
			// Người dùng muốn bớt chuyển động: đứng yên một dáng, chỉ vẽ lại khi có gì thay đổi
			const now = [box.width, box.height, ...shown.flatMap((a) => [a.id, a.x, a.y, a.metre])].join();
			if (now === this.#seen) return;
			this.#seen = now;
			dt = 0;
		}
		const width = Math.round(box.width);
		const height = Math.round(box.height);
		if (this.#canvas.dataset.co !== `${width}x${height}`) {
			this.#canvas.dataset.co = `${width}x${height}`;
			renderer.setSize(width, height, false);
		}
		renderer.setViewport(0, 0, width, height);
		renderer.clear();

		for (const actor of this.#actors) if (actor.chibi) actor.chibi.root.visible = false;
		// Em đứng thấp hơn là đứng gần hơn nên vẽ sau
		for (const actor of shown.sort((a, b) => a.y - b.y)) {
			const chibi = actor.chibi!;
			if (chibi.root.parent !== pivot || !chibi.idle.isRunning()) this.#settle(chibi);
			this.#move(actor, dt);
			if (actor.leaving && actor.size < 0.05) {
				this.#drop(actor);
				continue;
			}
			animate(chibi, dt);
			pose(chibi, 1, actor.squash.at);
			// Phóng to thu nhỏ quanh bàn chân, không phải quanh cổ
			pivot.scale.setScalar(actor.size);
			pivot.position.y = chibi.standAt.y * (actor.size - 1) + actor.height;
			chibi.root.visible = true;
			const size = Math.round(actor.metre * VIEW);
			const neck = actor.y - chibi.standAt.y * (size / VIEW);
			renderer.setViewport(actor.x - size / 2, height - neck - size / 2, size, size);
			renderer.clearDepth();
			this.#view.render(size);
			chibi.root.visible = false;
		}
		// Khung đang nhấc dùng chung mô hình nên phải trả lại trạng thái hiện
		for (const actor of this.#actors) if (actor.chibi) actor.chibi.root.visible = true;
	}

	/** Nhận một em về sân và cho đứng nghỉ; em vừa được thả xuống thì động tác đứng cứ thế chạy tiếp. */
	#settle(chibi: Chibi): void {
		this.#view.pivot.add(chibi.root);
		if (chibi.pickup !== chibi.idle) chibi.pickup.stop();
		if (!chibi.idle.isRunning()) {
			chibi.idle.reset().play();
			// Mỗi em một nhịp thở, không thì cả đội cử động đều tăm tắp
			if (!this.#calm) chibi.idle.time = Math.random() * chibi.idle.getClip().duration;
		}
		chibi.idle.setEffectiveWeight(1);
	}

	#move(actor: Actor, dt: number): void {
		const goal = actor.leaving ? 0 : this.#hover === actor.id ? 1.07 : 1;
		actor.size += (goal - actor.size) * (1 - Math.exp(-dt * (actor.leaving ? 20 : 13)));
		const squash = actor.squash;
		if (actor.height > 0) {
			actor.speed -= 9 * dt;
			actor.height += actor.speed * dt;
			if (actor.height <= 0) {
				actor.height = 0;
				squash.speed = actor.speed * 1.2;
			}
		}
		squash.speed += ((1 - squash.at) * 520 - squash.speed * 20) * dt;
		squash.at += squash.speed * dt;
	}

	dispose(): void {
		cancelAnimationFrame(this.#frame);
		this.#watcher.disconnect();
		for (const actor of [...this.#actors]) this.#drop(actor);
		this.#view.renderer.dispose();
	}
}
