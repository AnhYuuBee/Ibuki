<!--
  Mẫu 2: Sân khấu chọn nhân vật.
  Mỗi lần một học sinh chiếm trọn màn hình; đổi người bằng phím mũi tên, con lăn, kéo dải ảnh hoặc tay cầm.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { ArrowUpRight, ChevronLeft, ChevronRight, Dices, Volume2, VolumeX } from 'lucide-svelte';
	import { getSchoolIconUrl, getStudentIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import { ARMOR_META, BULLET_META, POSITION_META, ROLE_META, TERRAIN_META, getTerrainGrade } from '#lib/core/combat-meta';
	import type { StudentSummary } from '#lib/core/types';

	let { data }: PageProps = $props();

	const WINDOW = 13;
	const TILE = 78;

	// Xếp theo trường (đông trước) để phím lên/xuống nhảy giữa các trường
	const schools = $derived.by(() => {
		const map = new Map<string, StudentSummary[]>();
		for (const s of data.students) map.set(s.school, [...(map.get(s.school) ?? []), s]);
		return [...map.entries()]
			.map(([key, list]) => ({
				key,
				label: list[0].schoolLabel,
				list: list.sort((a, b) => b.defaultOrder - a.defaultOrder)
			}))
			.sort((a, b) => b.list.length - a.list.length);
	});
	const roster = $derived(schools.flatMap((s) => s.list));
	const starts = $derived.by(() => {
		let total = 0;
		return schools.map((s) => (total += s.list.length) - s.list.length);
	});
	const allHp = $derived(data.students.map((s) => s.maxHp100));
	const allAtk = $derived(data.students.map((s) => s.attackPower100));
	const byId = $derived(new Map(data.students.map((s) => [s.id, s])));

	let index = $state(0);
	let direction = $state(1);
	/** Ảnh lớn đổi trễ một nhịp, để giữ phím mũi tên không tải hàng loạt ảnh nặng. */
	let shownIndex = $state(0);
	let sound = $state(false);
	let stage: HTMLElement;

	const student = $derived(roster[index]);
	const shown = $derived(roster[shownIndex]);
	const schoolIndex = $derived(schools.findIndex((s) => s.key === student.school));
	const baseName = $derived(student.name.replace(/\s*\(.*\)$/, ''));
	const shownBase = $derived(shown.name.replace(/\s*\(.*\)$/, ''));
	const variant = $derived(student.name.match(/\((.*)\)$/)?.[1] ?? '');
	const alts = $derived(
		(data.altIds[student.id] ?? []).map((id) => byId.get(id)).filter((s): s is StudentSummary => Boolean(s))
	);
	const tiles = $derived.by(() => {
		const list: { student: StudentSummary; i: number; offset: number }[] = [];
		for (let offset = -WINDOW; offset <= WINDOW; offset++) {
			const i = (index + offset + roster.length) % roster.length;
			list.push({ student: roster[i], i, offset });
		}
		return list;
	});
	const stats = $derived([
		{ label: 'HP', value: student.maxHp100, rank: rankOf(allHp, student.maxHp100) },
		{ label: 'Tấn công', value: student.attackPower100, rank: rankOf(allAtk, student.attackPower100) }
	]);
	const terrain = $derived([
		{ label: TERRAIN_META.Street.label.vi, grade: getTerrainGrade(student.streetAdaptation) },
		{ label: TERRAIN_META.Outdoor.label.vi, grade: getTerrainGrade(student.outdoorAdaptation) },
		{ label: TERRAIN_META.Indoor.label.vi, grade: getTerrainGrade(student.indoorAdaptation) }
	]);

	function rankOf(values: readonly number[], value: number): number {
		return values.filter((v) => v > value).length + 1;
	}

	let settle: ReturnType<typeof setTimeout> | undefined;
	function show(next: number, dir?: number): void {
		const wrapped = (next + roster.length) % roster.length;
		if (wrapped === index) return;
		direction = dir ?? (next > index ? 1 : -1);
		const jumpedSchool = roster[wrapped].school !== student.school;
		index = wrapped;
		blip(jumpedSchool);
		clearTimeout(settle);
		settle = setTimeout(() => {
			shownIndex = index;
			for (const o of [1, -1]) new Image().src = getStudentPortraitUrl(roster[(index + o + roster.length) % roster.length].id);
		}, 70);
	}
	const step = (dir: number) => show(index + dir, dir);
	function stepSchool(dir: number): void {
		const next = (schoolIndex + dir + schools.length) % schools.length;
		show(starts[next], dir);
	}
	function random(): void {
		let next = index;
		while (next === index) next = Math.floor(Math.random() * roster.length);
		show(next);
	}
	function showStudent(id: number): void {
		show(roster.findIndex((s) => s.id === id));
	}
	const openProfile = () => goto(`/hoc-sinh/${student.slug}`);

	/* Âm thanh tổng hợp bằng WebAudio, mặc định tắt */
	let audio: AudioContext | null = null;
	function blip(strong: boolean): void {
		if (!sound) return;
		audio ??= new AudioContext();
		const osc = audio.createOscillator();
		const gain = audio.createGain();
		const t = audio.currentTime;
		osc.type = 'triangle';
		osc.frequency.setValueAtTime(strong ? 520 : 820, t);
		osc.frequency.exponentialRampToValueAtTime(strong ? 1040 : 1180, t + 0.06);
		gain.gain.setValueAtTime(0.07, t);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + (strong ? 0.18 : 0.09));
		osc.connect(gain).connect(audio.destination);
		osc.start(t);
		osc.stop(t + 0.2);
	}

	let lastKey = 0;
	function onKey(event: KeyboardEvent): void {
		const now = performance.now();
		if (event.repeat && now - lastKey < 95) return event.preventDefault();
		const actions: Record<string, () => void> = {
			ArrowRight: () => step(1),
			ArrowLeft: () => step(-1),
			ArrowDown: () => stepSchool(1),
			ArrowUp: () => stepSchool(-1),
			r: random,
			R: random
		};
		if (event.key === 'Enter' && !(event.target instanceof HTMLElement && event.target.closest('a, button'))) openProfile();
		const action = actions[event.key];
		if (!action || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		lastKey = now;
		action();
	}

	let wheelAt = 0;
	function onWheel(event: WheelEvent): void {
		const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
		const now = performance.now();
		if (Math.abs(delta) < 8 || now - wheelAt < 130) return;
		wheelAt = now;
		step(delta > 0 ? 1 : -1);
	}

	/* Kéo dải ảnh: mỗi quãng bằng một ô thì đổi một người */
	let dragX: number | null = null;
	let dragged = false;
	function onStripDown(event: PointerEvent): void {
		dragX = event.clientX;
		dragged = false;
	}
	function onStripMove(event: PointerEvent): void {
		if (dragX === null) return;
		const moved = dragX - event.clientX;
		if (Math.abs(moved) >= TILE * 0.7) {
			dragged = true;
			dragX = event.clientX;
			step(moved > 0 ? 1 : -1);
		}
	}

	function onPointer(event: PointerEvent): void {
		if (event.pointerType !== 'mouse') return;
		stage.style.setProperty('--px', String((event.clientX / window.innerWidth) * 2 - 1));
		stage.style.setProperty('--py', String((event.clientY / window.innerHeight) * 2 - 1));
	}

	/** Lướt nhân vật vào/ra theo hướng đang chọn. */
	function slide(_node: Element, { sign, ms }: { sign: number; ms: number }) {
		const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		return {
			duration: calm ? 120 : ms,
			css: (t: number, u: number) => {
				const e = 1 - Math.pow(1 - t, 3);
				return calm ? `opacity:${t}` : `opacity:${Math.min(1, t * 1.6)}; transform: translateX(${(1 - e) * sign * 26}%) scale(${1 + u * 0.05})`;
			}
		};
	}

	onMount(() => {
		// Tay cầm: d-pad / cần trái đổi người, L1/R1 đổi trường, nút A mở hồ sơ
		let raf = 0;
		let held = '';
		let heldAt = 0;
		const poll = (now: number) => {
			raf = requestAnimationFrame(poll);
			const pad = navigator.getGamepads().find((p) => p !== null);
			if (!pad) return;
			const on = (b: number) => pad.buttons[b]?.pressed ?? false;
			const x = pad.axes[0] ?? 0;
			const current = on(15) || x > 0.6 ? 'right' : on(14) || x < -0.6 ? 'left' : on(5) ? 'next' : on(4) ? 'prev' : on(0) ? 'open' : '';
			if (current === held && (current === '' || current === 'open' || now - heldAt < 170)) return;
			held = current;
			heldAt = now;
			if (current === 'right') step(1);
			else if (current === 'left') step(-1);
			else if (current === 'next') stepSchool(1);
			else if (current === 'prev') stepSchool(-1);
			else if (current === 'open') openProfile();
		};
		const start = () => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(poll);
		};
		window.addEventListener('gamepadconnected', start);
		return () => {
			cancelAnimationFrame(raf);
			clearTimeout(settle);
			window.removeEventListener('gamepadconnected', start);
			void audio?.close();
		};
	});
</script>

<svelte:head>
	<title>Mẫu 2: Sân khấu chọn nhân vật | Kivotos Archive</title>
</svelte:head>
<svelte:window onkeydown={onKey} onpointermove={onPointer} onpointerup={() => (dragX = null)} />

<section class="stage {student.bulletType}" bind:this={stage} onwheel={onWheel}>
	<div class="slab" aria-hidden="true">
		{#key shownIndex}
			<div class="giant" style:--len={Math.max(4, shownBase.length)}>{shownBase}</div>
		{/key}
	</div>
	{#key student.school}
		<img class="crest" src={getSchoolIconUrl(student.school)} alt="" aria-hidden="true" />
	{/key}
	{#key shownIndex}
		<div class="sweep" style:--dir={direction} aria-hidden="true"></div>
	{/key}

	<div class="figure">
		{#key shownIndex}
			<img
				src={getStudentPortraitUrl(shown.id)}
				alt={shown.name}
				width="820"
				height="1920"
				in:slide={{ sign: direction, ms: 460 }}
				out:slide={{ sign: -direction, ms: 180 }}
			/>
		{/key}
	</div>

	<div class="info" aria-live="polite">
		<p class="from">{student.schoolLabel}{student.clubLabel ? `, ${student.clubLabel}` : ''}</p>
		<h1 class:long={baseName.length > 9}>{baseName}</h1>
		<p class="sub">
			<span lang="ja">{student.altFullName}</span>
			{#if variant}<b>{variant}</b>{/if}
		</p>

		<dl class="traits">
			<div><dt>Vai trò</dt><dd>{ROLE_META[student.tacticRole].label.vi}</dd></div>
			<div><dt>Vị trí</dt><dd>{POSITION_META[student.position].label.vi}</dd></div>
			<div><dt>Hệ</dt><dd><i class={BULLET_META[student.bulletType].dotClass}></i>{BULLET_META[student.bulletType].label.vi}</dd></div>
			<div><dt>Giáp</dt><dd><i class={ARMOR_META[student.armorType].dotClass}></i>{ARMOR_META[student.armorType].label.vi}</dd></div>
		</dl>

		<div class="stats">
			{#each stats as stat (stat.label)}
				<div class="stat">
					<span>{stat.label}</span>
					<strong>{stat.value.toLocaleString('vi-VN')}</strong>
					<div class="meter"><div style:transform="scaleX({Math.max(0.02, 1 - (stat.rank - 1) / roster.length)})"></div></div>
					<small>Hạng {stat.rank} trên {roster.length}</small>
				</div>
			{/each}
		</div>

		<ul class="terrain" aria-label="Thích ứng địa hình">
			{#each terrain as t (t.label)}
				<li><b>{t.grade}</b>{t.label}</li>
			{/each}
		</ul>

		<div class="actions">
			<a href="/hoc-sinh/{student.slug}">Mở hồ sơ <ArrowUpRight size={18} /></a>
			<button type="button" onclick={random} aria-label="Chọn ngẫu nhiên" title="Ngẫu nhiên (R)"><Dices size={20} /></button>
			<button type="button" onclick={() => (sound = !sound)} aria-pressed={sound} aria-label="Âm thanh" title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}>
				{#if sound}<Volume2 size={20} />{:else}<VolumeX size={20} />{/if}
			</button>
		</div>
	</div>

	{#if alts.length > 0}
		<div class="alts">
			<h2>Phiên bản khác</h2>
			{#each alts as alt (alt.id)}
				<button type="button" onclick={() => showStudent(alt.id)}>
					<span>{alt.name.match(/\((.*)\)$/)?.[1] ?? 'Gốc'}</span>
					<img src={getStudentIconUrl(alt.id)} alt="" width="48" height="48" />
				</button>
			{/each}
		</div>
	{/if}

	<div class="deck">
		<nav class="schools" aria-label="Chọn trường">
			{#each schools as s, i (s.key)}
				<button type="button" aria-pressed={i === schoolIndex} title="{s.label}, {s.list.length} học sinh" aria-label="{s.label}, {s.list.length} học sinh" onclick={() => show(starts[i])}>
					<img src={getSchoolIconUrl(s.key)} alt="" width="24" height="24" class="school-emblem" />
				</button>
			{/each}
			<span class="count">{index + 1} / {roster.length}</span>
		</nav>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="strip" onpointerdown={onStripDown} onpointermove={onStripMove}>
			{#each tiles as tile (tile.student.id)}
				<button
					type="button"
					class="tile"
					class:current={tile.offset === 0}
					tabindex={tile.offset === 0 ? 0 : -1}
					aria-label={tile.student.name}
					aria-current={tile.offset === 0}
					style:--x={tile.offset}
					style:--push={Math.sign(tile.offset)}
					onclick={() => !dragged && show(index + tile.offset, Math.sign(tile.offset) || 1)}
				>
					<img src={getStudentIconUrl(tile.student.id)} alt="" width="120" height="120" draggable="false" />
				</button>
			{/each}
			<button type="button" class="arrow left" aria-label="Học sinh trước" onclick={() => step(-1)}><ChevronLeft size={26} /></button>
			<button type="button" class="arrow right" aria-label="Học sinh sau" onclick={() => step(1)}><ChevronRight size={26} /></button>
		</div>
	</div>
</section>

<style>
	.stage {
		--tone: var(--combat-explosive);
		--px: 0;
		--py: 0;
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: var(--lg-bg-elevated);
		user-select: none;
	}
	.stage.Pierce {
		--tone: var(--combat-piercing);
	}
	.stage.Mystic {
		--tone: var(--combat-mystic);
	}
	.stage.Sonic {
		--tone: var(--combat-sonic);
	}

	/* Các lớp nền lệch pha khi rê chuột để tạo chiều sâu */
	.slab {
		position: absolute;
		inset: 0 -12px 0 0;
		background: linear-gradient(200deg, color-mix(in srgb, var(--tone) 78%, #fff) 0%, var(--tone) 58%, color-mix(in srgb, var(--tone) 76%, #2a0b24) 100%);
		clip-path: polygon(calc(50% + 200px) 0, 100% 0, 100% 100%, 46% 100%);
		transform: translateX(calc(var(--px) * -8px));
		transition: transform 300ms var(--lg-ease-out);
	}
	.crest {
		position: absolute;
		top: 4%;
		right: -5%;
		width: min(66vh, 52vw);
		aspect-ratio: 1;
		object-fit: contain;
		opacity: 0.2;
		transform: translate(calc(var(--px) * -18px), calc(var(--py) * -12px));
		transition: transform 300ms var(--lg-ease-out);
	}
	.giant {
		position: absolute;
		top: 50%;
		left: 30%;
		color: #fff;
		font-size: min(46vh, calc(92vw / var(--len)));
		font-weight: 800;
		letter-spacing: -0.05em;
		line-height: 1;
		white-space: nowrap;
		opacity: 0.26;
		transform: translate(calc(var(--px) * -30px), -62%);
		transition: transform 300ms var(--lg-ease-out);
		animation: drift 620ms var(--lg-ease-out) backwards;
	}
	@keyframes drift {
		from {
			opacity: 0;
			translate: 60px 0;
		}
	}
	.sweep {
		position: absolute;
		inset: 0;
		background: linear-gradient(100deg, transparent 38%, rgba(255, 255, 255, 0.72) 50%, transparent 62%);
		transform: translateX(calc(var(--dir) * -120%));
		animation: sweep 520ms var(--lg-ease-out);
		pointer-events: none;
	}
	@keyframes sweep {
		from {
			transform: translateX(calc(var(--dir) * 100%));
		}
		to {
			transform: translateX(calc(var(--dir) * -100%));
		}
	}

	.figure {
		position: absolute;
		top: 58px;
		bottom: 0;
		left: 62%;
		width: 0;
		transform: translate(calc(var(--px) * 14px), calc(var(--py) * 6px));
		transition: transform 300ms var(--lg-ease-out);
		pointer-events: none;
	}
	.figure img {
		position: absolute;
		top: 0;
		left: 0;
		width: auto;
		max-width: none;
		height: 152vh;
		margin-left: calc(152vh * -0.2135);
		filter: drop-shadow(0 24px 34px rgba(60, 10, 40, 0.34));
	}

	.info {
		position: absolute;
		top: 50%;
		left: clamp(20px, 4.4vw, 76px);
		width: min(430px, 38vw);
		transform: translateY(-60%);
	}
	.from {
		color: var(--lg-ink-2);
		font-size: 15px;
		font-weight: 600;
	}
	h1 {
		margin: 2px 0 4px -4px;
		font-size: clamp(52px, 7.2vw, 108px);
		font-weight: 800;
		letter-spacing: -0.045em;
		line-height: 1;
	}
	h1.long {
		font-size: clamp(40px, 5vw, 74px);
	}
	.sub {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 30px;
		color: var(--lg-ink-2);
		font-family: var(--font-jp, inherit);
		font-size: 17px;
	}
	.sub b {
		padding: 3px 12px;
		background: var(--tone);
		color: #fff;
		font-family: var(--font-sans, inherit);
		font-size: 14px;
		font-weight: 700;
		transform: skewX(-10deg);
	}
	:global(.dark) .sub b {
		color: #1c0c1a;
	}
	.traits {
		display: grid;
		grid-template-columns: repeat(4, auto);
		justify-content: space-between;
		gap: 12px;
		margin-top: 22px;
	}
	dt,
	.stat small {
		color: var(--lg-ink-2);
		font-size: 13px;
	}
	dd {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
	}
	dd i {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px;
		margin-top: 22px;
	}
	.stat {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		font-size: 14px;
		font-weight: 600;
	}
	.stat strong {
		font-size: 24px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
	}
	.stat small,
	.meter {
		grid-column: 1 / -1;
	}
	.stat small {
		font-weight: 500;
	}
	.meter {
		height: 8px;
		margin: 4px 0 7px;
		overflow: hidden;
		background: color-mix(in srgb, var(--tone) 18%, transparent);
		transform: skewX(-24deg);
	}
	.meter div {
		height: 100%;
		background: var(--tone);
		transform-origin: left;
		transition: transform 480ms var(--lg-ease-out);
	}
	.terrain {
		display: flex;
		gap: 22px;
		margin-top: 18px;
		font-size: 14px;
	}
	.terrain li {
		display: flex;
		align-items: baseline;
		gap: 7px;
		color: var(--lg-ink-2);
	}
	.terrain b {
		color: var(--lg-ink);
		font-size: 21px;
		font-weight: 800;
	}
	.actions {
		display: flex;
		gap: 8px;
		margin-top: 22px;
	}
	.actions a,
	.actions button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-width: 48px;
		min-height: 48px;
		cursor: pointer;
		transition: background 160ms, color 160ms;
	}
	.actions a {
		padding: 0 24px;
		background: var(--lg-ink);
		color: var(--lg-bg);
		font-size: 15px;
		font-weight: 700;
		clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%);
	}
	.actions a:hover {
		background: var(--tone);
		color: #fff;
	}
	.actions button {
		color: var(--lg-ink-2);
	}
	.actions button:hover,
	.actions button[aria-pressed='true'] {
		color: var(--tone);
	}

	.alts {
		position: absolute;
		top: 84px;
		right: 24px;
		display: grid;
		justify-items: end;
		gap: 8px;
		color: #fff;
	}
	.alts h2 {
		font-size: 14px;
		font-weight: 700;
		text-shadow: 0 1px 8px rgba(50, 8, 34, 0.55);
	}
	.alts button {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-left: 14px;
		background: rgba(38, 12, 32, 0.62);
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
		transform: skewX(-8deg);
		transition: background 160ms;
	}
	.alts button > * {
		transform: skewX(8deg);
	}
	.alts button:hover {
		background: rgba(38, 12, 32, 0.92);
	}

	/* Dải chọn nhân vật */
	.deck {
		position: absolute;
		inset: auto 0 0;
		padding: 30px 0 16px;
		background: linear-gradient(180deg, transparent, var(--lg-bg-elevated) 30px);
	}
	.schools {
		display: flex;
		align-items: center;
		justify-content: center;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.schools button {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 44px;
		height: 44px;
		cursor: pointer;
		opacity: 0.55;
		transition: opacity 160ms;
	}
	.schools img {
		width: 24px;
		height: 24px;
		object-fit: contain;
	}
	.schools button:hover,
	.schools button[aria-pressed='true'] {
		opacity: 1;
	}
	.schools button[aria-pressed='true']::after {
		content: '';
		position: absolute;
		inset: auto 10px 3px;
		height: 3px;
		background: var(--tone);
		transform: skewX(-24deg);
	}
	.count {
		flex: none;
		margin-left: 14px;
		color: var(--lg-ink-2);
		font-size: 14px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.strip {
		position: relative;
		height: 116px;
		overflow: hidden;
		cursor: grab;
		touch-action: pan-y;
	}
	.strip:active {
		cursor: grabbing;
	}
	.tile {
		position: absolute;
		bottom: 8px;
		left: 50%;
		width: 72px;
		height: 72px;
		margin-left: -36px;
		overflow: hidden;
		background: color-mix(in srgb, var(--tone) 16%, var(--lg-solid));
		cursor: pointer;
		transform: translateX(calc(var(--x) * 78px + var(--push) * 20px)) skewX(-8deg);
		transform-origin: bottom;
		transition: transform 300ms var(--lg-ease-out), box-shadow 200ms;
	}
	.tile img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transform: skewX(8deg) scale(1.16);
		pointer-events: none;
	}
	.tile:hover {
		box-shadow: inset 0 -4px 0 var(--tone);
	}
	.tile.current {
		z-index: 2;
		box-shadow: 0 0 0 4px var(--tone), 0 14px 26px -8px color-mix(in srgb, var(--tone) 70%, #000);
		transform: translateX(0) skewX(-8deg) scale(1.36);
	}
	.arrow {
		position: absolute;
		top: 50%;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: 50%;
		background: var(--lg-solid);
		box-shadow: var(--lg-shadow);
		color: var(--lg-ink);
		cursor: pointer;
		transform: translateY(-34%);
	}
	.arrow:hover {
		color: var(--tone);
	}
	.arrow.left {
		left: 16px;
	}
	.arrow.right {
		right: 16px;
	}
	:is(.stage button, .stage a):focus-visible {
		outline: 3px solid var(--tone);
		outline-offset: 3px;
	}

	@media (max-height: 740px) and (min-width: 768px) {
		.terrain {
			display: none;
		}
	}
	@media (max-width: 767px) {
		.slab {
			inset: 56px 0 40%;
			clip-path: polygon(38% 0, 100% 0, 100% 100%, 16% 100%);
		}
		.giant {
			left: 22%;
		}
		.figure {
			top: 52px;
			bottom: 44%;
			left: 66%;
			overflow: visible;
		}
		.figure img {
			height: 100vh;
			margin-left: calc(100vh * -0.2135);
		}
		.info {
			top: auto;
			right: 0;
			bottom: 172px;
			left: 0;
			width: auto;
			padding: 60px 18px 4px;
			background: linear-gradient(180deg, transparent, var(--lg-bg-elevated) 34%);
			transform: none;
		}
		h1 {
			font-size: 50px;
		}
		h1.long {
			font-size: 38px;
		}
		.traits {
			margin-top: 10px;
		}
		dd {
			font-size: 14px;
		}
		.stats {
			margin-top: 12px;
		}
		.stat small,
		.terrain {
			display: none;
		}
		.actions {
			margin-top: 10px;
		}
		.alts {
			top: 64px;
			right: auto;
			left: 14px;
			justify-items: start;
		}
		.alts h2,
		.alts span,
		.alts button:nth-of-type(n + 4) {
			display: none;
		}
		.alts button {
			padding: 0;
		}
		.deck {
			padding-top: 0;
			background: var(--lg-bg-elevated);
		}
		.schools {
			justify-content: flex-start;
			padding: 0 10px;
		}
		.count {
			display: none;
		}
		.arrow {
			display: none;
		}
		.strip {
			height: 112px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sweep {
			display: none;
		}
		.giant {
			animation: none;
		}
		.tile,
		.slab,
		.crest,
		.giant,
		.figure,
		.meter div {
			transition: none;
		}
	}
</style>
