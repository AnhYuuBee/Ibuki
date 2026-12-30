import type * as ThreeNS from 'three';
import { getNpcIconUrl, getStudentIconUrl } from '#lib/core/assets';
import { fieldSpot, FULL_COST, isGhost, place, shieldOf, TICK, type Battle, type BattleEvent, type Cover, type Fighter, type Note, type Spot, type Zone } from '#lib/core/chess/battle';
import { aboard, COST_MANA, looksOf, LOOK, PANCHAN_BY, SERIES_GAP } from '#lib/core/chess/ex';
import type { Bomb } from '#lib/core/chess/fighter';
import { ON_BENCH, ON_WING } from '#lib/core/chess/game';
import { inField, wingSpot } from '#lib/core/chess/grid';
import { NPC, type Npc } from '#lib/core/chess/npc';
import { groggyNow } from '#lib/core/chess/raid';
import { BENCH, COLS, COST_COLOR, ENTRY, isSpecial, LINE_ROWS, ROWS, WING_LEVELS, type Line, type Star } from '#lib/core/chess/rules';
import { t } from '#lib/i18n';
import { prefersReducedMotion } from '#lib/motion';
import { BattleFx, SHIELD_TINT, type Aura } from './battle-fx';
import { ARENAS, BACK_Z, LAYOUT, POSE, viewFor, type ArenaId } from './arena';
import type { ThreeModule } from './chibi-library';
import { ChessModels, type ClipName, type Puppet } from './chess-models';
import type { Vec } from './fx-sprites';
import { FEATHER, PALETTE, styleOf, type Mark, type Style } from './gun-fx';

export interface StagePiece {
	readonly uid: number;
	readonly id: number;
	readonly star: Star;
	readonly side: 0 | 1;
	readonly c: number;
	/** −1 là hàng chờ, −2 là chỗ Special ngoài bàn. */
	readonly r: number;
}
export type Cell = Spot;

interface Doll {
	readonly uid: number;
	readonly id: number;
	/** Quái hoặc boss; học sinh và vật triệu hồi thì để trống. */
	readonly npc: Npc | null;
	/** Cao và rộng so với một học sinh, để đặt thanh máu, vòng chân và bóng đổ. */
	readonly tall: number;
	readonly wide: number;
	/** Mô hình đang mặc; khác `id` khi quân biến hình đổi dạng. */
	look: number;
	star: Star;
	side: 0 | 1;
	readonly group: ThreeNS.Group;
	readonly base: ThreeNS.Mesh;
	puppet: Puppet | null;
	/** Nơi phải tới; vị trí thật đuổi theo. */
	x: number;
	z: number;
	yaw: number;
	lift: number;
	/** Độ nảy khi vừa đặt xuống hay vừa lên sao. */
	pop: number;
	/** Dạ hội: đang xoay một vòng theo điệu nhảy, giảm dần từ 1 về 0. */
	spin: number;
	fighter: Fighter | null;
	busyUntil: number;
	/** Đang diễn EX tới lúc này, không để hoạt ảnh chạy chen ngang. */
	castUntil: number;
	/** Boss quay về phía sắp đánh suốt lúc tung tuyệt kỹ. */
	face: { readonly x: number; readonly z: number } | null;
	gone: boolean;
	fade: number;
	/** Đã gục được bao lâu; nằm một lúc rồi biến đi cho thoáng bàn. */
	fallen: number;
	/** Những gì đã thấy ở khung hình trước, để biết khiên vừa dựng hay vừa vỡ, băng vừa tan, chỉ số vừa tăng. */
	readonly seen: { shield: boolean; frozen: boolean; good: number; bad: number; next: number; healed: number };
}
interface Floater {
	readonly text: string;
	readonly color: string;
	readonly size: number;
	readonly x: number;
	readonly y: number;
	readonly z: number;
	readonly drift: number;
	readonly life: number;
	age: number;
}
/** Vật có mô hình riêng nhưng không phải quân: Vali của Iroha, máy của Kei, Panchan của Juri. */
interface Thing {
	readonly group: ThreeNS.Group;
	puppet: Puppet | null;
	/** Đặt vật vào chỗ theo tuổi tính bằng giây; trả về `false` khi hết việc. */
	readonly move: (age: number, group: ThreeNS.Group) => boolean;
	age: number;
	/** Giảm dần về 0 khi biến đi; còn ở lại thì là vô hạn. */
	left: number;
}
/** Vùng nằm lại trên bàn: khói, lửa, hơi độc, mặt băng, vòng hồi máu, mìn hoặc mưa đạn. */
interface Patch {
	readonly thing: Thing | null;
	readonly mine: ThreeNS.Object3D | null;
	readonly style: Style;
	age: number;
	left: number;
}

/** Hai vị khách ra giữa sân thì diễn động tác EX suốt lúc ở lại: Miku hát, Izumi (Năm mới) bán bánh. */
const PERFORMERS: ReadonlySet<number> = new Set([20007, 20043]);
const STAR_SCALE: Readonly<Record<Star, number>> = { 1: 1, 2: 1.09, 3: 1.22 };
const STAR_COLOR: Readonly<Record<Star, string>> = { 1: '#e8d9e6', 2: '#8fd3ff', 3: '#ffd45e' };
const SIDE_COLOR = ['#74e6ae', '#ff6f91'] as const;
const GHOST_COLOR = '#a48bff';
/** Thời gian vật triệu hồi diễn động tác vào sân, và thời gian biến đi. */
const RISE_TIME = 0.9;
const LEAVE_TIME = 0.8;
const BOMB_COLOR: Readonly<Record<Bomb['kind'], string>> = { vali: '#7fe8d4', store: '#ff8fae' };
const BOMB_FIRE = { vali: { fire: '#2fd9b8', light: '#8ff5e2', smoke: '#b9d2d0' }, store: { fire: '#ff5f8f', light: '#ffa6c0', smoke: '#cbb3c0' } } as const satisfies Record<Bomb['kind'], unknown>;
/** Chiêu có những việc này thì vòng sáng của nó là vòng hồi máu màu xanh. */
const HEALING: ReadonlySet<string> = new Set(['heal', 'mend', 'regen', 'aid']);
/** EX của Nexon dài 1,3–9,5 giây; tua nhanh hơn mức này thì không còn nhìn ra động tác. */
const EX_FASTEST = 2.4;
/** Tuyệt kỹ của boss trong trò chơi dài tới 11 giây nên phải tua nhanh hơn một chút. */
const RAID_FASTEST = 2.8;
/** Học sinh cao chừng này; quái và boss tính theo tỉ lệ với số đó. */
const STUDENT_TALL = 1.1;
/** Hạ xong thì chờ bấy lâu mới sang bảng kết quả; boss gục lâu hơn và có nhiều quà phải mở. */
const END_WAIT = 1.7;
const RAID_WAIT = 3.4;
const EX_CLIPS = ['ex', 'ex2', 'ex3', 'ex4'] as const;
const tallOf = (npc: Npc | null) => npc?.tall ?? STUDENT_TALL;
const NOTES: Readonly<Record<Note, () => readonly [string, string]>> = {
	chief: () => [t('Hội Trưởng!', '会長！'), '#ff8f8f'],
	revolution: () => [t('Cách mạng!', '革命だ！'), '#ff8f8f'],
	baton: () => [t('Nhận gậy', 'バトン'), '#b6f08a'],
	cuffed: () => [t('Bị còng', '逮捕'), '#9ccfff'],
	battle: () => [t('Khai hỏa!', '全力戦闘！'), '#ff9fb6'],
	hymn: () => [t('Thánh ca', '聖歌'), '#fff0b8'],
	backup: () => [t('Bản sao lưu', 'バックアップ'), '#8fd3ff'],
	copy: () => [t('Nhân bản EX!', 'EXコピー！'), '#8fd3ff'],
	focus: () => [t('Mục tiêu', '目標'), '#ffb35c'],
	decoy: () => [t('Thế thân!', '身代わりの術！'), '#ffc98a'],
	masterpiece: () => [t('Kiệt tác!', '傑作！'), '#ffd0f0'],
	void: () => [t('Hư Vô', '虚無'), '#c9b8ff'],
	ambush: () => [t('Mai phục', '待ち伏せ'), '#c5d3ea'],
	donut: () => [t('Nghỉ ăn donut', 'ドーナツ休憩'), '#ffc4a0'],
	stand: () => [t('Không bỏ ai lại!', '置いていかない！'), '#ffe48a'],
	highlander: () => [t('Toa Highlander', 'ハイランダー車両'), '#8fe3f2'],
	odyssey: () => [t('Toa Odyssey', 'オデュッセイア車両'), '#7dffb4'],
	guest: () => [t('Toa Khách mời', 'ゲスト車両'), '#ffe45e'],
	rush: () => [t('Xung phong!', '突撃！'), '#ffab9e'],
	magazine: () => [t('Xả băng đạn!', '全弾発射！'), '#ffd98a'],
	supply: () => [t('Tiếp tế!', '補給！'), '#8dffca'],
	memory: () => ['♥ Memorial', '#ffc4d0'],
	duel: () => [t('Đấu tay đôi!', 'タイマンだ！'), '#ffab5c'],
	charge: () => [t('Nạp pin', 'チャージ'), '#7ff0ff'],
	suit: () => [t('Abi-Eshuh!', 'アビ・エシュフ！'), '#8fd3ff'],
	stance: () => [t('Vào thế bắn', '連射態勢'), '#ffc4e8'],
	vali: () => [t('Vali nổ!', 'スーツケース爆発！'), BOMB_COLOR.vali],
	store: () => [t('Bom nổ!', '爆発！'), BOMB_COLOR.store],
	groggy: () => [t('Choáng! Dồn sát thương!', 'グロッキー！総攻撃！'), '#ffe45e'],
	rage: () => [t('Nổi giận!', '激昂！'), '#ff6b7f'],
	broken: () => [t('Vỡ khiên!', 'シールド破壊！'), '#8fe0ff']
};
/** Những điều vừa xảy ra có thêm vài món nhỏ bay lên cho đúng ý. */
const NOTE_MARK: Partial<Record<Note, Mark>> = {
	chief: { cell: 'sao', drift: 'float', tints: ['#ff6f6f', '#ffe14a'], size: 0.2 },
	revolution: { cell: 'sao', drift: 'burst', tints: ['#ff5a5a'], size: 0.22 },
	baton: { cell: 'sao', drift: 'float', tints: ['#b6f08a'], size: 0.17 },
	battle: { cell: 'dom', drift: 'burst', tints: ['#ff5f86', '#ffb0c4'], size: 0.13 },
	hymn: { cell: 'long', drift: 'flutter', tints: ['#ffffff', '#fff0b8'], size: 0.26 },
	memory: { cell: 'tim', drift: 'float', tints: ['#ffffff'], size: 0.2 },
	masterpiece: { cell: 'son', drift: 'burst', tints: ['#ff6fae', '#ffd23f', '#5fd8ff', '#8f7bff'], size: 0.24 },
	charge: { cell: 'dien', drift: 'float', tints: ['#ffffff'], size: 0.2 },
	cuffed: { cell: 'sao', drift: 'burst', tints: ['#8fc4ff'], size: 0.17 },
	copy: { cell: 'luc', drift: 'float', tints: ['#8fe0ff'], size: 0.18 },
	backup: { cell: 'luc', drift: 'float', tints: ['#8fe0ff'], size: 0.18 },
	odyssey: { cell: 'bong', drift: 'float', tints: ['#c4f0ff'], size: 0.2 },
	guest: { cell: 'dien', drift: 'burst', tints: ['#ffffff'], size: 0.2 }
};
/** Trạng thái đang có trên người, xếp theo mức quan trọng; chỉ hiện hai cái đầu. */
const STATES: readonly { readonly on: (it: Fighter, now: number) => boolean; readonly mark: string; readonly color: string }[] = [
	{ on: (it, now) => it.frozenUntil > now, mark: '❄', color: '#a5e8ff' },
	{ on: (it, now) => it.confusedUntil > now, mark: '?', color: '#e7a8ff' },
	{ on: (it, now) => it.fearUntil > now, mark: '!', color: '#cdbcff' },
	{ on: (it, now) => it.stunUntil > now, mark: '✦', color: '#ffe45e' },
	{ on: (it, now) => !!it.taunt && it.taunt.until > now, mark: '➤', color: '#ff9fb6' },
	{ on: (it, now) => it.calledUntil > now, mark: '◎', color: '#ff8a8a' },
	{ on: (it, now) => it.brands.some((o) => o.until > now), mark: '✸', color: '#ffb35c' },
	{ on: (it, now) => (!!it.blaze && it.blaze.until > now) || it.drips.some((o) => o.kind === 'burn' && o.until > now), mark: '♨', color: '#ff9a5c' },
	{ on: (it, now) => it.drips.some((o) => o.kind === 'poison' && o.until > now), mark: '☠', color: '#b6f08a' },
	{ on: (it, now) => it.drips.some((o) => o.kind === 'chill' && o.until > now), mark: '❅', color: '#a5e8ff' },
	{ on: (it, now) => it.drips.some((o) => o.kind === 'cheer' && o.until > now), mark: '♪', color: '#ffd0f0' },
	{ on: (it, now) => it.wetUntil > now, mark: '💧', color: '#8fd3ff' },
	{ on: (it, now) => it.boons.some((o) => o.bad && o.until > now), mark: '▼', color: '#ff9fb6' },
	{ on: (it, now) => it.boons.some((o) => !o.bad && o.until > now), mark: '▲', color: '#8dffca' }
];

/**
 * Bàn cờ 3D: khung dưới vẽ nhân vật và hiệu ứng bằng WebGL, khung trên vẽ thanh máu và số sát thương.
 * Luật chơi nằm hết trong `Battle`; ở đây chỉ chạy đồng hồ và diễn lại những gì vừa xảy ra.
 */
export class ChessStage {
	readonly #three: ThreeModule;
	readonly #models: ChessModels;
	readonly #renderer: ThreeNS.WebGLRenderer;
	readonly #scene: ThreeNS.Scene;
	readonly #camera: ThreeNS.PerspectiveCamera;
	readonly #canvas: HTMLCanvasElement;
	readonly #overlay: HTMLCanvasElement;
	readonly #pen: CanvasRenderingContext2D;
	readonly #tiles: ThreeNS.InstancedMesh;
	readonly #seats: ThreeNS.InstancedMesh;
	readonly #perches: ThreeNS.InstancedMesh;
	/** Bóng tối phủ lên chỗ Special chưa mở. */
	readonly #shut: ThreeNS.InstancedMesh;
	#arena: ArenaId = 'shittim';
	#layout: (typeof LAYOUT)[keyof typeof LAYOUT] = LAYOUT.wide;
	#pieces: readonly StagePiece[] = [];
	/** Đang mở mấy chỗ Special. */
	#wings = 0;
	readonly #dolls = new Map<number, Doll>();
	readonly #floaters: Floater[] = [];
	/** Bộ hiệu ứng tải riêng; chưa xong thì trận đấu vẫn chạy, chỉ là chưa thấy lửa đạn. */
	#fx: BattleFx | null = null;
	/** Đạn của ai đang bay thì chữ số sát thương phải chờ tới lúc này mới hiện. */
	readonly #landing = new Map<number, number>();
	readonly #icons = new Map<number, HTMLImageElement>();
	readonly #shapes: { base: ThreeNS.BufferGeometry; shadow: ThreeNS.Material };
	readonly #resize: ResizeObserver;
	#battle: Battle | null = null;
	#onEnd: (() => void) | null = null;
	#clock = 0;
	#held: { uid: number; x: number; z: number; special: boolean; line: Line | null } | null = null;
	#hint: Line | null = null;
	#podium: readonly ReadonlySet<string>[] = [new Set(), new Set()];
	#lit: readonly ReadonlySet<string>[] = [new Set(), new Set()];
	#lamps: ThreeNS.InstancedMesh | null = null;
	readonly #covers = new Map<Cover, ThreeNS.Object3D>();
	readonly #things = new Set<Thing>();
	readonly #cases = new Map<Bomb, Thing>();
	readonly #patches = new Map<Zone, Patch>();
	#placing = false;
	#over: Cell | null = null;
	#showing = false;
	#stale = true;
	#pitch = 0.8;
	#frame = 0;
	#last = 0;
	#size = { w: 1, h: 1 };
	#queue: Promise<unknown> = Promise.resolve();
	#spare: Promise<unknown> = Promise.resolve();
	#dead = false;
	selected: number | null = null;

	static async create(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement): Promise<ChessStage> {
		const THREE = await import('three');
		return new ChessStage(THREE, await ChessModels.create(THREE), canvas, overlay);
	}

	private constructor(THREE: ThreeModule, models: ChessModels, canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
		this.#three = THREE;
		this.#models = models;
		this.#canvas = canvas;
		this.#overlay = overlay;
		this.#pen = overlay.getContext('2d')!;
		this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
		this.#renderer.setClearColor(0x000000, 0);
		this.#camera = new THREE.PerspectiveCamera();
		const scene = (this.#scene = new THREE.Scene());
		scene.add(new THREE.HemisphereLight(0xfff8fc, 0xf7d6e7, 1.5));
		const key = new THREE.DirectionalLight(0xffffff, 1.55);
		key.position.set(3, 8, 6);
		scene.add(key);
		// Đèn chớp khi súng nổ và bom nổ; có sẵn từ đầu vì thêm đèn giữa chừng thì mọi vật liệu phải biên dịch lại
		const lamps = [0, 1].map(() => new THREE.PointLight(0xffffff, 0, 3.4, 1.3));
		scene.add(...lamps);
		void BattleFx.create(THREE, scene, models, lamps, prefersReducedMotion()).then(async (fx) => {
			if (this.#dead) return fx.dispose();
			this.#fx = fx;
			await this.#renderer.compileAsync(scene, this.#camera);
		}).catch((error) => console.warn('Không tải được hiệu ứng trận đấu', error));

		this.#shapes = {
			base: new THREE.RingGeometry(0.3, 0.345, 48).rotateX(-Math.PI / 2),
			shadow: new THREE.MeshBasicMaterial({ map: this.#shadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 })
		};
		// Sàn, ô và ghế đã có trong ảnh dựng sẵn (Arena.svelte); ở đây chỉ thắp sáng những chỗ cần chú ý
		const lights = (sides: number, radius: number, many: number, turn = 0) => {
			const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(radius, sides, turn).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.#glowTexture(sides), transparent: true, depthWrite: false }), many);
			mesh.renderOrder = -2;
			mesh.frustumCulled = false;
			return mesh;
		};
		this.#tiles = lights(6, 0.535, COLS * ROWS * 2, Math.PI / 6);
		this.#seats = lights(40, 0.38, BENCH);
		this.#perches = lights(48, 0.47, WING_LEVELS.length);
		this.#shut = new THREE.InstancedMesh(new THREE.CircleGeometry(0.505, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.66, depthWrite: false }), WING_LEVELS.length);
		this.#shut.renderOrder = -3;
		this.#shut.frustumCulled = false;
		scene.add(this.#tiles, this.#seats, this.#perches, this.#shut);
		this.#paint();

		this.#resize = new ResizeObserver(() => this.#fit());
		this.#resize.observe(canvas);
		this.#fit();
		this.#last = performance.now();
		this.#frame = requestAnimationFrame(this.#tick);
	}

	/* ---------- Bàn ---------- */

	#shadowTexture(): ThreeNS.Texture {
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const g = c.getContext('2d')!;
		const fill = g.createRadialGradient(32, 32, 4, 32, 32, 32);
		fill.addColorStop(0, 'rgba(8,2,20,.95)');
		fill.addColorStop(1, 'rgba(8,2,20,0)');
		g.fillStyle = fill;
		g.fillRect(0, 0, 64, 64);
		return new this.#three.CanvasTexture(c);
	}
	/** Đốm sáng tròn hoặc sáu cạnh: rực ở viền, dịu dần vào giữa. */
	#glowTexture(sides: number): ThreeNS.Texture {
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const g = c.getContext('2d')!;
		for (let i = 0; i < 64; i++) {
			const k = 1 - i / 64;
			// Xếp chồng nhiều hình nhỏ dần, mỗi hình xóa bớt lòng của hình trước
			g.beginPath();
			for (let j = 0; j < sides; j++) {
				const angle = (j * 2 * Math.PI) / sides + (sides === 6 ? Math.PI / 6 : 0);
				g.lineTo(64 + Math.cos(angle) * 64 * k, 64 + Math.sin(angle) * 64 * k);
			}
			g.closePath();
			g.fillStyle = '#000';
			g.globalCompositeOperation = 'destination-out';
			g.fill();
			g.globalCompositeOperation = 'source-over';
			g.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * k ** 9})`;
			g.fill();
		}
		return new this.#three.CanvasTexture(c);
	}
	/** Chỗ đứng của một Special trên màn; `c` là cột của chỗ đó trong luật chơi. */
	#perch(c: number, side: 0 | 1): { x: number; z: number } {
		const { x, z } = this.#layout;
		return { x: c < COLS / 2 ? -x : x, z: side === 0 ? z : -z };
	}
	#spotOf({ side, c, r }: Pick<StagePiece, 'side' | 'c' | 'r'>): { x: number; z: number } {
		if (r === ON_BENCH) return { x: (c - (BENCH - 1) / 2) * 0.86, z: this.#layout.bench };
		return r === ON_WING ? this.#perch(wingSpot(c, side).c, side) : place(fieldSpot({ c, r }, side));
	}
	/** Đổi màu đèn báo cho hợp với sân đang dùng. */
	setArena(arena: ArenaId): void {
		if (this.#arena === arena) return;
		this.#arena = arena;
		this.#stale = true;
		this.#paint();
	}
	/** Mở thêm chỗ Special khi lên cấp. */
	setWings(open: number): void {
		if (this.#wings === open) return;
		this.#wings = open;
		this.#stale = true;
		this.#paint();
	}
	/** Gợi ý hai hàng hợp với em đang chọn. */
	setHint(line: Line | null): void {
		if (this.#hint === line) return;
		this.#hint = line;
		this.#stale = true;
		this.#paint();
	}
	/**
	 * Thắp sáng ô có sân khấu, có đèn lồng, và những chỗ đặt được khi đang cầm một quân; ô nào không có gì thì tắt hẳn.
	 * Đang cầm quân thì hai hàng hợp với em ấy sáng cả ô, hai hàng kia vẫn đặt được nhưng chỉ sáng một chấm nhỏ.
	 */
	#paint(): void {
		const THREE = this.#three;
		const theme = ARENAS[this.#arena];
		const color = new THREE.Color();
		const m = new THREE.Matrix4();
		const light = (mesh: ThreeNS.InstancedMesh, i: number, { x, z }: { x: number; z: number }, tint: string | false, size = 1) => {
			mesh.setMatrixAt(i, tint ? m.makeScale(size, 1, size).setPosition(x, 0.002, z) : m.makeScale(0, 0, 0));
			if (tint) mesh.setColorAt(i, color.set(tint));
		};
		const special = this.#held?.special ?? false;
		const held = this.#held !== null && !special;
		const over = this.#over;
		const line = this.#held ? this.#held.line : this.#hint;
		for (let r = 0; r < ROWS * 2; r++) {
			for (let c = 0; c < COLS; c++) {
				const mine = r >= ROWS;
				const key = `${c},${r}`;
				const hot = !special && over !== null && over.r >= 0 && over.c === c && over.r + ROWS === r;
				const fit = mine && line !== null && LINE_ROWS[line].includes(r - ROWS);
				const mark = this.#podium[mine ? 0 : 1].has(key) ? '#ffc63e' : this.#lit[mine ? 0 : 1].has(key) && '#ff7a3c';
				const tint = hot ? theme.hot : mark || (mine && (held || this.#placing || fit) && theme.place);
				light(this.#tiles, r * COLS + c, place({ c, r }), tint, hot || mark || fit || !held ? 1 : 0.34);
			}
		}
		for (let i = 0; i < BENCH; i++) light(this.#seats, i, this.#spotOf({ side: 0, c: i, r: ON_BENCH }), over?.r === ON_BENCH && over.c === i ? theme.hot : this.#held !== null && theme.place);
		for (let i = 0; i < WING_LEVELS.length; i++) {
			const at = this.#spotOf({ side: 0, c: i, r: ON_WING });
			const open = i < this.#wings;
			const hot = over !== null && (over.r === ON_WING ? over.c === i : over.r >= 0);
			light(this.#perches, i, at, open && special && (hot ? theme.hot : theme.place));
			light(this.#shut, i, at, !open && theme.shut);
		}
		for (const mesh of [this.#tiles, this.#seats, this.#perches, this.#shut]) {
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		}
	}

	/** Tô các ô có sân khấu của hai bên; `placing` là đang chọn chỗ đặt. */
	setPodium(mine: readonly Spot[], theirs: readonly Spot[], placing: boolean): void {
		this.#podium = [mine, theirs].map((list, side) => new Set(list.map((it) => fieldSpot(it, side as 0 | 1)).map(({ c, r }) => `${c},${r}`)));
		this.#placing = placing;
		this.#stale = true;
		this.#paint();
	}

	/** Treo Đèn Lồng của Hyakkiyako lên các ô đang sáng của hai bên. */
	setLanterns(mine: readonly Spot[], theirs: readonly Spot[]): void {
		const THREE = this.#three;
		const spots = [mine, theirs].map((list, side) => list.map((it) => fieldSpot(it, side as 0 | 1)));
		this.#lit = spots.map((list) => new Set(list.map(({ c, r }) => `${c},${r}`)));
		const all = spots.flat();
		if (all.length && !this.#lamps) {
			// Lồng đèn giấy: thân đỏ cam sáng ở giữa, có nan ngang, hai đầu bịt gỗ
			const c = document.createElement('canvas');
			c.width = 4;
			c.height = 128;
			const g = c.getContext('2d')!;
			const paper = g.createLinearGradient(0, 0, 0, 128);
			for (const [at, tint] of [[0, '#d63a22'], [0.5, '#ffc46b'], [1, '#d63a22']] as const) paper.addColorStop(at, tint);
			g.fillStyle = paper;
			g.fillRect(0, 0, 4, 128);
			g.fillStyle = 'rgb(120 20 10 / 0.45)';
			for (let y = 26; y < 106; y += 13) g.fillRect(0, y, 4, 3);
			g.fillStyle = '#2b1420';
			g.fillRect(0, 0, 4, 18);
			g.fillRect(0, 110, 4, 18);
			const map = new THREE.CanvasTexture(c);
			map.colorSpace = THREE.SRGBColorSpace;
			const shape = [[0, -0.17], [0.065, -0.17], [0.065, -0.135], [0.115, -0.08], [0.13, 0], [0.115, 0.08], [0.065, 0.135], [0.065, 0.17], [0, 0.17]] as const;
			this.#lamps = new THREE.InstancedMesh(new THREE.LatheGeometry(shape.map(([x, y]) => new THREE.Vector2(x, y)), 18), new THREE.MeshBasicMaterial({ map }), COLS * ROWS * 2);
			this.#lamps.frustumCulled = false;
			this.#scene.add(this.#lamps);
		}
		if (this.#lamps) {
			const m = new THREE.Matrix4();
			all.forEach((spot, i) => {
				const { x, z } = place(spot);
				this.#lamps!.setMatrixAt(i, m.makeTranslation(x + 0.33, 0.24, z - 0.2));
			});
			this.#lamps.count = all.length;
			this.#lamps.instanceMatrix.needsUpdate = true;
		}
		this.#stale = true;
		this.#paint();
	}

	/** Đặt máy quay trùng với góc đã dựng ảnh sân đấu, rồi cắt đúng phần khung hình mà ô này đang chiếm. */
	#fit(): void {
		const w = this.#canvas.clientWidth;
		const h = this.#canvas.clientHeight;
		if (!w || !h) return;
		this.#size = { w, h };
		this.#stale = true;
		const ratio = Math.min(2, Math.max(1.5, devicePixelRatio));
		this.#renderer.setPixelRatio(ratio);
		this.#renderer.setSize(w, h, false);
		this.#models.resolution.set(w * ratio, h * ratio);
		this.#models.width.value = 0.6 * ratio;
		this.#overlay.width = Math.round(w * Math.max(1, devicePixelRatio));
		this.#overlay.height = Math.round(h * Math.max(1, devicePixelRatio));

		const view = viewFor(w, h);
		if (LAYOUT[view.layout] !== this.#layout) {
			this.#layout = LAYOUT[view.layout];
			this.#paint();
			this.setPieces(this.#pieces);
		}
		const camera = this.#camera;
		const pose = POSE[view.layout];
		const { x, y, scale } = view;
		this.#pitch = pose.pitch;
		camera.position.set(0, pose.y, pose.z);
		camera.lookAt(0, 0, pose.look);
		camera.updateMatrixWorld();
		camera.projectionMatrix.makePerspective(-x / scale, (w - x) / scale, y / scale, (y - h) / scale, 1, 80);
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
	}

	/* ---------- Quân cờ ---------- */

	/** Đưa bàn về đúng danh sách này; quân mới tự tải, quân thừa biến đi. Đang đánh thì bỏ qua. */
	setPieces(pieces: readonly StagePiece[]): void {
		this.#pieces = pieces;
		if (this.#battle) return;
		const wanted = new Set(pieces.map((it) => it.uid));
		for (const doll of this.#dolls.values()) if (!wanted.has(doll.uid)) doll.gone = true;
		for (const piece of pieces) {
			const { x, z } = this.#spotOf(piece);
			let doll = this.#dolls.get(piece.uid);
			if (doll && doll.id !== piece.id) {
				this.#drop(doll);
				doll = undefined;
			}
			if (!doll) {
				doll = this.#enter(piece);
				doll.group.position.set(x, 0, z);
				doll.pop = 1;
			} else if (doll.star !== piece.star) {
				doll.pop = 1.6;
				this.#fx?.promote({ x, z }, piece.star, STAR_COLOR[piece.star]);
			}
			Object.assign(doll, { star: piece.star, side: piece.side, x, z, gone: false, fighter: null, fade: 1, fallen: 0, yaw: 0 });
			doll.base.material = this.#baseMaterial(piece);
			this.#wear(doll, piece.id);
			if (this.#held?.uid !== piece.uid) doll.puppet?.play('idle');
		}
	}
	#enter({ uid, id, star, side }: StagePiece): Doll {
		const THREE = this.#three;
		const group = new THREE.Group();
		const base = new THREE.Mesh(this.#shapes.base);
		base.position.y = 0.012;
		const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.62).rotateX(-Math.PI / 2), this.#shapes.shadow);
		shadow.position.y = 0.008;
		const npc = NPC.get(id) ?? null;
		const wide = npc?.wide ?? 1;
		base.scale.setScalar(wide);
		shadow.scale.setScalar(wide * 1.1);
		group.add(base, shadow);
		this.#scene.add(group);
		const doll: Doll = { uid, id, npc, tall: tallOf(npc), wide, look: id, star, side, group, base, puppet: null, x: 0, z: 0, yaw: 0, lift: 0, pop: 0, spin: 0, fighter: null, busyUntil: 0, castUntil: 0, face: null, gone: false, fade: 1, fallen: 0, seen: { shield: false, frozen: false, good: 0, bad: 0, next: 0, healed: 0 } };
		this.#dolls.set(uid, doll);
		this.#fetch(doll);
		return doll;
	}
	/** Tải mô hình đang mặc rồi thay cho mô hình cũ. */
	#fetch(doll: Doll): void {
		const { uid, look, group } = doll;
		const stale = () => this.#dead || this.#dolls.get(uid) !== doll || doll.look !== look;
		// Dựng lần lượt từng em để khung hình không bị khựng khi cả đội cùng vào
		this.#queue = this.#queue.then(async () => {
			if (stale()) return;
			try {
				const puppet = await this.#models.puppet(look);
				if (stale()) return puppet.dispose();
				if (doll.fighter && isGhost(doll.fighter) && !doll.fighter.owner) puppet.haunt();
				const { fighter } = doll;
				if (fighter?.owner && puppet.has('rise') && fighter.hp > 0) {
					puppet.play('rise', { once: true, seconds: RISE_TIME });
					doll.busyUntil = this.#clock + RISE_TIME;
				} else puppet.play(fighter ? 'aim' : 'idle');
				puppet.update(0);
				await this.#renderer.compileAsync(puppet.scene, this.#camera, this.#scene);
				if (stale()) return puppet.dispose();
				doll.puppet?.dispose();
				group.add(puppet.scene);
				doll.puppet = puppet;
				doll.pop = Math.max(doll.pop, 0.6);
			} catch (error) {
				// Không tải được thì vẫn chơi được bằng ảnh tròn
				console.warn('Không tải được quân cờ 3D', look, error);
			}
		});
	}
	#wear(doll: Doll, look: number): void {
		if (doll.look === look) return;
		doll.look = look;
		this.#fetch(doll);
	}
	readonly #baseMaterials = new Map<string, ThreeNS.Material>();
	#baseMaterial({ id, side, ghost = false }: { id: number; side: 0 | 1; ghost?: boolean }): ThreeNS.Material {
		const color = ghost ? GHOST_COLOR : side === 1 ? SIDE_COLOR[1] : COST_COLOR[ENTRY.get(id)!.cost];
		let material = this.#baseMaterials.get(color);
		if (!material) this.#baseMaterials.set(color, (material = new this.#three.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false })));
		return material;
	}
	#drop(doll: Doll): void {
		this.#stale = true;
		this.#dolls.delete(doll.uid);
		doll.puppet?.dispose();
		doll.group.removeFromParent();
	}
	/** Các em có thể sắp được mua; tải sẵn lúc rảnh. */
	preload(ids: readonly number[]): void {
		for (const id of ids) this.#spare = this.#spare.then(() => (this.#dead ? null : this.#models.preload(id).catch(() => {})));
	}

	/* ---------- Chuột và ngón tay ---------- */

	#ground(clientX: number, clientY: number, height = 0): ThreeNS.Vector3 | null {
		const THREE = this.#three;
		const box = this.#canvas.getBoundingClientRect();
		const ray = new THREE.Raycaster();
		ray.setFromCamera(new THREE.Vector2(((clientX - box.x) / box.width) * 2 - 1, 1 - ((clientY - box.y) / box.height) * 2), this.#camera);
		return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), new THREE.Vector3());
	}
	/** Quân nằm dưới con trỏ. */
	hit(clientX: number, clientY: number): number | null {
		const box = this.#canvas.getBoundingClientRect();
		const [px, py] = [clientX - box.x, clientY - box.y];
		let best: number | null = null;
		let nearest = Infinity;
		for (const doll of this.#dolls.values()) {
			if (doll.gone || (doll.fighter && doll.fighter.hp <= 0) || this.#vanished(doll)) continue;
			const { x, z } = doll.group.position;
			const feet = this.#project(x, 0, z);
			const head = this.#project(x, doll.tall - 0.05, z);
			const metre = this.#project(x + 1, 0, z).x - feet.x;
			if (py < head.y - 6 || py > feet.y + metre * 0.32 || Math.abs(px - feet.x) > metre * 0.42 * doll.wide) continue;
			const d = Math.abs(px - feet.x) + Math.abs(py - (feet.y + head.y) / 2) * 0.5;
			if (d < nearest) [best, nearest] = [doll.uid, d];
		}
		return best;
	}
	/** Ô của phe mình, chỗ hàng chờ hoặc chỗ Special dưới con trỏ. */
	cellAt(clientX: number, clientY: number): Cell | null {
		const p = this.#ground(clientX, clientY);
		if (!p) return null;
		let best: Cell | null = null;
		let nearest = 0.72;
		for (let r = ON_WING; r < ROWS; r++) {
			for (let c = 0; c < (r === ON_WING ? WING_LEVELS.length : r === ON_BENCH ? BENCH : COLS); c++) {
				const { x, z } = this.#spotOf({ side: 0, c, r });
				const d = Math.hypot(p.x - x, p.z - z);
				if (d < nearest) [best, nearest] = [{ c, r }, d];
			}
		}
		return best;
	}
	grab(uid: number): void {
		const doll = this.#dolls.get(uid);
		if (!doll) return;
		this.#held = { uid, x: doll.x, z: doll.z, special: isSpecial(doll.id), line: ENTRY.get(doll.id)?.line ?? null };
		doll.puppet?.play('pickup');
		this.#paint();
	}
	drag(clientX: number, clientY: number): Cell | null {
		const p = this.#held && this.#ground(clientX, clientY, 0.75);
		if (p) Object.assign(this.#held!, { x: p.x, z: p.z });
		const over = this.cellAt(clientX, clientY);
		if (over?.c !== this.#over?.c || over?.r !== this.#over?.r) {
			this.#over = over;
			this.#paint();
		}
		return over;
	}
	release(): void {
		const doll = this.#held && this.#dolls.get(this.#held.uid);
		this.#held = null;
		this.#over = null;
		if (doll) {
			doll.puppet?.play('idle');
			doll.pop = 0.8;
			this.#fx?.after(0.1, () => this.#fx?.land(doll));
		}
		this.#paint();
	}

	/* ---------- Trận đấu ---------- */

	fight(battle: Battle, onEnd: () => void): void {
		this.release();
		this.selected = null;
		this.#battle = battle;
		this.#onEnd = onEnd;
		this.#clock = -0.7;
		this.#showing = false;
		this.#fx?.clear();
		this.#landing.clear();
		for (const fighter of [...battle.fighters, ...battle.specials]) {
			const doll = this.#dolls.get(fighter.uid);
			if (!doll) continue;
			doll.fighter = fighter;
			doll.gone = false;
			doll.busyUntil = doll.castUntil = 0;
			Object.assign(doll.seen, { shield: shieldOf(fighter) > 0, frozen: false, good: Infinity, bad: Infinity, next: 0, healed: 0 });
			doll.puppet?.play('aim', { fade: 0.3 });
			const called = fighter.raid?.kit.moves.flatMap((move) => move.does.flatMap((deed) => ('call' in deed ? [deed.call] : []))) ?? [];
			this.preload([...(fighter.entry.form ? [fighter.entry.form] : []), ...looksOf(fighter.entry.ex), ...called]);
		}
	}
	/** Dọn bàn sau trận; gọi `setPieces` tiếp theo để về đội hình cũ. */
	peace(): void {
		this.#battle = null;
		this.#onEnd = null;
		for (const mesh of this.#covers.values()) mesh.removeFromParent();
		this.#covers.clear();
		this.#clear();
		for (const doll of this.#dolls.values()) {
			// Mimesis, vật triệu hồi và quân boss gọi ra chỉ có trong trận
			if (doll.fighter && (isGhost(doll.fighter) || doll.fighter.owner)) doll.gone = true;
			doll.fighter = doll.face = null;
			doll.spin = 0;
			doll.puppet?.play('idle', { fade: 0.3 });
		}
	}
	/** Dọn mọi vật và vùng do chiêu EX để lại. */
	#clear(): void {
		for (const thing of [...this.#things]) this.#remove(thing);
		for (const patch of this.#patches.values()) patch.mine?.removeFromParent();
		this.#patches.clear();
		this.#cases.clear();
		this.#fx?.clear();
	}
	get battle(): Battle | null {
		return this.#battle;
	}

	#play(event: BattleEvent): void {
		switch (event.kind) {
			case 'shoot': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				this.#shoot(doll, event.to, Math.min(event.period, doll.npc?.raid ? 1.6 : doll.npc ? 1 : 0.7));
				return;
			}
			case 'cast': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				doll.busyUntil = doll.castUntil = this.#clock + event.seconds;
				if (doll.npc?.raid) {
					doll.puppet?.play(EX_CLIPS[event.act], { seconds: event.seconds, fastest: RAID_FASTEST, once: true, fade: 0.2, restart: true });
					return;
				}
				// Quái không có động tác riêng cho chiêu thì diễn động tác bắn
				if (doll.npc && !doll.puppet?.has('ex')) doll.puppet?.play('attack', { seconds: event.seconds, once: true, fade: 0.1, restart: true });
				else doll.puppet?.play(event.act ? 'ex2' : 'ex', { seconds: event.seconds, fastest: EX_FASTEST, once: true, fade: 0.1, restart: true });
				// Xe khai hỏa thì chỉ diễn động tác, không phải một lần tung EX
				if (event.from.owner) return;
				const { x, z } = doll.group.position;
				this.#fx?.cast({ x, z }, styleOf(event.from), event.seconds);
				this.#float('EX', x, doll.tall + 0.45, z, '#ffe48a', 17);
				return;
			}
			case 'pose': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				doll.busyUntil = doll.castUntil = this.#clock + SERIES_GAP;
				doll.puppet?.play((['ex2', 'ex3', 'ex4'] as const)[event.step] ?? 'ex', { seconds: SERIES_GAP, fastest: EX_FASTEST, once: true, fade: 0.08, restart: true });
				return;
			}
			case 'effect':
				this.#blow(event);
				return;
			case 'damage': {
				if (event.amount < 6) return;
				const { x, z } = this.#at(event.to);
				const late = Math.max(0, (this.#landing.get(event.from.uid) ?? 0) - this.#clock);
				const strong = event.factor > 1;
				const color = event.crit ? '#ffd84d' : strong ? '#ff9d6b' : event.factor < 1 ? '#b9b4cf' : '#ffffff';
				const doll = this.#dolls.get(event.to.uid);
				const [wide, tall] = doll ? [doll.wide, doll.tall] : [1, STUDENT_TALL];
				// Boss to nên các con số rải khắp thân cho khỏi chồng lên nhau
				this.#float(String(Math.round(event.amount)), x + (Math.random() - 0.5) * 0.5 * wide, wide > 2 ? tall * (0.35 + Math.random() * 0.45) : tall + 0.05, z, color, (event.skill ? 19 : 13) + (event.crit ? 3 : 0), 0.85, late);
				this.#fx?.after(late, () => {
					if (event.crit) this.#fx?.crit(this.#at(event.to));
					if (doll?.seen.shield && Math.random() < 0.5) this.#fx?.shield('hit', doll.group.position, this.#domeOf(doll));
				});
				return;
			}
			case 'heal': {
				if (event.amount < 12) return;
				const { x, z } = this.#at(event.to);
				this.#float(`+${Math.round(event.amount)}`, x, 1.25, z, '#7dffb4', 15);
				const seen = this.#dolls.get(event.to.uid)?.seen;
				// Hồi máu từng giây thì chỉ vài dấu thập nhỏ, hồi một lần thật nhiều mới có cả vòng sáng
				const part = event.amount / event.to.maxHp;
				if (part > 0.07 && (!seen || seen.healed < this.#clock)) {
					this.#fx?.heal({ x, z }, 0.35 + Math.min(0.4, part), 3 + Math.min(5, Math.round(part * 14)));
					if (seen) seen.healed = this.#clock + 0.5;
				} else this.#fx?.pluses({ x, z }, 2, 0.3);
				return;
			}
			case 'dodge': {
				const { x, z } = this.#at(event.to);
				this.#float('MISS', x, 1.2, z, '#a9d8ff', 13);
				this.#fx?.dodge({ x, z }, Math.random() < 0.5 ? 0 : Math.PI);
				return;
			}
			case 'note': {
				const { x, z } = this.#at(event.to);
				const [text, color] = NOTES[event.what]();
				const doll = this.#dolls.get(event.to.uid);
				const tall = doll?.tall ?? STUDENT_TALL;
				this.#float(text, x, doll?.npc?.raid ? tall * 0.55 : tall + 0.4, z, color, doll?.npc?.raid ? 22 : 16, 1.5);
				if (event.what === 'groggy') {
					if (doll) doll.busyUntil = doll.castUntil = 0;
					this.#fx?.raid.stagger({ x, z }, tall);
				}
				if (event.what === 'rage') this.#fx?.raid.rage({ x, z }, tall, event.to.raid?.kit.tint ?? '#ff5a6a');
				const mark = NOTE_MARK[event.what];
				if (mark) this.#fx?.sign([x, 0.75, z], mark, 7);
				if (event.what === 'decoy') this.#fx?.decoy(place(event.to.from));
				if (event.what === 'supply') this.#fx?.boon({ x, z }, true, '#8dffca');
				return;
			}
			case 'form': {
				const doll = this.#dolls.get(event.to.uid);
				if (!doll) return;
				this.#wear(doll, event.to.look);
				const { x, z } = doll.group.position;
				this.#fx?.appear({ x, z }, styleOf(event.to).light);
				doll.pop = 1.3;
				return;
			}
			case 'rise': {
				const { uid, look, star, side, spot, owner } = event.to;
				const doll = this.#enter({ uid, id: look, star, side, c: 0, r: 0 });
				const { x, z } = place(spot);
				doll.fighter = event.to;
				doll.group.position.set(x, 0, z);
				doll.base.material = this.#baseMaterial({ id: owner?.id ?? look, side, ghost: !owner });
				if (owner) {
					doll.yaw = doll.group.rotation.y = side === 0 ? Math.PI : 0;
					doll.pop = 1.2;
					this.#fx?.appear({ x, z }, SIDE_COLOR[side]);
					return;
				}
				this.#fx?.haunt({ x, z });
				this.#float('MIMESIS', x, 1.4, z, '#c9b8ff', 14, 1.3);
				return;
			}
			case 'warn': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				const { x, z } = doll.group.position;
				const first = event.hits.find(({ mark }) => mark.area !== 'all');
				doll.face = first ? place(first.mark.at) : { x, z: z + 3 };
				this.#fx?.raid.warn(event.hits, { x, z }, this.#muzzleOf(doll, styleOf(event.from)), event.seconds);
				return;
			}
			case 'calm':
				this.#fx?.raid.calm();
				return;
			case 'smite': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				const { x, z } = doll.group.position;
				this.#landing.delete(event.from.uid);
				const hit = [...this.#dolls.values()].filter((it) => it.fighter && it.side !== doll.side && it.fighter.hp > 0 && !it.fighter.wing).map((it) => ({ x: it.group.position.x, z: it.group.position.z }));
				this.#fx?.raid.smite({ look: event.look, from: this.#muzzleOf(doll, styleOf(event.from)), base: { x, z }, mark: event.mark, safe: event.safe, hit, tint: event.from.raid!.kit.tint, beat: event.beat });
				return;
			}
			case 'drop': {
				const doll = this.#dolls.get(event.from.uid);
				this.#fx?.raid.gift(this.#at(event.from), (doll?.tall ?? STUDENT_TALL) * 0.7);
				return;
			}
			case 'wave':
				this.#fx?.wave(event.side === 0 ? -1 : 1);
				return;
			case 'zone': {
				const patch = this.#patches.get(event.zone);
				if (event.up) this.#lay(event.zone);
				else if (patch) this.#fold(patch);
				return;
			}
			case 'bomb': {
				if (event.up) {
					if (event.bomb.kind === 'vali') this.#hang(event.bomb, event.to);
					return;
				}
				const thing = this.#cases.get(event.bomb);
				if (thing) this.#remove(thing);
				this.#cases.delete(event.bomb);
				const { x, z } = this.#at(event.to);
				this.#fx?.blast({ x, z }, 0.95, BOMB_FIRE[event.bomb.kind], styleOf(event.bomb.from).mark);
				return;
			}
			case 'death': {
				const doll = this.#dolls.get(event.to.uid);
				if (!doll) return;
				const { npc } = doll;
				doll.puppet?.play('death', { once: true, seconds: npc?.raid ? 2.6 : npc ? 1.5 : 1.1, fade: 0.1 });
				if (npc && !npc.person) {
					// Robot và yêu quái thì nổ tung, không có Halo để tắt
					if (npc.raid) this.#fx?.raid.fell(doll.group.position, doll.tall, npc.raid.tint);
					else this.#fx?.blast(doll.group.position, 0.35 + doll.wide * 0.25, PALETTE.Explosion, styleOf(event.to).mark);
					return;
				}
				this.#fx?.leave(doll.group.position, npc ? Math.max(doll.tall / STUDENT_TALL, doll.wide * 0.6) : STAR_SCALE[doll.star], isGhost(event.to) && !event.to.owner ? GHOST_COLOR : styleOf(event.to).light);
			}
		}
	}
	#at(fighter: Fighter): { x: number; z: number } {
		return this.#dolls.get(fighter.uid)?.group.position ?? this.#where(fighter, fighter.spot);
	}
	/** Vị trí trên màn của một ô; Special ngoài bàn thì theo bố cục, không theo ô. */
	#where(fighter: Fighter, spot: Spot): { x: number; z: number } {
		return fighter.wing && !inField(spot) ? this.#perch(spot.c, fighter.side) : place(spot);
	}
	#float(text: string, x: number, y: number, z: number, color: string, size: number, life = 0.85, wait = 0): void {
		if (this.#floaters.length > 60) this.#floaters.shift();
		this.#floaters.push({ text, color, size, x, y, z, drift: (Math.random() - 0.5) * 0.3, life, age: -wait });
	}

	/* ---------- Súng đạn và chiêu EX ---------- */

	/** Đầu nòng thứ `i` trên sân, tính theo chỗ đứng, hướng xoay và cỡ hiện giờ của mô hình. */
	#muzzleOf({ group: { position, rotation, scale } }: Doll, { barrels }: Style, i = 0): Vec {
		const [x, y, z] = barrels[i % barrels.length];
		const [cos, sin] = [Math.cos(rotation.y), Math.sin(rotation.y)];
		return [position.x + (x * cos + z * sin) * scale.x, y * scale.y, position.z + (z * cos - x * sin) * scale.x];
	}
	/** Bắn thường: tia lửa khớp với từng nhịp giật của khẩu súng trong động tác. */
	#shoot(doll: Doll, to: Fighter, seconds: number): void {
		const from = doll.fighter!;
		const style = styleOf(from);
		// Súng bắn tỉa giơ lên ngắm khá lâu rồi mới giật; bỏ bớt đoạn đầu để đạn bay ra ngay
		const slow = Math.max(1, style.length / seconds);
		const skip = Math.max(0, style.shots[0] - 0.1 * slow);
		const pace = Math.max(1, (style.length - skip) / seconds);
		doll.busyUntil = this.#clock + seconds;
		doll.puppet?.play('attack', { seconds, from: skip, once: true, fade: 0.06, restart: true });
		const fx = this.#fx;
		if (!fx) return;
		const shots = style.gun.way === 'stream' ? style.shots.slice(0, 1) : style.shots;
		const calm = 2 / shots.length;
		for (const [i, at] of shots.entries()) {
			fx.after((at - skip) / pace, () => {
				if (from.hp <= 0 || from.stunUntil > this.#clock || doll.castUntil > this.#clock || doll.gone) return;
				const { x, z } = this.#at(to);
				const muzzle = this.#muzzleOf(doll, style, i);
				const far = Math.hypot(x - muzzle[0], z - muzzle[2]) || 1;
				// Trúng ở mặt trước của người chứ không phải giữa người
				const short = Math.min(0.5, 0.14 / far);
				const aim: Vec = [x + (muzzle[0] - x) * short + (Math.random() - 0.5) * 0.2, 0.42 + Math.random() * 0.24, z + (muzzle[2] - z) * short];
				const fly = fx.shot(style, muzzle, aim, 1, Math.random() < calm ? 1 : 0);
				if (!i) this.#landing.set(from.uid, this.#clock + fly);
			});
		}
		// Đạn bay chậm thì chữ số chờ tới lúc trúng; con số đúng sẽ thay vào khi viên đầu rời nòng
		this.#landing.set(from.uid, this.#clock + (style.shots[0] - skip) / pace + 0.1);
	}
	#blow({ shape, from, at: spot, size, deg, w, start }: Extract<BattleEvent, { kind: 'effect' }>): void {
		const fx = this.#fx;
		const doll = this.#dolls.get(from.uid);
		if (!fx) return;
		const style = styleOf(from);
		const at = place(spot);
		if (shape === 'waltz') {
			if (doll) doll.spin = 1;
			this.#float('♪', at.x, 1.35, at.z, '#dcc6ff', 20, 1.1);
		}
		if (shape === 'firework' && doll && from.look === LOOK.launcher) {
			doll.puppet?.play('attack', { seconds: 1.2, once: true, fade: 0.05, restart: true });
			doll.busyUntil = this.#clock + 1.2;
		}
		// Special bắn từ ngay sau hàng cuối, đúng chỗ luật chơi tính, chứ không phải từ chỗ em ấy đứng trên màn
		const spread = shape === 'line' || shape === 'cone' || shape === 'arc' || shape === 'band';
		const base = start ? place(start) : spread && from.wing ? place(from.spot) : this.#at(from);
		if (shape === 'shot' && from.look === PANCHAN_BY) this.#release(base, at);
		const muzzle: Vec = start || !doll || (spread && from.wing) ? [base.x, 0.55, base.z] : this.#muzzleOf(doll, style);
		// Tia bắn xuyên dừng ở mép bàn
		const far = Math.hypot(at.x - base.x, at.z - base.z) || 1;
		const [ux, uz] = [(at.x - base.x) / far, (at.z - base.z) / far];
		const edge = (from: number, step: number, half: number) => (step ? (Math.sign(step) * half - from) / step : Infinity);
		const reach = Math.max(far, Math.min(size, edge(base.x, ux, (COLS + 1) / 2), edge(base.z, uz, ROWS)));
		const gold = shape === 'shell' && from.entry.school === 'Trinity';
		const fly = fx.blow({
			shape, side: from.side, muzzle, base, at, size, deg, w, gold,
			style: gold ? { ...style, mark: FEATHER } : style,
			end: { x: base.x + ux * reach, z: base.z + uz * reach },
			healer: from.entry.ex.ops.some((op) => HEALING.has(op.op)),
			back: from.side === 0 ? BACK_Z + 1.32 : -BACK_Z - 1.32
		});
		this.#landing.set(from.uid, this.#clock + fly);
	}
	/** Vòm khiên cao thấp theo số sao, hoặc theo cỡ của quái và boss. */
	#domeOf(doll: Doll): number {
		return this.#sizeOf(doll) * 1.04;
	}
	#sizeOf({ star, npc, tall, wide }: Doll): number {
		return npc ? Math.max(tall / STUDENT_TALL, wide * 0.8) : STAR_SCALE[star];
	}
	/** Vẽ khiên, băng, lửa, khí độc… đang bám trên người, và nhận ra lúc chúng vừa hiện hay vừa mất. */
	#wearAuras(doll: Doll, battle: Battle, dt: number): void {
		const fx = this.#fx;
		const { fighter: it, seen } = doll;
		if (!fx || !it || it.hp <= 0 || doll.gone || this.#vanished(doll)) return;
		const now = battle.time;
		const at = doll.group.position;
		const scale = this.#sizeOf(doll);
		const phase = (doll.uid * 0.618) % 1;
		const wear = (aura: Aura, on: boolean) => on && fx.wear(aura, at, scale, phase, dt);
		const shield = shieldOf(it) > it.maxHp * 0.015;
		const dome = it.trait.void && it.voidUntil > now ? '#b79cff' : SHIELD_TINT;
		if (shield !== seen.shield) fx.shield(shield ? 'up' : 'break', at, this.#domeOf(doll), dome);
		if (shield) fx.wear('shield', at, this.#domeOf(doll), phase, dt, 1, dome);
		const frozen = it.frozenUntil > now;
		if (seen.frozen && !frozen) fx.thaw(at);
		Object.assign(seen, { shield, frozen });
		wear('frozen', frozen);
		wear('confuse', it.confusedUntil > now);
		wear('fear', it.fearUntil > now);
		wear('stun', !frozen && it.confusedUntil <= now && it.fearUntil <= now && it.stunUntil > now);
		wear('burn', (!!it.blaze && it.blaze.until > now) || it.drips.some((o) => o.kind === 'burn' && o.until > now));
		wear('poison', it.drips.some((o) => o.kind === 'poison' && o.until > now));
		wear('chill', !frozen && it.drips.some((o) => o.kind === 'chill' && o.until > now));
		wear('cheer', it.drips.some((o) => o.kind === 'cheer' && o.until > now));
		wear('wet', it.wetUntil > now);
		wear('void', it.voidUntil > now);
		wear('mend', it.mendings.some((o) => o.until > now));
		wear('called', it.calledUntil > now);
		wear('roused', it.roused && !it.wing);
		// Chỉ số vừa đổi thì mũi tên bay lên hoặc rơi xuống một lần
		const last = (bad: boolean) => it.boons.reduce((max, o) => (o.bad === bad && o.until > now ? Math.max(max, o.until) : max), 0);
		const [good, bad] = [last(false), last(true)];
		if (seen.next <= now && good > seen.good + 0.3) fx.boon(at, true);
		else if (seen.next <= now && bad > seen.bad + 0.3) fx.boon(at, false);
		else {
			Object.assign(seen, { good: Math.min(seen.good, good), bad: Math.min(seen.bad, bad) });
			return;
		}
		Object.assign(seen, { good, bad, next: now + 1.1 });
	}

	/* ---------- Vật và vùng do chiêu EX để lại ---------- */

	#thing(look: number, move: Thing['move']): Thing {
		const thing: Thing = { group: new this.#three.Group(), puppet: null, move, age: 0, left: Infinity };
		thing.group.scale.setScalar(0);
		move(0, thing.group);
		this.#scene.add(thing.group);
		this.#things.add(thing);
		const stale = () => this.#dead || !this.#things.has(thing);
		this.#queue = this.#queue.then(async () => {
			if (stale()) return;
			try {
				const puppet = await this.#models.puppet(look);
				if (stale()) return puppet.dispose();
				puppet.play('rise', { once: true, seconds: RISE_TIME });
				puppet.update(0);
				await this.#renderer.compileAsync(puppet.scene, this.#camera, this.#scene);
				if (stale()) return puppet.dispose();
				thing.group.add(puppet.scene);
				thing.puppet = puppet;
			} catch (error) {
				console.warn('Không tải được mô hình phụ', look, error);
			}
		});
		return thing;
	}
	#dismiss(thing: Thing): void {
		if (thing.left !== Infinity) return;
		thing.left = LEAVE_TIME;
		if (thing.puppet?.has('death')) thing.puppet.play('death', { once: true, seconds: LEAVE_TIME });
	}
	#remove(thing: Thing): void {
		this.#things.delete(thing);
		thing.puppet?.dispose();
		thing.group.removeFromParent();
	}
	/** Iroha quăng chiếc vali tới; nó nằm cạnh mục tiêu, rung càng mạnh khi càng sắp nổ. */
	#hang(bomb: Bomb, to: Fighter): void {
		const { x, z } = this.#at(bomb.from);
		this.#cases.set(bomb, this.#thing(LOOK.suitcase, (age, group) => {
			const at = this.#at(to);
			const [gx, gz] = [at.x + 0.36, at.z + 0.14];
			const fly = Math.min(1, age / 0.4);
			group.position.set(x + (gx - x) * fly, Math.sin(fly * Math.PI) * 0.9, z + (gz - z) * fly);
			const heat = Math.min(1, Math.max(0, (this.#clock - bomb.since) / (bomb.until - bomb.since)));
			group.rotation.set(0, 0.4 + (1 - fly) * 9, fly < 1 ? 0 : Math.sin(age * 26) * 0.16 * heat ** 2);
			return to.hp > 0 && to.bombs.includes(bomb);
		}));
	}
	/** Juri thả Panchan: nhảy tới chỗ địch rồi chạy vòng quanh một lúc. */
	#release(from: { x: number; z: number }, to: { x: number; z: number }): void {
		const [x, z] = [from.x, from.z];
		this.#thing(LOOK.panchan, (age, group) => {
			const fly = Math.min(1, age / 0.45);
			const turn = age * 4.6;
			const [gx, gz] = [to.x + Math.cos(turn) * 0.46, to.z + Math.sin(turn) * 0.4];
			group.position.set(x + (gx - x) * fly, Math.sin(fly * Math.PI) * 0.8 + (fly < 1 ? 0 : Math.abs(Math.sin(age * 9)) * 0.08), z + (gz - z) * fly);
			group.rotation.y = fly < 1 ? Math.atan2(gx - x, gz - z) : -turn;
			return age < 3.4;
		});
	}
	#lay(zone: Zone): void {
		const { x, z } = place(zone.spot);
		const thing = zone.kind !== 'device' ? null : this.#thing(LOOK.amplifier, (_, it) => {
			it.position.set(x + 0.4, 0, z + 0.42);
			it.rotation.y = 0.3;
			return true;
		});
		const mine = zone.kind === 'mine' ? (this.#fx?.thing('min') ?? null) : null;
		if (mine) {
			mine.position.set(x, 0, z);
			this.#scene.add(mine);
		}
		this.#patches.set(zone, { thing, mine, style: styleOf(zone.from), age: 0, left: Infinity });
	}
	#fold(patch: Patch): void {
		patch.left = Math.min(patch.left, 0.35);
		if (patch.thing) this.#dismiss(patch.thing);
	}
	#stir(dt: number): void {
		for (const thing of [...this.#things]) {
			thing.age += dt;
			if (thing.left === Infinity && !thing.move(thing.age, thing.group)) this.#dismiss(thing);
			if (thing.left !== Infinity) thing.left -= dt;
			else if (thing.age > RISE_TIME) thing.puppet?.play('idle');
			if (thing.left <= 0) {
				this.#remove(thing);
				continue;
			}
			thing.group.scale.setScalar(Math.min(1, thing.age * 7, thing.left * 5));
			thing.puppet?.update(dt);
		}
		for (const [zone, patch] of this.#patches) {
			patch.age += dt;
			patch.left -= dt;
			if (patch.left <= 0) {
				patch.mine?.removeFromParent();
				this.#patches.delete(zone);
				continue;
			}
			const show = Math.min(1, patch.age * 5, patch.left / 0.35);
			patch.mine?.scale.setScalar(0.4 + show * 0.6);
			this.#fx?.zone(zone, zone.follow ? this.#at(zone.from) : place(zone.spot), zone.r * 0.93 + 0.5, patch.age, show, dt, patch.style);
		}
	}

	/** Phòng thủ: dựng bao cát cho mỗi vật che chắn còn đứng, dọn đi khi vỡ. */
	#guardPosts(battle: Battle): void {
		for (const cover of battle.covers) {
			const { x, z } = place(cover.spot);
			const mesh = this.#covers.get(cover);
			if (cover.left <= 0) {
				if (!mesh) continue;
				// Vật có mô hình riêng thì tự diễn cảnh đổ rồi mới biến đi
				if (cover.look === null) mesh.removeFromParent();
				this.#covers.delete(cover);
				this.#fx?.cover({ x, z: z + (cover.side === 0 ? -0.4 : 0.4) }, false);
			} else if (!mesh && cover.look !== null) {
				// Kirino leo lên ghế cứu hộ, Mimori bày ô và ghế dài ngay cạnh em được che
				const [dx, dz] = aboard(cover.look) ? [0.46, 0.12] : [0.1, -0.42];
				const thing = this.#thing(cover.look, (_, group) => {
					group.position.set(x + dx, 0, z + (cover.side === 0 ? dz : -dz));
					group.rotation.y = cover.side === 0 ? Math.PI : 0;
					return cover.left > 0;
				});
				this.#covers.set(cover, thing.group);
				this.#fx?.cover({ x, z }, true);
			} else if (!mesh && this.#fx) {
				const post = this.#fx.thing('bao-cat');
				post.position.set(x, 0, z + (cover.side === 0 ? -0.4 : 0.4));
				post.rotation.y = cover.side === 0 ? Math.PI : 0;
				this.#scene.add(post);
				this.#covers.set(cover, post);
				this.#fx.cover(post.position, true);
			}
		}
	}

	/* ---------- Mỗi khung hình ---------- */

	readonly #tick = (now: number): void => {
		const dt = Math.min(0.1, (now - this.#last) / 1000);
		this.#last = now;
		if (!document.hidden) this.#advance(dt);
		this.#frame = requestAnimationFrame(this.#tick);
	};

	#advance(dt: number): void {
		const battle = this.#battle;
		this.#clock += dt;
		if (battle) {
			while (!battle.over && battle.time + TICK <= this.#clock) for (const event of battle.step()) this.#play(event);
			if (battle.over && !this.#showing) {
				this.#showing = true;
				this.#fx?.raid.calm();
				for (const doll of this.#dolls.values()) {
					if (!doll.fighter) continue;
					if (doll.fighter.hp <= 0) doll.puppet?.play('death', { once: true, seconds: doll.npc?.raid ? 2.6 : 1.1 });
					else if (doll.fighter.wing && battle.winner !== doll.side) doll.puppet?.play('idle', { fade: 0.25 });
					else {
						doll.busyUntil = Infinity;
						doll.yaw = 0;
						doll.puppet?.play('win', { once: true, fade: 0.25 });
					}
				}
				if (battle.winner !== null) for (const doll of this.#dolls.values()) if (doll.fighter && doll.side === battle.winner && doll.fighter.hp > 0) this.#fx?.confetti(doll.group.position, 12);
				const end = this.#onEnd;
				const boxes = battle.dropped.length;
				const felled = !!battle.raid && battle.raid.hp <= 0;
				if (boxes) this.#fx?.after(felled ? 1.9 : 0.8, () => this.#fx?.raid.unwrap());
				setTimeout(() => !this.#dead && end?.(), (Math.max(felled ? RAID_WAIT : END_WAIT, boxes ? (felled ? 2.9 : 1.8) + boxes * 0.22 : 0)) * 1000);
			}
		}
		// Bàn trống thì vẽ một lần là đủ
		if (!this.#dolls.size && !this.#fx?.busy && !this.#floaters.length && !this.#stale) return;
		this.#stale = false;
		this.#fx?.begin(dt);
		for (const doll of [...this.#dolls.values()]) this.#moveDoll(doll, dt);
		if (battle) this.#guardPosts(battle);
		this.#stir(dt);
		if (battle && !battle.over) for (const doll of this.#dolls.values()) this.#wearAuras(doll, battle, dt);
		this.#fx?.end();
		this.#renderer.render(this.#scene, this.#camera);
		this.#drawOverlay(dt);
	}

	#moveDoll(doll: Doll, dt: number): void {
		const { group, puppet, fighter } = doll;
		const held = this.#held?.uid === doll.uid;
		if (doll.gone) {
			doll.fade -= dt * 5;
			if (doll.fade <= 0) return this.#drop(doll);
		}
		if (fighter && this.#battle) {
			const now = Math.min(this.#clock, this.#battle.time);
			const a = this.#where(fighter, fighter.from);
			const b = this.#where(fighter, fighter.spot);
			const t = fighter.moveEnd > fighter.moveStart ? Math.min(1, Math.max(0, (this.#clock - fighter.moveStart) / (fighter.moveEnd - fighter.moveStart))) : 1;
			if (fighter.hp <= 0) {
				doll.fallen += dt;
				doll.fade = Math.min(1, Math.max(0, 1 - (doll.fallen - (doll.npc?.raid ? 1.7 : 1.5)) * 3));
			}
			group.position.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
			if (fighter.hp > 0 && doll.busyUntil !== Infinity) {
				const moving = t < 1;
				const aim = moving ? b : doll.face && this.#clock < doll.castUntil ? doll.face : fighter.target ? this.#at(fighter.target) : null;
				if (aim && Math.hypot(aim.x - group.position.x, aim.z - group.position.z) > 0.05) doll.yaw = Math.atan2(aim.x - group.position.x, aim.z - group.position.z);
				else if (!fighter.target) doll.yaw = doll.side === 0 ? Math.PI : 0;
				if (this.#clock < doll.castUntil && fighter.stunUntil <= now) {
					// Đang tung EX: cứ để diễn hết, kể cả khi chiêu làm em ấy lao đi
				} else if (moving) {
					doll.busyUntil = 0;
					puppet?.play('run', { fade: 0.1 });
				} else if (fighter.wing && inField(fighter.spot) && PERFORMERS.has(fighter.id)) puppet?.play('ex', { fade: 0.2 });
				else if (groggyNow(fighter, now)) puppet?.play('groggy', { once: true, fade: 0.2 });
				else if (this.#clock >= doll.busyUntil) puppet?.play(fighter.stunUntil > now ? 'idle' : 'aim', { fade: doll.npc ? 0.3 : 0.14 });
			}
		} else {
			const goal = held ? this.#held! : doll;
			const k = 1 - Math.exp(-dt * (held ? 26 : 14));
			group.position.x += (goal.x - group.position.x) * k;
			group.position.z += (goal.z - group.position.z) * k;
			doll.lift += ((held ? 0.42 : 0) - doll.lift) * k;
		}
		let turn = (doll.yaw - group.rotation.y) % (Math.PI * 2);
		if (turn > Math.PI) turn -= Math.PI * 2;
		if (turn < -Math.PI) turn += Math.PI * 2;
		group.rotation.y += turn * (1 - Math.exp(-dt * 14));

		doll.pop *= Math.exp(-dt * 7);
		const size = STAR_SCALE[doll.star] * Math.max(0, doll.fade);
		const bounce = Math.sin(doll.pop * 9) * doll.pop * 0.16;
		group.scale.set(size * (1 - bounce * 0.5), size * (1 + bounce), size * (1 - bounce * 0.5));
		if (puppet) {
			doll.spin = Math.max(0, doll.spin - dt / 0.8);
			puppet.scene.position.y = doll.lift + Math.sin(doll.spin * Math.PI) * 0.1;
			puppet.scene.rotation.y = (1 - Math.cos(doll.spin * Math.PI)) * Math.PI;
			puppet.update(dt);
		}
		doll.base.visible = !fighter || fighter.hp > 0;
		// Vừa thế thân thì biến mất một lúc
		group.visible = !this.#vanished(doll);
	}

	#vanished({ fighter }: Doll): boolean {
		const battle = this.#battle;
		if (!fighter || !battle) return false;
		// Đã lên xe ra sân, hoặc đang ngồi trên ghế cứu hộ, thì chỗ ngoài bàn để trống
		if (fighter.wing) return battle.fighters.some((it) => it.owner === fighter && it.hp > 0 && aboard(it.look)) || battle.covers.some((it) => it.by === fighter && it.left > 0 && it.look !== null && aboard(it.look));
		return !battle.over && fighter.goneUntil > battle.time;
	}

	#project(x: number, y: number, z: number): { x: number; y: number } {
		const p = this.#probe.set(x, y, z).project(this.#camera);
		return { x: ((p.x + 1) / 2) * this.#size.w, y: ((1 - p.y) / 2) * this.#size.h };
	}
	get #probe(): ThreeNS.Vector3 {
		return (this.#probeCache ??= new this.#three.Vector3());
	}
	#probeCache: ThreeNS.Vector3 | null = null;

	#drawOverlay(dt: number): void {
		const g = this.#pen;
		const k = this.#overlay.width / this.#size.w;
		g.setTransform(k, 0, 0, k, 0, 0);
		g.clearRect(0, 0, this.#size.w, this.#size.h);

		if (this.#battle) this.#drawField(g, this.#battle);
		else this.#drawPerches(g);
		for (const doll of [...this.#dolls.values()].sort((a, b) => a.group.position.z - b.group.position.z)) {
			// SRT mai phục thì thanh máu mờ đi, như chưa ai để ý
			g.globalAlpha = doll.fighter && this.#battle && doll.fighter.hiddenUntil > this.#battle.time ? 0.4 : 1;
			this.#drawBar(g, doll);
		}
		g.globalAlpha = 1;

		g.textAlign = 'center';
		g.textBaseline = 'middle';
		for (let i = this.#floaters.length - 1; i >= 0; i--) {
			const it = this.#floaters[i];
			it.age += dt;
			const t = it.age / it.life;
			if (t >= 1) this.#floaters.splice(i, 1);
			if (t >= 1 || t < 0) continue;
			const p = this.#project(it.x + it.drift * t, it.y + (1 - (1 - t) ** 2) * 0.55, it.z);
			g.globalAlpha = t < 0.6 ? 1 : (1 - t) / 0.4;
			g.font = `800 ${it.size}px 'Be Vietnam Pro', system-ui, sans-serif`;
			g.lineWidth = 3.5;
			g.lineJoin = 'round';
			g.strokeStyle = 'rgba(20,6,38,.85)';
			g.strokeText(it.text, p.x, p.y);
			g.fillStyle = it.color;
			g.fillText(it.text, p.x, p.y);
		}
		g.globalAlpha = 1;
	}

	/** Chữ trên các chỗ Special còn trống: đã mở thì ghi tên khu, chưa mở thì ghi cấp cần tới. */
	#drawPerches(g: CanvasRenderingContext2D): void {
		const taken = new Set(this.#pieces.filter((it) => it.side === 0 && it.r === ON_WING && it.uid !== this.#held?.uid).map((it) => it.c));
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.lineJoin = 'round';
		g.lineWidth = 3;
		g.strokeStyle = 'rgba(12,6,30,.85)';
		for (const [c, level] of WING_LEVELS.entries()) {
			// Em đang được kéo tới đúng chỗ này thì thôi, chữ sẽ đè lên người
			if (taken.has(c) || (this.#held?.special && this.#over?.r === ON_WING && this.#over.c === c)) continue;
			const { x, z } = this.#spotOf({ side: 0, c, r: ON_WING });
			const at = this.#project(x, 0, z);
			const metre = this.#project(x + 1, 0, z).x - at.x;
			const open = c < this.#wings;
			g.font = `800 ${Math.max(13, Math.min(15, metre * 0.18))}px 'Be Vietnam Pro', system-ui, sans-serif`;
			g.fillStyle = open ? '#d3ecff' : '#a99fd0';
			const text = open ? 'Special' : t(`Cấp ${level}`, `Lv.${level}`);
			g.strokeText(text, at.x, at.y);
			g.fillText(text, at.x, at.y);
		}
	}
	/** Phần của cả đội: thanh Cost của Hậu cần ở mép bàn, và độ bền của từng vật che chắn. */
	#drawField(g: CanvasRenderingContext2D, battle: Battle): void {
		const pill = (x: number, y: number, w: number, h: number, color: string) => {
			g.fillStyle = color;
			g.beginPath();
			g.roundRect(x, y, w, h, h / 2);
			g.fill();
		};
		for (const cover of this.#covers.keys()) {
			const { x, z } = place(cover.spot);
			const at = this.#project(x, 0, z + (cover.side === 0 ? -0.4 : 0.4));
			const w = (this.#project(x + 1, 0, z).x - this.#project(x, 0, z).x) * 0.6;
			pill(at.x - w / 2 - 1, at.y + 1, w + 2, 6, 'rgba(18,6,36,.8)');
			pill(at.x - w / 2, at.y + 2, Math.max(4, (w * cover.left) / cover.max), 4, '#ffd9a0');
		}
		for (const { hp, duel, ...it } of battle.fighters) {
			// Neru đang đấu tay đôi: nối em ấy với đối thủ
			if (hp <= 0 || !duel || duel.hp <= 0) continue;
			const [from, to] = [this.#dolls.get(it.uid), this.#dolls.get(duel.uid)].map((doll) => doll && this.#project(doll.group.position.x, 0.02, doll.group.position.z));
			if (!from || !to) continue;
			g.strokeStyle = 'rgba(255,171,92,.75)';
			g.lineWidth = 2.5;
			g.setLineDash([8, 7]);
			g.beginPath();
			g.moveTo(from.x, from.y);
			g.lineTo(to.x, to.y);
			g.stroke();
			g.setLineDash([]);
		}
		for (const side of [0, 1] as const) {
			const team = battle.sides[side];
			if (!team.tier('support')) continue;
			// Vạch dọc theo mép bàn: đội nhà ở nửa dưới bên trái, đội bạn ở nửa trên bên phải, đầy dần về giữa bàn
			const dir = side === 0 ? 1 : -1;
			const at = (n: number) => this.#project((-dir * (COLS + 1.1)) / 2, 0, dir * (ROWS * 0.866 - 0.1 - n * 0.27));
			const line = (from: number, to: number, color: string, width: number) => {
				const [one, two] = [at(from), at(to)];
				g.strokeStyle = color;
				g.lineWidth = width;
				g.beginPath();
				g.moveTo(one.x, one.y);
				g.lineTo(two.x, two.y);
				g.stroke();
			};
			const metre = this.#project(1, 0, 0).x - this.#project(0, 0, 0).x;
			const width = Math.max(6, metre * 0.09);
			g.lineCap = 'butt';
			line(-0.15, FULL_COST + 0.05, 'rgba(18,6,36,.9)', width + 4);
			for (let i = 0; i < FULL_COST; i++) {
				const part = Math.min(1, Math.max(0, team.cost - i));
				line(i, i + 0.84, 'rgba(255,224,242,.16)', width);
				if (part > 0) line(i, i + 0.84 * part, side === 0 ? '#5cc8ff' : '#ff8fae', width);
			}
			const top = at(FULL_COST + 0.4);
			g.font = `800 ${Math.max(13, metre * 0.16)}px 'Be Vietnam Pro', system-ui, sans-serif`;
			g.textAlign = 'center';
			g.textBaseline = side === 0 ? 'bottom' : 'top';
			g.lineWidth = 3;
			g.lineJoin = 'round';
			g.strokeStyle = 'rgba(20,6,38,.9)';
			g.strokeText('COST', top.x, top.y);
			g.fillStyle = side === 0 ? '#bfe8ff' : '#ffc4d2';
			g.fillText('COST', top.x, top.y);
		}
	}

	#drawBar(g: CanvasRenderingContext2D, doll: Doll): void {
		const { fighter } = doll;
		if (doll.gone || (fighter && fighter.hp <= 0) || this.#vanished(doll)) return;
		const { x, z } = doll.group.position;
		const feet = this.#project(x, 0, z);
		const metre = this.#project(x + 1, 0, z).x - feet.x;
		const top = this.#project(x, doll.npc ? doll.tall + 0.22 : 1.32 * STAR_SCALE[doll.star] + doll.lift * 0.8, z);

		const icon = doll.puppet ? null : this.#icon(doll.look);
		if (icon?.complete && icon.naturalWidth) {
			// Mô hình chưa tải xong thì tạm dùng ảnh tròn; vật triệu hồi không có ảnh nên thôi
			const r = metre * 0.34;
			const y = feet.y - r;
			g.save();
			g.beginPath();
			g.arc(feet.x, y, r, 0, Math.PI * 2);
			g.fillStyle = '#3a2359';
			g.fill();
			g.clip();
			g.drawImage(icon, feet.x - r, y - r, r * 2, r * 2);
			g.restore();
		}
		if (this.selected === doll.uid) {
			g.strokeStyle = '#fff';
			g.lineWidth = 2;
			g.beginPath();
			g.ellipse(feet.x, feet.y, metre * 0.44 * doll.wide, metre * 0.44 * doll.wide * Math.sin(this.#pitch), 0, 0, Math.PI * 2);
			g.stroke();
		}

		const w = Math.max(30, metre * 0.78 * (doll.npc && !doll.npc.raid ? 0.4 + doll.wide * 0.6 : 1));
		const left = top.x - w / 2;
		const tall = Math.max(4, metre * 0.075);
		let y = top.y - tall * 2;
		if (fighter) {
			const shield = shieldOf(fighter);
			const full = Math.max(fighter.maxHp, fighter.hp + shield);
			const box = (x0: number, width: number, h: number, y0: number, color: string) => {
				if (width <= 0) return;
				g.fillStyle = color;
				g.beginPath();
				g.roundRect(x0, y0, width, h, Math.min(h, width) / 2);
				g.fill();
			};
			const energy = (top: number, h: number) => {
				// Nagisa cho vay thì có lúc năng lượng đang âm
				box(left, w * Math.min(1, Math.max(0, fighter.mana) / fighter.maxMana), h, top, '#5cb8ff');
				// Mỗi vạch chia là một Cost thật của chiêu
				g.fillStyle = 'rgba(18,6,36,.82)';
				for (let i = COST_MANA; i < fighter.maxMana - 1; i += COST_MANA) g.fillRect(left + (w * i) / fighter.maxMana - 0.5, top, 1, h);
			};
			if (fighter.wing) {
				// Special không trúng đòn nên không có thanh máu
				box(left - 1.5, w + 3, tall + 3, y + tall * 0.75 - 1.5, 'rgba(18,6,36,.82)');
				energy(y + tall * 0.75, tall);
				y += tall * 0.75;
			} else if (!fighter.raid) {
				// Boss có thanh máu lớn riêng ở đầu màn hình
				const powered = !fighter.owner && !fighter.npc?.mute;
				box(left - 1.5, w + 3, tall * (powered ? 1.75 : 1) + 3, y - 1.5, 'rgba(18,6,36,.82)');
				box(left, (w * fighter.hp) / full, tall, y, isGhost(fighter) && !fighter.owner ? GHOST_COLOR : SIDE_COLOR[doll.side]);
				box(left + (w * fighter.hp) / full, (w * shield) / full, tall, y, '#f4f1ff');
				if (powered) energy(y + tall * 1.15, tall * 0.6);
			}
			const now = this.#battle?.time ?? 0;
			const states = STATES.filter((it) => it.on(fighter, now)).slice(0, 2);
			if (fighter.inkUntil > now && fighter.ink) states.unshift({ on: () => true, mark: `✎${fighter.ink}`, color: '#ffd0f0' });
			if (states.length) {
				g.font = `800 ${Math.max(13, metre * 0.2)}px system-ui, sans-serif`;
				g.textAlign = 'left';
				g.textBaseline = 'middle';
				g.lineWidth = 3;
				g.lineJoin = 'round';
				g.strokeStyle = 'rgba(20,6,38,.9)';
				let at = fighter.raid ? top.x - states.length * metre * 0.12 : left + w + 4;
				for (const { mark, color } of states) {
					// Ký tự ghép để mọi máy vẽ dạng chữ, không vẽ thành hình cảm xúc
					const text = mark === '💧' ? mark : `${mark}\uFE0E`;
					g.strokeText(text, at, y + tall * 0.6);
					g.fillStyle = color;
					g.fillText(text, at, y + tall * 0.6);
					at += g.measureText(text).width + 2;
				}
			}
			for (const [i, bomb] of fighter.bombs.entries()) {
				// Vòng đếm giờ quanh chân: hết vòng là Vali hoặc bom nổ
				const rest = Math.max(0, (bomb.until - now) / (bomb.until - bomb.since));
				g.strokeStyle = BOMB_COLOR[bomb.kind];
				g.lineWidth = 3;
				g.beginPath();
				g.ellipse(feet.x, feet.y, metre * (0.42 + i * 0.06), metre * (0.42 + i * 0.06) * Math.sin(this.#pitch), 0, -Math.PI / 2, -Math.PI / 2 + rest * Math.PI * 2);
				g.stroke();
			}
			const badge = (fighter.chief ? '♛' : '') + (fighter.holding ? '⚑' : '') + (fighter.roused ? '⚡' : '') + (fighter.voidUntil > now ? '☾' : '');
			if (badge) {
				g.font = `800 ${Math.max(14, metre * 0.2)}px system-ui, sans-serif`;
				g.textAlign = 'right';
				g.textBaseline = 'middle';
				g.lineWidth = 3;
				g.lineJoin = 'round';
				g.strokeStyle = 'rgba(20,6,38,.9)';
				g.strokeText(badge, left - 4, y + tall * 0.6);
				g.fillStyle = fighter.chief ? '#ff9a8f' : fighter.holding ? '#b6f08a' : fighter.voidUntil > now ? '#c9b8ff' : '#ffd45e';
				g.fillText(badge, left - 4, y + tall * 0.6);
			}
			if (fighter.scannedUntil > now) {
				// Tình báo đang quét: bốn góc khung ngắm quanh người
				const [x0, x1, y0, y1] = [feet.x - metre * 0.34, feet.x + metre * 0.34, top.y + tall * 2.5, feet.y + metre * 0.12];
				const arm = metre * 0.15;
				g.strokeStyle = '#5ff0f0';
				g.lineWidth = 2.5;
				g.beginPath();
				for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
					g.moveTo(cx + dx * arm, cy);
					g.lineTo(cx, cy);
					g.lineTo(cx, cy + dy * arm);
				}
				g.stroke();
			}
			if (this.#battle?.sides[fighter.side === 0 ? 1 : 0].focus === fighter) {
				g.strokeStyle = '#ffb35c';
				g.lineWidth = 2.5;
				g.setLineDash([metre * 0.16, metre * 0.12]);
				g.beginPath();
				g.ellipse(feet.x, feet.y, metre * 0.46, metre * 0.46 * Math.sin(this.#pitch), 0, 0, Math.PI * 2);
				g.stroke();
				g.setLineDash([]);
			}
			y -= 2;
		} else y += tall;

		if (doll.npc) return;
		// Sao vẽ bằng tay để mọi máy trông như nhau
		const r = Math.max(4, metre * 0.075);
		for (let i = 0; i < doll.star; i++) {
			const cx = top.x + (i - (doll.star - 1) / 2) * r * 2.1;
			const cy = y - r;
			g.beginPath();
			for (let p = 0; p < 10; p++) {
				const a = -Math.PI / 2 + (p * Math.PI) / 5;
				const q = p % 2 ? r * 0.48 : r;
				g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
			}
			g.closePath();
			g.lineWidth = 2.5;
			g.lineJoin = 'round';
			g.strokeStyle = 'rgba(20,6,38,.9)';
			g.stroke();
			g.fillStyle = STAR_COLOR[doll.star];
			g.fill();
		}
	}
	#icon(id: number): HTMLImageElement {
		let icon = this.#icons.get(id);
		if (!icon) {
			icon = new Image();
			icon.src = NPC.has(id) ? getNpcIconUrl(id) : getStudentIconUrl(id % 100000);
			this.#icons.set(id, icon);
		}
		return icon;
	}

	/** Còn bao nhiêu em chưa dựng xong; dùng cho màn chờ. */
	get pending(): number {
		return [...this.#dolls.values()].filter((it) => !it.puppet).length;
	}

	dispose(): void {
		this.#dead = true;
		cancelAnimationFrame(this.#frame);
		this.#resize.disconnect();
		this.#clear();
		this.#fx?.dispose();
		for (const doll of [...this.#dolls.values()]) this.#drop(doll);
		this.#models.dispose();
		this.#renderer.dispose();
	}
}

export type { ClipName };
