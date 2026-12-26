<!--
  Trình xem Mô hình 3D Chibi Blue Archive xoay 360° & thử Animation cho Trang Chi tiết:
  - Nạp động Three.js + OrbitControls + GLB chỉ khi người dùng bấm sang tab "Mô hình 3D".
  - Cho phép xoay 360°, phóng to/thu nhỏ, bật/tắt vũ khí & đạo cụ, tạm dừng và chọn thử mọi
    animation thật trong tệp .glb (Cafe_Idle, Cafe_Walk, Cafe_Reaction, Formation_Pickup, Exs_Cutin...).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type * as ThreeNS from 'three';
	import { AlertCircle, Loader2, Pause, Play, RotateCcw, Swords } from 'lucide-svelte';
	import { loadBlueArchiveChibi, type LoadedChibiPuppet } from '#lib/client/three-chibi';
	import { formatModelSizeMb, nameAnimations } from '#lib/core/models-3d';
	import type { StudentModel3D } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';

	interface Props {
		studentName: string;
		model: StudentModel3D;
	}

	let { studentName, model }: Props = $props();

	let containerEl = $state<HTMLDivElement | null>(null);
	let loading = $state(true);
	let failed = $state(false);
	let animationNames = $state<string[]>([]);
	const clipLabels = $derived([...nameAnimations(animationNames)]);
	let activeAnimation = $state<string>('');
	let showProps = $state(true);
	let paused = $state(false);
	let hasProps = $state(false);

	let playAnimationFn: ((name: string) => void) | null = null;
	let togglePropsFn: ((visible: boolean) => void) | null = null;
	let resetCameraFn: (() => void) | null = null;

	const PRIORITY_CLIPS = [
		'Cafe_Idle',
		'Cafe_Walk',
		'Cafe_Reaction',
		'Formation_Idle',
		'Formation_Pickup',
		'Exs_Cutin',
		'Tactical_Start',
		'Victory_Start',
		'Victory_End'
	];

	function sortClips(names: string[]): string[] {
		return [...names].sort((a, b) => {
			const ia = PRIORITY_CLIPS.indexOf(a);
			const ib = PRIORITY_CLIPS.indexOf(b);
			if (ia >= 0 && ib >= 0) return ia - ib;
			if (ia >= 0) return -1;
			if (ib >= 0) return 1;
			return a.localeCompare(b);
		});
	}

	let pausedRef = false;
	$effect(() => {
		pausedRef = paused;
	});

	$effect(() => {
		togglePropsFn?.(showProps);
	});

	onMount(() => {
		if (!containerEl) return;

		let disposed = false;
		let rafId = 0;
		let renderer: ThreeNS.WebGLRenderer | null = null;
		let controls: { update: () => void; dispose: () => void } | null = null;
		let puppet: LoadedChibiPuppet | null = null;
		let resizeObserver: ResizeObserver | null = null;
		let intersectionObserver: IntersectionObserver | null = null;
		let onVisibility: (() => void) | null = null;

		void (async () => {
			try {
				loading = true;
				failed = false;

				const [THREE, { OrbitControls }] = await Promise.all([
					import('three'),
					import('three/addons/controls/OrbitControls.js')
				]);
				if (disposed || !containerEl) return;

				const scene = new THREE.Scene();
				const initW = Math.max(260, containerEl.clientWidth);
				const initH = Math.max(300, containerEl.clientHeight);
				const camera = new THREE.PerspectiveCamera(32, initW / initH, 0.1, 40);
				// Khung dọc hẹp thì lùi máy lại để vòng sao dưới chân không bị cắt hai bên
				const defaultCamPos = new THREE.Vector3(0, 1.35, 3.35).multiplyScalar(
					Math.max(1, 0.95 / (initW / initH))
				);
				const defaultTarget = new THREE.Vector3(0, 0.68, 0);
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
				renderer.domElement.style.width = '100%';
				renderer.domElement.style.height = '100%';
				renderer.domElement.style.display = 'block';
				containerEl.appendChild(renderer.domElement);

				const orbit = new OrbitControls(camera, renderer.domElement);
				orbit.target.copy(defaultTarget);
				orbit.enableDamping = true;
				orbit.dampingFactor = 0.08;
				orbit.enablePan = false;
				orbit.minDistance = 1.65;
				orbit.maxDistance = 6.2;
				orbit.maxPolarAngle = Math.PI * 0.56;
				orbit.update();
				controls = orbit;

				resetCameraFn = () => {
					camera.position.copy(defaultCamPos);
					orbit.target.copy(defaultTarget);
					orbit.update();
				};

				// Đèn mềm chuẩn anime
				scene.add(new THREE.HemisphereLight(0xfff8fc, 0xf7d6e7, 1.45));
				const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
				keyLight.position.set(2.5, 4.5, 3.8);
				scene.add(keyLight);
				const rimLight = new THREE.DirectionalLight(0xffb8db, 0.65);
				rimLight.position.set(-2.5, 2.5, -2.2);
				scene.add(rimLight);

				// Đĩa sáng mờ và vòng sao dưới chân Chibi
				const pedestal = new THREE.Mesh(
					new THREE.CylinderGeometry(0.76, 0.84, 0.07, 40),
					new THREE.MeshBasicMaterial({ color: 0xffb8dc, transparent: true, opacity: 0.16 })
				);
				pedestal.position.y = -0.035;
				scene.add(pedestal);

				const ring = new THREE.Mesh(
					new THREE.TorusGeometry(0.78, 0.009, 12, 72),
					new THREE.MeshBasicMaterial({ color: 0xffe3f1 })
				);
				ring.rotation.x = Math.PI / 2;
				ring.position.y = 0.002;
				scene.add(ring);

				// Tải mô hình Chibi 3D
				const loaded = await loadBlueArchiveChibi(model, {
					targetHeight: 1.38,
					hideProps: false
				});
				if (disposed) {
					loaded.dispose();
					return;
				}
				puppet = loaded;
				scene.add(loaded.root);

				hasProps = loaded.propMeshes.length > 0;
				togglePropsFn = (visible: boolean) => {
					loaded.setPropsVisible(visible);
				};

				const uniqueNames = sortClips(
					[...new Set(loaded.clips.map((c) => c.name).filter(Boolean))]
				);
				animationNames = uniqueNames;

				const initialClip =
					['Cafe_Idle', 'Normal_Idle', 'Formation_Idle', uniqueNames[0]].find(
						(n) => n && uniqueNames.includes(n)
					) ?? '';

				playAnimationFn = (clipName: string) => {
					activeAnimation = clipName;
					const isOneShot = /Reaction|Cutin|Start/i.test(clipName);
					loaded.playClip([clipName], { loop: !isOneShot, fade: 0.22 });
				};

				if (initialClip) {
					playAnimationFn(initialClip);
				}

				loading = false;

				resizeObserver = new ResizeObserver(() => {
					if (!containerEl || !renderer) return;
					const w = Math.max(240, containerEl.clientWidth);
					const h = Math.max(260, containerEl.clientHeight);
					camera.aspect = w / h;
					camera.updateProjectionMatrix();
					renderer.setSize(w, h);
				});
				resizeObserver.observe(containerEl);

				let visible = true;
				let tabActive = !document.hidden;
				let lastTime = 0;

				const tick = (ts: number) => {
					rafId = 0;
					if (disposed || !visible || !tabActive || !renderer) return;
					const dt = lastTime > 0 ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
					lastTime = ts;

					if (!pausedRef && puppet) {
						puppet.mixer.update(dt);
					}
					orbit.update();
					renderer.render(scene, camera);
					rafId = window.requestAnimationFrame(tick);
				};

				const startLoop = () => {
					if (!rafId && visible && tabActive && !disposed) {
						lastTime = 0;
						rafId = window.requestAnimationFrame(tick);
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

				onVisibility = () => {
					tabActive = !document.hidden;
					if (tabActive) startLoop();
					else stopLoop();
				};
				document.addEventListener('visibilitychange', onVisibility);

				startLoop();
			} catch (err) {
				if (!disposed) {
					loading = false;
					console.error(err);
					failed = true;
				}
			}
		})();

		return () => {
			disposed = true;
			if (rafId) window.cancelAnimationFrame(rafId);
			if (onVisibility) document.removeEventListener('visibilitychange', onVisibility);
			resizeObserver?.disconnect();
			intersectionObserver?.disconnect();
			puppet?.dispose();
			controls?.dispose();
			renderer?.dispose();
			if (renderer?.domElement && renderer.domElement.parentNode) {
				renderer.domElement.parentNode.removeChild(renderer.domElement);
			}
		};
	});
</script>

<div class="relative flex h-full w-full flex-col">
	<!-- Khu vực Canvas 3D xoay 360° -->
	<div class="relative flex-1 overflow-hidden">
		<div
			bind:this={containerEl}
			aria-label={t(`Mô hình 3D xoay 360 độ của ${studentName}`, `${studentName}の3Dモデル（ドラッグで回転）`)}
			class="h-full w-full cursor-grab active:cursor-grabbing"
		></div>

		{#if loading}
			<div
				class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 p-4 text-center"
			>
				<Loader2 class="h-7 w-7 animate-spin text-primary" />
				<p class="text-sm font-extrabold text-foreground">
					{t(`Đang tải mô hình 3D của ${studentName}...`, `${studentName}の3Dモデルを読み込み中…`)}
				</p>
				{#if model.size > 0}
					<p class="text-sm font-medium text-muted-foreground">
						{t(
							`Dung lượng ${formatModelSizeMb(model.size)}, lần sau mở sẽ nhanh hơn`,
							`ファイルサイズ ${formatModelSizeMb(model.size)}（次回からはすぐに表示されます）`
						)}
					</p>
				{/if}
			</div>
		{:else if failed}
			<div
				class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 p-6 text-center"
			>
				<AlertCircle class="h-7 w-7 text-primary" />
				<p class="text-sm font-bold text-foreground">{t('Không tải được mô hình 3D', '3Dモデルを読み込めませんでした')}</p>
				<p class="max-w-xs text-sm text-muted-foreground">{t('Bạn thử mở lại sau ít phút nhé.', 'しばらくしてからもう一度お試しください。')}</p>
			</div>
		{/if}

		<!-- Thanh điều khiển góc trên phải -->
		{#if !loading && !failed}
			<div class="absolute top-3 right-3 z-20 flex items-center gap-1.5">
				{#if hasProps}
					<button
						type="button"
						onclick={() => (showProps = !showProps)}
						title={showProps ? t('Ẩn vũ khí và đạo cụ', '武器・小物を隠す') : t('Hiện vũ khí và đạo cụ', '武器・小物を表示')}
						class="lg-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold shadow-xs transition-colors {showProps
							? 'border-primary/35 bg-primary-soft text-primary'
							: 'border-border bg-card/85 text-muted-foreground'}"
					>
						<Swords class="h-3.5 w-3.5" />
						<span>{t('Vũ khí', '武器')}</span>
					</button>
				{/if}

				<button
					type="button"
					onclick={() => (paused = !paused)}
					aria-label={paused ? t('Tiếp tục chuyển động', '再生') : t('Tạm dừng chuyển động', '一時停止')}
					class="lg-press flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground shadow-xs hover:border-primary/45 hover:text-primary"
				>
					{#if paused}
						<Play class="h-3.5 w-3.5 text-primary" />
					{:else}
						<Pause class="h-3.5 w-3.5 text-primary" />
					{/if}
				</button>

				<button
					type="button"
					onclick={() => resetCameraFn?.()}
					aria-label={t('Đặt lại góc nhìn', '視点をリセット')}
					title={t('Đặt lại góc nhìn', '視点をリセット')}
					class="lg-press flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground shadow-xs hover:border-primary/45 hover:text-primary"
				>
					<RotateCcw class="h-3.5 w-3.5 text-primary" />
				</button>
			</div>
		{/if}
	</div>

	<!-- Thanh chọn Animation thật trong .glb -->
	{#if animationNames.length > 0 && !loading && !failed}
		<div class="no-scrollbar relative z-20 flex items-center gap-1.5 overflow-x-auto px-3 py-2">
			{#each clipLabels as [clip, label] (clip)}
				{@const active = activeAnimation === clip}
				<button
					type="button"
					onclick={() => playAnimationFn?.(clip)}
					class="lg-press min-h-10 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold transition-colors {active
						? 'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-xs'
						: 'border border-border bg-card/80 text-muted-foreground hover:border-primary/40 hover:text-foreground'}"
				>
					{tx(label)}
				</button>
			{/each}
		</div>
	{/if}
</div>
