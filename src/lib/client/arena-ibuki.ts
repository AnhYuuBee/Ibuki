import type * as ThreeNS from 'three';
import type { Text } from '#lib/core/lang';
import { FLOOR_Y, POSE, project, type ArenaView } from './arena';
import { BALL, gap, type Beach, type Reach, type Shell, type Spot } from './arena-beach';
import { SEA } from './arena-beach-gl';
import type { Mood } from './arena-gl';
import { applySwitches, dressUp, OUTLINE, type Switches, type ThreeModule } from './chibi-library';

/**
 * Ibuki (Đồ bơi) sống trên bãi biển: chạy nhặt vỏ sò, trang trí lâu đài, bày bộ sưu tập ra khoe, nghịch nước, đá bóng, cổ vũ Sensei.
 * Vẽ trong một khung nhỏ đi theo em ấy; ảnh độ sâu của sân cho biết chỗ nào em ấy bị đồ vật che.
 */
type Clip = 'idle' | 'walk' | 'wave' | 'joy' | 'dig' | 'shell' | 'picnic' | 'fan' | 'sit';
/** Mỗi lượt trả về số giây vừa trôi qua. */
type Act = Generator<void, void, number>;

const MODEL = '/co/320060.glb';
const SCALE = 1.4;
/** Nửa cạnh khung vẽ, tính theo tan. */
const HALF = { wide: 0.104, tall: 0.076 } as const;
const WALK = 0.95;
const RUN = 2;
/** Clip đi bộ bước tự nhiên ở tốc độ này. */
const STRIDE = 0.58;
/** Mấy clip này được diễn lúc quay mặt sang trái; cộng thêm chừng này thì mới nhìn thẳng. */
const ASKEW: Partial<Record<Clip, number>> = { dig: 1.31, shell: 1.31, picnic: 2 };
const [NEAR, FAR] = [4, 60];

const say = (vi: string, ja: string): Text => ({ vi, ja });
const LINES = {
	hello: [say('Sensei! Mình ra biển chơi nha!', '先生！いっしょに海であそぼ！'), say('Ibuki nhặt vỏ sò cho Sensei nè!', 'イブキ、貝がらあつめるね！')],
	spot: [say('Oa, vỏ sò kìa!', 'わぁ、貝がらだ！'), say('A! Có gì lấp lánh kìa!', 'あっ、きらきらしてる！')],
	got: [say('Nhặt được rồi nè!', 'みーつけた！'), say('Cái này tặng Sensei nha!', 'これ、先生にあげるね！'), say('Hihi, đẹp ghê!', 'えへへ、きれい〜！')],
	build: [say('Gắn lên lâu đài nào!', 'お城にかざろうっと！'), say('Lâu đài của Ibuki với Sensei!', 'イブキと先生のお城だよ！')],
	done: [say('Xong rồi! Sensei xem nè!', 'できた！先生、見て見て！')],
	ball: [say('Bóng ơi, đợi Ibuki với!', 'ボールさん、まって〜！'), say('Đá nè!', 'えーいっ！')],
	wade: [say('Nước mát quá đi!', 'お水、つめた〜い！'), say('Sóng tới rồi! Aaa!', '波がきたよ〜！きゃ〜！')],
	parade: [say('Bộ sưu tập của Ibuki đó!', 'イブキのコレクションだよ！'), say('Sensei thích cái nào nhất?', '先生はどれがすき？')],
	look: [say('Biển to quá trời luôn!', '海、おっき〜い！'), say('Lát nữa mình ăn pudding nha!', 'あとでプリンたべようね！')],
	cheer: [say('Cố lên, mọi người ơi!', 'みんな、がんばれ〜！'), say('Sensei cố lên!', '先生、がんばって！')],
	won: [say('Thắng rồi! Sensei giỏi quá!', 'やったー！先生、すごい！'), say('Hoan hô! Mình thắng rồi!', 'わーい！勝った勝った！')],
	lost: [say('Không sao đâu, lần sau mình thắng nha!', 'だいじょうぶ！つぎは勝てるよ！'), say('Sensei đừng buồn, có Ibuki đây!', '先生、イブキがついてるよ！')],
	poke: [say('Hihi, Sensei gọi Ibuki hả?', 'えへへ、先生、よんだ？'), say('Chơi với Ibuki nha!', 'イブキとあそぼ！'), say('Sensei xoa đầu Ibuki nè!', 'えへへ、なでなで〜！')]
} as const satisfies Record<string, readonly Text[]>;

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class Ibuki {
	/** Câu đang nói, và chỗ đỉnh đầu tính theo điểm ảnh của khung nền. */
	line: Text | null = null;
	readonly head = { x: 0, y: 0 };
	readonly #three: ThreeModule;
	readonly #renderer: ThreeNS.WebGLRenderer;
	readonly #canvas: HTMLCanvasElement;
	readonly #beach: Beach;
	readonly #scene: ThreeNS.Scene;
	readonly #camera: ThreeNS.PerspectiveCamera;
	readonly #body: ThreeNS.Group;
	readonly #tilt: ThreeNS.Group;
	readonly #mixer: ThreeNS.AnimationMixer;
	readonly #actions: ReadonlyMap<Clip, ThreeNS.AnimationAction>;
	readonly #props: ThreeNS.Object3D | null;
	readonly #switches: Switches;
	readonly #resolution: ThreeNS.Vector2;
	readonly #outline = { value: 1 };
	readonly #ground: ThreeNS.Mesh;
	readonly #ball: ThreeNS.Mesh;
	readonly #sun: ThreeNS.DirectionalLight;
	readonly #veil: ThreeNS.ShaderMaterial;
	readonly #at = { x: 0, z: 0 };
	#clip: Clip = 'idle';
	#turn = 0;
	#aim = 0;
	#pace = 0;
	#lean = 0;
	#stride = 0;
	#foot = 1;
	#act: Act;
	#bag: number[] = [];
	#mood: Mood = 'plan';
	#quiet = 0;
	#poked = 0;
	#last = '';
	#now = 0;
	#reach: Reach = () => false;

	static async create(canvas: HTMLCanvasElement, beach: Beach): Promise<Ibuki> {
		const [THREE, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
			import('three'),
			import('three/addons/loaders/GLTFLoader.js'),
			import('three/addons/libs/meshopt_decoder.module.js')
		]);
		const [gltf, front] = await Promise.all([
			new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL),
			new THREE.TextureLoader().loadAsync(`/san-dau/ibuki-${beach.layout}-sau.webp`)
		]);
		const ibuki = new Ibuki(THREE, canvas, beach, gltf.scene, gltf.animations, front);
		await ibuki.#renderer.compileAsync(ibuki.#scene, ibuki.#camera);
		return ibuki;
	}

	private constructor(THREE: ThreeModule, canvas: HTMLCanvasElement, beach: Beach, model: ThreeNS.Group, clips: readonly ThreeNS.AnimationClip[], front: ThreeNS.Texture) {
		[this.#three, this.#canvas, this.#beach] = [THREE, canvas, beach];
		this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
		this.#renderer.setClearColor(0x000000, 0);
		this.#renderer.shadowMap.enabled = true;
		this.#resolution = new THREE.Vector2(1, 1);
		this.#scene = new THREE.Scene();
		this.#camera = new THREE.PerspectiveCamera(20, 1, NEAR, FAR);
		const pose = POSE[beach.layout];
		this.#camera.position.set(0, pose.y, pose.z);
		this.#camera.rotation.x = -pose.pitch;

		// Nắng trưa hắt lên từ cát: ấm và ít bóng tối
		this.#scene.add(new THREE.HemisphereLight(0xfffaf4, 0xffe4d2, 1.4));
		const key = new THREE.DirectionalLight(0xfffaf0, 1.45);
		key.position.set(-3, 8, 6);
		this.#scene.add(key);
		// Đèn này không chiếu sáng, chỉ để đổ bóng theo đúng hướng nắng trong ảnh dựng sẵn
		this.#sun = new THREE.DirectionalLight(0xffffff, 0);
		this.#sun.castShadow = true;
		Object.assign(this.#sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 });
		this.#sun.shadow.mapSize.set(512, 512);
		this.#sun.shadow.radius = 2.5;
		this.#sun.shadow.bias = -0.002;
		this.#scene.add(this.#sun, this.#sun.target);
		this.#ground = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x43291f, opacity: 0.46 }));
		this.#ground.receiveShadow = true;

		// Chép độ sâu của cảnh dựng sẵn vào khung trước, để dù, lâu đài, mép bàn hay mặt nước che được em ấy
		front.generateMipmaps = false;
		front.minFilter = THREE.LinearFilter;
		this.#veil = new THREE.ShaderMaterial({
			uniforms: {
				front: { value: front },
				frame: { value: new THREE.Vector4() },
				span: { value: new THREE.Vector3(pose.span.x, pose.span.top, pose.span.bottom) },
				eye: { value: new THREE.Vector3(0, pose.y, pose.z) },
				turn: { value: new THREE.Vector2(Math.sin(pose.pitch), Math.cos(pose.pitch)) },
				shore: { value: new THREE.Vector3(...beach.shore) }
			},
			vertexShader: 'varying vec2 spot; void main() { spot = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
			fragmentShader: `${SEA}
			uniform sampler2D front;
			uniform vec4 frame;
			uniform vec3 span, eye;
			uniform vec2 turn;
			varying vec2 spot;
			void main() {
				vec2 t = frame.xy + spot * frame.zw;
				vec3 ray = vec3(t.x, t.y * turn.y - turn.x, -turn.y - t.y * turn.x);
				float away = (${FLOOR_Y} - eye.y) / ray.y;
				float ahead = texture2D(front, vec2(t.x + span.x, t.y - span.z) / vec2(2. * span.x, span.y - span.z)).r * 6.;
				float d = ahead > .1 ? away - ahead + .06 : sea((eye + ray * away).xz) > .12 ? away + .05 : 1e6;
				gl_FragDepth = d > 1e5 ? 1. : clamp(.5 + .5 * (${((FAR + NEAR) / (FAR - NEAR)).toFixed(6)} - ${((2 * FAR * NEAR) / (FAR - NEAR)).toFixed(6)} / d), 0., 1.);
				gl_FragColor = vec4(0.);
			}`,
			colorWrite: false,
			depthFunc: THREE.AlwaysDepth
		});
		const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.#veil);
		veil.frustumCulled = false;
		veil.renderOrder = -2;
		// Quả bóng do lớp nền vẽ; ở đây chỉ cần chỗ của nó để che phần khuất
		this.#ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 20, 14), new THREE.MeshBasicMaterial({ colorWrite: false }));
		this.#ball.renderOrder = -1;
		this.#scene.add(veil, this.#ball, this.#ground);

		const { meshes, switches } = dressUp(THREE, model, this.#resolution, this.#outline);
		this.#switches = switches;
		for (const mesh of meshes) {
			let halo = false;
			for (let a: ThreeNS.Object3D | null = mesh; a; a = a.parent) halo ||= /halo/i.test(a.name);
			mesh.castShadow = !halo;
			for (const it of mesh.children) if (it.name === OUTLINE) it.castShadow = false;
		}
		model.traverse((it) => {
			if (/weapon/i.test(it.name) && !(it as ThreeNS.Bone).isBone) it.visible = false;
		});
		this.#props = model.getObjectByName('CH0347_Prop_Outline01') ?? null;
		this.#tilt = new THREE.Group();
		this.#tilt.add(model);
		this.#body = new THREE.Group();
		this.#body.scale.setScalar(SCALE);
		this.#body.add(this.#tilt);
		this.#scene.add(this.#body);
		this.#mixer = new THREE.AnimationMixer(model);
		this.#actions = new Map(clips.map((it) => [it.name as Clip, this.#mixer.clipAction(it)]));
		this.#actions.get('idle')!.play();
		if (this.#props) this.#props.visible = false;
		Object.assign(this.#at, beach.ground.start);
		this.#act = this.#life();
	}

	/** Điểm (`tx`, `ty`) của khung hình có trúng em ấy không. */
	hit(tx: number, ty: number): boolean {
		const { x, z } = this.#at;
		const low = project(this.#beach.layout, x, FLOOR_Y, z);
		const high = project(this.#beach.layout, x, FLOOR_Y + 1.35 * SCALE, z);
		return Math.abs(tx - low.x) < 0.03 && ty > low.y - 0.012 && ty < high.y + 0.01;
	}
	poke(): void {
		if (this.#now - this.#poked < 1500) return;
		this.#poked = this.#now;
		this.#switchTo(this.#giggle());
	}
	/** Người xem vừa làm lộ ra một vỏ sò: em ấy bỏ việc đang làm để chạy tới. */
	notice(shell: Shell): void {
		this.#speak('spot');
		this.#switchTo(this.#collect(shell, true));
	}

	step(dt: number, now: number, mood: Mood, reach: Reach): void {
		[this.#now, this.#reach] = [now, reach];
		if (mood !== this.#mood) {
			this.#mood = mood;
			if (mood === 'won') this.#switchTo(this.#party());
			if (mood === 'lost') this.#switchTo(this.#comfort());
		}
		if (this.line && now > this.#quiet) this.line = null;
		this.#act.next(dt);
		let turn = (this.#aim - this.#turn) % (Math.PI * 2);
		if (turn > Math.PI) turn -= Math.PI * 2;
		if (turn < -Math.PI) turn += Math.PI * 2;
		this.#turn += turn * (1 - Math.exp(-dt * 11));
		this.#lean += ((this.#pace > 1.2 ? 0.2 : 0) - this.#lean) * (1 - Math.exp(-dt * 8));
		this.#mixer.update(dt);
		applySwitches(this.#switches);
	}
	/** Người xem tắt chuyển động: em ấy đứng yên giơ vỏ sò lên. */
	still(): void {
		this.#start('fan', 0.62, 0, 0);
		this.#turn = this.#aim = 0.2;
		this.#mixer.update(0);
		applySwitches(this.#switches);
	}

	/* ---------------------------------------------------------------- động tác */

	#start(clip: Clip, at = 0, speed = 1, fade = 0.22, props = clip === 'fan' || clip === 'shell' || clip === 'picnic'): void {
		const next = this.#actions.get(clip)!;
		const old = this.#actions.get(this.#clip)!;
		if (this.#clip === 'picnic' && clip !== 'picnic') this.#beach.puff([this.#at.x, 0.2, this.#at.z], 'star', this.#now);
		if (next !== old) {
			next.reset().setEffectiveWeight(1).play();
			next.time = at;
			if (fade) next.crossFadeFrom(old, fade, false);
			else old.stop();
		}
		next.timeScale = speed;
		this.#clip = clip;
		if (this.#props) this.#props.visible = props;
	}
	*#wait(seconds: number): Act {
		for (let t = 0; t < seconds; ) t += yield;
	}
	/** Diễn một đoạn của clip, từ giây `from` tới giây `to`. */
	*#show(clip: Clip, from: number, to: number, speed = 1, fade?: number, props?: boolean): Act {
		this.#start(clip, from, speed, fade, props);
		yield* this.#wait((to - from) / speed);
	}
	#face(x: number, z: number, clip: Clip = 'idle'): void {
		this.#aim = Math.atan2(x - this.#at.x, z - this.#at.z) + (ASKEW[clip] ?? 0);
	}
	/** Quay mặt về phía người xem. */
	#greet(clip: Clip = 'idle'): void {
		this.#aim = (ASKEW[clip] ?? 0) - Math.max(-0.5, Math.min(0.5, this.#at.x * 0.07));
	}
	#speak(kind: keyof typeof LINES, chance = 1): void {
		if (Math.random() > chance) return;
		this.line = pick(LINES[kind]);
		this.#quiet = this.#now + 3200;
	}
	#switchTo(act: Act): void {
		this.#pace = 0;
		this.#act = this.#life(act);
	}

	/** Đi tới `to`, dừng khi còn cách `stop` mét. */
	*#go(to: Spot, run: boolean, stop = 0.05): Act {
		const beach = this.#beach;
		const way = beach.route(this.#at, to);
		if (gap(this.#at, to) <= stop) return;
		this.#pace = run ? RUN : WALK;
		this.#start('walk', 0, this.#pace / STRIDE, 0.16);
		while (way.length) {
			const dt = yield;
			const [next, last] = [way[0], way.length === 1];
			const d = gap(this.#at, next);
			if (d <= (last ? stop : 0.32)) {
				way.shift();
				continue;
			}
			this.#face(next.x, next.z);
			const far = Math.min(d, this.#pace * dt);
			this.#at.x += ((next.x - this.#at.x) / d) * far;
			this.#at.z += ((next.z - this.#at.z) / d) * far;
			this.#stride += far;
			if (this.#stride > (run ? 0.42 : 0.32)) {
				this.#stride = 0;
				this.#foot = -this.#foot;
				beach.tread(this.#at.x + Math.cos(this.#turn) * 0.07 * this.#foot, this.#at.z - Math.sin(this.#turn) * 0.07 * this.#foot, this.#turn, this.#now);
				if (run && beach.sea(this.#at.x, this.#at.z) > 0.12) beach.puff([this.#at.x, 0, this.#at.z], 'water', this.#now);
			}
			// Chạy ngang quả bóng thì đá luôn
			if (gap(this.#at, beach.ball) < BALL + 0.16 && !beach.rolling) beach.kick(this.#at.x, this.#at.z, run ? 2.6 : 1.4);
		}
		this.#pace = 0;
		this.#start('idle', 0, 1, 0.2);
	}

	/* ---------------------------------------------------------------- một ngày của Ibuki */

	*#life(first?: Act): Act {
		if (first) yield* first;
		else {
			yield* this.#wait(0.6);
			this.#greet();
			this.#speak('hello');
			yield* this.#show('wave', 0, 2);
		}
		for (;;) {
			yield* this.#choose();
			this.#start('idle');
			yield* this.#wait(between(0.3, 1.1));
		}
	}
	#choose(): Act {
		const { free, ball } = this.#beach;
		if (this.#bag.length >= 3 || (this.#bag.length && !free.length)) return this.#build();
		const luck = Math.random();
		if (this.#mood === 'fight' && luck < 0.3 && this.#last !== 'cheer') return this.#mark('cheer', this.#cheer());
		if (free.length && luck < 0.8) {
			const near = free.reduce((a, b) => (gap(a, this.#at) < gap(b, this.#at) ? a : b));
			return this.#mark('collect', this.#collect(near, gap(near, this.#at) > 1.4 || Math.random() < 0.5));
		}
		const plays: [string, () => Act][] = [
			['parade', () => this.#parade()],
			['wade', () => this.#wade()],
			['look', () => this.#look()]
		];
		if (this.#beach.handy(ball.x, ball.z) && this.#reach(ball.x, ball.z)) plays.push(['ball', () => this.#play()], ['ball', () => this.#play()]);
		const [name, act] = pick(plays.filter(([it]) => it !== this.#last));
		return this.#mark(name, act());
	}
	#mark(name: string, act: Act): Act {
		this.#last = name;
		return act;
	}
	/** Chỗ này đang bị bảng nào che, hoặc nằm ngoài màn hình. */
	#hidden(): boolean {
		return !this.#reach(this.#at.x, this.#at.z);
	}

	*#collect(shell: Shell, run: boolean): Act {
		if (this.#clip !== 'walk') this.#face(shell.x, shell.z);
		yield* this.#go(shell, run, 0.36);
		if (shell.taken) return;
		this.#face(shell.x, shell.z, 'dig');
		yield* this.#show('dig', 5.7, 6.3, 1, 0.24, false);
		shell.taken = this.#now;
		this.#beach.puff([shell.x, 0, shell.z], 'sand', this.#now);
		this.#bag.push(shell.kind);
		yield* this.#wait(0.3);
		const luck = Math.random();
		if (luck > 0.82 || this.#hidden()) return;
		this.#speak('got', 0.5);
		const proud = luck < 0.24;
		this.#greet(proud ? 'shell' : 'fan');
		if (proud) yield* this.#show('shell', 0, 3.5);
		else yield* this.#show('fan', 0, 1.9);
	}
	*#build(): Act {
		const { castle } = this.#beach.ground;
		yield* this.#go(castle, this.#bag.length > 3);
		this.#face(castle.face.x, castle.face.z, 'dig');
		const quick = this.#hidden();
		this.#start('dig', 5.6, 1, 0.26, true);
		if (!quick) this.#speak('build', 0.7);
		yield* this.#wait(quick ? 0.3 : 0.9);
		let done = false;
		while (this.#bag.length) {
			done = this.#beach.place(this.#bag.shift()!, this.#now) || done;
			yield* this.#wait(quick ? 0.25 : 1.1);
		}
		if (!done || quick) return;
		this.#greet();
		this.#speak('done');
		this.#beach.puff([castle.face.x, 1.2, castle.face.z], 'heart', this.#now);
		yield* this.#show('joy', 1.7, 7.4);
	}
	/** Trải khăn bày mấy con ốc đẹp nhất ra khoe với Sensei. */
	*#parade(): Act {
		yield* this.#go(this.#beach.ground.parade, false);
		if (this.#hidden()) return;
		this.#greet('picnic');
		this.#start('picnic', 0, 1, 0.26);
		yield* this.#wait(1.3);
		this.#speak('parade');
		yield* this.#wait(5.2);
	}
	*#wade(): Act {
		const { wade } = this.#beach.ground;
		yield* this.#go(wade, true);
		if (this.#hidden()) return;
		this.#greet();
		this.#speak('wade');
		for (let i = 0; i < 2; i++) {
			this.#start('joy', 1.75, 1.1, 0.16);
			this.#actions.get('joy')!.time = 1.75;
			yield* this.#wait(0.62);
			this.#beach.puff([this.#at.x, 0, this.#at.z], 'water', this.#now);
			this.#beach.ripple(this.#at.x, this.#at.z, this.#now, 1.5);
			yield* this.#wait(0.5);
		}
		yield* this.#show('joy', 3.6, 5.6);
	}
	*#play(): Act {
		const { ball } = this.#beach;
		this.#speak('ball');
		for (let i = 0; i < 2; i++) {
			if (!this.#beach.handy(ball.x, ball.z)) return;
			yield* this.#go({ x: ball.x, z: ball.z }, true, BALL + 0.12);
			if (!this.#beach.rolling && gap(this.#at, ball) < BALL + 0.4) this.#beach.kick(this.#at.x, this.#at.z, between(2.4, 3.4));
			for (let t = 0; t < 2.6 && (t < 0.4 || this.#beach.rolling); ) {
				this.#face(ball.x, ball.z);
				t += yield;
			}
		}
		this.#greet();
		yield* this.#show('joy', 3.7, 5.6);
	}
	*#look(): Act {
		this.#greet();
		this.#speak('look', 0.4);
		const from = pick([0, 4, 8]);
		yield* this.#show('idle', from, from + 3.5);
	}
	*#cheer(): Act {
		const spots = this.#beach.ground.cheer.filter((it) => this.#reach(it.x, it.z));
		if (!spots.length) return;
		yield* this.#go(pick(spots), true);
		// Nhìn chếch vào bàn mà vẫn thấy mặt
		this.#aim = Math.atan2(-this.#at.x, 5 - this.#at.z) * 0.8;
		this.#speak('cheer');
		if (Math.random() < 0.5) yield* this.#show('wave', 0, 4);
		else yield* this.#show('joy', 3.7, 7.6);
	}
	*#party(): Act {
		this.#greet();
		this.#speak('won');
		this.#beach.puff([this.#at.x, 1.1, this.#at.z], 'heart', this.#now);
		yield* this.#show('joy', 1.8, 8.2);
	}
	*#comfort(): Act {
		this.#greet();
		this.#start('idle', 0);
		yield* this.#wait(0.7);
		this.#speak('lost');
		yield* this.#show('wave', 0, 4);
	}
	*#giggle(): Act {
		this.#greet();
		this.#speak('poke');
		this.#beach.puff([this.#at.x, 1.15, this.#at.z], 'heart', this.#now);
		this.#start('joy', 0, 1, 0.18);
		this.#actions.get('joy')!.time = 0;
		yield* this.#wait(3.3);
	}

	/* ---------------------------------------------------------------- vẽ */

	draw({ layout, scale, x: left, y: top }: ArenaView): void {
		const { x, z } = this.#at;
		const low = FLOOR_Y + Math.max(-0.26, this.#beach.depth(x, z));
		// Chạy thì nhún theo từng bước
		const hop = this.#lean * 0.32 * Math.abs(Math.sin((this.#stride / 0.42) * Math.PI));
		this.#body.position.set(x, low + hop, z);
		this.#body.rotation.y = this.#turn;
		this.#tilt.rotation.x = this.#lean;
		this.#ground.position.set(x + 0.8, FLOOR_Y + 0.012, z + 0.7);
		this.#sun.position.set(x - 5 * 0.7, FLOOR_Y + 9 * 0.7, z - 4.4 * 0.7);
		this.#sun.target.position.set(x, FLOOR_Y + 0.4, z);
		this.#ball.position.set(this.#beach.ball.x, FLOOR_Y + this.#beach.ball.y, this.#beach.ball.z);

		// Khung vẽ đi theo em ấy, canh trọn điểm ảnh cho khỏi rung
		const half = HALF[layout];
		const side = Math.round(half * 2 * scale);
		const ratio = Math.max(1.5, Math.min(2, devicePixelRatio));
		const middle = project(layout, x, FLOOR_Y + 0.6 * SCALE, z);
		const snap = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
		const [px, py] = [snap(left + middle.x * scale - side / 2), snap(top - middle.y * scale - side / 2)];
		const [cx, cy, h] = [(px + side / 2 - left) / scale, (top - py - side / 2) / scale, side / 2 / scale];
		const pixels = Math.round(side * ratio);
		if (this.#canvas.width !== pixels) {
			this.#renderer.setSize(pixels, pixels, false);
			this.#canvas.style.width = this.#canvas.style.height = `${side}px`;
		}
		this.#canvas.style.transform = `translate(${px}px, ${py}px)`;
		this.#camera.projectionMatrix.set(1 / h, 0, cx / h, 0, 0, 1 / h, cy / h, 0, 0, 0, -(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR), 0, 0, -1, 0);
		this.#camera.projectionMatrixInverse.copy(this.#camera.projectionMatrix).invert();
		(this.#veil.uniforms.frame.value as ThreeNS.Vector4).set(cx, cy, h, h);
		this.#resolution.set(pixels, pixels);
		this.#outline.value = 0.85 * ratio;
		this.#renderer.render(this.#scene, this.#camera);

		const crown = project(layout, x, low + (this.#clip === 'dig' || this.#clip === 'picnic' ? 1.05 : 1.45) * SCALE, z);
		[this.head.x, this.head.y] = [left + crown.x * scale, top - crown.y * scale];
	}

	dispose(): void {
		this.#mixer.stopAllAction();
		this.#scene.traverse((node) => {
			const mesh = node as ThreeNS.Mesh;
			if (!mesh.isMesh) return;
			mesh.geometry.dispose();
			for (const material of [mesh.material].flat()) {
				if ('map' in material) (material.map as ThreeNS.Texture | null)?.dispose();
				material.dispose();
			}
		});
		(this.#veil.uniforms.front.value as ThreeNS.Texture).dispose();
		this.#renderer.dispose();
		this.#renderer.forceContextLoss();
	}
}
