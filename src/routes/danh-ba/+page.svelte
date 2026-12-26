<script lang="ts">
	import type { PageProps } from './$types';
	import { ChevronDown, SearchX, Telescope } from 'lucide-svelte';
	import { specular } from '#lib/actions/specular';
	import { filterAndSortStudents } from '#lib/application/use-cases/list-students';
	import { flip } from 'svelte/animate';
	import { scale } from 'svelte/transition';
	import { flushSync } from 'svelte';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { CATALOG_STEP, catalogSearch, EMPTY_FILTER, parseCatalogUrl } from '#lib/core/catalog-url';
	import { lastCatalog, rememberCatalog } from '#lib/stores/last-catalog.svelte';
	import { prefersReducedMotion, SPRING_SMOOTH } from '#lib/motion';
	import { getSchoolColor } from '#lib/core/star-map';
	import { DEFAULT_SKY, sky } from '#lib/stores/sky.svelte';
	import type { StudentFilterQuery } from '#lib/core/types';
	import Button from '#lib/components/ui/Button.svelte';
	import FilterBar from '#lib/components/students/catalog/FilterBar.svelte';
	import StudentCard from '#lib/components/students/catalog/StudentCard.svelte';
	import StudentTable from '#lib/components/students/catalog/StudentTable.svelte';
	import { t } from '#lib/i18n';

	let { data }: PageProps = $props();

	const calm = prefersReducedMotion();

	/** Địa chỉ đang hiện trên thanh trình duyệt; `page.url` đứng yên khi địa chỉ được ghi kiểu shallow. */
	const shownUrl = () => page.shallow?.url ?? page.url;
	const start = parseCatalogUrl(shownUrl().searchParams);
	let filter = $state.raw(start.filter);
	let visibleLimit = $state(start.limit);
	let viewMode = $state(start.view);
	/** Tắt hiệu ứng phồng lên khi phải mở thêm thẻ để đón ảnh bay về. */
	let quiet = $state(false);

	const filteredStudents = $derived(filterAndSortStudents(data.allStudents, filter));
	const visibleStudents = $derived(filteredStudents.slice(0, visibleLimit));
	const remainingCount = $derived(Math.max(0, filteredStudents.length - visibleStudents.length));

	let typing: ReturnType<typeof setTimeout> | undefined;
	const currentSearch = () => catalogSearch({ filter, limit: visibleLimit, view: viewMode });
	function writeUrl(): void {
		clearTimeout(typing);
		if (currentSearch() !== location.search) void goto(`/danh-ba${currentSearch()}`, { shallow: true, replace: true });
	}

	function handleUpdateFilter(patch: Partial<StudentFilterQuery>) {
		filter = { ...filter, ...patch };
		visibleLimit = CATALOG_STEP;
		// Đang gõ thì chờ ngừng tay mới ghi, vì trình duyệt giới hạn số lần đổi địa chỉ
		clearTimeout(typing);
		typing = setTimeout(writeUrl, 'q' in patch ? 300 : 0);
	}
	const handleResetFilter = () => handleUpdateFilter(EMPTY_FILTER);
	function showUpTo(limit: number): void {
		visibleLimit = limit;
		writeUrl();
	}

	/** Đưa thẻ của học sinh vừa xem vào màn hình để ảnh có chỗ bay về. */
	function bringBack(slug: string): void {
		const index = filteredStudents.findIndex((s) => s.slug === slug);
		if (index < 0) return;
		if (index >= visibleLimit) {
			quiet = true;
			visibleLimit = Math.ceil((index + 1) / CATALOG_STEP) * CATALOG_STEP;
			flushSync();
			quiet = false;
			typing = setTimeout(writeUrl);
		}
		const card = document.querySelector(`[data-art="${CSS.escape(slug)}"]`);
		if (!card) return;
		const { top, bottom, height } = card.getBoundingClientRect();
		const seen = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
		if (seen < height * 0.4) card.scrollIntoView({ block: 'center', behavior: 'instant' });
	}

	beforeNavigate(({ to }) => {
		if (to?.route.id === page.route.id) return;
		clearTimeout(typing);
		rememberCatalog(currentSearch(), window.scrollY);
	});
	afterNavigate(({ type, from, to, shallow }) => {
		if (from?.route.id === '/hoc-sinh/[slug]') {
			if (type === 'link' && to?.url.search === lastCatalog.search) {
				window.scrollTo({ top: lastCatalog.scrollY, behavior: 'instant' });
			}
			if (from.params?.slug) bringBack(from.params.slug);
		} else if (from?.route.id === page.route.id && !(type === 'goto' && shallow)) {
			// Bấm liên kết hoặc lùi lại ngay trong danh bạ: lấy theo địa chỉ mới
			({ filter, limit: visibleLimit, view: viewMode } = parseCatalogUrl(shownUrl().searchParams));
		}
	});

	// Tinh vân phía sau nhuộm theo trường đang lọc
	$effect(() => {
		sky.color = (filter.school && getSchoolColor(data.allStudents, filter.school)) || DEFAULT_SKY;
		return () => (sky.color = DEFAULT_SKY);
	});
</script>

<svelte:head>
	<title>{t('Danh bạ học sinh', '生徒名簿')} | Kivotos Archive</title>
	<meta name="description" content={t(
		`Tìm và lọc ${data.options.totalStudents} học sinh Blue Archive theo trường, hệ, giáp và vai trò.`,
		`ブルーアーカイブの生徒${data.options.totalStudents}人を、学園・攻撃タイプ・防御タイプ・役割で探せます。`
	)} />
</svelte:head>

<div class="mx-auto max-w-7xl space-y-6 px-4 pt-10 pb-4 sm:px-6 lg:px-8">
	<div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
		<h1 class="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">{t('Danh bạ học sinh', '生徒名簿')}</h1>
		<a
			href={filter.school ? `/?truong=${filter.school}` : '/'}
			class="lg-glass lg-press inline-flex h-11 items-center gap-2 rounded-full pr-5 pl-4 text-[15px] font-bold"
		>
			<Telescope class="h-4.5 w-4.5 text-primary" />
			{filter.school ? t('Xem trường này trên bầu trời', 'この学園を星空で見る') : t('Xem trên bầu trời', '星空で見る')}
		</a>
	</div>

	<FilterBar
		{filter}
		options={data.options}
		matchedCount={filteredStudents.length}
		{viewMode}
		onUpdateFilter={handleUpdateFilter}
		onResetFilter={handleResetFilter}
		onChangeViewMode={(mode) => {
			viewMode = mode;
			writeUrl();
		}}
	/>

	{#if filteredStudents.length === 0}
		<div
			use:specular
			class="lg-glass lg-glass--thick flex flex-col items-center justify-center rounded-[32px] px-6 py-16 text-center"
		>
			<div
				class="relative z-10 mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft text-primary shadow-sm"
			>
				<SearchX class="h-7 w-7" />
			</div>
			<h2 class="relative z-10 text-lg font-extrabold text-foreground">
				{t('Không tìm thấy học sinh phù hợp', '該当する生徒がいません')}
			</h2>
			<p class="relative z-10 mt-1 max-w-md text-sm text-muted-foreground">
				{t('Hãy thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc đang áp dụng.', '検索ワードを変えるか、絞り込みをリセットしてみてください。')}
			</p>
			<Button variant="default" class="relative z-10 mt-5" onclick={handleResetFilter}>
				{t('Đặt lại toàn bộ bộ lọc', '絞り込みをすべてリセット')}
			</Button>
		</div>
	{:else if viewMode === 'grid'}
		<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
			{#each visibleStudents as student (student.id)}
				<!-- Đổi bộ lọc: thẻ còn lại trượt về chỗ mới, thẻ mới phồng lên -->
				<div animate:flip={calm ? { duration: 0 } : SPRING_SMOOTH} in:scale={{ start: 0.88, ...(calm || quiet ? { duration: 0 } : SPRING_SMOOTH) }}>
					<StudentCard {student} onInviteToCafe={(s) => goto(`/cafe?moi=${s.slug}`)} />
				</div>
			{/each}
		</div>
	{:else}
		<StudentTable students={visibleStudents} />
	{/if}

	{#if remainingCount > 0}
		<div class="flex flex-col items-center gap-2.5 pt-4">
			<Button
				variant="glass"
				size="lg"
				onclick={() => showUpTo(visibleLimit + CATALOG_STEP)}
				class="min-w-68"
			>
				<span>{t(`Xem thêm học sinh (còn ${remainingCount})`, `もっと見る（残り${remainingCount}人）`)}</span>
				<ChevronDown class="h-4 w-4 text-primary" />
			</Button>
			<button
				type="button"
				onclick={() => showUpTo(filteredStudents.length)}
				class="cursor-pointer text-xs font-semibold text-muted-foreground transition-colors hover:text-primary hover:underline"
			>
				{t(`Hoặc hiển thị toàn bộ ${filteredStudents.length} học sinh`, `${filteredStudents.length}人すべてを表示`)}
			</button>
		</div>
	{/if}
</div>
