import { animate, pose, VIEW, type Chibi, type ChibiLibrary, type ChibiView } from './chibi-library';

export interface Point {
	readonly x: number;
	readonly y: number;
}

/**
 * Nhân vật 3D bám theo con trỏ khi đang kéo một em trên trang xếp đội.
 * Một khung WebGL duy nhất, chỉ vẽ trong lúc có người đang được nhấc; mô hình tải trước khi chuột vừa lướt tới.
 */
export class PickupStage {
	readonly #library: ChibiLibrary;
	readonly #view: ChibiView;
	readonly #canvas: HTMLCanvasElement;
	#size = 0;
	#current: { readonly id: number; readonly chibi: Chibi } | null = null;
	#frame = 0;
	#last = 0;
	#target = { x: 0, y: 0 };
	#at = { x: 0, y: 0, vx: 0 };
	#swing = { angle: 0, speed: 0 };
	#grown = 1;
	/** 0 là đang bị nhấc, 1 là đứng hẳn xuống sân. */
	#standing = 0;
	#fall: { from: Point; to: Point; t: number; landed: boolean; done: () => void } | null = null;
	#squash = { at: 1, speed: 0 };

	constructor(library: ChibiLibrary) {
		this.#library = library;
		this.#view = library.createView();
		this.#canvas = this.#view.renderer.domElement;
		this.#canvas.setAttribute('aria-hidden', 'true');
		this.#canvas.dataset.nhacLen = '';
		this.#canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:70;pointer-events:none;visibility:hidden;will-change:transform';
		document.body.append(this.#canvas);
	}

	#resize(size: number): void {
		if (size === this.#size) return;
		this.#size = size;
		this.#view.renderer.setSize(size, size);
	}

	/** Tải và biên dịch sẵn. */
	async preload(id: number): Promise<Chibi> {
		const chibi = await this.#library.load(id);
		if (this.#ready.has(chibi)) return chibi;
		this.#ready.add(chibi);
		await this.#view.warm(chibi);
		if (!this.#current) {
			// Vẽ nháp một lần khi khung còn đang ẩn: lần vẽ đầu tiên mới là lúc card đồ họa dựng xong mọi thứ.
			// Em đang đứng trên sân thì chỉ mượn trong chốc lát, sân tự nhận lại ở khung hình kế tiếp.
			this.#view.pivot.add(chibi.root);
			this.#view.render(this.#size || 300);
			this.#view.pivot.remove(chibi.root);
		} else if (this.#current.chibi !== chibi) this.#view.pivot.remove(chibi.root);
		return chibi;
	}
	readonly #ready = new WeakSet<Chibi>();

	/**
	 * Nhấc một em lên tại con trỏ. `scale` là số điểm ảnh ứng với một mét.
	 * Trả về false khi chưa tải kịp mà người dùng đã buông tay hoặc đã nhấc em khác.
	 */
	async lift(id: number, at: Point, scale: number, stillHeld: () => boolean): Promise<boolean> {
		this.hide();
		this.#target = { ...at };
		const chibi = await this.preload(id);
		if (!stillHeld()) return false;
		this.#resize(Math.round(scale * VIEW));
		this.#library.keep(id);
		this.#current = { id, chibi };
		this.#view.pivot.add(chibi.root);
		chibi.root.visible = true;
		chibi.mixer.stopAllAction();
		chibi.idle.reset().setEffectiveWeight(0).play();
		chibi.pickup.reset().setEffectiveWeight(1).play();
		Object.assign(this.#at, this.#target, { vx: 0 });
		this.#swing = { angle: 0, speed: 0 };
		this.#squash = { at: 1, speed: 0 };
		this.#standing = 0;
		this.#grown = 0.55;
		this.#fall = null;
		this.#last = performance.now();
		this.#canvas.style.opacity = '1';
		this.#draw(0);
		this.#canvas.style.visibility = 'visible';
		this.#frame = requestAnimationFrame(this.#tick);
		return true;
	}

	move(at: Point): void {
		this.#target = { ...at };
	}

	/** Thả rơi xuống `feet` (tâm vòng sao); xong khi hai chân chạm sân. */
	drop(feet: Point): Promise<void> {
		const current = this.#current;
		if (!current) return Promise.resolve();
		const neckHeight = (current.chibi.standAt.y * this.#size) / VIEW;
		return new Promise((done) => {
			this.#fall = { from: { ...this.#at }, to: { x: feet.x, y: feet.y - neckHeight }, t: 0, landed: false, done };
		});
	}

	/** Mờ dần rồi cất đi. */
	async leave(ms = 200): Promise<void> {
		if (!this.#current) return;
		const leaving = this.#current;
		await this.#canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'none' }).finished.catch(() => {});
		if (this.#current === leaving) this.hide();
	}

	hide(): void {
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
		this.#fall?.done();
		this.#fall = null;
		if (this.#current) {
			// Em vừa đáp xuống có thể đã được sân nhận lấy, khi đó không còn nằm trong khung này
			this.#view.pivot.remove(this.#current.chibi.root);
			this.#library.release(this.#current.id);
		}
		this.#current = null;
		this.#canvas.style.visibility = 'hidden';
	}

	readonly #tick = (now: number): void => {
		const dt = Math.min(0.04, (now - this.#last) / 1000);
		this.#last = now;
		this.#draw(dt);
		if (this.#current) this.#frame = requestAnimationFrame(this.#tick);
	};

	#draw(dt: number): void {
		if (!this.#current) return;
		const { chibi } = this.#current;
		const at = this.#at;
		const before = at.x;
		if (this.#fall) {
			const fall = this.#fall;
			fall.t = Math.min(1, fall.t + dt / 0.3);
			// Ngang thì trôi êm, dọc thì rơi nhanh dần
			const across = 1 - (1 - fall.t) ** 2;
			at.x = fall.from.x + (fall.to.x - fall.from.x) * across;
			at.y = fall.from.y + (fall.to.y - fall.from.y) * fall.t ** 2.2;
			this.#standing = Math.min(1, fall.t * 1.6);
			if (fall.t === 1 && !fall.landed) {
				fall.landed = true;
				this.#squash.speed = -4.2;
				fall.done();
			}
		} else {
			// Đuổi theo con trỏ, trễ một nhịp rất ngắn cho có sức nặng
			const follow = 1 - Math.exp(-dt * 34);
			at.x += (this.#target.x - at.x) * follow;
			at.y += (this.#target.y - at.y) * follow;
		}
		if (dt > 0) at.vx += ((at.x - before) / dt - at.vx) * Math.min(1, dt * 18);

		// Con lắc: thân bị bỏ lại phía sau khi kéo nhanh, dừng tay thì đung đưa rồi lắng
		const swing = this.#swing;
		const lean = this.#fall ? 0 : Math.max(-0.75, Math.min(0.75, -at.vx * 0.00075));
		swing.speed += ((lean - swing.angle) * 95 - swing.speed * (this.#fall ? 16 : 7)) * dt;
		swing.angle += swing.speed * dt;
		const squash = this.#squash;
		squash.speed += ((1 - squash.at) * 520 - squash.speed * 20) * dt;
		squash.at += squash.speed * dt;
		this.#grown += (1 - this.#grown) * (1 - Math.exp(-dt * 16));

		const { pickup, idle } = chibi;
		const stand = this.#standing;
		pickup.setEffectiveWeight(1 - stand);
		idle.setEffectiveWeight(pickup === idle ? 1 : stand);
		animate(chibi, dt);
		pose(chibi, stand, squash.at);
		this.#view.pivot.rotation.set(0, Math.max(-0.5, Math.min(0.5, at.vx * 0.0004)) * (1 - stand), swing.angle);
		this.#view.pivot.scale.setScalar(this.#grown);

		this.#canvas.style.transform = `translate3d(${(at.x - this.#size / 2).toFixed(1)}px, ${(at.y - this.#size / 2).toFixed(1)}px, 0)`;
		this.#view.render(this.#size);
	}

	dispose(): void {
		this.hide();
		this.#view.renderer.dispose();
		this.#canvas.remove();
	}
}
