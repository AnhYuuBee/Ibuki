<!--
  TIỆM CAFE 3D CHIBI BLUE ARCHIVE (Three.js nạp động hoàn toàn ở trình duyệt):
  - Dựng không gian tiệm Cafe 3D Sakura Trắng–Hồng (tự đổi ánh đèn ấm buổi tối theo Dark Mode)
    gồm sàn caro pha lê, 2 mặt tường cửa sổ, quầy pha chế, bàn cà phê, ghế, thảm hồng và chậu cây 3D.
  - Tải tuần tự 5 mô hình Chibi 3D (.glb) thật của Blue Archive chạy animation Cafe_Walk, Cafe_Idle,
    Cafe_Reaction (vỗ đầu thả tim qua THREE.Raycaster).
  - Tuân thủ Phần 12.5: DPR <= 2, tự ngủ khi khuất màn hình / chuyển tab, dọn sạch GPU khi gỡ.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type * as ThreeNS from 'three';
	import { Heart, Loader2, RotateCcw } from 'lucide-svelte';
	import { loadBlueArchiveChibi, type LoadedChibiPuppet } from '#lib/client/three-chibi';
	import type { StudentSummary } from '#lib/core/types';
	import { themeStore } from '#lib/stores/theme.svelte';
	import type { Text } from '#lib/core/lang';
	import { t, tx } from '#lib/i18n';

	interface Props {
		visitors: readonly StudentSummary[];
		paused: boolean;
		selectedId: number | null;
		pattedIds: readonly number[];
		headpatSignal: { readonly studentId: number; readonly seq: number } | null;
		onInteractStudent: (studentId: number) => void;
	}

	let { visitors, paused, selectedId, pattedIds, headpatSignal, onInteractStudent }: Props =
		$props();

	interface ChibiEntity {
		readonly student: StudentSummary;
		readonly puppet: LoadedChibiPuppet;
		readonly shadow: ThreeNS.Mesh;
		x: number;
		z: number;
		targetX: number;
		targetZ: number;
		rotY: number;
		mood: 'walking' | 'idle' | 'happy';
		timer: number;
		happyTimer: number;
		speed: number;
		bubble: Text | null;
		bubbleTimer: number;
	}

	interface ProjectedLabel {
		readonly id: number;
		readonly name: string;
		readonly screenX: number;
		readonly screenY: number;
		readonly bubble: Text | null;
		readonly mood: 'walking' | 'idle' | 'happy';
	}

	const CAFE_QUOTES: readonly Text[] = [
		{ vi: 'Sensei đến rồi kìa!', ja: 'あっ、先生が来た！' },
		{ vi: 'Bánh dâu hôm nay ngon quá~', ja: '今日のいちごケーキ、おいしい～' },
		{ vi: 'Trà sữa thơm thật đó!', ja: 'ミルクティー、いい香り！' },
		{ vi: 'Hôm nay quán ấm cúng ghê~', ja: '今日のカフェ、居心地いいなぁ～' },
		{ vi: 'Nghỉ một chút thôi nào...', ja: 'ちょっとひと休み……' },
		{ vi: 'Sensei uống cùng nhé?', ja: '先生も一緒に飲みませんか？' }
	];

	const HEADPAT_QUOTES: readonly Text[] = [
		{ vi: 'Hehe, cảm ơn Sensei nha!', ja: 'えへへ、先生ありがとう！' },
		{ vi: 'Sensei vỗ đầu thích quá~', ja: '先生のなでなで、好き～' },
		{ vi: 'Hả?! Bất ngờ quá đi!', ja: 'えっ！？びっくりした！' },
		{ vi: 'Hôm nay vui hẳn lên rồi~', ja: '今日はいい気分になれそう～' }
	];

	// Chướng ngại bàn ghế trên sàn 3D (x ∈ [-4.4, 4.4], z ∈ [-2.7, 3.1])
	const OBSTACLES = [
		{ x: -2.25, z: 0.45, r: 1.05 }, // Cụm bàn ghế trái
		{ x: 2.35, z: 0.55, r: 1.05 }, // Cụm bàn ghế phải
		{ x: 0, z: -2.05, r: 1.45 } // Quầy bánh trung tâm
	];

	const SPAWN_SLOTS = [
		{ x: -3.2, z: 2.0 },
		{ x: -1.1, z: -0.65 },
		{ x: 0.25, z: 1.85 },
		{ x: 1.45, z: -0.7 },
		{ x: 3.15, z: 2.05 }
	];

	let containerEl = $state<HTMLDivElement | null>(null);
	let loadedCount = $state(0);
	let totalToLoad = $state(0);
	let labels = $state<ProjectedLabel[]>([]);
	let loadErrorCount = $state(0);

	// Tham chiếu nội bộ cho cảnh 3D (không cần reactive)
	let resetCameraFn: (() => void) | null = null;
	let triggerHeadpatFn: ((studentId: number) => void) | null = null;
	let applyThemeFn: ((dark: boolean) => void) | null = null;
	let reloadVisitorsFn: ((list: readonly StudentSummary[]) => void) | null = null;

	let pausedRef = false;
	$effect(() => {
		pausedRef = paused;
	});

	$effect(() => {
		const isDark = themeStore.mode === 'dark';
		applyThemeFn?.(isDark);
	});

	// Đổi ngôn ngữ cũng tạo danh sách mới nhưng vẫn là những khách cũ, không cần tải lại mô hình
	const guestIds = $derived(visitors.map((v) => v.id).join());
	$effect(() => {
		void guestIds;
		untrack(() => reloadVisitorsFn?.(visitors));
	});

	let lastProcessedSeq = 0;
	$effect(() => {
		if (headpatSignal && headpatSignal.seq !== lastProcessedSeq) {
			lastProcessedSeq = headpatSignal.seq;
			triggerHeadpatFn?.(headpatSignal.studentId);
		}
	});

	function isBlocked3D(x: number, z: number): boolean {
		return OBSTACLES.some((o) => Math.hypot(x - o.x, z - o.z) < o.r);
	}

	function pickPoint3D(entities: readonly ChibiEntity[], selfId: number): { x: number; z: number } {
		for (let i = 0; i < 24; i++) {
			const x = -3.8 + Math.random() * 7.6;
			const z = -1.2 + Math.random() * 4.0;
			if (isBlocked3D(x, z)) continue;
			const crowded = entities.some(
				(e) => e.student.id !== selfId && Math.hypot(e.x - x, e.z - z) < 1.25
			);
			if (!crowded) return { x, z };
		}
		return { x: -2.6 + Math.random() * 5.2, z: 1.5 + Math.random() * 1.2 };
	}

	function shortestAngleDiff(from: number, to: number): number {
		let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
		if (diff < -Math.PI) diff += Math.PI * 2;
		return diff;
	}

	onMount(() => {
		if (!containerEl) return;

		let disposed = false;
		let rafId = 0;
		let renderer: ThreeNS.WebGLRenderer | null = null;
		let controls: { update: () => void; dispose: () => void; target: ThreeNS.Vector3 } | null = null;
		let resizeObserver: ResizeObserver | null = null;
		let intersectionObserver: IntersectionObserver | null = null;
		let removeListeners: (() => void) | null = null;

		const entities: ChibiEntity[] = [];
		let loadSession = 0;

		void (async () => {
			const [THREE, { OrbitControls }] = await Promise.all([
				import('three'),
				import('three/addons/controls/OrbitControls.js')
			]);
			if (disposed || !containerEl) return;

			const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const scene = new THREE.Scene();

			const initW = Math.max(320, containerEl.clientWidth);
			const initH = Math.max(320, containerEl.clientHeight);
			const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 60);
			const defaultCamPos = new THREE.Vector3(0, 6.2, 9.8);
			const defaultTarget = new THREE.Vector3(0, 0.72, 0.25);
			camera.position.copy(defaultCamPos);

			renderer = new THREE.WebGLRenderer({
				antialias: true,
				alpha: true,
				powerPreference: 'high-performance'
			});
			renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
			renderer.setSize(initW, initH);
			renderer.outputColorSpace = THREE.SRGBColorSpace;
			renderer.toneMapping = THREE.NoToneMapping;
			renderer.shadowMap.enabled = true;
			renderer.shadowMap.type = THREE.PCFSoftShadowMap;
			renderer.domElement.style.width = '100%';
			renderer.domElement.style.height = '100%';
			renderer.domElement.style.display = 'block';
			containerEl.appendChild(renderer.domElement);

			const orbit = new OrbitControls(camera, renderer.domElement);
			orbit.target.copy(defaultTarget);
			orbit.enableDamping = true;
			orbit.dampingFactor = 0.08;
			orbit.enablePan = false;
			orbit.minDistance = 5.4;
			orbit.maxDistance = 14.5;
			orbit.minPolarAngle = 0.48;
			orbit.maxPolarAngle = 1.24;
			orbit.minAzimuthAngle = -0.82;
			orbit.maxAzimuthAngle = 0.82;
			orbit.update();
			controls = orbit;

			resetCameraFn = () => {
				camera.position.copy(defaultCamPos);
				orbit.target.copy(defaultTarget);
				orbit.update();
			};

			// --- HỆ THỐNG ĐÈN ANIME SÁNG TRONG ---
			const hemiLight = new THREE.HemisphereLight(0xfff7fb, 0xf8d7e8, 1.35);
			scene.add(hemiLight);

			const sunLight = new THREE.DirectionalLight(0xfffaf6, 1.45);
			sunLight.position.set(5.5, 9.5, 6.5);
			sunLight.castShadow = true;
			sunLight.shadow.mapSize.set(1024, 1024);
			sunLight.shadow.camera.near = 1;
			sunLight.shadow.camera.far = 26;
			sunLight.shadow.camera.left = -7;
			sunLight.shadow.camera.right = 7;
			sunLight.shadow.camera.top = 7;
			sunLight.shadow.camera.bottom = -7;
			sunLight.shadow.bias = -0.001;
			scene.add(sunLight);

			const fillLight = new THREE.DirectionalLight(0xffd2e8, 0.55);
			fillLight.position.set(-6, 5, 4);
			scene.add(fillLight);

			// --- DỰNG KHÔNG GIAN TIỆM CAFE 3D SAKURA TRẮNG–HỒNG ---
			const roomGroup = new THREE.Group();
			scene.add(roomGroup);

			// Tạo texture sàn gạch caro kem–hồng bằng canvas gọn
			const makeFloorTexture = (dark: boolean) => {
				const c = document.createElement('canvas');
				c.width = 256;
				c.height = 256;
				const ctx = c.getContext('2d');
				if (ctx) {
					ctx.fillStyle = dark ? '#24162c' : '#fff7fb';
					ctx.fillRect(0, 0, 256, 256);
					ctx.fillStyle = dark ? '#2e1c38' : '#fce7f2';
					ctx.fillRect(0, 0, 128, 128);
					ctx.fillRect(128, 128, 128, 128);
					ctx.strokeStyle = dark ? 'rgba(244,114,182,0.12)' : 'rgba(217,47,118,0.08)';
					ctx.lineWidth = 2;
					ctx.strokeRect(0, 0, 128, 128);
					ctx.strokeRect(128, 128, 128, 128);
				}
				const t = new THREE.CanvasTexture(c);
				t.colorSpace = THREE.SRGBColorSpace;
				t.wrapS = THREE.RepeatWrapping;
				t.wrapT = THREE.RepeatWrapping;
				t.repeat.set(6, 4.5);
				return t;
			};

			const floorMat = new THREE.MeshStandardMaterial({
				map: makeFloorTexture(themeStore.mode === 'dark'),
				roughness: 0.78,
				metalness: 0.04
			});
			const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.28, 7.6), floorMat);
			floorMesh.position.set(0, -0.14, 0.25);
			floorMesh.receiveShadow = true;
			roomGroup.add(floorMesh);

			// Viền chân sàn hồng phấn
			const floorRimMat = new THREE.MeshStandardMaterial({ color: 0xf4a8cc, roughness: 0.6 });
			const floorRim = new THREE.Mesh(new THREE.BoxGeometry(10.76, 0.14, 7.76), floorRimMat);
			floorRim.position.set(0, -0.22, 0.25);
			roomGroup.add(floorRim);

			// Tường sau & 2 tường bên thấp kiểu diorama
			const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff2f8, roughness: 0.85 });
			const trimMat = new THREE.MeshStandardMaterial({ color: 0xf7b9d6, roughness: 0.65 });
			const woodMat = new THREE.MeshStandardMaterial({ color: 0xf8dce8, roughness: 0.55 });
			const berryMat = new THREE.MeshStandardMaterial({ color: 0xec5695, roughness: 0.5 });
			const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffafd, roughness: 0.45 });
			const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });

			const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.1, 0.22), wallMat);
			backWall.position.set(0, 1.55, -3.45);
			backWall.receiveShadow = true;
			roomGroup.add(backWall);

			const wainscoting = new THREE.Mesh(new THREE.BoxGeometry(10.55, 0.9, 0.26), trimMat);
			wainscoting.position.set(0, 0.45, -3.43);
			roomGroup.add(wainscoting);

			// Hai ô cửa sổ ánh sáng ban mai
			for (const wx of [-3.35, 3.35]) {
				const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 0.14), creamMat);
				frame.position.set(wx, 1.82, -3.32);
				roomGroup.add(frame);

				const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.32), windowGlowMat);
				pane.position.set(wx, 1.82, -3.24);
				roomGroup.add(pane);

				const barH = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.06), creamMat);
				barH.position.set(wx, 1.82, -3.22);
				roomGroup.add(barH);

				const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.36, 0.06), creamMat);
				barV.position.set(wx, 1.82, -3.22);
				roomGroup.add(barV);
			}

			// Quầy pha chế bánh ngọt trung tâm phía sau
			const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.82, 0.92), woodMat);
			counterBase.position.set(0, 0.41, -2.35);
			counterBase.castShadow = true;
			counterBase.receiveShadow = true;
			roomGroup.add(counterBase);

			const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 1.04), creamMat);
			counterTop.position.set(0, 0.86, -2.35);
			counterTop.castShadow = true;
			roomGroup.add(counterTop);

			const counterStripe = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.16, 0.95), berryMat);
			counterStripe.position.set(0, 0.14, -2.35);
			roomGroup.add(counterStripe);

			// Tủ kính trưng bày bánh trên quầy
			const showcaseGlass = new THREE.Mesh(
				new THREE.BoxGeometry(1.15, 0.56, 0.62),
				new THREE.MeshPhysicalMaterial({
					color: 0xffffff,
					transparent: true,
					opacity: 0.42,
					roughness: 0.1
				})
			);
			showcaseGlass.position.set(0, 1.19, -2.35);
			roomGroup.add(showcaseGlass);

			// Bánh dâu nhỏ trong tủ kính
			for (const cx of [-0.28, 0, 0.28]) {
				const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 14), berryMat);
				cake.position.set(cx, 0.98, -2.35);
				roomGroup.add(cake);
			}

			// Hai tấm thảm tròn pastel dưới 2 cụm bàn ghế
			const rugMat = new THREE.MeshStandardMaterial({ color: 0xffd5e8, roughness: 0.95 });
			for (const rx of [-2.25, 2.35]) {
				const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.025, 32), rugMat);
				rug.position.set(rx, 0.012, 0.5);
				rug.receiveShadow = true;
				roomGroup.add(rug);
			}

			// Hai cụm bàn cà phê + ghế hồng kem đối xứng
			const addTableSet = (tx: number, tz: number) => {
				const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.52, 12), trimMat);
				leg.position.set(tx, 0.26, tz);
				leg.castShadow = true;
				roomGroup.add(leg);

				const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 24), creamMat);
				top.position.set(tx, 0.55, tz);
				top.castShadow = true;
				top.receiveShadow = true;
				roomGroup.add(top);

				// Tách trà dâu trên bàn
				const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.11, 12), berryMat);
				cup.position.set(tx + 0.16, 0.64, tz - 0.08);
				roomGroup.add(cup);

				// Hai chiếc ghế đệm hồng
				for (const dx of [-0.88, 0.88]) {
					const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.1, 16), berryMat);
					seat.position.set(tx + dx, 0.34, tz);
					seat.castShadow = true;
					roomGroup.add(seat);

					const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.3, 10), creamMat);
					chairLeg.position.set(tx + dx, 0.15, tz);
					roomGroup.add(chairLeg);
				}
			};
			addTableSet(-2.25, 0.45);
			addTableSet(2.35, 0.55);

			// Chậu cây góc phòng
			const leafMat = new THREE.MeshStandardMaterial({ color: 0x67c587, roughness: 0.7 });
			for (const px of [-4.45, 4.45]) {
				const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.46, 14), creamMat);
				pot.position.set(px, 0.23, -2.65);
				pot.castShadow = true;
				roomGroup.add(pot);

				const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), leafMat);
				crown.position.set(px, 0.78, -2.65);
				crown.castShadow = true;
				roomGroup.add(crown);
			}

			// Đồng bộ màu phòng theo Light / Dark Mode
			applyThemeFn = (dark: boolean) => {
				const prevMap = floorMat.map;
				floorMat.map = makeFloorTexture(dark);
				floorMat.needsUpdate = true;
				prevMap?.dispose();

				wallMat.color.setHex(dark ? 0x24142c : 0xfff2f8);
				trimMat.color.setHex(dark ? 0x45244f : 0xf7b9d6);
				woodMat.color.setHex(dark ? 0x3b2045 : 0xf8dce8);
				creamMat.color.setHex(dark ? 0x4d2a59 : 0xfffafd);
				rugMat.color.setHex(dark ? 0x3c1e45 : 0xffd5e8);
				windowGlowMat.color.setHex(dark ? 0x3e2256 : 0xfff5dc);
				hemiLight.intensity = dark ? 1.15 : 1.38;
				sunLight.intensity = dark ? 1.25 : 1.48;
			};
			applyThemeFn(themeStore.mode === 'dark');

			// --- QUẢN LÝ TẢI 5 MÔ HÌNH CHIBI 3D ---
			const chibiGroup = new THREE.Group();
			scene.add(chibiGroup);

			const shadowGeo = new THREE.CircleGeometry(0.38, 24);
			const shadowMat = new THREE.MeshBasicMaterial({
				color: 0x5c183c,
				transparent: true,
				opacity: 0.24,
				depthWrite: false
			});

			const clearEntities = () => {
				for (const e of entities) {
					chibiGroup.remove(e.puppet.root);
					chibiGroup.remove(e.shadow);
					e.puppet.dispose();
				}
				entities.length = 0;
				labels = [];
			};

			const loadVisitors = async (list: readonly StudentSummary[]) => {
				const mySession = ++loadSession;
				clearEntities();
				const withModels = list.filter((s) => s.model3d !== null);
				totalToLoad = withModels.length;
				loadedCount = 0;
				loadErrorCount = 0;

				// Tải song song có kiểm soát (từng học sinh xuất hiện ngay khi tải xong)
				await Promise.all(
					withModels.map(async (student, idx) => {
						if (!student.model3d) return;
						try {
							const puppet = await loadBlueArchiveChibi(student.model3d, {
								targetHeight: 1.24,
								hideProps: true
							});
							if (disposed || mySession !== loadSession) {
								puppet.dispose();
								return;
							}

							const slot = SPAWN_SLOTS[idx % SPAWN_SLOTS.length];
							puppet.root.position.set(slot.x, 0, slot.z);
							puppet.root.userData.studentId = student.id;
							puppet.root.traverse((obj) => {
								obj.userData.studentId = student.id;
							});

							const shadow = new THREE.Mesh(shadowGeo, shadowMat);
							shadow.rotation.x = -Math.PI / 2;
							shadow.position.set(slot.x, 0.025, slot.z);

							puppet.playClip(['Cafe_Idle', 'Normal_Idle', 'Formation_Idle'], { loop: true });
							chibiGroup.add(puppet.root);
							chibiGroup.add(shadow);

							entities.push({
								student,
								puppet,
								shadow,
								x: slot.x,
								z: slot.z,
								targetX: slot.x,
								targetZ: slot.z,
								rotY: (idx % 2 === 0 ? 0.3 : -0.3),
								mood: 'idle',
								timer: 0.8 + idx * 0.7,
								happyTimer: 0,
								speed: 0.85 + (idx % 3) * 0.12,
								bubble: idx === 0 ? { vi: 'Chào mừng Sensei tới Cafe~', ja: '先生、カフェへようこそ～' } : null,
								bubbleTimer: idx === 0 ? 4.2 : 0
							});
							loadedCount += 1;
						} catch {
							loadErrorCount += 1;
						}
					})
				);
			};

			reloadVisitorsFn = (list) => {
				void loadVisitors(list);
			};
			void loadVisitors(visitors);

			// Hàm kích hoạt animation Cafe_Reaction khi Headpat
			triggerHeadpatFn = (studentId: number) => {
				const entity = entities.find((e) => e.student.id === studentId);
				if (!entity) return;
				entity.mood = 'happy';
				entity.happyTimer = 2.4;
				entity.timer = 2.6;
				entity.bubble = HEADPAT_QUOTES[Math.floor(Math.random() * HEADPAT_QUOTES.length)];
				entity.bubbleTimer = 3.6;
				// Quay mặt hướng nhẹ về camera khi được vỗ đầu
				entity.rotY = Math.atan2(camera.position.x - entity.x, camera.position.z - entity.z);
				entity.puppet.playClip(['Cafe_Reaction', 'Victory_Start', 'Cafe_Idle'], {
					loop: false,
					fade: 0.16
				});
			};

			// --- BẮT CLICK TRỰC TIẾP VÀO CHIBI 3D BẰNG RAYCASTER ---
			const raycaster = new THREE.Raycaster();
			const pointerNdc = new THREE.Vector2();
			let downX = 0;
			let downY = 0;

			const onPointerDown = (e: PointerEvent) => {
				downX = e.clientX;
				downY = e.clientY;
			};

			const onPointerUp = (e: PointerEvent) => {
				if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7 || !renderer) return;
				const rect = renderer.domElement.getBoundingClientRect();
				pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
				pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
				raycaster.setFromCamera(pointerNdc, camera);
				const hits = raycaster.intersectObjects(chibiGroup.children, true);
				for (const hit of hits) {
					const sid = hit.object.userData.studentId as number | undefined;
					if (typeof sid === 'number') {
						onInteractStudent(sid);
						break;
					}
				}
			};

			renderer.domElement.addEventListener('pointerdown', onPointerDown);
			renderer.domElement.addEventListener('pointerup', onPointerUp);

			// ResizeObserver
			resizeObserver = new ResizeObserver(() => {
				if (!containerEl || !renderer) return;
				const w = Math.max(280, containerEl.clientWidth);
				const h = Math.max(280, containerEl.clientHeight);
				camera.aspect = w / h;
				camera.updateProjectionMatrix();
				renderer.setSize(w, h);
			});
			resizeObserver.observe(containerEl);

			// --- VÒNG LẶP RENDER TỰ NGỦ (IntersectionObserver + visibilitychange) ---
			let visible = true;
			let tabActive = !document.hidden;
			let lastTime = 0;
			let labelTick = 0;
			const projVec = new THREE.Vector3();

			const animate = (ts: number) => {
				rafId = 0;
				if (disposed || !visible || !tabActive || !renderer) return;

				const dt = lastTime > 0 ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
				lastTime = ts;

				for (const e of entities) {
					if (!pausedRef && !reducedMotion) {
						e.puppet.mixer.update(dt);

						if (e.bubbleTimer > 0) {
							e.bubbleTimer -= dt;
							if (e.bubbleTimer <= 0) e.bubble = null;
						}

						if (e.mood === 'happy') {
							e.happyTimer -= dt;
							if (e.happyTimer <= 0) {
								e.mood = 'idle';
								e.timer = 1.6 + Math.random() * 2;
								e.puppet.playClip(['Cafe_Idle', 'Normal_Idle', 'Formation_Idle'], {
									loop: true,
									fade: 0.28
								});
							}
						} else if (e.mood === 'idle') {
							e.timer -= dt;
							if (e.timer <= 0) {
								const next = pickPoint3D(entities, e.student.id);
								e.targetX = next.x;
								e.targetZ = next.z;
								e.mood = 'walking';
								e.puppet.playClip(['Cafe_Walk', 'Move_Ing', 'Cafe_Idle'], {
									loop: true,
									fade: 0.24
								});
							}
						} else {
							const dx = e.targetX - e.x;
							const dz = e.targetZ - e.z;
							const dist = Math.hypot(dx, dz);
							if (dist < 0.12) {
								e.x = e.targetX;
								e.z = e.targetZ;
								e.mood = 'idle';
								e.timer = 2.6 + Math.random() * 3.8;
								e.puppet.playClip(['Cafe_Idle', 'Normal_Idle', 'Formation_Idle'], {
									loop: true,
									fade: 0.25
								});
								if (!e.bubble && Math.random() < 0.45) {
									e.bubble = CAFE_QUOTES[Math.floor(Math.random() * CAFE_QUOTES.length)];
									e.bubbleTimer = 3.5;
								}
							} else {
								const step = Math.min(dist, e.speed * dt);
								e.x += (dx / dist) * step;
								e.z += (dz / dist) * step;
								const desiredRot = Math.atan2(dx, dz);
								e.rotY += shortestAngleDiff(e.rotY, desiredRot) * Math.min(1, dt * 7);
							}
						}
					}

					e.puppet.root.position.set(e.x, 0, e.z);
					e.puppet.root.rotation.y = e.rotY;
					e.shadow.position.set(e.x, 0.025, e.z);
				}

				orbit.update();
				renderer.render(scene, camera);

				// Cập nhật vị trí nhãn tên & bong bóng thoại (20fps để nhẹ DOM)
				labelTick += dt;
				if (labelTick >= 0.05 && containerEl) {
					labelTick = 0;
					const w = containerEl.clientWidth;
					const h = containerEl.clientHeight;
					labels = entities.map((e) => {
						projVec.set(e.x, e.puppet.height + 0.16, e.z).project(camera);
						return {
							id: e.student.id,
							name: e.student.name,
							screenX: (projVec.x * 0.5 + 0.5) * w,
							screenY: (-projVec.y * 0.5 + 0.5) * h,
							bubble: e.bubble,
							mood: e.mood
						};
					});
				}

				rafId = window.requestAnimationFrame(animate);
			};

			const startLoop = () => {
				if (!rafId && visible && tabActive && !disposed) {
					lastTime = 0;
					rafId = window.requestAnimationFrame(animate);
				}
			};
			const stopLoop = () => {
				if (rafId) {
					window.cancelAnimationFrame(rafId);
					rafId = 0;
				}
			};

			intersectionObserver = new IntersectionObserver(
				(entries) => {
					visible = entries[0]?.isIntersecting ?? true;
					if (visible) startLoop();
					else stopLoop();
				},
				{ threshold: 0.05 }
			);
			intersectionObserver.observe(containerEl);

			const onVisibility = () => {
				tabActive = !document.hidden;
				if (tabActive) startLoop();
				else stopLoop();
			};
			document.addEventListener('visibilitychange', onVisibility);

			removeListeners = () => {
				renderer?.domElement.removeEventListener('pointerdown', onPointerDown);
				renderer?.domElement.removeEventListener('pointerup', onPointerUp);
				document.removeEventListener('visibilitychange', onVisibility);
			};

			startLoop();
		})();

		return () => {
			disposed = true;
			if (rafId) window.cancelAnimationFrame(rafId);
			removeListeners?.();
			resizeObserver?.disconnect();
			intersectionObserver?.disconnect();
			for (const e of entities) {
				e.puppet.dispose();
			}
			entities.length = 0;
			controls?.dispose();
			renderer?.dispose();
			if (renderer?.domElement && renderer.domElement.parentNode) {
				renderer.domElement.parentNode.removeChild(renderer.domElement);
			}
		};
	});
</script>

<div class="relative h-full w-full overflow-hidden rounded-[26px]">
	<!-- Canvas Three.js WebGL -->
	<div bind:this={containerEl} class="h-full w-full cursor-grab active:cursor-grabbing"></div>

	<!-- Lớp phủ nhãn tên & bong bóng thoại chiếu từ tọa độ 3D -->
	<div class="pointer-events-none absolute inset-0 overflow-hidden">
		{#each labels as item (item.id)}
			{@const isSelected = selectedId === item.id}
			{@const isPatted = pattedIds.includes(item.id)}
			<div
				class="absolute top-0 left-0 flex flex-col items-center gap-1"
				style="transform: translate3d({item.screenX.toFixed(1)}px, {item.screenY.toFixed(1)}px, 0) translate(-50%, -100%);"
			>
				{#if item.bubble}
					<div
						class="rounded-full border border-primary/25 bg-card/95 px-3 py-1 text-[11px] font-bold whitespace-nowrap text-foreground shadow-md"
					>
						{tx(item.bubble)}
					</div>
				{/if}

				{#if item.mood === 'happy'}
					<span class="text-primary drop-shadow-xs">
						<Heart class="h-4.5 w-4.5 animate-bounce fill-current" />
					</span>
				{/if}

				<span
					class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap shadow-xs {isSelected
						? 'border-transparent bg-primary text-primary-foreground'
						: 'border-primary/20 bg-card/88 text-foreground'}"
				>
					{#if isPatted}
						<Heart class="h-2.5 w-2.5 fill-current {isSelected ? 'text-white' : 'text-primary'}" />
					{/if}
					<span>{visitors.find((v) => v.id === item.id)?.name}</span>
				</span>
			</div>
		{/each}
	</div>

	<!-- Thanh tiến trình tải 5 mô hình 3D Chibi (tự biến mất khi đón đủ 5 bạn) -->
	{#if totalToLoad > 0 && loadedCount + loadErrorCount < totalToLoad}
		<div
			class="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/90 px-3.5 py-1.5 text-xs font-bold text-foreground shadow-sm"
		>
			<Loader2 class="h-3.5 w-3.5 animate-spin text-primary" />
			<span>{t(`Đang đón học sinh vào quán (${loadedCount}/${totalToLoad})...`, `生徒を迎えています（${loadedCount}/${totalToLoad}）…`)}</span>
		</div>
	{/if}

	<!-- Nút đặt lại góc camera 3D -->
	<button
		type="button"
		onclick={() => resetCameraFn?.()}
		title={t('Đặt lại góc nhìn', '視点をリセット')}
		class="lg-press absolute top-3 right-3 z-20 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 text-[11px] font-bold text-foreground shadow-sm transition-colors hover:border-primary/45 hover:text-primary"
	>
		<RotateCcw class="h-3.5 w-3.5 text-primary" />
		<span>{t('Góc nhìn', '視点')}</span>
	</button>
</div>
