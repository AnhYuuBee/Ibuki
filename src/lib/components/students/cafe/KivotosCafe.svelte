<!--
  TIỆM CAFE KIVOTOS 2.5D — BLUE ARCHIVE × SAKURA LIQUID GLASS
  - Hiển thị 5 học sinh ghé thăm mỗi ngày đi tới đi lui tự nhiên trong không gian tiệm Cafe 2.5D
    với nội thất thật lấy từ SchaleDB (Valentine Sweets + Momo Friends).
  - Hiệu năng chuẩn Phần 12.5:
    + Mọi chuyển động nhân vật dùng GPU transform: translate3d(...) (không animate top/left).
    + Vòng lặp requestAnimationFrame tự ngủ qua IntersectionObserver & visibilitychange.
    + Tôn trọng prefers-reduced-motion.
    + Không lồng .lg-glass trong .lg-glass.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { fly, scale } from 'svelte/transition';
	import {
		ArrowRight,
		Box,
		Coffee,
		Heart,
		Layers,
		Pause,
		Play,
		RotateCcw,
		Sparkles,
		Star,
		Ticket,
		X
	} from 'lucide-svelte';
	import { droplet } from '#lib/actions/droplet';
	import { specular } from '#lib/actions/specular';
	import {
		getFurnitureIconUrl,
		getSchoolIconUrl,
		getStudentIconUrl,
		getStudentPortraitUrl
	} from '#lib/core/assets';
	import { formatCafeDate } from '#lib/core/cafe-rotation';
	import {
		createCafeActors,
		stepCafeSimulation,
		triggerActorHeadpat,
		type CafeActorState
	} from '#lib/core/cafe-simulation';
	import { ROLE_META, SQUAD_META } from '#lib/core/combat-meta';
	import type { StudentSummary } from '#lib/core/types';
	import { SPRING_POP, SPRING_SMOOTH } from '#lib/motion';
	import CombatBadge from '#lib/components/students/CombatBadge.svelte';
	import Cafe3DCanvas from './Cafe3DCanvas.svelte';
	import { lang, t, tx } from '#lib/i18n';

	interface Props {
		visitors: readonly StudentSummary[];
		dateKey: string;
		isCustomRotation: boolean;
		totalStudents: number;
		totalSchools: number;
		onRotateVisitors: () => void;
		onResetDailyVisitors: () => void;
	}

	let {
		visitors,
		dateKey,
		isCustomRotation,
		totalStudents,
		totalSchools,
		onRotateVisitors,
		onResetDailyVisitors
	}: Props = $props();

	interface HeartBurst {
		readonly uid: number;
		readonly studentId: number;
		readonly offsetX: number;
		readonly delay: number;
	}

	let stageEl = $state<HTMLDivElement | null>(null);
	let stageWidth = $state(1100);
	let stageHeight = $state(540);
	let renderMode = $state<'3d' | '2d'>('3d');
	let headpatSignal = $state<{ readonly studentId: number; readonly seq: number } | null>(null);
	let headpatSeq = 0;
	let paused = $state(false);
	let reducedMotion = $state(false);
	let selectedId = $state<number | null>(null);
	let pattedIds = $state<number[]>([]);
	let heartBursts = $state<HeartBurst[]>([]);
	let actors = $state<CafeActorState[]>([]);
	let burstCounter = 0;

	const dateLabel = $derived(formatCafeDate(dateKey, lang()));

	const visitorMap = $derived(new Map(visitors.map((v) => [v.id, v])));
	const selectedStudent = $derived(
		selectedId !== null ? (visitorMap.get(selectedId) ?? null) : null
	);
	const pattedTodayCount = $derived(
		visitors.filter((v) => pattedIds.includes(v.id)).length
	);

	// Đồng bộ danh sách actor mỗi khi danh sách 5 khách thay đổi (dùng untrack để tránh vòng lặp phản ứng)
	$effect(() => {
		const ids = visitors.map((v) => v.id);
		untrack(() => {
			const existingById = new Map(actors.map((a) => [a.id, a]));
			const fresh = createCafeActors(ids);

			actors = fresh.map((item) => {
				const prev = existingById.get(item.id);
				return prev ? prev : item;
			});

			if (selectedId !== null && !ids.includes(selectedId)) {
				selectedId = null;
			}
		});
	});

	// Đọc trạng thái đã thả tim trong ngày từ localStorage
	onMount(() => {
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		try {
			const saved = localStorage.getItem(`kivotos-cafe-pats-${dateKey}`);
			if (saved) {
				const parsed: unknown = JSON.parse(saved);
				if (Array.isArray(parsed)) {
					pattedIds = parsed.filter((n): n is number => typeof n === 'number');
				}
			}
		} catch {
			// Bỏ qua nếu storage không khả dụng
		}

		let ro: ResizeObserver | null = null;
		if (stageEl && 'ResizeObserver' in window) {
			const updateRect = () => {
				if (!stageEl) return;
				const rect = stageEl.getBoundingClientRect();
				if (rect.width > 0 && rect.height > 0) {
					stageWidth = rect.width;
					stageHeight = rect.height;
				}
			};
			updateRect();
			ro = new ResizeObserver(updateRect);
			ro.observe(stageEl);
		}

		// Tự ngủ khi khuất màn hình hoặc chuyển tab (tuân thủ Phần 12.5)
		let isVisible = true;
		let isTabActive = !document.hidden;
		let rafId = 0;
		let lastTs = 0;

		const tick = (ts: number) => {
			rafId = 0;
			if (!isVisible || !isTabActive || reducedMotion) return;

			if (renderMode === '2d' && !paused && actors.length > 0) {
				const dt = lastTs > 0 ? (ts - lastTs) / 1000 : 0.016;
				stepCafeSimulation(actors, dt);
			}
			lastTs = ts;
			rafId = window.requestAnimationFrame(tick);
		};

		const schedule = () => {
			if (!rafId && isVisible && isTabActive && !reducedMotion) {
				lastTs = 0;
				rafId = window.requestAnimationFrame(tick);
			}
		};

		const stop = () => {
			if (rafId) {
				window.cancelAnimationFrame(rafId);
				rafId = 0;
			}
		};

		let io: IntersectionObserver | null = null;
		if (stageEl && 'IntersectionObserver' in window) {
			io = new IntersectionObserver(
				(entries) => {
					isVisible = entries[0]?.isIntersecting ?? true;
					if (isVisible) schedule();
					else stop();
				},
				{ threshold: 0.05 }
			);
			io.observe(stageEl);
		}

		const onVisibility = () => {
			isTabActive = !document.hidden;
			if (isTabActive) schedule();
			else stop();
		};
		document.addEventListener('visibilitychange', onVisibility);

		schedule();

		return () => {
			stop();
			io?.disconnect();
			ro?.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});

	function persistPat(studentId: number) {
		if (!pattedIds.includes(studentId)) {
			pattedIds = [...pattedIds, studentId];
			try {
				localStorage.setItem(`kivotos-cafe-pats-${dateKey}`, JSON.stringify(pattedIds));
			} catch {
				// Bỏ qua
			}
		}
	}

	function spawnHearts(studentId: number) {
		const created: HeartBurst[] = [-18, 0, 18].map((offsetX, idx) => ({
			uid: ++burstCounter,
			studentId,
			offsetX,
			delay: idx * 90
		}));
		heartBursts = [...heartBursts, ...created];
		window.setTimeout(() => {
			const idsToRemove = new Set(created.map((c) => c.uid));
			heartBursts = heartBursts.filter((b) => !idsToRemove.has(b.uid));
		}, 1200);
	}

	function handleInteractStudent(studentId: number) {
		selectedId = studentId;
		headpatSignal = { studentId, seq: ++headpatSeq };
		const actor = actors.find((a) => a.id === studentId);
		if (actor) {
			triggerActorHeadpat(actor);
		}
		persistPat(studentId);
		spawnHearts(studentId);
	}

	function getActorTransform(actor: CafeActorState): string {
		const px = (actor.x / 100) * stageWidth;
		const py = (actor.y / 100) * stageHeight;
		return `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
	}

	function getSpriteMotionStyle(actor: CafeActorState): string {
		let bobY = 0;
		let tilt = 0;
		if (actor.mood === 'walking') {
			bobY = -Math.abs(Math.sin(actor.stridePhase)) * 7.5;
			tilt = Math.sin(actor.stridePhase) * 2.6;
		} else if (actor.mood === 'happy') {
			bobY = -Math.abs(Math.sin(actor.stridePhase)) * 16;
			tilt = Math.sin(actor.stridePhase) * 4;
		} else {
			bobY = Math.sin(actor.stridePhase) * 1.4;
		}
		return `transform: translate3d(0, ${bobY.toFixed(1)}px, 0) scaleX(${actor.facing}) rotate(${tilt.toFixed(2)}deg);`;
	}

	/**
	 * Các cụm nội thất đặt giữa sàn (có z-index theo tọa độ Y để nhân vật đi phía trước/sau tự nhiên).
	 */
	const floorFurniture = [
		{
			id: 'center-table',
			icon: 'my_chocolatecafe_01_p_table_01',
			x: 50,
			y: 46,
			widthClass: 'w-20 sm:w-28'
		},
		{
			id: 'left-sofa',
			icon: 'my_chocolatecafe_01_p_sofa',
			x: 24,
			y: 59,
			widthClass: 'w-24 sm:w-32'
		},
		{
			id: 'left-table',
			icon: 'my_cafe_01_b_table_01',
			x: 31,
			y: 66,
			widthClass: 'w-20 sm:w-26'
		},
		{
			id: 'right-chair',
			icon: 'my_chocolatecafe_01_p_chair',
			x: 66,
			y: 61,
			widthClass: 'w-14 sm:w-18'
		},
		{
			id: 'right-table',
			icon: 'my_cafe_01_b_table_02',
			x: 74,
			y: 66,
			widthClass: 'w-22 sm:w-28'
		},
		{
			id: 'right-sweets',
			icon: 'my_chocolatecafe_01_p_acc_04',
			x: 74,
			y: 67,
			widthClass: 'w-10 sm:w-12 -translate-y-6'
		}
	] as const;
</script>

<section
	id="kivotos-cafe"
	aria-label={t('Tiệm cafe Kivotos với 5 học sinh ghé thăm hôm nay', '今日5人の生徒が来ているキヴォトスのカフェ')}
	class="mx-auto max-w-7xl px-4 pt-5 pb-6 sm:px-6 lg:px-8 lg:pt-7"
>
	<!-- Khung Diorama Liquid Glass bao bọc toàn bộ Tiệm Cafe -->
	<div
		use:specular
		class="lg-glass lg-glass--thick overflow-hidden rounded-[34px] p-3 sm:p-4"
	>
		<!-- HÀNG HUD TRÊN CÙNG (Thông tin ngày, số tim & nút điều khiển Cafe) -->
		<div class="relative z-20 mb-3 flex flex-wrap items-center justify-between gap-2.5 px-1">
			<div class="flex flex-wrap items-center gap-2">
				<div
					class="lg-glass--inset inline-flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-2 text-xs font-extrabold text-foreground"
				>
					<span
						class="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-pink-400 text-primary-foreground shadow-xs"
					>
						<Coffee class="h-3.5 w-3.5" />
					</span>
					<span>{t('Tiệm cafe Kivotos', 'キヴォトスカフェ')}</span>
					<span class="hidden text-muted-foreground sm:inline">· {dateLabel}</span>
				</div>

				<div
					class="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft px-3 py-1.5 text-xs font-extrabold text-primary tabular-nums"
					title={t('Bấm vào từng học sinh trong tiệm để vỗ đầu thả tim!', '生徒をタップすると、なでなでできます！')}
				>
					<Heart class="h-3.5 w-3.5 fill-current" />
					<span>{t(`${pattedTodayCount}/5 tim hôm nay`, `今日のなでなで ${pattedTodayCount}/5`)}</span>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-1.5">
				<!-- Chuyển đổi chế độ Cafe 3D Chibi <-> 2D nhẹ -->
				<div
					use:droplet
					class="lg-glass--inset inline-flex items-center rounded-full p-0.5"
					role="group"
					aria-label={t('Chế độ hiển thị tiệm cafe', 'カフェの表示形式')}
				>
					<button
						type="button"
						aria-pressed={renderMode === '3d'}
						onclick={() => (renderMode = '3d')}
						class="lg-press inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-extrabold transition-colors {renderMode ===
						'3d'
							? 'text-white'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						<Box class="h-3.5 w-3.5" />
						<span>3D</span>
					</button>
					<button
						type="button"
						aria-pressed={renderMode === '2d'}
						onclick={() => (renderMode = '2d')}
						class="lg-press inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-extrabold transition-colors {renderMode ===
						'2d'
							? 'text-white'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						<Layers class="h-3.5 w-3.5" />
						<span>2D</span>
					</button>
				</div>

				{#if isCustomRotation}
					<button
						type="button"
						onclick={onResetDailyVisitors}
						class="lg-glass--inset lg-press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-bold text-foreground hover:border-primary/45 hover:text-primary"
					>
						<RotateCcw class="h-3.5 w-3.5 text-primary" />
						<span>{t('Khách hôm nay', '今日の来客')}</span>
					</button>
				{/if}

				<button
					type="button"
					onclick={onRotateVisitors}
					title={t('Dùng vé mời để gọi 5 học sinh khác vào tiệm', '招待券で別の5人を呼びます')}
					class="lg-press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-b from-primary to-primary-hover px-3.5 text-xs font-extrabold text-primary-foreground shadow-[0_8px_18px_-6px_rgba(217,47,118,0.55)]"
				>
					<Ticket class="h-3.5 w-3.5" />
					<span>{t('Vé mời (đổi 5 khách)', '招待券（5人を入れ替え）')}</span>
				</button>

				<button
					type="button"
					onclick={() => (paused = !paused)}
					aria-label={paused ? t('Tiếp tục cho học sinh đi dạo', '散歩を再開') : t('Tạm dừng di chuyển', '一時停止')}
					title={paused ? t('Tiếp tục di chuyển', '散歩を再開') : t('Tạm dừng', '一時停止')}
					class="lg-glass--inset lg-press flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-foreground hover:text-primary"
				>
					{#if paused}
						<Play class="h-3.5 w-3.5 text-primary" />
					{:else}
						<Pause class="h-3.5 w-3.5 text-primary" />
					{/if}
				</button>
			</div>
		</div>

		<!-- SÂN KHẤU KHÔNG GIAN TIỆM CAFE (3D Chibi mặc định / 2D nhẹ tuỳ chọn) -->
		<div
			bind:this={stageEl}
			class="cafe-stage relative h-[440px] w-full overflow-hidden rounded-[26px] border border-primary/15 select-none sm:h-[520px] lg:h-[560px]"
		>
			{#if renderMode === '3d'}
				<Cafe3DCanvas
					{visitors}
					{paused}
					{selectedId}
					{pattedIds}
					{headpatSignal}
					onInteractStudent={handleInteractStudent}
				/>
			{:else}
			<!-- 1. TƯỜNG CAFE PHÍA SAU (38% chiều cao) -->
			<div class="cafe-wall absolute inset-x-0 top-0 h-[38%]" aria-hidden="true">
				<!-- Ánh nắng cửa sổ xiên mềm (Light) / Ánh đèn ấm buổi tối (Dark) -->
				<div class="cafe-sunbeams pointer-events-none absolute inset-0"></div>

				<!-- Viền lam gỗ trắng-hồng chân tường -->
				<div class="cafe-wainscoting absolute inset-x-0 bottom-0 h-[34%]"></div>

				<!-- Cửa sổ Valentine trái & phải -->
				<img
					src={getFurnitureIconUrl('my_chocolatecafe_01_p_window')}
					alt=""
					width="140"
					height="140"
					class="pointer-events-none absolute top-3 left-[6%] w-24 object-contain opacity-95 drop-shadow-sm sm:w-32"
				/>
				<img
					src={getFurnitureIconUrl('my_chocolatecafe_01_p_window')}
					alt=""
					width="140"
					height="140"
					class="pointer-events-none absolute top-3 right-[6%] w-24 object-contain opacity-95 drop-shadow-sm sm:w-32"
				/>

				<!-- Bảng thực đơn Momo Friends & Trái tim trang trí chính giữa tường -->
				<img
					src={getFurnitureIconUrl('my_cafe_01_b_wall_01')}
					alt=""
					width="150"
					height="110"
					class="pointer-events-none absolute top-4 left-[30%] hidden w-28 object-contain drop-shadow-sm md:block lg:w-32"
				/>
				<img
					src={getFurnitureIconUrl('my_chocolatecafe_01_p_wall_acc_04')}
					alt=""
					width="110"
					height="110"
					class="pointer-events-none absolute top-4 left-1/2 w-18 -translate-x-1/2 object-contain drop-shadow-sm sm:w-22"
				/>
				<img
					src={getFurnitureIconUrl('my_cafe_01_b_shelf_01')}
					alt=""
					width="120"
					height="120"
					class="pointer-events-none absolute top-4 right-[27%] hidden w-24 object-contain drop-shadow-sm md:block lg:w-28"
				/>
			</div>

			<!-- 2. SÀN TIỆM CAFE PHỐI CẢNH 2.5D (62% chiều cao dưới) -->
			<div class="cafe-floor absolute inset-x-0 top-[38%] bottom-0" aria-hidden="true">
				<!-- Thảm hồng kem tròn khu vực ghế sofa -->
				<div class="cafe-rug-left"></div>
				<div class="cafe-rug-right"></div>
				<!-- Bóng đổ mềm giao giữa tường và sàn -->
				<div
					class="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#b91d5f]/12 to-transparent dark:from-black/45"
				></div>
			</div>

			<!-- 3. CỤM QUẦY PHA CHẾ & CHẬU CÂY SÁT TƯỜNG SAU (z-index cố định thấp hơn nhân vật phía trước) -->
			<div class="pointer-events-none absolute inset-0" aria-hidden="true">
				<img
					src={getFurnitureIconUrl('my_cafe_01_b_flowerpot')}
					alt=""
					class="absolute top-[31%] left-[3%] z-[320] w-16 object-contain drop-shadow-md sm:w-22"
				/>
				<img
					src={getFurnitureIconUrl('my_chocolatecafe_01_p_bar_02')}
					alt=""
					class="absolute top-[25%] left-[19%] z-[330] w-28 object-contain drop-shadow-md sm:w-38"
				/>
				<img
					src={getFurnitureIconUrl('my_chocolatecafe_01_p_showcase')}
					alt=""
					class="absolute top-[24%] left-1/2 z-[340] w-28 -translate-x-1/2 object-contain drop-shadow-md sm:w-38"
				/>
				<img
					src={getFurnitureIconUrl('my_chocolatecafe_01_p_bar_02')}
					alt=""
					class="absolute top-[25%] right-[18%] z-[330] hidden w-36 -scale-x-100 object-contain drop-shadow-md md:block"
				/>
				<img
					src={getFurnitureIconUrl('my_cafe_01_b_flowerpot')}
					alt=""
					class="absolute top-[31%] right-[3%] z-[320] w-16 object-contain drop-shadow-md sm:w-22"
				/>
			</div>

			<!-- 4. NỘI THẤT GIỮA SÀN (Sắp lớp theo chiều sâu Y để học sinh đi trước/sau tự nhiên) -->
			{#each floorFurniture as item (item.id)}
				<div
					aria-hidden="true"
					class="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
					style="left: {item.x}%; top: {item.y}%; z-index: {Math.round(item.y * 10)};"
				>
					<img
						src={getFurnitureIconUrl(item.icon)}
						alt=""
						loading="eager"
						class="{item.widthClass} object-contain drop-shadow-[0_12px_14px_rgba(120,24,68,0.2)] dark:drop-shadow-[0_14px_18px_rgba(0,0,0,0.55)]"
					/>
				</div>
			{/each}

			<!-- 5. NĂM HỌC SINH ĐI TỚI ĐI LUI (GPU translate3d + Sắp lớp Z theo Y + Headpat thả tim) -->
			{#each actors as actor (actor.id)}
				{@const student = visitorMap.get(actor.id)}
				{#if student}
					{@const isSelected = selectedId === actor.id}
					{@const isPatted = pattedIds.includes(actor.id)}
					{@const bursts = heartBursts.filter((b) => b.studentId === actor.id)}

					<div
						class="cafe-actor absolute top-0 left-0 will-change-transform"
						style="transform: {getActorTransform(actor)}; z-index: {Math.round(actor.y * 10) + 5};"
					>
						<button
							type="button"
							onclick={() => handleInteractStudent(actor.id)}
							aria-label={t(`Vỗ đầu và xem thông tin ${student.name}`, `${student.name}をなでて情報を見る`)}
							class="group relative flex -translate-x-1/2 -translate-y-[88%] cursor-pointer flex-col items-center focus-visible:outline-none"
						>
							<!-- Bong bóng thoại khi học sinh dừng nghỉ hoặc được vỗ đầu -->
							{#if actor.bubble}
								<div
									in:scale={{ start: 0.85, ...SPRING_POP }}
									class="cafe-bubble pointer-events-none absolute -top-9 z-30 max-w-[175px] rounded-full px-3 py-1 text-center text-[11px] font-bold whitespace-nowrap shadow-md"
								>
									{tx(actor.bubble)}
								</div>
							{/if}

							<!-- Hạt trái tim bay lên khi Headpat -->
							{#each bursts as burst (burst.uid)}
								<span
									aria-hidden="true"
									class="heart-float pointer-events-none absolute -top-2 z-30 text-primary"
									style="left: calc(50% + {burst.offsetX}px); animation-delay: {burst.delay}ms;"
								>
									<Heart class="h-4.5 w-4.5 fill-current drop-shadow-xs" />
								</span>
							{/each}

							<!-- Ảnh nhân vật tách nền HD thu gọn tỷ lệ dễ thương + nhún bước chân & lật hướng -->
							<div
								class="relative flex h-[126px] w-[96px] items-end justify-center sm:h-[146px] sm:w-[112px]"
								style={getSpriteMotionStyle(actor)}
							>
								<img
									src={getStudentPortraitUrl(student.id)}
									alt={student.name}
									width="140"
									height="180"
									draggable="false"
									class="max-h-full w-auto object-contain drop-shadow-[0_8px_12px_rgba(145,28,80,0.28)] transition-filter duration-200 group-hover:brightness-105 dark:drop-shadow-[0_10px_16px_rgba(0,0,0,0.65)]"
								/>
							</div>

							<!-- Bóng tiếp xúc sàn dưới chân -->
							<span
								aria-hidden="true"
								class="h-3.5 w-14 -mt-2 rounded-full transition-transform duration-200 {isSelected
									? 'scale-115 bg-primary/45 ring-2 ring-primary/55'
									: 'bg-[#5a1c3c]/25 dark:bg-black/55'}"
							></span>

							<!-- Bảng tên mini dưới chân nhân vật -->
							<span
								class="cafe-nametag mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap transition-colors {isSelected
									? 'bg-primary text-primary-foreground shadow-sm'
									: 'text-foreground group-hover:text-primary'}"
							>
								{#if isPatted}
									<Heart class="h-2.5 w-2.5 fill-current {isSelected ? 'text-white' : 'text-primary'}" />
								{/if}
								<span>{student.name}</span>
							</span>
						</button>
					</div>
				{/if}
			{/each}
			{/if}

			<!-- Gợi ý nhỏ góc dưới trái khi chưa chọn học sinh -->
			{#if !selectedStudent}
				<div
					class="pointer-events-none absolute bottom-3 left-3 z-[920] hidden items-center gap-1.5 rounded-full border border-white/60 bg-[#fff8fc]/85 px-3.5 py-1.5 text-[11px] font-bold text-foreground shadow-sm sm:inline-flex dark:border-white/15 dark:bg-[#1a101e]/85"
				>
					<Sparkles class="h-3.5 w-3.5 text-primary" />
					<span>
						{renderMode === '3d'
							? t('Kéo để xoay góc nhìn, chạm vào học sinh để vỗ đầu và xem hồ sơ', 'ドラッグで回転、生徒をタップでなでなで＆プロフィール')
							: t('Chạm vào học sinh đang đi dạo để vỗ đầu và xem hồ sơ', '散歩中の生徒をタップでなでなで＆プロフィール')}
					</span>
				</div>
			{/if}

			<!-- THẺ KÍNH NỔI XEM NHANH HỌC SINH KHI CHẠM VÀO TRONG CAFE -->
			{#if selectedStudent}
				<div
					in:fly={{ y: 260, opacity: 1, ...SPRING_SMOOTH }}
					out:fly={{ y: 260, opacity: 1, duration: 260 }}
					use:specular
					class="lg-glass lg-glass--thick absolute right-3 bottom-3 left-3 z-[950] rounded-[24px] p-4 sm:left-auto sm:w-[340px]"
				>
					<div class="relative z-10 space-y-3">
						<div class="flex items-start justify-between gap-2.5">
							<div class="flex min-w-0 items-center gap-2.5">
								<img
									src={getStudentIconUrl(selectedStudent.id)}
									alt={selectedStudent.name}
									width="46"
									height="46"
									class="h-11.5 w-11.5 shrink-0 rounded-2xl object-cover ring-2 ring-primary/30"
								/>
								<div class="min-w-0">
									<div class="flex items-center gap-1.5">
										<img
											src={getSchoolIconUrl(selectedStudent.school)}
											alt={selectedStudent.schoolLabel}
											width="16"
											height="16"
											class="school-emblem h-4 w-4 shrink-0 object-contain"
										/>
										<span class="truncate text-[11px] font-bold text-muted-foreground">
											{selectedStudent.schoolLabel}
										</span>
										<span class="inline-flex items-center gap-0.5 text-amber-400">
											{#each Array(selectedStudent.starGrade) as _, idx (idx)}
												<Star class="h-2.5 w-2.5 fill-current" />
											{/each}
										</span>
									</div>
									<h3 class="truncate text-base font-extrabold text-foreground">
										{selectedStudent.name}
									</h3>
									<p class="font-jp truncate text-[11px] font-semibold text-primary">
										{selectedStudent.altName}
									</p>
								</div>
							</div>

							<button
								type="button"
								onclick={() => (selectedId = null)}
								aria-label={t('Đóng thẻ xem nhanh', '閉じる')}
								class="lg-glass--inset lg-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
							>
								<X class="h-4 w-4" />
							</button>
						</div>

						<div class="flex flex-wrap items-center gap-1.5">
							<span
								class="rounded-full border px-2 py-0.5 text-[10px] font-extrabold {SQUAD_META[
									selectedStudent.squadType
								].badgeClass}"
							>
								{tx(SQUAD_META[selectedStudent.squadType].label)}
							</span>
							<span class="lg-glass--inset rounded-full px-2 py-0.5 text-[10px] font-bold text-foreground">
								{tx(ROLE_META[selectedStudent.tacticRole].label)} · {selectedStudent.weaponType}
							</span>
							<CombatBadge kind="bullet" value={selectedStudent.bulletType} />
							<CombatBadge kind="armor" value={selectedStudent.armorType} />
						</div>

						<div class="flex items-center gap-2">
							<a
								href="/hoc-sinh/{selectedStudent.slug}"
								class="lg-press inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-primary to-primary-hover px-4 text-xs font-extrabold text-primary-foreground shadow-[0_8px_20px_-6px_rgba(217,47,118,0.58)]"
							>
								<span>{t('Mở hồ sơ chi tiết', 'プロフィールを見る')}</span>
								<ArrowRight class="h-3.5 w-3.5" />
							</a>
							<button
								type="button"
								onclick={() => handleInteractStudent(selectedStudent.id)}
								title={t('Vỗ đầu lần nữa!', 'もう一度なでる！')}
								class="lg-glass--inset lg-press inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-primary-soft"
							>
								<Heart class="h-4 w-4 fill-current" />
							</button>
						</div>
					</div>
				</div>
			{/if}
		</div>

		<!-- THANH 5 KHÁCH GHÉ THĂM HÔM NAY Ở CHÂN TIỆM CAFE -->
		<div class="relative z-20 mt-3 flex flex-col items-center justify-between gap-3 px-1 sm:flex-row">
			<div
				class="lg-glass--inset no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full p-1.5"
				role="list"
				aria-label={t('5 học sinh đang ở trong tiệm', 'カフェにいる5人の生徒')}
			>
				{#each visitors as guest (guest.id)}
					{@const isSel = selectedId === guest.id}
					{@const isPat = pattedIds.includes(guest.id)}
					<button
						type="button"
						onclick={() => handleInteractStudent(guest.id)}
						class="lg-press relative flex shrink-0 cursor-pointer items-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs font-bold transition-colors {isSel
							? 'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-sm'
							: 'text-foreground hover:bg-primary-soft/65'}"
					>
						<div class="relative">
							<img
								src={getStudentIconUrl(guest.id)}
								alt={guest.name}
								width="34"
								height="34"
								class="h-8.5 w-8.5 rounded-full object-cover ring-2 {isSel
									? 'ring-white/80'
									: 'ring-primary/25'}"
							/>
							{#if isPat}
								<span
									class="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white ring-2 ring-card"
								>
									<Heart class="h-2.5 w-2.5 fill-current" />
								</span>
							{/if}
						</div>
						<span class="max-w-28 truncate">{guest.name}</span>
					</button>
				{/each}
			</div>

			<a
				href="/danh-ba"
				class="lg-glass--inset lg-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold text-foreground hover:border-primary/45 hover:text-primary"
			>
				<span>{t(`Danh bạ ${totalStudents} học sinh (${totalSchools} trường)`, `生徒名簿（${totalSchools}校・${totalStudents}人）`)}</span>
				<ArrowRight class="h-3.5 w-3.5 text-primary" />
			</a>
		</div>
	</div>
</section>

<style>
	/* Không gian tiệm Cafe Sakura Trắng – Hồng (Light Mode) */
	.cafe-stage {
		background: linear-gradient(180deg, #fff5fa 0%, #fde8f2 100%);
		box-shadow: inset 0 2px 18px rgba(185, 29, 95, 0.08);
	}

	:global(.dark) .cafe-stage {
		background: linear-gradient(180deg, #1f0f33 0%, #130820 100%);
		box-shadow: inset 0 2px 24px rgba(0, 0, 0, 0.55);
	}

	/* Tường sọc kem–hồng thanh lịch kiểu tiệm bánh Kivotos */
	.cafe-wall {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(244, 155, 198, 0.14) 0px,
				rgba(244, 155, 198, 0.14) 24px,
				rgba(255, 250, 253, 0.62) 24px,
				rgba(255, 250, 253, 0.62) 48px
			),
			linear-gradient(180deg, #fff9fc 0%, #fdeaf3 100%);
		border-bottom: 3px solid rgba(236, 130, 178, 0.38);
	}

	:global(.dark) .cafe-wall {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(244, 114, 182, 0.07) 0px,
				rgba(244, 114, 182, 0.07) 24px,
				rgba(36, 20, 44, 0.6) 24px,
				rgba(36, 20, 44, 0.6) 48px
			),
			linear-gradient(180deg, #25152c 0%, #1d1023 100%);
		border-bottom: 3px solid rgba(244, 114, 182, 0.25);
	}

	.cafe-wainscoting {
		background: linear-gradient(180deg, rgba(255, 245, 250, 0.92) 0%, rgba(248, 214, 232, 0.72) 100%);
		border-top: 2px solid rgba(236, 130, 178, 0.28);
	}

	:global(.dark) .cafe-wainscoting {
		background: linear-gradient(180deg, rgba(46, 26, 54, 0.92) 0%, rgba(30, 17, 36, 0.96) 100%);
		border-top: 2px solid rgba(244, 114, 182, 0.2);
	}

	/* Tia nắng ban mai chiếu xiên (Light) / Đèn ấm buổi tối (Dark) */
	.cafe-sunbeams {
		background:
			radial-gradient(45% 90% at 15% 15%, rgba(255, 248, 224, 0.68) 0%, transparent 72%),
			radial-gradient(45% 90% at 85% 15%, rgba(255, 248, 224, 0.68) 0%, transparent 72%);
	}

	:global(.dark) .cafe-sunbeams {
		background:
			radial-gradient(42% 85% at 15% 12%, rgba(244, 114, 182, 0.2) 0%, transparent 72%),
			radial-gradient(42% 85% at 85% 12%, rgba(251, 191, 36, 0.16) 0%, transparent 72%),
			radial-gradient(35% 70% at 50% 0%, rgba(244, 114, 182, 0.16) 0%, transparent 75%);
	}

	/* Sàn gạch caro kem–hồng phối cảnh 2.5D */
	.cafe-floor {
		background-color: #fff6fa;
		background-image:
			linear-gradient(
				30deg,
				rgba(244, 168, 206, 0.16) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 168, 206, 0.16) 87.5%,
				rgba(244, 168, 206, 0.16)
			),
			linear-gradient(
				150deg,
				rgba(244, 168, 206, 0.16) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 168, 206, 0.16) 87.5%,
				rgba(244, 168, 206, 0.16)
			),
			linear-gradient(
				30deg,
				rgba(244, 168, 206, 0.16) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 168, 206, 0.16) 87.5%,
				rgba(244, 168, 206, 0.16)
			),
			linear-gradient(
				150deg,
				rgba(244, 168, 206, 0.16) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 168, 206, 0.16) 87.5%,
				rgba(244, 168, 206, 0.16)
			);
		background-size: 56px 98px;
		background-position:
			0 0,
			0 0,
			28px 49px,
			28px 49px;
	}

	:global(.dark) .cafe-floor {
		background-color: #160d1b;
		background-image:
			linear-gradient(
				30deg,
				rgba(244, 114, 182, 0.08) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 114, 182, 0.08) 87.5%,
				rgba(244, 114, 182, 0.08)
			),
			linear-gradient(
				150deg,
				rgba(244, 114, 182, 0.08) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 114, 182, 0.08) 87.5%,
				rgba(244, 114, 182, 0.08)
			),
			linear-gradient(
				30deg,
				rgba(244, 114, 182, 0.08) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 114, 182, 0.08) 87.5%,
				rgba(244, 114, 182, 0.08)
			),
			linear-gradient(
				150deg,
				rgba(244, 114, 182, 0.08) 12%,
				transparent 12.5%,
				transparent 87%,
				rgba(244, 114, 182, 0.08) 87.5%,
				rgba(244, 114, 182, 0.08)
			);
	}

	/* Hai tấm thảm khu ngồi thưởng trà */
	.cafe-rug-left,
	.cafe-rug-right {
		position: absolute;
		border-radius: 999px;
		background: radial-gradient(
			ellipse at center,
			rgba(255, 224, 240, 0.72) 0%,
			rgba(249, 178, 214, 0.25) 68%,
			transparent 100%
		);
		border: 1px dashed rgba(217, 47, 118, 0.16);
	}

	.cafe-rug-left {
		left: 12%;
		top: 22%;
		width: 31%;
		height: 44%;
	}

	.cafe-rug-right {
		right: 12%;
		top: 24%;
		width: 30%;
		height: 44%;
	}

	:global(.dark) .cafe-rug-left,
	:global(.dark) .cafe-rug-right {
		background: radial-gradient(
			ellipse at center,
			rgba(244, 114, 182, 0.15) 0%,
			rgba(168, 85, 247, 0.06) 68%,
			transparent 100%
		);
		border-color: rgba(244, 114, 182, 0.2);
	}

	.cafe-bubble {
		background: rgba(255, 251, 253, 0.96);
		color: #36162a;
		border: 1px solid rgba(217, 47, 118, 0.22);
	}

	:global(.dark) .cafe-bubble {
		background: rgba(34, 18, 40, 0.95);
		color: #fdf2f8;
		border-color: rgba(244, 114, 182, 0.3);
	}

	.cafe-nametag {
		background: rgba(255, 250, 253, 0.88);
		border: 1px solid rgba(217, 47, 118, 0.16);
		box-shadow: 0 3px 10px -4px rgba(145, 28, 80, 0.24);
	}

	:global(.dark) .cafe-nametag {
		background: rgba(24, 13, 29, 0.86);
		border-color: rgba(249, 168, 212, 0.22);
	}

	@keyframes floatHeartUp {
		0% {
			opacity: 0;
			transform: translate3d(-50%, 6px, 0) scale(0.6);
		}
		22% {
			opacity: 1;
			transform: translate3d(-50%, -12px, 0) scale(1.1);
		}
		100% {
			opacity: 0;
			transform: translate3d(-50%, -48px, 0) scale(0.85);
		}
	}

	.heart-float {
		animation: floatHeartUp 1050ms var(--lg-ease-out) forwards;
	}
</style>
