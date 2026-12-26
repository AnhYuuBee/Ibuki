<!--
  Trang học sinh: một sân khấu trọn màn hình thay cho trang cuộn dài.
  Bên trái là tên và thông số nhận dạng, giữa là nhân vật, bên phải là tấm kính hiện từng chương.
  Màn hẹp thì xếp dọc và cuộn bình thường.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount } from 'svelte';
	import { afterNavigate, goto, snapshot } from '$app/navigation';
	import { lastCatalog } from '#lib/stores/last-catalog.svelte';
	import { page } from '$app/state';
	import { Backpack, ChartSpline, ChevronLeft, ChevronRight, Coffee, IdCard, Sparkles, Star, Zap } from 'lucide-svelte';
	import { droplet } from '#lib/actions/droplet';
	import { specular } from '#lib/actions/specular';
	import CafeAndGiftsSection from '#lib/components/students/detail/CafeAndGiftsSection.svelte';
	import GearSection from '#lib/components/students/detail/GearSection.svelte';
	import ProfileSection from '#lib/components/students/detail/ProfileSection.svelte';
	import SkillsSection from '#lib/components/students/detail/SkillsSection.svelte';
	import StatsSection from '#lib/components/students/detail/StatsSection.svelte';
	import StudentConstellation from '#lib/components/students/detail/StudentConstellation.svelte';
	import StudentStage from '#lib/components/students/detail/StudentStage.svelte';
	import GlassLayer from '#lib/components/ui/GlassLayer.svelte';
	import { getSchoolIconUrl, getStudentIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { ARMOR_META, BULLET_META, LIMITED_META, POSITION_META, ROLE_META, SQUAD_META } from '#lib/core/combat-meta';
	import { DEFAULT_SKY, sky } from '#lib/stores/sky.svelte';
	import { lang, t, tx } from '#lib/i18n';

	let { data }: PageProps = $props();
	const student = $derived(data.student);

	const chapters = $derived([
		{ id: 'ho-so', label: t('Hồ sơ', '紹介'), title: t('Hồ sơ', 'プロフィール'), icon: IdCard },
		{ id: 'ky-nang', label: t('Kỹ năng', 'スキル'), title: t('Kỹ năng', 'スキル'), icon: Zap },
		{ id: 'chi-so', label: t('Chỉ số', '能力'), title: t('Chỉ số chiến đấu', 'ステータス'), icon: ChartSpline },
		{ id: 'trang-bi', label: t('Trang bị', '装備'), title: t('Vũ khí và trang bị', '固有武器と装備'), icon: Backpack },
		...(student.gifts.length + student.furniture.length > 0
			? [{ id: 'cafe', label: t('Cafe', 'カフェ'), title: t('Quà tặng và cafe', '贈り物とカフェ'), icon: Coffee }]
			: []),
		...(student.clubmates.length + student.altVersions.length > 0
			? [{ id: 'chom-sao', label: t('Chòm sao', '星座'), title: t(`Chòm sao của ${student.name}`, `${student.name}の星座`), icon: Sparkles }]
			: [])
	]);

	let wanted = $state(page.url.searchParams.get('muc'));
	const chapter = $derived(chapters.find((c) => c.id === wanted) ?? chapters[0]);
	afterNavigate(({ from, to }) => {
		wanted = to?.url.searchParams.get('muc') ?? null;
		if (from && from.params?.slug !== to?.params?.slug && wanted !== 'chi-so') scroller.scrollTop = 0;
	});

	const linkTo = (slug: string) => `/hoc-sinh/${slug}${chapter.id === 'ho-so' ? '' : `?muc=${chapter.id}`}`;

	let scroller: HTMLElement;
	// Trình duyệt chỉ tự nhớ chỗ cuộn của cả trang, không nhớ của khung bên trong
	snapshot({ id: 'khung-hoc-sinh', capture: () => scroller.scrollTop, restore: (top) => (scroller.scrollTop = top) });
	let dock: HTMLElement;
	function open(id: string): void {
		if (id === chapter.id) return;
		wanted = id;
		scroller.scrollTop = 0;
		// Màn hẹp: đang đọc sâu bên dưới thì đưa về đầu chương mới
		const top = scroller.getBoundingClientRect().top;
		const under = dock.getBoundingClientRect().bottom;
		if (getComputedStyle(dock).position === 'sticky' && top < under) {
			window.scrollBy({ top: top - under - 14, behavior: 'instant' });
		}
		void goto(linkTo(student.slug), { shallow: true, replace: true });
	}

	function onKey(event: KeyboardEvent): void {
		if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('[role="dialog"]')) return;
		const target = event.target as HTMLElement;
		if (target.closest('input, textarea, select')) return;
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (step && target.closest('[role="tablist"]')) {
			const tabs = [...target.closest('[role="tablist"]')!.querySelectorAll<HTMLElement>('[role="tab"]')];
			const next = tabs[(tabs.indexOf(target) + step + tabs.length) % tabs.length];
			next?.focus();
			next?.click();
		} else if (step) {
			void goto(linkTo((step > 0 ? data.next : data.prev).slug));
		} else if (/^[1-6]$/.test(event.key)) {
			const pick = chapters[Number(event.key) - 1];
			if (pick) open(pick.id);
		}
	}

	$effect(() => {
		sky.color = data.schoolColor;
		return () => (sky.color = DEFAULT_SKY);
	});
	// Tải sẵn ảnh người kế bên để bấm chuyển là có ngay
	let mounted = $state(false);
	onMount(() => void (mounted = true));
	$effect(() => {
		if (!mounted) return;
		for (const n of [data.next, data.prev]) new Image().src = getStudentPortraitUrl(n.id);
	});

	/** Bề ngang của từ dài nhất, tính theo chữ Latin; một chữ kana rộng gần gấp đôi. */
	const nameWidth = $derived(
		Math.max(7, ...student.baseName.split(' ').map((w) => w.length * (lang() === 'ja' ? 1.75 : 1)))
	);
	const club = $derived(student.club === 'EmptyClub' ? '' : student.clubLabel);
	const traits = $derived([
		{ label: t('Tấn công', '攻撃'), value: tx(BULLET_META[student.bulletType].label), note: '', icon: { kind: 'bullet' as const, value: student.bulletType } },
		{ label: t('Giáp', '防御'), value: tx(ARMOR_META[student.armorType].label), note: '', icon: { kind: 'armor' as const, value: student.armorType } },
		{ label: t('Vai trò', '役割'), value: tx(ROLE_META[student.tacticRole].label), note: '' },
		{ label: t('Đội hình', '部隊'), value: tx(SQUAD_META[student.squadType].label), note: tx(POSITION_META[student.position].label) },
		{
			label: t('Vũ khí', '武器'),
			value: student.weaponType,
			note: student.cover ? t('có dùng vật chắn', '遮蔽物を使う') : t('không dùng vật chắn', '遮蔽物を使わない')
		}
	]);
</script>

<svelte:head>
	<title>{student.name} | {t('Hồ sơ học sinh', '生徒プロフィール')} | Kivotos Archive</title>
	<meta
		name="description"
		content={t(
			`Thông tin chi tiết, kỹ năng, chỉ số, vũ khí đặc trưng và quà tặng yêu thích của ${student.name} (${student.schoolLabel}) trong Blue Archive.`,
			`ブルーアーカイブの${student.name}（${student.schoolLabel}）のプロフィール、スキル、ステータス、固有武器、好きな贈り物。`
		)}
	/>
</svelte:head>
<svelte:window onkeydown={onKey} />

<div class="profile" style:--c={data.schoolColor}>
	<StudentStage {student} chapter={chapter.id} color={data.schoolColor} />

	<section class="identity" aria-label={t('Nhận dạng', '基本情報')}>
		<nav class="crumbs" aria-label={t('Vị trí', '現在地')}>
			<a class="lg-press" href="/danh-ba{lastCatalog.search}"><GlassLayer /><ChevronLeft size={19} />{t('Danh bạ', '生徒名簿')}</a>
			<a class="lg-press" href="/danh-ba?school={student.school}">
				<GlassLayer /><img src={getSchoolIconUrl(student.school)} alt="" width="22" height="22" />{student.schoolLabel}
			</a>
		</nav>

		<div class="who">
			<p class="rarity">
				<span class="stars" role="img" aria-label={t(`Độ hiếm gốc ${student.starGrade} sao`, `初期レア度★${student.starGrade}`)}>
					{#each { length: student.starGrade } as _, i (i)}<Star size={22} fill="currentColor" strokeWidth={0} />{/each}
				</span>
				{tx(LIMITED_META[student.isLimited].label)}
			</p>
			<h1 style:--n={nameWidth}>
				{student.baseName}
				{#if student.variant}<span>{student.variant}</span>{/if}
			</h1>
			<p class="jp" lang={t('ja', 'en')}>{student.altFullName}</p>
			<p class="school"><b>{student.schoolLongLabel}</b>{#if club}<br />{club}{/if}</p>

			<dl>
				{#each traits as trait (trait.label)}
					<div>
						<dt>{trait.label}</dt>
						<dd>{#if trait.icon}<span class="type"><TypeIcon {...trait.icon} size={22} /></span>{/if}<b>{trait.value}</b> {trait.note}</dd>
					</div>
				{/each}
			</dl>

			{#if student.altVersions.length > 0}
				<nav class="alts" aria-label={t('Phiên bản khác', '別衣装')}>
					{#each student.altVersions as alt (alt.id)}
						<a class="lg-press" href={linkTo(alt.slug)}>
							<GlassLayer />
							<img src={getStudentIconUrl(alt.id)} alt="" width="40" height="40" />
							{alt.variant || t('Bản gốc', '通常')}
						</a>
					{/each}
				</nav>
			{/if}
		</div>
	</section>

	<div class="dock" bind:this={dock}>
		<GlassLayer />
		<div class="tabs" role="tablist" aria-label={t('Các mục của hồ sơ', 'プロフィールの項目')} use:droplet={{ lens: true }}>
			{#each chapters as c (c.id)}
				{@const Icon = c.icon}
				<button
					type="button"
					role="tab"
					id="tab-{c.id}"
					aria-controls="chapter"
					aria-selected={c.id === chapter.id}
					tabindex={c.id === chapter.id ? 0 : -1}
					onclick={() => open(c.id)}
				>
					<Icon size={19} />
					<span>{c.label}</span>
				</button>
			{/each}
		</div>
	</div>

	<div class="panel lg-glass" id="chapter" role="tabpanel" aria-labelledby="tab-{chapter.id}" use:specular>
		<div class="scroll" bind:this={scroller}>
			<!-- Chương chỉ số giữ nguyên khi đổi học sinh: sao trượt sang vị trí mới, nhìn ra ngay chênh lệch -->
			{#key chapter.id === 'chi-so' ? chapter.id : `${student.id}/${chapter.id}`}
				<div class="chapter">
					<h2>{chapter.title}</h2>
					{#if chapter.id === 'ho-so'}
						<ProfileSection {student} />
					{:else if chapter.id === 'ky-nang'}
						<SkillsSection {student} />
					{:else if chapter.id === 'chi-so'}
						<StatsSection {student} color={data.schoolColor} />
					{:else if chapter.id === 'trang-bi'}
						<GearSection {student} color={data.schoolColor} />
					{:else if chapter.id === 'cafe'}
						<CafeAndGiftsSection {student} />
					{:else}
						<p class="legend">
							{#if student.altVersions.length > 0}{t('Đường chấm sáng nối tới các phiên bản khác.', '光る点線は別衣装につながっています。')}{/if}
							{#if student.clubmates.length > 0}{club
								? t('Đường liền nối những bạn cùng câu lạc bộ.', '実線は同じ部活の仲間をつないでいます。')
								: t('Đường liền nối những bạn cùng trường.', '実線は同じ学園の仲間をつないでいます。')}{/if}
							<a href="/?truong={student.school}">{t(`Bay tới thiên hà ${student.schoolLabel}`, `${student.schoolLabel}の銀河へ`)}</a>
						</p>
						<StudentConstellation {student} color={data.schoolColor} />
					{/if}
				</div>
			{/key}
		</div>
	</div>

	<nav class="neighbors" aria-label={t('Học sinh kế bên', '前後の生徒')}>
		<a class="lg-press" href={linkTo(data.prev.slug)}>
			<GlassLayer /><ChevronLeft size={20} /><img src={getStudentIconUrl(data.prev.id)} alt="" width="40" height="40" /><span>{data.prev.name}</span>
		</a>
		<a class="lg-press" href={linkTo(data.next.slug)}>
			<GlassLayer /><span>{data.next.name}</span><img src={getStudentIconUrl(data.next.id)} alt="" width="40" height="40" /><ChevronRight size={20} />
		</a>
	</nav>
</div>

<style>
	.profile {
		--panel-w: clamp(470px, 42vw, 680px);
		position: relative;
		height: 100dvh;
		min-height: 700px;
		overflow: clip;
		font-size: 16px;
	}
	a {
		color: inherit;
	}
	:is(a, .tabs button):focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}

	/* ---------- Tên và nhận dạng ---------- */
	.identity {
		position: absolute;
		inset: 0 auto 0 0;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		width: min(27vw, 440px);
		padding: 86px 0 104px 32px;
		text-shadow: 0 1px 14px rgb(18 7 32 / 0.9), 0 0 3px rgb(18 7 32 / 0.8);
		pointer-events: none;
	}
	/* Bóng tối nhẹ để chữ đọc rõ khi tranh có cánh hoặc súng lấn sang */
	.identity::before {
		content: '';
		position: absolute;
		inset: 0 -30% 0 0;
		z-index: -1;
		background: linear-gradient(90deg, rgb(18 7 32 / 0.94), rgb(18 7 32 / 0.8) 50%, transparent);
	}
	.identity :is(a, dl) {
		pointer-events: auto;
	}
	.crumbs,
	.alts {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.crumbs a,
	.alts a,
	.neighbors a {
		position: relative;
		isolation: isolate;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 46px;
		padding: 0 18px 0 12px;
		border-radius: 999px;
		font-size: 15px;
		font-weight: 700;
		text-shadow: none;
		white-space: nowrap;
	}
	.crumbs img {
		width: 22px;
		height: 22px;
		object-fit: contain;
	}
	.rarity {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
		font-weight: 600;
	}
	.stars {
		display: inline-flex;
		color: #ffd166;
		filter: drop-shadow(0 0 8px rgb(255 190 80 / 0.55));
	}
	h1 {
		margin: 6px 0 8px;
		/* Cỡ chữ theo từ dài nhất để tên luôn vừa cột */
		font-size: clamp(36px, min(38vw / var(--n), 13vh), 104px);
		font-weight: 850;
		line-height: 0.98;
		letter-spacing: -0.045em;
	}
	h1 span {
		display: block;
		margin-top: 8px;
		color: color-mix(in srgb, var(--c) 45%, #fff);
		font-size: clamp(22px, 2vw, 32px);
		font-weight: 650;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.jp {
		font-family: var(--font-jp);
		font-size: 17px;
		font-weight: 600;
	}
	.school {
		margin-top: 10px;
		font-size: 16px;
		line-height: 1.45;
	}
	dl {
		margin: 16px 0;
	}
	dl div {
		display: grid;
		grid-template-columns: 82px 1fr;
		padding: 7px 0;
		border-top: 1px solid rgb(255 225 242 / 0.16);
	}
	dt {
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	dd {
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	dd b {
		color: #fff;
		font-size: 16px;
	}
	.type {
		display: inline-block;
		margin: -4px 7px -5px 0;
		vertical-align: middle;
	}
	@media (min-width: 1180px) and (max-height: 760px) {
		dl {
			margin: 10px 0;
		}
		dl div {
			padding: 4px 0;
		}
		h1 {
			font-size: min(38vw / var(--n), 10.5vh);
		}
	}
	.alts a {
		padding-left: 4px;
		gap: 9px;
	}
	.alts img,
	.neighbors img {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		object-fit: cover;
	}

	/* ---------- Thanh chương ---------- */
	.dock {
		position: absolute;
		bottom: 20px;
		left: 50%;
		z-index: 5;
		isolation: isolate;
		padding: 5px;
		border-radius: 999px;
		transform: translateX(-50%);
	}
	.tabs {
		display: flex;
	}
	.tabs button {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 50px;
		padding: 0 17px;
		border-radius: 999px;
		color: rgb(255 238 247 / 0.84);
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
		transition: color 200ms;
	}
	.tabs button:is(:hover, [aria-selected='true']) {
		color: #fff;
	}

	/* ---------- Tấm kính nội dung ---------- */
	.panel {
		position: absolute;
		top: 84px;
		right: 24px;
		bottom: 98px;
		width: var(--panel-w);
		border-radius: 34px;
		overflow: hidden;
	}
	.scroll {
		position: relative;
		z-index: 3;
		height: 100%;
		padding: 0 30px;
		overflow: hidden auto;
		overscroll-behavior: contain;
		scrollbar-color: rgb(255 225 242 / 0.3) transparent;
		scrollbar-width: thin;
		-webkit-mask: linear-gradient(180deg, transparent, #000 28px calc(100% - 36px), transparent);
		mask: linear-gradient(180deg, transparent, #000 28px calc(100% - 36px), transparent);
	}
	.chapter {
		padding: 28px 0 38px;
		animation: arrive var(--lg-smooth-ms) var(--lg-spring-smooth);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(26px);
		}
	}
	h2 {
		margin-bottom: 18px;
		font-size: 30px;
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.03em;
	}
	/* :where để từng mục tự chỉnh tiêu đề riêng của mình */
	:global(:where(.profile .chapter h3)) {
		margin: 30px 0 12px;
		font-size: 20px;
		font-weight: 750;
		letter-spacing: -0.015em;
	}
	.chapter :global(.field) {
		height: clamp(450px, calc(100dvh - 350px), 660px);
	}
	.legend {
		font-size: 16px;
		line-height: 1.6;
	}
	.legend a {
		color: #ffb3d6;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	/* ---------- Người kế bên ---------- */
	.neighbors {
		position: absolute;
		inset: auto 24px 24px;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}
	.neighbors a {
		height: 52px;
		padding: 0 18px 0 12px;
		pointer-events: auto;
	}
	.neighbors a:last-child {
		padding: 0 12px 0 18px;
	}
	@media (min-width: 1180px) and (max-width: 1359px) {
		.neighbors span:not(:global(.layer)) {
			display: none;
		}
		.neighbors a,
		.neighbors a:last-child {
			padding: 0 10px;
		}
	}

	/* ---------- Màn hẹp: xếp dọc, cuộn tự nhiên ---------- */
	@media (max-width: 1179px) {
		.profile {
			height: auto;
			min-height: 0;
			padding-bottom: 24px;
		}
		.identity {
			position: relative;
			inset: auto;
			display: block;
			width: auto;
			margin-top: -150px;
			padding: 0 20px;
		}
		.identity::before {
			display: none;
		}
		.crumbs {
			position: absolute;
			bottom: calc(100% + min(74svh, 660px) - 150px - 68px);
			left: 14px;
		}
		.crumbs a:nth-child(2) {
			display: none;
		}
		h1 {
			font-size: min(76vw / var(--n) * 1.5, 88px);
		}
		h1 span {
			font-size: 26px;
		}
		.dock {
			position: sticky;
			/* Nằm trên dải mờ của thanh điều hướng (z-index 39) */
			z-index: 41;
			top: 76px;
			bottom: auto;
			left: auto;
			width: fit-content;
			margin: 22px auto 14px;
			transform: none;
		}
		.panel {
			position: relative;
			inset: auto;
			width: auto;
			margin: 0 12px;
		}
		.scroll {
			height: auto;
			padding: 0 20px;
			overflow: visible;
			-webkit-mask: none;
			mask: none;
		}
		.neighbors {
			position: static;
			gap: 12px;
			padding: 20px 12px 0;
		}
		.neighbors a {
			max-width: calc(50% - 6px);
			min-width: 0;
		}
		.neighbors span:not(:global(.layer)) {
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}
	@media (min-width: 640px) and (max-width: 1179px) {
		dl {
			display: grid;
			grid-template-columns: 1fr 1fr;
			column-gap: 36px;
		}
	}
	@media (max-width: 767px) {
		.dock {
			top: 8px;
			width: auto;
			margin-inline: 10px;
			border-radius: 26px;
		}
		.tabs button {
			flex: 1 1 0;
			flex-direction: column;
			justify-content: center;
			gap: 3px;
			min-width: 0;
			height: 52px;
			padding: 0;
			border-radius: 21px;
			font-size: 12px;
			letter-spacing: -0.02em;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.chapter {
			animation: none;
		}
	}
</style>
