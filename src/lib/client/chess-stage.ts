import type * as ThreeNS from 'three';
import { BULLET_META } from '#lib/core/combat-meta';
import { getStudentIconUrl } from '#lib/core/assets';
import { fieldSpot, FULL_COST, isGhost, place, shieldOf, TICK, type Battle, type BattleEvent, type Cover, type Fighter, type Note, type Spot, type Zone } from '#lib/core/chess/battle';
import { aboard, COST_MANA, looksOf, LOOK, PANCHAN_BY, SERIES_GAP } from '#lib/core/chess/ex';
import type { Bomb } from '#lib/core/chess/fighter';
import { ON_BENCH, ON_WING } from '#lib/core/chess/game';
import { inField, wingSpot } from '#lib/core/chess/grid';
import { BENCH, COLS, COST_COLOR, ENTRY, isSpecial, ROWS, WING_LEVELS, type Star } from '#lib/core/chess/rules';
import { t } from '#lib/i18n';
import { ARENAS, BACK_Z, LAYOUT, POSE, viewFor, type ArenaId } from './arena';
import type { ThreeModule } from './chibi-library';
import { ChessModels, type ClipName, type Puppet } from './chess-models';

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
	gone: boolean;
	fade: number;
	/** Đã gục được bao lâu; nằm một lúc rồi biến đi cho thoáng bàn. */
	fallen: number;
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
interface Tracer {
	readonly from: ThreeNS.Vector3;
	readonly to: ThreeNS.Vector3;
	readonly color: string;
	readonly width: number;
	readonly life: number;
	age: number;
}
interface Flash {
	readonly mesh: ThreeNS.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>;
	readonly life: number;
	readonly from: number;
	readonly to: number;
	/** Bề ngang của tia. */
	readonly wide: number;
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
/** Vùng nằm lại trên bàn: nền sáng, viền và khói hoặc lửa bốc lên. */
interface Patch {
	readonly group: ThreeNS.Group;
	readonly floor: ThreeNS.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>;
	readonly puffs: readonly { readonly sprite: ThreeNS.Sprite; readonly x: number; readonly z: number; readonly shift: number }[];
	readonly thing: Thing | null;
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
const ZONE_COLOR: Readonly<Record<Exclude<Zone['kind'], 'storm'>, string>> = { smoke: '#dfe5f2', fire: '#ff7a3d', aura: '#7dffb4', device: '#ff5c8a', heal: '#8dffca', gas: '#a6e85c', ice: '#a5e8ff', mine: '#ff6f7f' };
const BOMB_COLOR: Readonly<Record<Bomb['kind'], string>> = { vali: '#7fe8d4', store: '#ff8fae' };
/** EX của Nexon dài 1,3–9,5 giây; tua nhanh hơn mức này thì không còn nhìn ra động tác. */
const EX_FASTEST = 2.4;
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
	store: () => [t('Bom nổ!', '爆発！'), BOMB_COLOR.store]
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
 * Bàn cờ 3D: khung dưới vẽ bàn và nhân vật bằng WebGL, khung trên vẽ thanh máu, đường đạn và số sát thương.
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
	readonly #tracers: Tracer[] = [];
	readonly #flashes: Flash[] = [];
	readonly #icons = new Map<number, HTMLImageElement>();
	readonly #shapes: { base: ThreeNS.BufferGeometry; ring: ThreeNS.BufferGeometry; disc: ThreeNS.BufferGeometry; beam: ThreeNS.BufferGeometry; shadow: ThreeNS.Material };
	readonly #resize: ResizeObserver;
	#battle: Battle | null = null;
	#onEnd: (() => void) | null = null;
	#clock = 0;
	#held: { uid: number; x: number; z: number; special: boolean } | null = null;
	#podium: readonly ReadonlySet<string>[] = [new Set(), new Set()];
	#lit: readonly ReadonlySet<string>[] = [new Set(), new Set()];
	#lamps: ThreeNS.InstancedMesh | null = null;
	/** Những vật chỉ có mặt một lúc: chuyến tàu, khúc gỗ thế thân, thùng tiếp tế, món ăn. `move` nhận thời gian từ 0 tới 1. */
	readonly #props: { readonly mesh: ThreeNS.Object3D; readonly move: (t: number) => void; readonly life: number; age: number }[] = [];
	readonly #covers = new Map<Cover, ThreeNS.Object3D>();
	readonly #things = new Set<Thing>();
	readonly #cases = new Map<Bomb, Thing>();
	readonly #patches = new Map<Zone, Patch>();
	readonly #sectors = new Map<string, ThreeNS.BufferGeometry>();
	#haze: ThreeNS.Texture | null = null;
	#sandbags: ThreeNS.Group | null = null;
	#crate: ThreeNS.Mesh | null = null;
	#mine: ThreeNS.Group | null = null;
	#dish: ThreeNS.Group | null = null;
	#train: ThreeNS.Group | null = null;
	#log: ThreeNS.Mesh | null = null;
	#placing = false;
	readonly #surf: { readonly mesh: ThreeNS.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>; readonly crest: ThreeNS.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>; readonly dir: 1 | -1; age: number }[] = [];
	#surfMap: ThreeNS.Texture | null = null;
	#crest: ThreeNS.BufferGeometry | null = null;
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
	speed = 1;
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

		this.#shapes = {
			base: new THREE.RingGeometry(0.3, 0.345, 48).rotateX(-Math.PI / 2),
			ring: new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2),
			disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
			beam: new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2),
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

	#shadowTexture(color = '8,2,20'): ThreeNS.Texture {
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const g = c.getContext('2d')!;
		const fill = g.createRadialGradient(32, 32, 4, 32, 32, 32);
		fill.addColorStop(0, `rgba(${color},.95)`);
		fill.addColorStop(1, `rgba(${color},0)`);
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
	/** Thắp sáng ô có sân khấu, có đèn lồng, và những chỗ đặt được khi đang cầm một quân; ô nào không có gì thì tắt hẳn. */
	#paint(): void {
		const THREE = this.#three;
		const theme = ARENAS[this.#arena];
		const color = new THREE.Color();
		const m = new THREE.Matrix4();
		const light = (mesh: ThreeNS.InstancedMesh, i: number, { x, z }: { x: number; z: number }, tint: string | false) => {
			mesh.setMatrixAt(i, tint ? m.makeTranslation(x, 0.002, z) : m.makeScale(0, 0, 0));
			if (tint) mesh.setColorAt(i, color.set(tint));
		};
		const special = this.#held?.special ?? false;
		const held = this.#held !== null && !special;
		const over = this.#over;
		for (let r = 0; r < ROWS * 2; r++) {
			for (let c = 0; c < COLS; c++) {
				const mine = r >= ROWS;
				const key = `${c},${r}`;
				const hot = !special && over !== null && over.r >= 0 && over.c === c && over.r + ROWS === r;
				const tint = hot ? theme.hot : this.#podium[mine ? 0 : 1].has(key) ? '#ffc63e' : this.#lit[mine ? 0 : 1].has(key) ? '#ff7a3c' : mine && (held || this.#placing) && theme.place;
				light(this.#tiles, r * COLS + c, place({ c, r }), tint);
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
				this.#flash('ring', x, z, 0.3, 1.5, STAR_COLOR[piece.star], 0.7);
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
		group.add(base, shadow);
		this.#scene.add(group);
		const doll: Doll = { uid, id, look: id, star, side, group, base, puppet: null, x: 0, z: 0, yaw: 0, lift: 0, pop: 0, spin: 0, fighter: null, busyUntil: 0, castUntil: 0, gone: false, fade: 1, fallen: 0 };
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
			const head = this.#project(x, 1.05, z);
			const metre = this.#project(x + 1, 0, z).x - feet.x;
			if (py < head.y - 6 || py > feet.y + metre * 0.32 || Math.abs(px - feet.x) > metre * 0.42) continue;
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
		this.#held = { uid, x: doll.x, z: doll.z, special: isSpecial(doll.id) };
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
		for (const fighter of [...battle.fighters, ...battle.specials]) {
			const doll = this.#dolls.get(fighter.uid);
			if (!doll) continue;
			doll.fighter = fighter;
			doll.gone = false;
			doll.busyUntil = doll.castUntil = 0;
			doll.puppet?.play('aim', { fade: 0.3 });
			this.preload([...(fighter.entry.form ? [fighter.entry.form] : []), ...looksOf(fighter.entry.ex)]);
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
			// Mimesis và vật triệu hồi chỉ có trong trận
			if (doll.fighter && isGhost(doll.fighter)) doll.gone = true;
			doll.fighter = null;
			doll.spin = 0;
			doll.puppet?.play('idle', { fade: 0.3 });
		}
	}
	/** Dọn mọi vật và vùng do chiêu EX để lại. */
	#clear(): void {
		for (const thing of [...this.#things]) this.#remove(thing);
		for (const patch of this.#patches.values()) this.#sweep(patch);
		this.#patches.clear();
		this.#cases.clear();
	}
	/** Bỏ qua phần diễn, nhảy tới kết quả. */
	skip(): void {
		if (!this.#battle || this.#battle.over) return;
		this.#battle.finish();
		this.#clock = this.#battle.time;
	}
	get battle(): Battle | null {
		return this.#battle;
	}

	#play(event: BattleEvent): void {
		switch (event.kind) {
			case 'shoot': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				const seconds = Math.min(event.period, 0.7);
				doll.busyUntil = this.#clock + seconds;
				doll.puppet?.play('attack', { seconds, once: true, fade: 0.06, restart: true });
				this.#trace(event.from, event.to, 2.2, 0.16);
				return;
			}
			case 'cast': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				doll.busyUntil = doll.castUntil = this.#clock + event.seconds;
				doll.puppet?.play(event.act ? 'ex2' : 'ex', { seconds: event.seconds, fastest: EX_FASTEST, once: true, fade: 0.1, restart: true });
				// Xe khai hỏa thì chỉ diễn động tác, không phải một lần tung EX
				if (event.from.owner) return;
				const { x, z } = doll.group.position;
				this.#flash('ring', x, z, 0.2, 0.75, '#fff2b8', 0.45);
				this.#float('EX', x, 1.55, z, '#ffe48a', 17);
				return;
			}
			case 'pose': {
				const doll = this.#dolls.get(event.from.uid);
				if (!doll) return;
				doll.busyUntil = doll.castUntil = this.#clock + SERIES_GAP;
				doll.puppet?.play((['ex2', 'ex3', 'ex4'] as const)[event.step] ?? 'ex', { seconds: SERIES_GAP, fastest: EX_FASTEST, once: true, fade: 0.08, restart: true });
				return;
			}
			case 'effect': {
				const color = event.shape === 'aura' ? '#9dffd0' : BULLET_META[event.from.facts.bulletType].solid;
				const at = place(event.at);
				const back = event.from.side === 0 ? BACK_Z + 1.32 : -BACK_Z - 1.32;
				if (event.shape === 'shell') {
					// Pháo của Toramaru và của Tiệc trà bắn từ sau hàng quân, ngoài bàn cờ
					const tint = event.from.entry.school === 'Trinity' ? '#ffe08a' : '#ff9a4d';
					this.#beam({ x: tint === '#ffe08a' ? -1.5 : 1.5, z: back }, at, 9, tint, 0.4);
					this.#flash('ring', at.x, at.z, 0.2, event.size + 0.8, tint, 0.6);
					return;
				}
				if (event.shape === 'laser') {
					this.#beam({ x: at.x, z: back }, { x: at.x, z: -back }, 10 + event.size * 8, '#7dd8ff', 0.55);
					this.#flash('beam', at.x, back, Math.abs(back) * 2, Math.abs(back) * 2, '#7dd8ff', 0.6).rotation.y = back > 0 ? Math.PI / 2 : -Math.PI / 2;
					return;
				}
				if (event.shape === 'train') {
					this.#ride(at.z, event.from.side);
					return;
				}
				if (event.shape === 'blaze') {
					this.#flash('ring', at.x, at.z, 0.2, event.size + 0.6, '#ff6a3d', 0.55);
					return;
				}
				if (event.shape === 'supply') {
					this.#dropCrate(at);
					return;
				}
				if (event.shape === 'scan') {
					this.#flash('ring', at.x, at.z, 1.3, 0.4, '#5fe0e0', 0.5);
					return;
				}
				if (event.shape === 'serve') {
					this.#bring(this.#at(event.from), at);
					return;
				}
				if (event.shape === 'waltz') {
					const doll = this.#dolls.get(event.from.uid);
					if (doll) doll.spin = 1;
					this.#flash('ring', at.x, at.z, 0.3, event.size + 0.1, '#b48cff', 0.7);
					this.#float('♪', at.x, 1.35, at.z, '#dcc6ff', 20, 1.1);
					return;
				}
				if (event.shape === 'firework') {
					if (event.from.look === LOOK.launcher) {
						const stand = this.#dolls.get(event.from.uid);
						stand?.puppet?.play('attack', { seconds: 1.2, once: true, fade: 0.05, restart: true });
						if (stand) stand.busyUntil = this.#clock + 1.2;
						this.#beam(this.#at(event.from), at, 6, '#ff9ad8', 0.4);
					}
					for (const [i, spark] of ['#ff7ed0', '#ffe45e', '#7dd8ff'].entries()) this.#flash('ring', at.x, at.z, 0.1, event.size - i * 0.2, spark, 0.5 + i * 0.12);
					return;
				}
				if (event.shape === 'ring') this.#flash('ring', at.x, at.z, 0.2, event.size + 0.55, color, 0.5);
				else if (event.shape === 'aura') this.#flash('ring', at.x, at.z, 0.25, event.size + 0.35, color, 0.7);
				else if (event.shape === 'shot') {
					const from = event.start ? place(event.start) : this.#at(event.from);
					if (event.from.look === PANCHAN_BY) this.#release(from, at);
					// Có góc mở là phát bắn tỏa ra phía sau mục tiêu
					this.#beam(from, at, event.deg ? 6 : 5 * event.size + 2, color, 0.32);
					if (event.deg) this.#flash(this.#sector(event.deg), at.x, at.z, event.size, event.size, color, 0.5).rotation.y = Math.atan2(-(at.z - from.z), at.x - from.x);
				} else if (event.shape === 'cross') {
					const reach = event.size * 2;
					this.#flash('beam', at.x - event.size, at.z, reach, reach, color, 0.55);
					this.#flash('beam', at.x, at.z - event.size, reach, reach, color, 0.55).rotation.y = -Math.PI / 2;
				} else {
					// Special bắn từ ngay sau hàng cuối, đúng chỗ luật chơi tính, chứ không phải từ chỗ em ấy đứng trên màn
					const { x, z } = event.from.wing ? place(event.from.spot) : this.#at(event.from);
					// Tia bắn xuyên dừng ở mép bàn
					const far = Math.hypot(at.x - x, at.z - z) || 1;
					const edge = (from: number, step: number, half: number) => (step ? (Math.sign(step) * half - from) / step : Infinity);
					const reach = Math.max(far, Math.min(event.size, edge(x, (at.x - x) / far, (COLS + 1) / 2), edge(z, (at.z - z) / far, ROWS)));
					const turn = Math.atan2(-(at.z - z), at.x - x);
					if (event.shape === 'cone') this.#flash(this.#sector(event.deg ?? 60), x, z, event.size, event.size, color, 0.55).rotation.y = turn;
					else if (event.shape === 'arc') this.#flash(this.#sector(event.deg ?? 60, Math.max(0, 1 - 0.9 / far)), x, z, far + 0.9, far + 0.9, color, 0.6).rotation.y = turn;
					else if (event.shape === 'band') {
						// Dải nằm ngang trước mặt, chính giữa là mục tiêu
						const [ux, uz] = [(at.x - x) / far, (at.z - z) / far];
						this.#flash('beam', at.x + uz * event.size, at.z - ux * event.size, event.size * 2, event.size * 2, color, 0.6, (event.w ?? 0.5) * 2).rotation.y = turn - Math.PI / 2;
					} else this.#flash('beam', x, z, reach, reach, color, 0.55, (event.w ?? 0.5) * 2).rotation.y = turn;
				}
				return;
			}
			case 'damage': {
				if (event.amount < 6) return;
				const { x, z } = this.#at(event.to);
				const strong = event.factor > 1;
				const color = event.crit ? '#ffd84d' : strong ? '#ff9d6b' : event.factor < 1 ? '#b9b4cf' : '#ffffff';
				this.#float(String(Math.round(event.amount)), x + (Math.random() - 0.5) * 0.5, 1.15, z, color, (event.skill ? 19 : 13) + (event.crit ? 3 : 0));
				return;
			}
			case 'heal': {
				if (event.amount < 12) return;
				const { x, z } = this.#at(event.to);
				this.#float(`+${Math.round(event.amount)}`, x, 1.25, z, '#7dffb4', 15);
				return;
			}
			case 'dodge': {
				const { x, z } = this.#at(event.to);
				this.#float('MISS', x, 1.2, z, '#a9d8ff', 13);
				return;
			}
			case 'note': {
				const { x, z } = this.#at(event.to);
				const [text, color] = NOTES[event.what]();
				this.#float(text, x, 1.5, z, color, 16, 1.5);
				if (event.what === 'decoy') this.#dropLog(event.to);
				return;
			}
			case 'form': {
				const doll = this.#dolls.get(event.to.uid);
				if (!doll) return;
				this.#wear(doll, event.to.look);
				const { x, z } = doll.group.position;
				this.#flash('ring', x, z, 0.2, 1.2, '#fff2b8', 0.6);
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
					this.#flash('ring', x, z, 0.2, 1, SIDE_COLOR[side], 0.7);
					return;
				}
				this.#flash('ring', x, z, 0.2, 1, GHOST_COLOR, 0.8);
				this.#float('MIMESIS', x, 1.4, z, '#c9b8ff', 14, 1.3);
				return;
			}
			case 'wave':
				this.#wave(event.side);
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
				for (const [i, tint] of [BOMB_COLOR[event.bomb.kind], '#fff2b8'].entries()) this.#flash('ring', x, z, 0.1, 1.1 - i * 0.35, tint, 0.55 + i * 0.1);
				return;
			}
			case 'death': {
				const doll = this.#dolls.get(event.to.uid);
				doll?.puppet?.play('death', { once: true, seconds: 1.1, fade: 0.1 });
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
	#float(text: string, x: number, y: number, z: number, color: string, size: number, life = 0.85): void {
		if (this.#floaters.length > 60) this.#floaters.shift();
		this.#floaters.push({ text, color, size, x, y, z, drift: (Math.random() - 0.5) * 0.3, life, age: 0 });
	}
	#trace(from: Fighter, to: Fighter, width: number, life: number): void {
		const a = this.#at(from);
		const b = this.#at(to);
		this.#beam(a, b, width, BULLET_META[from.facts.bulletType].solid, life);
	}
	#beam(a: { x: number; z: number }, b: { x: number; z: number }, width: number, color: string, life: number): void {
		const THREE = this.#three;
		const start = new THREE.Vector3(a.x, 0.52, a.z);
		const end = new THREE.Vector3(b.x, 0.5, b.z);
		// Đầu nòng súng cách người một quãng
		start.lerp(end, Math.min(0.5, 0.45 / Math.max(0.5, start.distanceTo(end))));
		this.#tracers.push({ from: start, to: end, color, width, life, age: 0 });
	}
	#flash(shape: 'ring' | 'beam' | ThreeNS.BufferGeometry, x: number, z: number, from: number, to: number, color: string, life: number, wide = 1): ThreeNS.Mesh {
		const THREE = this.#three;
		const mesh = new THREE.Mesh(
			typeof shape === 'string' ? this.#shapes[shape] : shape,
			new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.35), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
		);
		mesh.position.set(x, 0.03, z);
		this.#scene.add(mesh);
		this.#flashes.push({ mesh, life, from, to, wide, age: 0 });
		return mesh;
	}

	/** Hình quạt bán kính 1 mở góc này, hướng về trục x; `inner` lớn hơn 0 thì thành vành cung. */
	#sector(deg: number, inner = 0): ThreeNS.BufferGeometry {
		const key = `${Math.round(deg)}:${inner.toFixed(2)}`;
		let shape = this.#sectors.get(key);
		if (!shape) {
			const open = (deg * Math.PI) / 180;
			shape = new this.#three.RingGeometry(Math.max(0.001, inner), 1, 28, 1, -open / 2, open).rotateX(-Math.PI / 2);
			this.#sectors.set(key, shape);
		}
		return shape;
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
		const THREE = this.#three;
		const color = zone.kind === 'storm' ? BULLET_META[zone.from.facts.bulletType].solid : ZONE_COLOR[zone.kind];
		const size = zone.r * 0.93 + 0.5;
		const group = new THREE.Group();
		const glow = (opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
		const { lane } = zone;
		const floor = new THREE.Mesh(lane ? this.#shapes.beam : this.#shapes.disc, glow(0.14));
		const rim = new THREE.Mesh(this.#sector(360, 0.95), glow(zone.kind === 'mine' ? 0.22 : 0.5));
		floor.position.y = 0.014;
		rim.position.y = 0.018;
		floor.scale.set(size, 1, size);
		rim.scale.set(size, 1, size);
		if (lane) {
			floor.scale.set(lane * 2 + 1, 1, 0.9);
			floor.position.x = -lane - 0.5;
			rim.visible = false;
		}
		group.add(floor, rim);
		if (zone.kind === 'mine') group.add(this.#bury());
		const puffs: { sprite: ThreeNS.Sprite; x: number; z: number; shift: number }[] = [];
		const many = zone.kind === 'smoke' || (zone.kind === 'gas' && !lane) ? 9 + zone.r * 7 : lane ? 14 : zone.kind === 'fire' ? 7 : zone.kind === 'ice' ? 8 : 0;
		if (many) this.#haze ??= this.#shadowTexture('255,255,255');
		for (let i = 0; i < many; i++) {
			const [turn, far] = [i * 2.4, Math.sqrt((i + 0.5) / many) * size * 0.85];
			const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
				map: this.#haze, color: zone.kind === 'fire' && i % 3 === 0 ? '#ffd34d' : color, transparent: true, depthWrite: false, opacity: 0,
				blending: zone.kind === 'fire' ? THREE.AdditiveBlending : THREE.NormalBlending
			}));
			group.add(sprite);
			puffs.push({ sprite, x: lane ? ((i + 0.5) / many - 0.5) * (lane * 2 + 1) : Math.cos(turn) * far, z: lane ? Math.sin(turn) * 0.25 : Math.sin(turn) * far, shift: (i * 0.618) % 1 });
		}
		const { x, z } = place(zone.spot);
		group.position.set(x, 0, z);
		this.#scene.add(group);
		const thing = zone.kind !== 'device' ? null : this.#thing(LOOK.amplifier, (_, it) => {
			it.position.set(x + 0.4, 0, z + 0.42);
			it.rotation.y = 0.3;
			return true;
		});
		this.#patches.set(zone, { group, floor, puffs, thing, age: 0, left: Infinity });
	}
	/** Quả mìn của Akane (Bunny Girl): đế tròn dẹt, đèn đỏ ở giữa. */
	#bury(): ThreeNS.Group {
		if (!this.#mine) {
			const THREE = this.#three;
			this.#mine = new THREE.Group();
			const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.08, 24), new THREE.MeshLambertMaterial({ color: 0x3a3550 }));
			const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff5470 }));
			body.position.y = 0.04;
			lamp.position.y = 0.09;
			this.#mine.add(body, lamp);
		}
		return this.#mine.clone();
	}
	#fold(patch: Patch): void {
		patch.left = Math.min(patch.left, 0.35);
		if (patch.thing) this.#dismiss(patch.thing);
	}
	#sweep({ group, puffs }: Patch): void {
		group.removeFromParent();
		for (const { sprite } of puffs) sprite.material.dispose();
		for (const child of group.children) if ((child as ThreeNS.Mesh).isMesh) ((child as ThreeNS.Mesh).material as ThreeNS.Material).dispose();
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
				this.#sweep(patch);
				this.#patches.delete(zone);
				continue;
			}
			const show = Math.min(1, patch.age * 5, patch.left / 0.35);
			if (zone.follow) {
				const { x, z } = this.#at(zone.from);
				patch.group.position.set(x, 0, z);
			}
			patch.group.scale.setScalar(0.6 + show * 0.4);
			patch.floor.material.opacity = (zone.kind === 'smoke' ? 0.26 : zone.kind === 'ice' ? 0.4 : zone.kind === 'mine' ? 0.05 : 0.14 + Math.sin(patch.age * 5) * 0.04) * show;
			const fire = zone.kind === 'fire';
			for (const { sprite, x, z, shift } of patch.puffs) {
				const t = (patch.age * (fire ? 1.5 : 0.32) + shift) % 1;
				sprite.position.set(x, fire ? 0.1 + t * 0.55 : 0.28 + t * 0.45, z);
				sprite.scale.setScalar(fire ? 0.5 * (1 - t * 0.75) : 0.95 + t * 0.6);
				sprite.material.opacity = Math.sin(t * Math.PI) * (fire ? 0.95 : zone.kind === 'ice' ? 0.2 : 0.42) * show;
			}
		}
	}

	/** Chuyến tàu liên trường lao ngang hàng này; phe mình chạy từ trái sang, phe địch chạy từ phải sang. */
	#ride(z: number, side: 0 | 1): void {
		const THREE = this.#three;
		if (!this.#train) {
			const c = document.createElement('canvas');
			c.width = 128;
			c.height = 64;
			const g = c.getContext('2d')!;
			g.fillStyle = '#f4fbff';
			g.fillRect(0, 0, 128, 64);
			g.fillStyle = '#35b6d6';
			g.fillRect(0, 44, 128, 9);
			g.fillStyle = '#1d2c4d';
			for (let i = 0; i < 4; i++) g.fillRect(8 + i * 30, 13, 22, 20);
			const map = new THREE.CanvasTexture(c);
			map.colorSpace = THREE.SRGBColorSpace;
			const body = new THREE.BoxGeometry(0.92, 0.46, 0.44);
			const side = new THREE.MeshBasicMaterial({ map });
			const plain = new THREE.MeshBasicMaterial({ color: 0xdff1f8 });
			this.#train = new THREE.Group();
			for (let i = 0; i < 4; i++) {
				const car = new THREE.Mesh(body, [plain, plain, plain, plain, side, side]);
				car.position.set(i * 0.97 - 1.45, 0.3, 0);
				this.#train.add(car);
			}
		}
		const mesh = this.#train.clone();
		const dir = side === 0 ? 1 : -1;
		mesh.position.z = z;
		this.#scene.add(mesh);
		this.#props.push({ mesh, move: (t) => (mesh.position.x = 6.4 * dir * (t * 2 - 1)), life: 0.8, age: 0 });
		this.#flash('beam', -((COLS + 1) / 2) * dir, z, COLS + 1, COLS + 1, '#7fd4e8', 0.8).rotation.y = dir > 0 ? 0 : Math.PI;
	}
	/** Thuật thế thân: để lại khúc gỗ ở chỗ vừa đứng. */
	#dropLog({ from }: Fighter): void {
		const THREE = this.#three;
		this.#log ??= new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.62, 14), [
			new THREE.MeshLambertMaterial({ color: 0x8a5a34 }), new THREE.MeshLambertMaterial({ color: 0xe6c08c }), new THREE.MeshLambertMaterial({ color: 0xe6c08c })
		]);
		const { x, z } = place(from);
		const mesh = this.#log.clone();
		mesh.position.set(x, 0.31, z);
		this.#scene.add(mesh);
		this.#props.push({ mesh, move: () => {}, life: 1.5, age: 0 });
		this.#flash('ring', x, z, 0.2, 0.9, '#f4ead8', 0.5);
	}
	/** Hậu cần: thùng tiếp tế rơi từ trên trời xuống ngay trước mặt em nhận. */
	#dropCrate({ x, z }: { x: number; z: number }): void {
		const THREE = this.#three;
		if (!this.#crate) {
			const c = document.createElement('canvas');
			c.width = c.height = 64;
			const g = c.getContext('2d')!;
			g.fillStyle = '#eef7ff';
			g.fillRect(0, 0, 64, 64);
			g.fillStyle = '#2f9be8';
			g.fillRect(0, 0, 64, 9);
			g.fillRect(0, 55, 64, 9);
			g.fillRect(26, 18, 12, 28);
			g.fillRect(18, 26, 28, 12);
			const map = new THREE.CanvasTexture(c);
			map.colorSpace = THREE.SRGBColorSpace;
			this.#crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshLambertMaterial({ map }));
		}
		const mesh = this.#crate.clone();
		mesh.position.set(x + 0.12, 4, z + 0.36);
		mesh.rotation.y = 0.5;
		this.#scene.add(mesh);
		const move = (t: number) => {
			const fall = Math.min(1, t / 0.35);
			const rest = Math.max(0, (t - 0.35) / 0.65);
			mesh.position.y = 0.21 + 3.8 * (1 - fall ** 2) + (rest < 0.3 ? Math.sin((rest / 0.3) * Math.PI) * 0.14 : 0);
			mesh.scale.setScalar(rest > 0.75 ? 1 - (rest - 0.75) * 4 : 1);
		};
		this.#props.push({ mesh, move, life: 1.3, age: 0 });
		this.#flash('ring', x, z, 0.2, 0.95, '#8dffca', 0.8);
	}
	/** Phục vụ: đĩa bánh dâu bay từ em phục vụ tới đồng đội. */
	#bring(from: { x: number; z: number }, to: { x: number; z: number }): void {
		const THREE = this.#three;
		if (!this.#dish) {
			this.#dish = new THREE.Group();
			const layer = (top: number, bottom: number, height: number, y: number, color: number) => {
				const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 24), new THREE.MeshLambertMaterial({ color }));
				mesh.position.y = y;
				this.#dish!.add(mesh);
			};
			layer(0.24, 0.18, 0.03, 0, 0x7fd0ff);
			layer(0.15, 0.15, 0.09, 0.06, 0xffffff);
			layer(0.155, 0.155, 0.03, 0.115, 0xff9dc4);
			layer(0.02, 0.055, 0.09, 0.17, 0xf0304a);
		}
		const mesh = this.#dish.clone();
		const [x, z] = [from.x, from.z];
		// Hai đĩa cùng mang tới một em thì bay lệch nhau cho khỏi chồng lên
		const high = 0.6 + Math.random() * 0.6;
		this.#scene.add(mesh);
		const move = (t: number) => {
			mesh.position.set(x + (to.x - x) * t, 0.75 + Math.sin(t * Math.PI) * high, z + (to.z - z) * t);
			mesh.scale.setScalar(t > 0.85 ? (1 - t) / 0.15 : 1);
		};
		move(0);
		this.#props.push({ mesh, move, life: 0.55 + Math.random() * 0.3, age: 0 });
	}
	/** Phòng thủ: dựng bao cát cho mỗi vật che chắn còn đứng, dọn đi khi vỡ. */
	#guardPosts(battle: Battle): void {
		const THREE = this.#three;
		for (const cover of battle.covers) {
			const { x, z } = place(cover.spot);
			const mesh = this.#covers.get(cover);
			if (cover.left <= 0) {
				if (!mesh) continue;
				// Vật có mô hình riêng thì tự diễn cảnh đổ rồi mới biến đi
				if (cover.look === null) mesh.removeFromParent();
				this.#covers.delete(cover);
				this.#flash('ring', x, z, 0.2, 0.8, '#ffe0a8', 0.45);
			} else if (!mesh && cover.look !== null) {
				// Kirino leo lên ghế cứu hộ, Mimori bày ô và ghế dài ngay cạnh em được che
				const [dx, dz] = aboard(cover.look) ? [0.46, 0.12] : [0.1, -0.42];
				const thing = this.#thing(cover.look, (_, group) => {
					group.position.set(x + dx, 0, z + (cover.side === 0 ? dz : -dz));
					group.rotation.y = cover.side === 0 ? Math.PI : 0;
					return cover.left > 0;
				});
				this.#covers.set(cover, thing.group);
				this.#flash('ring', x, z, 0.2, 0.8, '#6fb6ff', 0.5);
			} else if (!mesh) {
				if (!this.#sandbags) {
					this.#sandbags = new THREE.Group();
					const bag = new THREE.CapsuleGeometry(0.085, 0.16, 4, 10).rotateZ(Math.PI / 2);
					const cloth = [0xd8bd8a, 0xc6a873].map((color) => new THREE.MeshLambertMaterial({ color }));
					for (const [i, [dx, y]] of [[-0.29, 0.085], [0, 0.085], [0.29, 0.085], [-0.15, 0.23], [0.15, 0.23]].entries()) {
						const one = new THREE.Mesh(bag, cloth[i % 2]);
						one.position.set(dx, y, 0);
						this.#sandbags.add(one);
					}
				}
				const post = this.#sandbags.clone();
				post.position.set(x, 0, z + (cover.side === 0 ? -0.4 : 0.4));
				this.#scene.add(post);
				this.#covers.set(cover, post);
				this.#flash('ring', x, z, 0.2, 0.8, '#6fb6ff', 0.5);
			}
		}
	}

	/** Con sóng của khoa Đồ bơi quét từ phía đội này sang phía kia. */
	#wave(side: 0 | 1): void {
		const THREE = this.#three;
		if (!this.#surfMap) {
			const c = document.createElement('canvas');
			c.width = 256;
			c.height = 96;
			const g = c.getContext('2d')!;
			const fill = g.createLinearGradient(0, 0, 0, 80);
			fill.addColorStop(0, 'rgba(255,255,255,0)');
			fill.addColorStop(0.12, 'rgba(255,255,255,.95)');
			fill.addColorStop(0.3, 'rgba(120,214,255,.8)');
			fill.addColorStop(1, 'rgba(79,150,255,0)');
			g.fillStyle = fill;
			// Mép sóng gợn lên xuống
			for (let x = 0; x < 256; x += 2) {
				g.setTransform(1, 0, 0, 1, 0, Math.sin(x / 13) * 3 + Math.sin(x / 31) * 4 + 7);
				g.fillRect(x, 0, 2, 80);
			}
			this.#surfMap = new THREE.CanvasTexture(c);
		}
		const mesh = new THREE.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>(
			new THREE.PlaneGeometry(COLS + 1, 2.4).rotateX(-Math.PI / 2),
			new THREE.MeshBasicMaterial({ map: this.#surfMap, transparent: true, depthWrite: false, side: THREE.DoubleSide })
		);
		if (!this.#crest) {
			// Đầu sóng cuộn: một mặt cắt cong kéo dài hết bề ngang bàn, chân xanh đậm, ngọn trắng xóa
			const profile = [[0.95, 0.02], [0.6, 0.12], [0.3, 0.34], [0.08, 0.6], [-0.12, 0.72], [-0.3, 0.66], [-0.36, 0.5], [-0.28, 0.4]] as const;
			const tint = [[0.16, 0.45, 0.95, 0], [0.18, 0.55, 1, 0.55], [0.3, 0.7, 1, 0.75], [0.5, 0.84, 1, 0.85], [0.95, 0.99, 1, 0.95], [1, 1, 1, 0.95], [1, 1, 1, 0.8], [0.8, 0.95, 1, 0]] as const;
			const columns = 48;
			const points: number[] = [];
			const colors: number[] = [];
			const faces: number[] = [];
			for (let i = 0; i <= columns; i++) {
				const swell = 1 + Math.sin(i * 0.7) * 0.1 + Math.sin(i * 0.27) * 0.14;
				for (const [k, [z, y]] of profile.entries()) {
					points.push((i / columns - 0.5) * (COLS + 1), y * swell, z + Math.sin(i * 0.45) * 0.1);
					colors.push(...tint[k]);
					if (i && k) {
						const at = i * profile.length + k;
						faces.push(at, at - 1, at - profile.length, at - 1, at - profile.length - 1, at - profile.length);
					}
				}
			}
			this.#crest = new THREE.BufferGeometry();
			this.#crest.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
			this.#crest.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
			this.#crest.setIndex(faces);
		}
		const crest = new THREE.Mesh<ThreeNS.BufferGeometry, ThreeNS.MeshBasicMaterial>(this.#crest, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
		crest.position.z = -0.75;
		crest.renderOrder = 2;
		mesh.add(crest);
		if (side === 1) mesh.rotation.y = Math.PI;
		mesh.position.y = 0.05;
		this.#scene.add(mesh);
		this.#surf.push({ mesh, crest, dir: side === 0 ? -1 : 1, age: 0 });
	}

	/* ---------- Mỗi khung hình ---------- */

	readonly #tick = (now: number): void => {
		const real = Math.min(0.1, (now - this.#last) / 1000);
		this.#last = now;
		if (!document.hidden) this.#advance(real);
		this.#frame = requestAnimationFrame(this.#tick);
	};

	#advance(real: number): void {
		const battle = this.#battle;
		const dt = battle && !battle.over ? real * this.speed : real;
		this.#clock += dt;
		if (battle) {
			while (!battle.over && battle.time + TICK <= this.#clock) for (const event of battle.step()) this.#play(event);
			if (battle.over && !this.#showing) {
				this.#showing = true;
				for (const doll of this.#dolls.values()) {
					if (!doll.fighter) continue;
					if (doll.fighter.hp <= 0) doll.puppet?.play('death', { once: true, seconds: 1.1 });
					else if (doll.fighter.wing && battle.winner !== doll.side) doll.puppet?.play('idle', { fade: 0.25 });
					else {
						doll.busyUntil = Infinity;
						doll.yaw = 0;
						doll.puppet?.play('win', { once: true, fade: 0.25 });
					}
				}
				const end = this.#onEnd;
				setTimeout(() => !this.#dead && end?.(), 1700);
			}
		}
		// Bàn trống thì vẽ một lần là đủ
		if (!this.#dolls.size && !this.#flashes.length && !this.#floaters.length && !this.#stale) return;
		this.#stale = false;
		for (const doll of [...this.#dolls.values()]) this.#moveDoll(doll, dt, real);
		for (let i = this.#flashes.length - 1; i >= 0; i--) {
			const flash = this.#flashes[i];
			flash.age += dt;
			const t = flash.age / flash.life;
			if (t >= 1) {
				flash.mesh.removeFromParent();
				flash.mesh.material.dispose();
				this.#flashes.splice(i, 1);
				continue;
			}
			const size = flash.from + (flash.to - flash.from) * (1 - (1 - t) ** 3);
			flash.mesh.scale.set(size, 1, flash.mesh.geometry === this.#shapes.beam ? 0.95 * flash.wide * (1 - t * 0.6) : size);
			flash.mesh.material.opacity = 0.85 * (1 - t) ** 1.3;
		}
		for (let i = this.#surf.length - 1; i >= 0; i--) {
			const it = this.#surf[i];
			it.age += dt / 1.1;
			if (it.age >= 1) {
				it.mesh.removeFromParent();
				it.mesh.geometry.dispose();
				it.mesh.material.dispose();
				it.crest.material.dispose();
				this.#surf.splice(i, 1);
				continue;
			}
			it.mesh.position.z = it.dir * (it.age * 9 - 4.2);
			it.mesh.material.opacity = it.crest.material.opacity = Math.min(1, it.age * 6, (1 - it.age) * 4);
		}
		for (let i = this.#props.length - 1; i >= 0; i--) {
			const it = this.#props[i];
			it.age += dt / it.life;
			if (it.age >= 1) {
				it.mesh.removeFromParent();
				this.#props.splice(i, 1);
			} else it.move(it.age);
		}
		if (battle) this.#guardPosts(battle);
		this.#stir(dt);
		this.#renderer.render(this.#scene, this.#camera);
		this.#drawOverlay(dt);
	}

	#moveDoll(doll: Doll, dt: number, real: number): void {
		const { group, puppet, fighter } = doll;
		const held = this.#held?.uid === doll.uid;
		if (doll.gone) {
			doll.fade -= real * 5;
			if (doll.fade <= 0) return this.#drop(doll);
		}
		if (fighter && this.#battle) {
			const now = Math.min(this.#clock, this.#battle.time);
			const a = this.#where(fighter, fighter.from);
			const b = this.#where(fighter, fighter.spot);
			const t = fighter.moveEnd > fighter.moveStart ? Math.min(1, Math.max(0, (this.#clock - fighter.moveStart) / (fighter.moveEnd - fighter.moveStart))) : 1;
			if (fighter.hp <= 0) {
				doll.fallen += dt;
				doll.fade = Math.min(1, Math.max(0, 1 - (doll.fallen - 1.5) * 3));
			}
			group.position.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
			if (fighter.hp > 0 && doll.busyUntil !== Infinity) {
				const moving = t < 1;
				const aim = moving ? b : fighter.target ? this.#at(fighter.target) : null;
				if (aim && Math.hypot(aim.x - group.position.x, aim.z - group.position.z) > 0.05) doll.yaw = Math.atan2(aim.x - group.position.x, aim.z - group.position.z);
				else if (!fighter.target) doll.yaw = doll.side === 0 ? Math.PI : 0;
				if (this.#clock < doll.castUntil && fighter.stunUntil <= now) {
					// Đang tung EX: cứ để diễn hết, kể cả khi chiêu làm em ấy lao đi
				} else if (moving) {
					doll.busyUntil = 0;
					puppet?.play('run', { fade: 0.1 });
				} else if (fighter.wing && inField(fighter.spot) && PERFORMERS.has(fighter.id)) puppet?.play('ex', { fade: 0.2 });
				else if (this.#clock >= doll.busyUntil) puppet?.play(fighter.stunUntil > now ? 'idle' : 'aim', { fade: 0.14 });
			}
		} else {
			const goal = held ? this.#held! : doll;
			const k = 1 - Math.exp(-real * (held ? 26 : 14));
			group.position.x += (goal.x - group.position.x) * k;
			group.position.z += (goal.z - group.position.z) * k;
			doll.lift += ((held ? 0.42 : 0) - doll.lift) * k;
		}
		let turn = (doll.yaw - group.rotation.y) % (Math.PI * 2);
		if (turn > Math.PI) turn -= Math.PI * 2;
		if (turn < -Math.PI) turn += Math.PI * 2;
		group.rotation.y += turn * (1 - Math.exp(-dt * 14));

		doll.pop *= Math.exp(-real * 7);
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

		g.lineCap = 'round';
		for (let i = this.#tracers.length - 1; i >= 0; i--) {
			const it = this.#tracers[i];
			it.age += dt;
			const t = it.age / it.life;
			if (t >= 1) {
				this.#tracers.splice(i, 1);
				continue;
			}
			const a = this.#project(it.from.x, it.from.y, it.from.z);
			const b = this.#project(it.to.x, it.to.y, it.to.z);
			const tail = Math.max(0, t * 1.5 - 0.5);
			const head = Math.min(1, t * 2.2 + 0.25);
			const line = (color: string, width: number, alpha: number) => {
				g.globalAlpha = alpha * (1 - t * 0.6);
				g.strokeStyle = color;
				g.lineWidth = width;
				g.beginPath();
				g.moveTo(a.x + (b.x - a.x) * tail, a.y + (b.y - a.y) * tail);
				g.lineTo(a.x + (b.x - a.x) * head, a.y + (b.y - a.y) * head);
				g.stroke();
			};
			line(it.color, it.width * 2.6, 0.55);
			line('#fff6fb', it.width, 0.95);
		}
		g.globalAlpha = 1;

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
			if (t >= 1) {
				this.#floaters.splice(i, 1);
				continue;
			}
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
		const top = this.#project(x, 1.32 * STAR_SCALE[doll.star] + doll.lift * 0.8, z);

		if (!doll.puppet) {
			// Mô hình chưa tải xong thì tạm dùng ảnh tròn
			const r = metre * 0.34;
			const y = feet.y - r;
			g.save();
			g.beginPath();
			g.arc(feet.x, y, r, 0, Math.PI * 2);
			g.fillStyle = '#3a2359';
			g.fill();
			g.clip();
			const icon = this.#icon(doll.look);
			if (icon.complete && icon.naturalWidth) g.drawImage(icon, feet.x - r, y - r, r * 2, r * 2);
			g.restore();
		}
		if (this.selected === doll.uid) {
			g.strokeStyle = '#fff';
			g.lineWidth = 2;
			g.beginPath();
			g.ellipse(feet.x, feet.y, metre * 0.44, metre * 0.44 * Math.sin(this.#pitch), 0, 0, Math.PI * 2);
			g.stroke();
		}

		const w = Math.max(30, metre * 0.78);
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
			} else {
				box(left - 1.5, w + 3, tall * 1.75 + 3, y - 1.5, 'rgba(18,6,36,.82)');
				box(left, (w * fighter.hp) / full, tall, y, isGhost(fighter) && !fighter.owner ? GHOST_COLOR : SIDE_COLOR[doll.side]);
				box(left + (w * fighter.hp) / full, (w * shield) / full, tall, y, '#f4f1ff');
				if (!fighter.owner) energy(y + tall * 1.15, tall * 0.6);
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
				let at = left + w + 4;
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
			icon.src = getStudentIconUrl(id % 100000);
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
		for (const shape of this.#sectors.values()) shape.dispose();
		this.#haze?.dispose();
		for (const doll of [...this.#dolls.values()]) this.#drop(doll);
		this.#surfMap?.dispose();
		this.#models.dispose();
		this.#renderer.dispose();
	}
}

export type { ClipName };
