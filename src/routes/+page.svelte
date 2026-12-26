<!--
  Trang chủ: bản đồ chòm sao.
  Trường = thiên hà, câu lạc bộ = chòm sao, học sinh = ngôi sao. Người xem bay qua bầu trời thay vì cuộn danh sách.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount, untrack } from 'svelte';
	import { fly, scale } from 'svelte/transition';
	import { afterNavigate, goto, snapshot } from '$app/navigation';
	import { page } from '$app/state';
	import { ArrowUpRight, Minus, Plus, Search, Telescope, X } from 'lucide-svelte';
	import type { MapView, StarLabel, StarMapScene } from '#lib/client/star-map-scene';
	import GlassLayer from '#lib/components/ui/GlassLayer.svelte';
	import { SPRING_POP, SPRING_SMOOTH, SPRING_SNAPPY } from '#lib/motion';
	import StudentCard from '#lib/components/students/catalog/StudentCard.svelte';
	import { getSchoolIconUrl, getStudentIconUrl } from '#lib/core/assets';
	import { BULLET_META } from '#lib/core/combat-meta';
	import { buildStarMap } from '#lib/core/star-map';
	import { BULLET_ORDER } from '#lib/core/type-chart';
	import type { BulletType, StudentSummary } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';

	let { data }: PageProps = $props();

	// Màn hình dọc cần bầu trời trải theo chiều cao; quyết định một lần trước khi dựng cảnh
	let portrait = $state(false);
	const layout = $derived(buildStarMap(data.students, portrait ? 0.62 : 1.75));
	const byId = $derived(new Map(data.students.map((s) => [s.id, s])));

	let stage: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let nameLayer: HTMLDivElement;
	let searchInput: HTMLInputElement;
	let placeTitle = $state<HTMLElement>();
	let placeNote: HTMLElement;
	let consoleEl: HTMLElement;
	const labelEls = $state<Record<string, HTMLElement>>({});

	let scene = $state<StarMapScene | null>(null);
	let failed = $state(false);
	/** Màn hẹp: hồ sơ nhanh là tấm trượt từ dưới lên. */
	let sheet = $state(false);
	let query = $state('');
	let searchOpen = $state(false);
	let cursor = $state(0);
	let bullet = $state<BulletType | null>(null);
	const shownUrl = () => page.shallow?.url ?? page.url;
	// Có sẵn ngôi sao trong địa chỉ thì hiện hồ sơ nhanh ngay, để ảnh từ trang chi tiết có chỗ bay về
	let selectedId = $state<number | null>(
		untrack(() => data.students.find((s) => s.slug === shownUrl().searchParams.get('sao'))?.id ?? null)
	);
	let school = $state<number | null>(null);
	let club = $state<number | null>(null);
	let hover = $state<{ student: StudentSummary; x: number; y: number } | null>(null);

	const selected = $derived(selectedId === null ? null : (byId.get(selectedId) ?? null));
	const alts = $derived(
		selectedId === null
			? []
			: (data.altIds[selectedId] ?? []).map((id) => byId.get(id)).filter((s): s is StudentSummary => Boolean(s))
	);
	const needle = $derived(query.trim().toLowerCase());
	const matches = $derived(
		needle ? data.students.filter((s) => s.searchKeywords.includes(needle)) : []
	);
	const suggestions = $derived(
		[...matches]
			.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
			.slice(0, 6)
	);
	const litIds = $derived.by(() => {
		if (!needle && !bullet) return null;
		const pool = needle ? matches : data.students;
		return new Set(pool.filter((s) => !bullet || s.bulletType === bullet).map((s) => s.id));
	});

	function rank(s: StudentSummary): number {
		return s.name.toLowerCase().startsWith(needle) ? 0 : s.name.toLowerCase().includes(needle) ? 1 : 2;
	}

	const place = $derived.by(() => {
		if (club !== null) {
			const c = layout.clubs[club];
			return { title: c.label, note: t(`${c.count} học sinh, trường ${layout.schools[c.school].label}`, `${layout.schools[c.school].label}・${c.count}人`) };
		}
		if (school !== null) {
			const s = layout.schools[school];
			return { title: s.label, note: t(`${s.count} học sinh trong ${s.clubCount} câu lạc bộ`, `${s.clubCount}の部活・${s.count}人`) };
		}
		return {
			title: t('Bầu trời Kivotos', 'キヴォトスの星空'),
			note: t(`${data.students.length} ngôi sao, ${layout.schools.length} thiên hà`, `${data.students.length}の星、${layout.schools.length}の銀河`)
		};
	});

	function applyInset(open: boolean): void {
		const wide = window.innerWidth >= 768;
		scene?.setInset(open && wide ? 356 : 0, open && !wide ? window.innerHeight * 0.42 + 72 : 0);
	}

	function select(id: number | null): void {
		selectedId = id;
		applyInset(id !== null);
		scene?.setSelected(id, id === null ? [] : (data.altIds[id] ?? []));
		if (id !== null) {
			hover = null;
			scene?.flyToStudent(id);
		}
		// Ghi ngôi sao đang xem vào địa chỉ để quay lại từ hồ sơ vẫn đúng chỗ cũ
		const slug = id === null ? '' : byId.get(id)?.slug;
		void goto(slug ? `/?sao=${slug}` : '/', { shallow: true, replace: true });
	}

	// Bấm "Bầu trời" khi đang ở sẵn bản đồ: lùi ra toàn cảnh
	afterNavigate(({ type, from, to }) => {
		if (type !== 'link' || from?.route.id !== '/' || to?.url.search) return;
		select(null);
		scene?.flyHome();
	});

	function goSchool(index: number): void {
		select(null);
		scene?.flyToSchool(index);
	}
	function goClub(index: number): void {
		select(null);
		scene?.flyToClub(index);
	}
	function goHome(): void {
		select(null);
		scene?.flyHome();
	}

	/** Lùi đúng một bậc: học sinh → câu lạc bộ → trường → cả bầu trời. */
	function stepBack(): void {
		if (selectedId !== null) {
			const star = layout.stars.find((s) => s.id === selectedId);
			if (star) goClub(star.club);
		} else if (club !== null) goSchool(layout.clubs[club].school);
		else goHome();
	}

	function pickSuggestion(student: StudentSummary): void {
		query = '';
		searchOpen = false;
		searchInput.blur();
		select(student.id);
	}

	function onSearchKey(event: KeyboardEvent): void {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			cursor = (cursor + step + Math.max(1, suggestions.length)) % Math.max(1, suggestions.length);
		} else if (event.key === 'Enter' && suggestions[cursor]) {
			event.preventDefault();
			pickSuggestion(suggestions[cursor]);
		} else if (event.key === 'Escape') {
			event.stopPropagation();
			query = '';
			searchInput.blur();
		}
	}

	function onKey(event: KeyboardEvent): void {
		if (event.target instanceof HTMLInputElement) return;
		if (event.key === '/') {
			event.preventDefault();
			searchInput.focus();
		} else if (event.key === 'Escape') stepBack();
		else if (event.key === '+' || event.key === '=') scene?.zoomBy(0.7);
		else if (event.key === '-') scene?.zoomBy(1.4);
	}

	// Làm mới hay quay lại thì bầu trời mở ra đúng góc đang nhìn dở
	let savedView: MapView | null = null;
	snapshot<MapView | null>({
		id: 'goc-nhin-bau-troi',
		capture: () => (scene ? scene.getView() : savedView),
		restore: (view) => {
			savedView = view;
			if (view) scene?.setView(view);
		}
	});

	$effect(() => {
		scene?.setLit(litIds);
	});

	/** Cảnh 3D giữ nguyên khi đổi ngôn ngữ; chỉ tên sao và bề rộng nhãn cần nạp lại. */
	const names = new Map<number, string>();
	$effect(() => {
		for (const s of data.students) names.set(s.id, s.name);
		const labels: StarLabel[] = [
			...layout.schools.map((_, index) => ({ el: labelEls[`s${index}`], kind: 'school' as const, index })),
			...layout.clubs.map((_, index) => ({ el: labelEls[`c${index}`], kind: 'club' as const, index }))
		];
		scene?.setLabels(labels);
	});
	$effect(() => {
		void needle;
		cursor = 0;
	});

	onMount(() => {
		let alive = true;
		let handle: StarMapScene | null = null;
		portrait = window.innerHeight > window.innerWidth;
		sheet = window.innerWidth < 768;
		(async () => {
			try {
				const { createStarMapScene } = await import('#lib/client/star-map-scene');
				const created = await createStarMapScene({
					canvas,
					container: stage,
					nameLayer,
					avoid: [placeTitle, placeNote, consoleEl, ...document.querySelectorAll<HTMLElement>('.site-bar > *, .zoom')].filter((el): el is HTMLElement => Boolean(el)),
					pad: () => {
						const { top } = consoleEl.getBoundingClientRect();
						return { top: window.innerWidth < 768 ? 80 : 78, bottom: top > 0 ? window.innerHeight - top + 10 : 90 };
					},
					layout,
					names,
					reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
					onHover: (id, x, y) => {
						const student = id === null ? undefined : byId.get(id);
						hover = student ? { student, x, y } : null;
					},
					onPick: (id) => select(id),
					onLocation: (s, c) => {
						school = s;
						club = c;
					}
				});
				if (!alive) {
					created.destroy();
					return;
				}
				handle = created;
				scene = created;
				const galaxy = layout.schools.findIndex((s) => s.key === shownUrl().searchParams.get('truong'));
				if (selectedId !== null) untrack(() => select(selectedId));
				else if (galaxy >= 0) created.flyToSchool(galaxy);
				if (savedView) created.setView(savedView);
			} catch (error) {
				console.error(error);
				failed = true;
			}
		})();
		return () => {
			alive = false;
			handle?.destroy();
		};
	});
</script>

<svelte:head>
	<title>{t('Kivotos Archive: bầu trời học sinh Blue Archive', 'Kivotos Archive：ブルーアーカイブ生徒の星空')}</title>
	<meta name="description" content={t(
		`Khám phá ${data.students.length} học sinh Blue Archive trên bản đồ sao: mỗi trường là một thiên hà, mỗi câu lạc bộ là một chòm sao.`,
		`ブルーアーカイブの生徒${data.students.length}人を星図で巡ろう。学園は銀河、部活は星座です。`
	)} />
</svelte:head>
<svelte:window onkeydown={onKey} onresize={() => (sheet = window.innerWidth < 768)} />

<div class="sky" bind:this={stage}>
	<canvas bind:this={canvas} aria-label={t(`Bản đồ sao của ${data.students.length} học sinh. Dùng ô tìm kiếm để chọn bằng bàn phím.`, `生徒${data.students.length}人の星図。キーボードでは検索欄から選べます。`)}></canvas>

	<div class="labels">
		{#each layout.schools as s, i (s.key)}
			<button type="button" class="school-label" bind:this={labelEls[`s${i}`]} onclick={() => goSchool(i)}>
				<img src={getSchoolIconUrl(s.key)} alt="" width="26" height="26" />
				<span>{s.label}</span>
				<em>{s.count}</em>
			</button>
		{/each}
		{#each layout.clubs as c, i (i)}
			<button type="button" class="club-label" bind:this={labelEls[`c${i}`]} onclick={() => goClub(i)}>{c.label}</button>
		{/each}
	</div>
	<div class="names" bind:this={nameLayer} aria-hidden="true"></div>

	<div class="veil" aria-hidden="true"></div>
	<section class="place" aria-live="polite">
		<h1 bind:this={placeTitle}>{place.title}</h1>
		<p bind:this={placeNote}>{place.note}</p>
		{#if school !== null || selectedId !== null}
			<button type="button" class="lg-glass lg-glass--bar lg-press" in:scale={{ start: 0.8, ...SPRING_POP }} onclick={stepBack}>{t('Lùi ra xa', '戻る')} <kbd>Esc</kbd></button>
		{/if}
	</section>

	{#if hover && hover.student.id !== selectedId}
		<div class="tip" in:scale={{ start: 0.7, ...SPRING_SNAPPY }} style:left="{hover.x}px" style:top="{hover.y}px">
			<strong>{hover.student.name}</strong>
			<span>{hover.student.clubLabel}</span>
		</div>
	{/if}

	<div class="console" class:shifted={selected !== null} bind:this={consoleEl}>
		<GlassLayer />
		<div class="search">
			<Search size={18} />
			<input
				bind:this={searchInput}
				bind:value={query}
				onfocus={() => (searchOpen = true)}
				onblur={() => setTimeout(() => (searchOpen = false), 150)}
				onkeydown={onSearchKey}
				placeholder={t('Bay tới một học sinh', '生徒を探す')}
				aria-label={t('Tìm học sinh', '生徒を探す')}
				role="combobox"
				aria-expanded={searchOpen && suggestions.length > 0}
				aria-controls="star-suggestions"
				autocomplete="off"
			/>
			{#if query}
				<button type="button" aria-label={t('Xóa tìm kiếm', '検索ワードを消す')} onclick={() => (query = '')}><X size={16} /></button>
			{:else}
				<kbd>/</kbd>
			{/if}
			{#if searchOpen && needle}
				<ul id="star-suggestions" role="listbox" class="lg-glass" in:scale={{ start: 0.86, ...SPRING_SNAPPY }} out:scale={{ start: 0.94, duration: 140 }}>
					{#each suggestions as s, i (s.id)}
						<li role="option" aria-selected={i === cursor}>
							<button type="button" tabindex="-1" onmousedown={(e) => e.preventDefault()} onclick={() => pickSuggestion(s)}>
								<img src={getStudentIconUrl(s.id)} alt="" width="36" height="36" />
								<span>{s.name}</span>
								<small>{s.schoolLabel}</small>
							</button>
						</li>
					{:else}
						<li class="none">{t(`Không có học sinh nào khớp “${query}”.`, `「${query}」に一致する生徒はいません。`)}</li>
					{/each}
				</ul>
			{/if}
		</div>
		<div class="types" role="group" aria-label={t('Thắp sáng theo hệ tấn công', '攻撃タイプで光らせる')}>
			{#each BULLET_ORDER as type (type)}
				<button type="button" class={type} aria-pressed={bullet === type} onclick={() => (bullet = bullet === type ? null : type)}>
					<i></i>{tx(BULLET_META[type].label)}
				</button>
			{/each}
		</div>
	</div>

	<div class="zoom" class:shifted={selected !== null}>
		<GlassLayer />
		<button type="button" class="lg-press" aria-label={t('Lại gần', '拡大')} onclick={() => scene?.zoomBy(0.6)}><Plus size={20} /></button>
		<button type="button" class="lg-press" aria-label={t('Ra xa', '縮小')} onclick={() => scene?.zoomBy(1.6)}><Minus size={20} /></button>
		<button type="button" class="lg-press" aria-label={t('Xem cả bầu trời', '星空全体を見る')} onclick={goHome}><Telescope size={20} /></button>
	</div>

	{#if selected}
		<aside
			class="panel lg-glass"
			aria-label={t(`Hồ sơ nhanh của ${selected.name}`, `${selected.name}の簡易プロフィール`)}
			in:fly={{ x: sheet ? 0 : 380, y: sheet ? 420 : 0, opacity: 1, ...SPRING_SMOOTH }}
			out:fly={{ x: sheet ? 0 : 380, y: sheet ? 420 : 0, opacity: 1, duration: 300 }}
		>
			{#key selected.id}
				<div class="card-pop"><StudentCard student={selected} /></div>
			{/key}
			{#if alts.length > 0}
				<h2>{t('Phiên bản khác', '別衣装')}</h2>
				<div class="alts">
					{#each alts as alt (alt.id)}
						<button type="button" class="lg-press" onclick={() => select(alt.id)} title={alt.name}>
							<img src={getStudentIconUrl(alt.id)} alt={alt.name} width="52" height="52" />
						</button>
					{/each}
				</div>
			{/if}
			<div class="actions">
				<a class="open lg-press" href="/hoc-sinh/{selected.slug}"><span>{t('Mở hồ sơ', '詳細')}<span class="long">{t(' đầy đủ', 'を見る')}</span></span> <ArrowUpRight size={18} /></a>
				<button type="button" class="close lg-press" aria-label={t('Đóng', '閉じる')} onclick={() => select(null)}><X size={20} /></button>
			</div>
		</aside>
	{/if}

	{#if failed}
		<div class="failed">
			<p>{t('Trình duyệt này không mở được cảnh 3D.', 'このブラウザでは3Dの星空を表示できません。')}</p>
			<a href="/danh-ba">{t('Xem danh bạ dạng lưới', '生徒名簿を見る')}</a>
		</div>
	{/if}
</div>

<style>
	.sky {
		--ink: #fff3f9;
		--ink-2: rgba(255, 235, 246, 0.78);
		--panel: rgba(33, 15, 44, 0.9);
		--line: rgba(255, 205, 230, 0.2);
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #0e0719;
		color: var(--ink);
		user-select: none;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		touch-action: none;
	}
	kbd {
		padding: 1px 7px;
		border: 1px solid var(--line);
		border-radius: 6px;
		color: var(--ink-2);
		font: 600 12px var(--font-sans, inherit);
	}

	/* Nhãn bám theo thiên hà / chòm sao */
	.labels,
	.names {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.labels button {
		position: absolute;
		top: 0;
		left: 0;
		visibility: hidden;
		border-radius: 999px;
		white-space: nowrap;
		cursor: pointer;
		will-change: transform;
	}
	.school-label {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 32px;
		padding: 0 12px 0 7px;
		background: linear-gradient(180deg, rgb(150 112 184 / 0.3), rgb(46 24 72 / 0.42));
		box-shadow:
			inset 0 0 0 1px rgb(255 232 245 / 0.16),
			inset 0 1px 1px rgb(255 244 251 / 0.34),
			0 8px 20px -10px rgb(8 2 16 / 0.8);
		font-size: 15px;
		font-weight: 800;
		letter-spacing: -0.01em;
		transition: background 200ms, box-shadow 200ms;
	}
	.school-label img {
		width: 20px;
		height: 20px;
		object-fit: contain;
	}
	.school-label em {
		color: var(--ink-2);
		font-size: 14px;
		font-style: normal;
		font-weight: 600;
	}
	.school-label:hover {
		background: linear-gradient(180deg, rgb(255 176 214 / 0.42), rgb(249 116 178 / 0.3));
	}
	.club-label {
		color: var(--ink);
		font-size: 14px;
		font-weight: 700;
		text-shadow: 0 1px 10px rgba(14, 5, 24, 0.95), 0 0 3px rgba(14, 5, 24, 0.9);
	}
	.club-label:hover {
		color: #ffb3d6;
	}
	.names :global(.star-name) {
		position: absolute;
		top: 0;
		left: 0;
		opacity: 0;
		color: var(--ink);
		font-size: 13px;
		font-weight: 700;
		white-space: nowrap;
		text-shadow: 0 1px 8px rgba(14, 5, 24, 1), 0 0 3px rgba(14, 5, 24, 1);
		will-change: transform;
	}

	/* Giữ tiêu đề và thanh trên dễ đọc khi có ngôi sao bay ngang phía sau */
	.veil {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(560px 320px at 0 90px, rgba(14, 6, 24, 0.82) 20%, transparent);
		pointer-events: none;
	}
	.place {
		position: absolute;
		top: 88px;
		left: 30px;
		max-width: min(420px, 60vw);
		pointer-events: none;
	}
	.place h1 {
		font-size: clamp(28px, 3vw, 42px);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.08;
		text-wrap: balance;
		text-shadow: 0 2px 20px rgba(14, 5, 24, 0.8);
		width: fit-content;
	}
	.place p {
		width: fit-content;
		margin-top: 8px;
		color: var(--ink-2);
		font-size: 15px;
		text-shadow: 0 1px 8px rgba(14, 5, 24, 0.9);
	}
	.place button {
		display: inline-flex;
		align-items: center;
		min-height: 42px;
		margin-top: 14px;
		padding: 0 10px 0 16px;
		border-radius: 999px;
		color: #fff;
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
		pointer-events: auto;
		transform-origin: 0 50%;
	}
	.place kbd {
		margin-left: 6px;
	}
	.tip {
		position: absolute;
		z-index: 3;
		display: grid;
		margin: -30px 0 0 18px;
		padding: 9px 15px;
		border-radius: 18px;
		background: linear-gradient(180deg, rgb(108 72 142 / 0.62), rgb(40 20 64 / 0.72));
		box-shadow:
			inset 0 0 0 1px rgb(255 232 245 / 0.18),
			inset 0 1px 1px rgb(255 244 251 / 0.36),
			0 14px 30px -12px rgb(8 2 16 / 0.8);
		font-size: 14px;
		line-height: 1.35;
		white-space: nowrap;
		pointer-events: none;
		transform-origin: 0 50%;
	}
	.tip span {
		color: var(--ink-2);
		font-size: 13px;
	}

	/* Bàn điều khiển dưới cùng */
	.console {
		position: absolute;
		bottom: 22px;
		left: 50%;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px;
		border-radius: 999px;
		transform: translateX(-50%);
		transition: left var(--lg-smooth-ms) var(--lg-spring-smooth);
	}
	.console.shifted {
		left: calc((100% - 356px) / 2);
	}
	.search {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		width: 270px;
		padding: 0 14px;
		border-radius: 999px;
		color: var(--ink-2);
		transition: width var(--lg-snappy-ms) var(--lg-spring-snappy), background 200ms;
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 44px;
		background: none;
		color: var(--ink);
		font-size: 16px;
		outline: none;
		user-select: text;
	}
	.search input::placeholder {
		color: var(--ink-2);
	}
	.search:focus-within {
		width: 320px;
		background: rgb(255 226 243 / 0.12);
	}
	.search > button {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		cursor: pointer;
	}
	.search ul {
		position: absolute;
		bottom: calc(100% + 16px);
		left: -6px;
		width: 340px;
		padding: 8px;
		border-radius: 28px;
		transform-origin: 20% 100%;
	}
	.search li button {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 6px 10px 6px 6px;
		border-radius: 20px;
		color: var(--ink);
		font-size: 15px;
		font-weight: 700;
		text-align: left;
		cursor: pointer;
	}
	.search li[aria-selected='true'] button,
	.search li button:hover {
		background: rgba(249, 140, 190, 0.2);
	}
	.search li img {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: #ffe3f0;
	}
	.search li span {
		flex: 1;
	}
	.search li small,
	.search .none {
		color: var(--ink-2);
		font-size: 13px;
		font-weight: 500;
	}
	.search .none {
		padding: 10px;
	}
	.types {
		display: flex;
		gap: 2px;
		padding-left: 6px;
		border-left: 1px solid var(--line);
	}
	.types button {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 12px;
		border-radius: 999px;
		color: var(--ink);
		font-size: 14px;
		white-space: nowrap;
		font-weight: 700;
		cursor: pointer;
		transition: background 220ms, color 160ms, transform var(--lg-bouncy-ms) var(--lg-spring-bouncy);
	}
	.types i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--c);
	}
	.types .Explosion {
		--c: #ff7272;
	}
	.types .Pierce {
		--c: #ffc042;
	}
	.types .Mystic {
		--c: #6fb0ff;
	}
	.types .Sonic {
		--c: #c98dff;
	}
	.types button:hover {
		color: var(--ink);
	}
	.types button:active {
		transform: scale(1.08);
	}
	.types button[aria-pressed='true'] {
		background: color-mix(in srgb, var(--c) 34%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 50%, transparent), inset 0 1px 1px rgb(255 255 255 / 0.3);
		color: #fff;
	}
	.types button[aria-pressed='true'] i {
		box-shadow: 0 0 12px 3px var(--c);
	}

	.zoom {
		position: absolute;
		right: 24px;
		bottom: 22px;
		isolation: isolate;
		display: grid;
		padding: 4px;
		border-radius: 999px;
		transition: right var(--lg-smooth-ms) var(--lg-spring-smooth);
	}
	.zoom.shifted {
		right: 376px;
	}
	.zoom button {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		color: var(--ink);
		cursor: pointer;
	}
	.zoom button:hover {
		color: #fff;
	}

	/* Hồ sơ nhanh */
	.panel {
		position: absolute;
		top: 50%;
		right: 20px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		width: 328px;
		max-height: calc(100% - 100px);
		margin-top: 34px;
		padding: 14px;
		border-radius: 40px;
		overflow-y: auto;
		scrollbar-width: none;
		translate: 0 -50%;
	}
	.card-pop {
		position: relative;
		z-index: 3;
		animation: pop var(--lg-bouncy-ms) 90ms var(--lg-spring-bouncy) backwards;
	}
	@keyframes pop {
		from {
			transform: scale(0.9);
		}
	}
	.actions {
		position: relative;
		z-index: 3;
		display: flex;
		gap: 8px;
	}
	.close {
		display: grid;
		flex: none;
		place-items: center;
		width: 50px;
		height: 50px;
		border-radius: 50%;
		background: rgb(255 226 243 / 0.12);
		box-shadow: inset 0 0 0 1px rgb(255 232 245 / 0.16), inset 0 1px 1px rgb(255 244 251 / 0.3);
		color: var(--ink);
		cursor: pointer;
	}
	.close:hover {
		color: #fff;
	}
	.panel h2 {
		position: relative;
		z-index: 3;
		padding-left: 6px;
		font-size: 14px;
		font-weight: 700;
	}
	.alts {
		position: relative;
		z-index: 3;
		padding-left: 4px;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.alts img {
		width: 52px;
		height: 52px;
		border-radius: 50%;
		background: #ffe3f0;
		box-shadow: 0 0 0 2px rgba(255, 205, 230, 0.4);
		cursor: pointer;
		transition: box-shadow 160ms;
	}
	.alts button:hover img {
		box-shadow: 0 0 0 3px #f98cbe;
	}
	.open {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		flex: 1;
		min-height: 50px;
		border-radius: 999px;
		background: #ffd9ea;
		color: #5c1236;
		font-size: 15px;
		font-weight: 800;
	}
	.open:hover {
		background: #fff;
	}

	.failed {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		gap: 12px;
		text-align: center;
	}
	.failed a {
		color: #ffb3d6;
		font-weight: 700;
		text-decoration: underline;
	}
	:is(.sky button, .sky a):focus-visible {
		outline: 2px solid #f98cbe;
		outline-offset: 2px;
	}

	@media (max-width: 767px) {
		.place {
			top: calc(16px + env(safe-area-inset-top));
			left: 18px;
		}
		.place h1 {
			font-size: 26px;
		}
		.veil {
			background: radial-gradient(330px 150px at 0 40px, rgba(14, 6, 24, 0.82) 20%, transparent);
		}
		.open .long,
		.place kbd,
		.search kbd {
			display: none;
		}
		/* Nằm trên thanh tab dưới đáy */
		.console,
		.console.shifted {
			right: 12px;
			bottom: calc(82px + env(safe-area-inset-bottom));
			left: 12px;
			flex-direction: column;
			align-items: stretch;
			gap: 2px;
			border-radius: 30px;
			transform: none;
		}
		.console.shifted,
		.zoom.shifted {
			visibility: hidden;
		}
		.search,
		.search:focus-within {
			width: auto;
		}
		.search ul {
			width: calc(100% + 12px);
		}
		.types {
			justify-content: space-between;
			padding: 0;
			border-left: 0;
		}
		.types button {
			gap: 5px;
			padding: 0 7px;
			font-size: 13px;
		}
		.zoom {
			top: calc(14px + env(safe-area-inset-top));
			right: 12px;
			bottom: auto;
			grid-auto-flow: column;
		}
		.zoom button {
			width: 40px;
			height: 44px;
		}
		.school-label {
			gap: 5px;
			height: 26px;
			padding: 0 9px 0 5px;
			font-size: 13px;
		}
		.school-label img {
			width: 16px;
			height: 16px;
		}
		.school-label em {
			display: none;
		}
		.panel {
			top: auto;
			right: 10px;
			bottom: calc(82px + env(safe-area-inset-bottom));
			left: 10px;
			display: grid;
			grid-template-columns: 150px 1fr;
			align-content: start;
			align-items: center;
			width: auto;
			max-height: 46dvh;
			margin: 0;
			padding: 10px;
			border-radius: 36px;
			translate: none;
		}
		.card-pop {
			grid-row: 1 / span 3;
		}
		.panel h2,
		.actions {
			align-self: end;
		}
	}
	@media (max-width: 380px) {
		.place h1 {
			font-size: 23px;
		}
		.types button {
			gap: 4px;
			padding: 0 4px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card-pop {
			animation: none;
		}
		.console,
		.zoom {
			transition: none;
		}
	}
</style>
