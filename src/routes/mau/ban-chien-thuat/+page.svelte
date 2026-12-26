<!--
  Mẫu 3: Bàn chiến thuật.
  Kéo (hoặc bấm) học sinh vào bàn; mỗi em tự đứng đúng tuyến của mình và bảng bên phải phân tích đội ngay lập tức.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { RotateCcw, Search, X } from 'lucide-svelte';
	import { getStudentIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import { ARMOR_META, BULLET_META, POSITION_META, ROLE_META, TERRAIN_META, getTerrainGrade } from '#lib/core/combat-meta';
	import { ARMOR_ORDER, TYPE_CHART } from '#lib/core/type-chart';
	import type { ArmorType, PositionType, SquadType, StudentSummary } from '#lib/core/types';

	let { data }: PageProps = $props();

	const STORAGE_KEY = 'kivotos-mau-doi-hinh';
	const LIMIT: Record<SquadType, number> = { Main: 4, Support: 2 };
	const SQUAD_LABEL: Record<SquadType, string> = { Main: 'Striker', Support: 'Special' };
	const LANES: readonly { key: PositionType; x: number }[] = [
		{ key: 'Back', x: 31.7 },
		{ key: 'Middle', x: 59 },
		{ key: 'Front', x: 86 }
	];
	const SPREAD: Record<number, readonly number[]> = { 1: [54], 2: [32, 76], 3: [22, 50, 78], 4: [16, 37, 58, 79] };
	/** Kích thước gốc của bàn; cả bàn được thu phóng nguyên khối cho vừa khung. */
	const BOARD_W = 1000;
	const BOARD_H = 560;
	const zigzag = (count: number, i: number, by: number) => (count === 1 ? 0 : i % 2 === 0 ? -by : by);

	const byId = $derived(new Map(data.students.map((s) => [s.id, s])));
	const newest = $derived([...data.students].sort((a, b) => b.defaultOrder - a.defaultOrder));

	let teamIds = $state<number[]>([]);
	let query = $state('');
	let squad = $state<SquadType | ''>('');
	let notice = $state('');
	let loaded = $state(false);

	const team = $derived(teamIds.map((id) => byId.get(id)).filter((s): s is StudentSummary => Boolean(s)));
	const strikers = $derived(team.filter((s) => s.squadType === 'Main'));
	const specials = $derived(team.filter((s) => s.squadType === 'Support'));
	const pool = $derived.by(() => {
		const needle = query.trim().toLowerCase();
		return newest.filter((s) => (!squad || s.squadType === squad) && (!needle || s.searchKeywords.includes(needle)));
	});

	const standees = $derived.by(() => {
		const placed = LANES.flatMap((lane) => {
			const list = strikers.filter((s) => s.position === lane.key);
			return list.map((student, i) => ({ student, x: lane.x + zigzag(list.length, i, 6), y: SPREAD[list.length][i] }));
		});
		return [...placed, ...specials.map((student, i) => ({
				student,
				x: 9 + zigzag(specials.length, i, 3),
				y: SPREAD[specials.length][i]
			}))];
	});

	const totalAtk = $derived(team.reduce((sum, s) => sum + s.attackPower100, 0));
	const versus = $derived(
		ARMOR_ORDER.map((armor) => ({
			armor,
			value: totalAtk === 0 ? 0 : team.reduce((sum, s) => sum + s.attackPower100 * TYPE_CHART[s.bulletType][armor], 0) / totalAtk
		}))
	);
	const weakest = $derived([...versus].sort((a, b) => a.value - b.value)[0]);
	const terrain = $derived(
		(
			[
				['Street', 'streetAdaptation'],
				['Outdoor', 'outdoorAdaptation'],
				['Indoor', 'indoorAdaptation']
			] as const
		).map(([key, field]) => ({
			label: TERRAIN_META[key].label.vi,
			grade: team.length === 0 ? '–' : getTerrainGrade(team.reduce((sum, s) => sum + s[field], 0) / team.length)
		}))
	);
	const open = $derived({ Main: LIMIT.Main - strikers.length, Support: LIMIT.Support - specials.length });

	const remarks = $derived.by(() => {
		if (team.length === 0) return ['Kéo học sinh từ khay bên dưới lên bàn để bắt đầu.'];
		const list: string[] = [];
		if (!strikers.some((s) => s.tacticRole === 'Tanker')) list.push('Chưa có ai chống chịu ở tuyến đầu.');
		if (!team.some((s) => s.tacticRole === 'Healer')) list.push('Chưa có ai hồi phục.');
		if (weakest.value < 0.95) list.push(`Yếu nhất trước ${ARMOR_META[weakest.armor].label.vi.toLowerCase()}.`);
		return list.length > 0 ? list : ['Đội hình cân bằng: đủ chống chịu, hồi phục và không kỵ loại giáp nào.'];
	});
	const picks = $derived.by(() => {
		const needTank = open.Main > 0 && !strikers.some((s) => s.tacticRole === 'Tanker');
		const names = new Set(team.map((s) => s.altFullName));
		const candidates = data.students.filter((s) => open[s.squadType] > 0 && !names.has(s.altFullName));
		const score = (s: StudentSummary) =>
			needTank ? (s.tacticRole === 'Tanker' ? s.maxHp100 : 0) : power(s, weakest.armor);
		return candidates.sort((a, b) => score(b) - score(a)).slice(0, 4);
	});

	const power = (s: StudentSummary, armor: ArmorType) => s.attackPower100 * TYPE_CHART[s.bulletType][armor];

	/** Xếp nhanh theo loại giáp: 1 chống chịu, 1 hồi phục, còn lại là sát thương khắc hệ. */
	function buildFor(armor: ArmorType): void {
		const chosen: StudentSummary[] = [];
		const take = (filter: (s: StudentSummary) => boolean, score: (s: StudentSummary) => number, count: number) => {
			const ranked = data.students.filter(filter).sort((a, b) => score(b) - score(a));
			for (const s of ranked) {
				if (count === 0) return;
				if (chosen.some((c) => c.altFullName === s.altFullName)) continue;
				chosen.push(s);
				count--;
			}
		};
		take((s) => s.squadType === 'Main' && s.tacticRole === 'Tanker', (s) => s.maxHp100 * TYPE_CHART[s.bulletType][armor], 1);
		take((s) => s.squadType === 'Main' && s.tacticRole === 'DamageDealer', (s) => power(s, armor), 3);
		take((s) => s.squadType === 'Support' && s.tacticRole === 'Healer', (s) => power(s, armor), 1);
		take((s) => s.squadType === 'Support' && s.tacticRole === 'DamageDealer', (s) => power(s, armor), 1);
		teamIds = chosen.map((s) => s.id);
		notice = '';
	}

	function add(student: StudentSummary): void {
		if (teamIds.includes(student.id)) {
			notice = `${student.name} đã có trên bàn.`;
			return;
		}
		if (open[student.squadType] <= 0) {
			notice = `Đã đủ ${LIMIT[student.squadType]} ${SQUAD_LABEL[student.squadType]}. Bấm vào một em trên bàn để đổi chỗ.`;
			return;
		}
		notice = '';
		teamIds = [...teamIds, student.id];
	}
	function remove(id: number): void {
		teamIds = teamIds.filter((x) => x !== id);
		notice = '';
	}

	/* ---------- Kéo thả bằng pointer events (dùng được cả chuột lẫn cảm ứng) ---------- */
	let board: HTMLElement;
	let boardWidth = $state(BOARD_W);
	let boardHeight = $state(BOARD_H);
	const boardScale = $derived(Math.min(boardWidth / BOARD_W, boardHeight / BOARD_H, 1.25));
	let drag = $state<{ student: StudentSummary; x: number; y: number; active: boolean; from: 'tray' | 'board'; over: boolean } | null>(null);
	let origin = { x: 0, y: 0 };
	let suppressClick = false;

	function startDrag(event: PointerEvent, student: StudentSummary, from: 'tray' | 'board'): void {
		if (event.button !== 0) return;
		origin = { x: event.clientX, y: event.clientY };
		suppressClick = false;
		drag = { student, x: event.clientX, y: event.clientY, active: false, from, over: false };
	}
	function moveDrag(event: PointerEvent): void {
		if (event.pointerType === 'mouse') {
			board?.style.setProperty('--tilt', `${((event.clientX / window.innerWidth) * 2 - 1) * 2}deg`);
		}
		if (!drag) return;
		const dx = event.clientX - origin.x;
		const dy = event.clientY - origin.y;
		const active = drag.active || Math.hypot(dx, dy) > 7;
		const rect = board.getBoundingClientRect();
		const over =
			event.clientX > rect.left && event.clientX < rect.right && event.clientY > rect.top && event.clientY < rect.bottom;
		drag = { ...drag, x: event.clientX, y: event.clientY, active, over };
	}
	function endDrag(event: PointerEvent): void {
		if (!drag) return;
		const { student, active, from, over } = drag;
		drag = null;
		if (!active || event.type === 'pointercancel') return;
		suppressClick = true;
		setTimeout(() => (suppressClick = false), 0);
		if (from === 'tray' && over) add(student);
		if (from === 'board' && !over) remove(student.id);
	}
	const click = (action: () => void) => () => {
		if (!suppressClick) action();
	};

	/** Standee dựng đứng lên từ mặt bàn khi được đặt xuống. */
	function standUp(_node: Element, { ms = 420 } = {}) {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return { duration: 0 };
		return {
			duration: ms,
			css: (t: number) => {
				const c = 1.4;
				const e = 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
				return `transform: rotateX(${-90 + 90 * e}deg); opacity: ${Math.min(1, t * 2)}`;
			}
		};
	}

	onMount(() => {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
			if (Array.isArray(saved)) teamIds = saved.filter((id): id is number => typeof id === 'number' && byId.has(id)).slice(0, 6);
		} catch {
			// Dữ liệu lưu hỏng thì bắt đầu lại
		}
		if (teamIds.length === 0) buildFor('LightArmor');
		loaded = true;
	});
	$effect(() => {
		const snapshot = JSON.stringify(teamIds);
		if (!loaded) return;
		try {
			localStorage.setItem(STORAGE_KEY, snapshot);
		} catch {
			// Trình duyệt chặn lưu trữ thì bỏ qua
		}
	});
</script>

<svelte:head>
	<title>Mẫu 3: Bàn chiến thuật | Kivotos Archive</title>
</svelte:head>
<svelte:window onpointermove={moveDrag} onpointerup={endDrag} onpointercancel={endDrag} />

<div class="room" class:dragging={drag?.active}>
	<section class="board-area" class:drop={drag?.active && drag.over && drag.from === 'tray'} bind:this={board} bind:clientWidth={boardWidth} bind:clientHeight={boardHeight} aria-label="Bàn đội hình">
		<div class="scaler" style:width="{BOARD_W}px" style:height="{BOARD_H}px" style:--s={boardScale}>
		<div class="floor">
			<div class="zone special" class:lit={drag?.active && drag.student.squadType === 'Support'}><span>Hỗ trợ từ xa</span></div>
			{#each LANES as lane (lane.key)}
				<div class="zone {lane.key}" class:lit={drag?.active && drag.student.squadType === 'Main' && drag.student.position === lane.key}>
					<span>{POSITION_META[lane.key].label.vi}</span>
				</div>
			{/each}
			{#each standees as { student, x, y } (student.id)}
				<div class="spot {student.bulletType}" style:left="{x}%" style:top="{y}%" animate:flip={{ duration: 0 }}>
					<div class="base"></div>
					<div class="upright">
						<button
							type="button"
							class="standee"
							in:standUp
							out:standUp={{ ms: 180 }}
							class:lifted={drag?.active && drag.from === 'board' && drag.student.id === student.id}
							aria-label="Bỏ {student.name} khỏi đội"
							onpointerdown={(e) => startDrag(e, student, 'board')}
							onclick={click(() => remove(student.id))}
						>
							<img src={getStudentPortraitUrl(student.id)} alt="" width="820" height="1920" draggable="false" />
							<span class="plate">{student.name}</span>
							<i class="off"><X size={16} /></i>
						</button>
					</div>
				</div>
			{/each}
		</div>
		</div>
		<p class="notice" role="status">{notice}</p>
	</section>

	<aside class="report" aria-label="Phân tích đội hình">
		<header>
			<h1>Đội của bạn</h1>
			<button type="button" onclick={() => ((teamIds = []), (notice = ''))} disabled={team.length === 0}><RotateCcw size={16} /> Dọn bàn</button>
		</header>
		<p class="slots">
			<b>{strikers.length}/4</b> Striker <b>{specials.length}/2</b> Special
		</p>

		<h2>Sức công phá theo loại giáp</h2>
		<ul class="versus">
			{#each versus as row (row.armor)}
				<li>
					<button type="button" onclick={() => buildFor(row.armor)} title="Xếp nhanh đội khắc {ARMOR_META[row.armor].label.vi.toLowerCase()}">
						<span>{ARMOR_META[row.armor].label.vi}</span>
						<div class="bar" class:good={row.value >= 1.3} class:bad={row.value < 0.95}><div style:transform="scaleX({row.value / 2})"></div></div>
						<b>{Math.round(row.value * 100)}%</b>
					</button>
				</li>
			{/each}
		</ul>
		<p class="hint">Bấm vào một loại giáp để xếp nhanh đội khắc chế.</p>

		<div class="grades">
			{#each terrain as t (t.label)}
				<div><b>{t.grade}</b><span>{t.label}</span></div>
			{/each}
			<div><b>{Math.round(strikers.reduce((sum, s) => sum + s.maxHp100, 0) / 1000)}k</b><span>HP Striker</span></div>
		</div>

		<h2>Nhận xét</h2>
		<ul class="remarks">
			{#each remarks as remark (remark)}<li>{remark}</li>{/each}
		</ul>
		{#if team.length > 0 && picks.length > 0}
			<div class="picks">
				{#each picks as s (s.id)}
					<button type="button" onclick={() => add(s)} title="Thêm {s.name}">
						<img src={getStudentIconUrl(s.id)} alt="" width="56" height="56" />
						<span>{s.name}</span>
					</button>
				{/each}
			</div>
		{/if}
		<p class="hint">Gợi ý chỉ dựa trên hệ, HP và tấn công; chưa tính kỹ năng.</p>
	</aside>

	<section class="tray" aria-label="Khay học sinh">
		<div class="tools">
			<label>
				<Search size={18} />
				<input bind:value={query} placeholder="Tìm tên, trường, vũ khí" aria-label="Tìm học sinh" />
			</label>
			<div role="group" aria-label="Lọc theo đội">
				{#each [['', 'Tất cả'], ['Main', 'Striker'], ['Support', 'Special']] as const as [value, label] (value)}
					<button type="button" aria-pressed={squad === value} onclick={() => (squad = value)}>{label}</button>
				{/each}
			</div>
		</div>
		<div class="chips">
			{#each pool as s (s.id)}
				<button
					type="button"
					class="chip {s.bulletType}"
					class:used={teamIds.includes(s.id)}
					title="{s.name}: {ROLE_META[s.tacticRole].label.vi}, {POSITION_META[s.position].label.vi}, {BULLET_META[s.bulletType].label.vi}"
					onpointerdown={(e) => startDrag(e, s, 'tray')}
					onclick={click(() => (teamIds.includes(s.id) ? remove(s.id) : add(s)))}
				>
					<img src={getStudentIconUrl(s.id)} alt="" width="68" height="68" loading="lazy" draggable="false" />
					<span>{s.name}</span>
				</button>
			{:else}
				<p class="none">Không có học sinh nào khớp. Thử xóa bớt từ khóa.</p>
			{/each}
		</div>
	</section>
</div>

{#if drag?.active}
	<div class="ghost {drag.student.bulletType}" class:away={drag.from === 'board' && !drag.over} style:left="{drag.x}px" style:top="{drag.y}px" aria-hidden="true">
		<img src={getStudentIconUrl(drag.student.id)} alt="" width="84" height="84" />
	</div>
{/if}

<style>
	.room {
		position: fixed;
		inset: 0;
		display: grid;
		grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) 356px;
		padding-top: var(--bar-h);
		overflow: hidden;
		user-select: none;
	}
	.room.dragging {
		cursor: grabbing;
	}
	.Explosion {
		--c: var(--combat-explosive);
	}
	.Pierce {
		--c: var(--combat-piercing);
	}
	.Mystic {
		--c: var(--combat-mystic);
	}
	.Sonic {
		--c: var(--combat-sonic);
	}

	/* ---------- Mặt bàn 3D thật bằng CSS: standee nằm trong cùng không gian nên phối cảnh luôn đúng ---------- */
	.board-area {
		--tilt: 0deg;
		position: relative;
		min-width: 0;
		min-height: 0;
	}
	.scaler {
		position: absolute;
		top: 50%;
		left: 50%;
		perspective: 1500px;
		perspective-origin: 50% 0;
		transform: translate(-50%, -50%) scale(var(--s));
	}
	.floor {
		position: absolute;
		bottom: 26px;
		left: 60px;
		display: grid;
		grid-template-columns: 18% 1fr 1fr 1fr;
		width: 880px;
		height: 520px;
		border: 2px solid rgba(255, 160, 205, 0.7);
		border-radius: 18px;
		background:
			repeating-linear-gradient(0deg, rgba(255, 170, 212, 0.14) 0 1px, transparent 1px 40px),
			repeating-linear-gradient(90deg, rgba(255, 170, 212, 0.14) 0 1px, transparent 1px 40px),
			radial-gradient(90% 90% at 62% 50%, #7d2458, #3a1233 78%);
		box-shadow: 0 0 0 10px rgba(125, 36, 88, 0.18), 0 60px 90px -20px rgba(120, 20, 70, 0.55);
		transform: rotateX(52deg) rotateZ(var(--tilt));
		transform-origin: 50% 100%;
		transform-style: preserve-3d;
		transition: transform 260ms var(--lg-ease-out);
	}
	.zone {
		position: relative;
		border-left: 2px dashed rgba(255, 190, 222, 0.32);
		transition: background 180ms;
	}
	.zone.special {
		border-left: 0;
		border-radius: 16px 0 0 16px;
		background: rgba(18, 6, 26, 0.45);
	}
	.zone.lit {
		background: rgba(255, 140, 196, 0.32);
	}
	.zone span {
		position: absolute;
		right: 0;
		bottom: 12px;
		left: 0;
		color: rgba(255, 222, 238, 0.92);
		font-size: 21px;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
	}
	.board-area.drop .floor {
		border-color: #fff;
	}
	.spot {
		position: absolute;
		width: 0;
		height: 0;
		transform-style: preserve-3d;
		transition: left 380ms var(--lg-ease-out), top 380ms var(--lg-ease-out);
	}
	.base {
		position: absolute;
		width: 104px;
		height: 104px;
		border: 3px solid var(--c);
		border-radius: 50%;
		background: radial-gradient(circle, color-mix(in srgb, var(--c) 62%, transparent), rgba(20, 6, 24, 0.5) 72%);
		box-shadow: 0 0 34px color-mix(in srgb, var(--c) 70%, transparent);
		transform: translate(-50%, -50%);
	}
	.upright {
		position: absolute;
		bottom: 0;
		left: -58px;
		width: 116px;
		height: 250px;
		transform: rotateX(-52deg);
		transform-origin: bottom;
		transform-style: preserve-3d;
	}
	.standee {
		position: absolute;
		inset: 0;
		cursor: grab;
		transform-origin: bottom;
	}
	.standee.lifted {
		opacity: 0.35;
	}
	.standee img {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: auto;
		max-width: none;
		height: 100%;
		transform: translateX(-50%);
		filter: drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 10px 12px rgba(20, 4, 18, 0.5));
		transition: transform 220ms var(--lg-ease-out);
	}
	.standee:hover img {
		transform: translateX(-50%) translateY(-10px);
	}
	.plate {
		position: absolute;
		bottom: 2px;
		left: 50%;
		padding: 3px 11px;
		border-radius: 8px;
		background: rgba(28, 8, 26, 0.92);
		color: #fff;
		font-size: 14px;
		font-weight: 700;
		white-space: nowrap;
		transform: translateX(-50%);
	}
	.off {
		position: absolute;
		top: 4px;
		right: 14px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: rgba(28, 8, 26, 0.92);
		color: #fff;
		opacity: 0;
		transition: opacity 140ms;
	}
	.standee:hover .off,
	.standee:focus-visible .off {
		opacity: 1;
	}
	.notice {
		position: absolute;
		right: 0;
		bottom: 10px;
		left: 0;
		color: var(--primary);
		font-size: 15px;
		font-weight: 700;
		text-align: center;
	}

	/* ---------- Phân tích ---------- */
	.report {
		grid-row: 1;
		grid-column: 2;
		overflow-y: auto;
		padding: 14px 28px 14px 8px;
		scrollbar-width: thin;
	}
	.report header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h1 {
		font-size: 28px;
		font-weight: 800;
		letter-spacing: -0.03em;
	}
	.report header button {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 44px;
		color: var(--primary);
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
	}
	.report header button:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.slots {
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	.slots b {
		color: var(--lg-ink);
		font-size: 16px;
	}
	.slots b + b,
	.slots b:last-of-type {
		margin-left: 12px;
	}
	h2 {
		margin-top: 16px;
		font-size: 15px;
		font-weight: 700;
	}
	.versus {
		margin: 4px -8px 0;
	}
	.versus button {
		display: grid;
		grid-template-columns: 78px 1fr 48px;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 34px;
		padding: 0 8px;
		border-radius: 8px;
		font-size: 14px;
		text-align: left;
		cursor: pointer;
	}
	.versus button:hover {
		background: var(--muted);
	}
	.versus b {
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	.bar {
		--b: var(--lg-sakura-300);
		position: relative;
		height: 10px;
		overflow: hidden;
		border-radius: 3px;
		background: var(--muted);
	}
	.bar.good {
		--b: #16a36a;
	}
	.bar.bad {
		--b: var(--combat-explosive);
	}
	.bar div {
		height: 100%;
		background: var(--b);
		transform-origin: left;
		transition: transform 420ms var(--lg-ease-out);
	}
	/* Vạch 100% để thấy ngay mạnh hay yếu hơn bình thường */
	.bar::after {
		content: '';
		position: absolute;
		inset: 0 auto 0 50%;
		width: 2px;
		background: var(--lg-ink-2);
	}
	.hint {
		margin-top: 6px;
		color: var(--lg-ink-2);
		font-size: 13px;
		line-height: 1.45;
	}
	.grades {
		display: grid;
		grid-template-columns: repeat(4, auto);
		justify-content: space-between;
		margin-top: 14px;
	}
	.grades div {
		display: grid;
	}
	.grades b {
		font-size: 22px;
		font-weight: 800;
		line-height: 1.2;
	}
	.grades span {
		color: var(--lg-ink-2);
		font-size: 13px;
	}
	.remarks {
		margin-top: 4px;
		font-size: 14px;
		line-height: 1.55;
	}
	.picks {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
		margin-top: 10px;
	}
	.picks button {
		display: grid;
		justify-items: center;
		min-width: 0;
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}
	.picks img {
		width: 56px;
		height: 56px;
		border-radius: 14px;
		background: var(--lg-sakura-100);
		transition: box-shadow 160ms;
	}
	.picks button:hover img {
		box-shadow: 0 0 0 3px var(--primary);
	}
	.picks span {
		width: 100%;
		overflow: hidden;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* ---------- Khay ---------- */
	.tray {
		position: relative;
		z-index: 5;
		grid-column: 1 / -1;
		min-width: 0;
		padding: 8px 0 10px;
		border-top: 1px solid var(--border);
		background: var(--lg-bg-elevated);
	}
	.tools {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 0 24px;
	}
	.tools label {
		display: flex;
		flex: 0 1 340px;
		align-items: center;
		gap: 10px;
		min-width: 0;
		color: var(--lg-ink-2);
	}
	.tools input {
		flex: 1;
		min-width: 0;
		height: 44px;
		background: none;
		color: var(--lg-ink);
		font-size: 16px;
		outline: none;
		user-select: text;
	}
	.tools label:focus-within {
		box-shadow: 0 2px 0 var(--primary);
	}
	.tools input::placeholder {
		color: var(--lg-ink-2);
	}
	.tools [role='group'] {
		display: flex;
		flex: none;
	}
	.tools button {
		min-height: 44px;
		padding: 0 12px;
		color: var(--lg-ink-2);
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
	}
	.tools button[aria-pressed='true'] {
		color: var(--primary);
		box-shadow: inset 0 -3px 0 var(--primary);
	}
	.chips {
		display: flex;
		gap: 8px;
		min-height: 104px;
		padding: 8px 24px 2px;
		overflow-x: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--lg-sakura-300) transparent;
	}
	.chip {
		flex: none;
		width: 72px;
		color: var(--lg-ink);
		cursor: grab;
		touch-action: pan-x;
	}
	.chip img {
		width: 68px;
		height: 68px;
		margin: 0 auto;
		border-bottom: 4px solid var(--c);
		border-radius: 14px 14px 6px 6px;
		background: var(--lg-sakura-100);
		transition: transform 200ms var(--lg-ease-out);
	}
	.chip:hover img {
		transform: translateY(-4px);
	}
	.chip span {
		display: block;
		margin-top: 3px;
		overflow: hidden;
		font-size: 13px;
		font-weight: 600;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.chip.used img {
		opacity: 0.35;
	}
	.none {
		align-self: center;
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	.ghost {
		position: fixed;
		z-index: 60;
		overflow: hidden;
		border: 3px solid var(--c);
		border-radius: 18px;
		background: var(--lg-sakura-100);
		box-shadow: 0 22px 34px -10px rgba(80, 10, 46, 0.55);
		pointer-events: none;
		transform: translate(-50%, -62%) rotate(-5deg);
	}
	.ghost.away {
		opacity: 0.5;
	}
	:is(.room button):focus-visible {
		outline: 3px solid var(--ring);
		outline-offset: 2px;
		border-radius: 10px;
	}

	@media (max-width: 1100px) and (min-width: 768px) {
		.room {
			grid-template-columns: minmax(0, 1fr) 320px;
		}
	}
	@media (max-width: 767px) {
		.room {
			position: relative;
			display: block;
			min-height: 100dvh;
			padding-bottom: 176px;
			overflow: visible;
		}
		.board-area {
			height: 250px;
			margin-top: 12px;
		}
		.plate {
			font-size: 24px;
		}
		.zone span {
			font-size: 32px;
		}
		.report {
			padding: 8px 18px 20px;
		}
		.versus button {
			min-height: 44px;
		}
		.tray {
			position: fixed;
			inset: auto 0 0;
			z-index: 20;
		}
		.tools {
			gap: 6px;
			padding: 0 12px;
		}
		.tools button {
			padding: 0 8px;
		}
		.chips {
			padding-inline: 12px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.floor,
		.spot,
		.bar div,
		.standee img {
			transition: none;
		}
	}
</style>
