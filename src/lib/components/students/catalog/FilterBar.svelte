<!--
  Command Capsule + Ngăn kéo Bộ lọc trượt Liquid Glass (Slide-Over Sheet iOS 27):
  - Xóa bỏ khối hộp lọc 3 tầng cồng kềnh; trên màn hình chính chỉ còn 1 thanh Command mảnh gọn
    và dải học viện có huy hiệu sắc nét (.school-emblem).
  - Toàn bộ tiêu chí lọc chi tiết mở trượt mượt mà từ cạnh phải bằng use:modalLayer + SPRING_SMOOTH.
-->
<script lang="ts">
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { fade, fly } from 'svelte/transition';
	import {
		ArrowUpDown,
		Check,
		LayoutGrid,
		List,
		RotateCcw,
		Search,
		SlidersHorizontal,
		Star,
		X
	} from 'lucide-svelte';
	import { droplet } from '#lib/actions/droplet';
	import { modalLayer } from '#lib/actions/modal-layer';
	import { specular } from '#lib/actions/specular';
	import { getSchoolIconUrl } from '#lib/core/assets';
	import {
		ARMOR_META,
		BULLET_META,
		LIMITED_META,
		POSITION_META,
		ROLE_META,
		SQUAD_META
	} from '#lib/core/combat-meta';
	import type {
		ArmorType,
		BulletType,
		FilterOptions,
		LimitedCategory,
		PositionType,
		SortKey,
		SquadType,
		StudentFilterQuery,
		TacticRole
	} from '#lib/core/types';
	import { SPRING_SMOOTH } from '#lib/motion';
	import { t, tx } from '#lib/i18n';

	interface Props {
		filter: StudentFilterQuery;
		options: FilterOptions;
		matchedCount: number;
		viewMode: 'grid' | 'table';
		onUpdateFilter: (patch: Partial<StudentFilterQuery>) => void;
		onResetFilter: () => void;
		onChangeViewMode: (mode: 'grid' | 'table') => void;
	}

	let {
		filter,
		options,
		matchedCount,
		viewMode,
		onUpdateFilter,
		onResetFilter,
		onChangeViewMode
	}: Props = $props();

	let drawerOpen = $state(false);

	const bulletKeys: readonly BulletType[] = ['Explosion', 'Pierce', 'Mystic', 'Sonic'];
	const armorKeys: readonly ArmorType[] = [
		'LightArmor',
		'HeavyArmor',
		'Unarmed',
		'ElasticArmor',
		'CompositeArmor'
	];
	const squadKeys: readonly SquadType[] = ['Main', 'Support'];
	const roleKeys: readonly TacticRole[] = [
		'DamageDealer',
		'Tanker',
		'Supporter',
		'Healer',
		'Vehicle'
	];
	const positionKeys: readonly PositionType[] = ['Front', 'Middle', 'Back'];
	const starKeys: readonly ('3' | '2' | '1')[] = ['3', '2', '1'];
	const limitedKeys: readonly LimitedCategory[] = [0, 1, 2, 3, 4];

	const activeFilterCount = $derived(
		[
			filter.school,
			filter.squad,
			filter.role,
			filter.bullet,
			filter.armor,
			filter.star,
			filter.position,
			filter.limited
		].filter(Boolean).length
	);

	function toggleField<K extends keyof StudentFilterQuery>(key: K, val: StudentFilterQuery[K]) {
		onUpdateFilter({ [key]: filter[key] === val ? '' : val } as Partial<StudentFilterQuery>);
	}
</script>

<section id="archive-directory" aria-label={t('Tìm và lọc học sinh', '生徒の検索と絞り込み')} class="space-y-3.5">
	<!-- Hàng 1: Command Capsule 1 hàng tinh gọn bằng Liquid Glass -->
	<div
		use:specular
		class="lg-glass lg-glass--thick flex flex-col gap-2.5 rounded-[28px] p-2.5 md:flex-row md:items-center md:rounded-full md:p-2"
	>
		<!-- Ô tìm kiếm -->
		<div class="relative z-10 flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-primary"
			/>
			<input
				type="search"
				value={filter.q}
				oninput={(e) => onUpdateFilter({ q: (e.currentTarget as HTMLInputElement).value })}
				placeholder={t('Tìm nhanh học sinh (Ibuki, Hina, ミカ, AR, Gehenna)...', '生徒を検索（イブキ、ヒナ、AR、ゲヘナなど）')}
				class="lg-glass--inset h-12 w-full rounded-full pr-10 pl-11 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
			/>
			{#if filter.q}
				<button
					type="button"
					onclick={() => onUpdateFilter({ q: '' })}
					aria-label={t('Xóa từ khóa tìm kiếm', '検索ワードを消す')}
					class="lg-press absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
				>
					<X class="h-4 w-4" />
				</button>
			{/if}
		</div>

		<!-- Nút mở Ngăn kéo Bộ lọc + Sắp xếp + Lưới/Bảng -->
		<div class="relative z-10 flex flex-wrap items-center justify-between gap-2 md:justify-end">
			<span
				class="px-2.5 text-xs font-bold text-muted-foreground tabular-nums"
			>
				<strong class="text-foreground">{matchedCount}</strong>/{options.totalStudents}
			</span>

			<button
				type="button"
				onclick={() => (drawerOpen = true)}
				class="lg-press inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-extrabold transition-colors {activeFilterCount >
				0
					? 'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_8px_20px_-6px_rgba(217,47,118,0.55)]'
					: 'lg-glass--inset text-foreground hover:border-primary/45 hover:text-primary'}"
			>
				<SlidersHorizontal class="h-4 w-4" />
				<span>{t('Bộ lọc', '絞り込み')}</span>
				{#if activeFilterCount > 0}
					<span
						class="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-extrabold"
					>
						{activeFilterCount}
					</span>
				{/if}
			</button>

			<div class="relative inline-flex items-center">
				<ArrowUpDown class="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-primary" />
				<select
					aria-label={t('Sắp xếp học sinh', '並び替え')}
					value={filter.sort}
					onchange={(e) =>
						onUpdateFilter({ sort: (e.currentTarget as HTMLSelectElement).value as SortKey })}
					class="lg-glass--inset h-11 cursor-pointer appearance-none rounded-full pr-7 pl-9 text-xs font-bold text-foreground focus:border-primary focus:outline-none"
				>
					<option value="default">{t('Mới nhất', '新着順')}</option>
					<option value="name">{t('Tên A – Z', '名前順')}</option>
					<option value="rarity">{t('Số sao', 'レア度順')}</option>
					<option value="atk">{t('Tấn công cao nhất', '攻撃力が高い順')}</option>
					<option value="hp">{t('HP cao nhất', 'HPが高い順')}</option>
				</select>
			</div>

			<div
				use:droplet
				class="lg-glass--inset inline-flex h-11 items-center rounded-full p-1"
				role="group"
				aria-label={t('Chế độ hiển thị', '表示形式')}
			>
				<button
					type="button"
					aria-pressed={viewMode === 'grid'}
					onclick={() => onChangeViewMode('grid')}
					aria-label={t('Dạng thẻ', 'カード表示')}
					title={t('Dạng thẻ', 'カード表示')}
					class="lg-press inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors {viewMode ===
					'grid'
						? 'text-white'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					<LayoutGrid class="h-4 w-4" />
				</button>
				<button
					type="button"
					aria-pressed={viewMode === 'table'}
					onclick={() => onChangeViewMode('table')}
					aria-label={t('Dạng bảng', '一覧表示')}
					title={t('Dạng bảng', '一覧表示')}
					class="lg-press inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors {viewMode ===
					'table'
						? 'text-white'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					<List class="h-4 w-4" />
				</button>
			</div>
		</div>
	</div>

	<!-- Hàng 2: Dải Học viện mảnh gọn nổi trực tiếp trên nền trời (huy hiệu .school-emblem rõ nét) -->
	<div class="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
		<button
			type="button"
			onclick={() => onUpdateFilter({ school: '' })}
			class="lg-press inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-extrabold transition-colors {filter.school ===
			''
				? 'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_8px_18px_-6px_rgba(217,47,118,0.55)]'
				: 'lg-glass lg-glass--clear text-foreground/85 hover:text-primary'}"
		>
			<span class="relative z-10">{t('Tất cả', 'すべて')}</span>
			<span class="relative z-10 opacity-75">({options.totalStudents})</span>
		</button>

		{#each options.schools as sch (sch.value)}
			{@const active = filter.school === sch.value}
			<button
				type="button"
				onclick={() => toggleField('school', sch.value)}
				class="lg-press inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-xs font-bold transition-colors {active
					? 'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_8px_18px_-6px_rgba(217,47,118,0.5)]'
					: 'lg-glass lg-glass--clear text-foreground/85 hover:text-primary'}"
			>
				<img
					src={getSchoolIconUrl(sch.value)}
					alt=""
					width="18"
					height="18"
					loading="lazy"
					class="relative z-10 h-4.5 w-4.5 object-contain {active
						? 'school-emblem-light'
						: 'school-emblem'}"
				/>
				<span class="relative z-10">{sch.label}</span>
				<span class="relative z-10 text-[11px] opacity-70 tabular-nums">{sch.count}</span>
			</button>
		{/each}
	</div>

	<!-- Dải tóm tắt bộ lọc đang bật (chỉ hiện khi có bộ lọc) -->
	{#if activeFilterCount > (filter.school ? 1 : 0) || filter.q}
		<div class="flex flex-wrap items-center gap-2 text-xs">
			<span class="font-bold text-muted-foreground">{t('Đang lọc:', '絞り込み中：')}</span>

			{#if filter.squad}
				<button
					type="button"
					onclick={() => onUpdateFilter({ squad: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 font-bold text-primary"
				>
					{tx(SQUAD_META[filter.squad].label)}
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if filter.bullet}
				<button
					type="button"
					onclick={() => onUpdateFilter({ bullet: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-bold {BULLET_META[
						filter.bullet
					].badgeClass}"
				>
					{tx(BULLET_META[filter.bullet].label)}
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if filter.armor}
				<button
					type="button"
					onclick={() => onUpdateFilter({ armor: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-bold {ARMOR_META[
						filter.armor
					].badgeClass}"
				>
					{tx(ARMOR_META[filter.armor].label)}
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if filter.role}
				<button
					type="button"
					onclick={() => onUpdateFilter({ role: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 font-bold text-primary"
				>
					{tx(ROLE_META[filter.role].label)}
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if filter.star}
				<button
					type="button"
					onclick={() => onUpdateFilter({ star: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-bold text-amber-600 dark:text-amber-300"
				>
					{filter.star}★
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if filter.position}
				<button
					type="button"
					onclick={() => onUpdateFilter({ position: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 font-bold text-primary"
				>
					{tx(POSITION_META[filter.position].label)}
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if filter.limited !== ''}
				<button
					type="button"
					onclick={() => onUpdateFilter({ limited: '' })}
					class="lg-press inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 font-bold text-primary"
				>
					{tx(LIMITED_META[Number(filter.limited) as LimitedCategory].label)}
					<X class="h-3 w-3" />
				</button>
			{/if}

			<button
				type="button"
				onclick={onResetFilter}
				class="lg-press ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 font-bold text-primary hover:underline"
			>
				<RotateCcw class="h-3.5 w-3.5" />
				{t('Xóa hết', 'すべて解除')}
			</button>
		</div>
	{/if}
</section>

<!-- NGĂN KÉO BỘ LỌC TRƯỢT LIQUID GLASS TỪ CẠNH PHẢI (Slide-Over Sheet iOS 27) -->
{#if drawerOpen}
	<div
		use:modalLayer={{ onClose: () => (drawerOpen = false) }}
		role="dialog"
		aria-modal="true"
		aria-label={t('Bộ lọc học sinh', '生徒の絞り込み')}
		tabindex="-1"
		class="fixed inset-0 z-50 flex justify-end overflow-hidden"
	>
		<button
			type="button"
			aria-label={t('Đóng bộ lọc', '絞り込みを閉じる')}
			onclick={() => (drawerOpen = false)}
			transition:fade={{ duration: 260 }}
			class="absolute inset-0 cursor-default bg-[#0e0719]/45"
		></button>

		<aside
			in:fly={{ x: 480, opacity: 1, ...SPRING_SMOOTH }}
			out:fly={{ x: 480, opacity: 1, duration: 280 }}
			use:specular
			class="lg-glass m-3 flex h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-[32px]"
		>
			<!-- Đầu ngăn kéo -->
			<div class="relative z-10 flex items-center justify-between border-b border-border/70 px-6 py-4">
				<div>
					<h2 class="text-base font-extrabold text-foreground">{t('Bộ lọc chiến thuật', '条件で絞り込む')}</h2>
					<p class="text-xs text-muted-foreground">
						{t('Đang khớp', '該当')} <strong class="text-primary tabular-nums">{matchedCount}</strong> /
						{options.totalStudents} {t('học sinh', '人')}
					</p>
				</div>
				<button
					type="button"
					onclick={() => (drawerOpen = false)}
					aria-label={t('Đóng bộ lọc', '絞り込みを閉じる')}
					class="lg-glass--inset lg-press flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-foreground hover:text-primary"
				>
					<X class="h-4.5 w-4.5" />
				</button>
			</div>

			<!-- Nội dung lọc cuộn được -->
			<div class="relative z-10 flex-1 space-y-5 overflow-y-auto px-6 py-5">
				<!-- Đội hình & Độ hiếm -->
				<div class="grid grid-cols-2 gap-4">
					<div class="space-y-2">
						<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
							{t('Đội hình', '部隊')}
						</p>
						<div class="flex flex-wrap gap-1.5">
							{#each squadKeys as sq (sq)}
								{@const active = filter.squad === sq}
								<button
									type="button"
									onclick={() => toggleField('squad', sq)}
									class="lg-press min-h-9 cursor-pointer rounded-full border px-3 text-xs font-extrabold transition-colors {active
										? SQUAD_META[sq].badgeClass + ' ring-2 ring-primary/25'
										: 'lg-glass--inset border-transparent text-muted-foreground hover:text-foreground'}"
								>
									{tx(SQUAD_META[sq].label)}
								</button>
							{/each}
						</div>
					</div>

					<div class="space-y-2">
						<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
							{t('Độ hiếm', 'レア度')}
						</p>
						<div class="flex flex-wrap gap-1.5">
							{#each starKeys as st (st)}
								{@const active = filter.star === st}
								<button
									type="button"
									onclick={() => toggleField('star', st)}
									class="lg-press inline-flex min-h-9 cursor-pointer items-center gap-0.5 rounded-full border px-2.5 text-xs font-bold transition-colors {active
										? 'border-amber-400/50 bg-amber-500/15 text-amber-500'
										: 'lg-glass--inset border-transparent text-muted-foreground'}"
								>
									{#each Array(Number(st)) as _, idx (idx)}
										<Star class="h-3 w-3 fill-amber-400 text-amber-400" />
									{/each}
								</button>
							{/each}
						</div>
					</div>
				</div>

				<!-- Hệ Tấn công -->
				<div class="space-y-2">
					<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
						{t('Hệ tấn công', '攻撃タイプ')}
					</p>
					<div class="grid grid-cols-2 gap-2">
						{#each bulletKeys as bt (bt)}
							{@const active = filter.bullet === bt}
							<button
								type="button"
								onclick={() => toggleField('bullet', bt)}
								class="lg-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-2xl border pr-3.5 pl-2.5 text-xs font-bold transition-colors {active
									? BULLET_META[bt].badgeClass + ' ring-2 ring-primary/20'
									: 'lg-glass--inset border-transparent text-foreground/85 hover:text-foreground'}"
							>
								<TypeIcon kind="bullet" value={bt} size={22} />
								<span>{tx(BULLET_META[bt].label)}</span>
							</button>
						{/each}
					</div>
				</div>

				<!-- Loại Giáp -->
				<div class="space-y-2">
					<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
						{t('Loại giáp', '防御タイプ')}
					</p>
					<div class="flex flex-wrap gap-2">
						{#each armorKeys as arm (arm)}
							{@const active = filter.armor === arm}
							<button
								type="button"
								onclick={() => toggleField('armor', arm)}
								class="lg-press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border pr-3 pl-1.5 text-xs font-bold transition-colors {active
									? ARMOR_META[arm].badgeClass + ' ring-2 ring-primary/20'
									: 'lg-glass--inset border-transparent text-foreground/85'}"
							>
								<TypeIcon kind="armor" value={arm} size={22} />
								{tx(ARMOR_META[arm].label)}
							</button>
						{/each}
					</div>
				</div>

				<!-- Vai trò -->
				<div class="space-y-2">
					<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
						{t('Vai trò', '役割')}
					</p>
					<div class="flex flex-wrap gap-2">
						{#each roleKeys as rk (rk)}
							{@const active = filter.role === rk}
							<button
								type="button"
								onclick={() => toggleField('role', rk)}
								class="lg-press min-h-9 cursor-pointer rounded-full border px-3.5 text-xs font-bold transition-colors {active
									? 'border-primary/40 bg-primary-soft text-primary'
									: 'lg-glass--inset border-transparent text-foreground/85'}"
							>
								{tx(ROLE_META[rk].label)}
							</button>
						{/each}
					</div>
				</div>

				<!-- Vị trí -->
				<div class="space-y-2">
					<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
						{t('Vị trí', 'ポジション')}
					</p>
					<div class="grid grid-cols-3 gap-2">
						{#each positionKeys as pos (pos)}
							{@const active = filter.position === pos}
							<button
								type="button"
								onclick={() => toggleField('position', pos)}
								class="lg-press min-h-10 cursor-pointer rounded-2xl border px-3 text-xs font-bold transition-colors {active
									? 'border-primary/40 bg-primary-soft text-primary'
									: 'lg-glass--inset border-transparent text-foreground/85'}"
							>
								{tx(POSITION_META[pos].label)}
							</button>
						{/each}
					</div>
				</div>

				<!-- Phân loại Banner -->
				<div class="space-y-2">
					<p class="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">
						{t('Cách phát hành', '募集区分')}
					</p>
					<div class="flex flex-wrap gap-2">
						{#each limitedKeys as lim (lim)}
							{@const strVal = String(lim) as StudentFilterQuery['limited']}
							{@const active = filter.limited === strVal}
							<button
								type="button"
								onclick={() => toggleField('limited', strVal)}
								class="lg-press min-h-9 cursor-pointer rounded-full border px-3.5 text-xs font-bold transition-colors {active
									? LIMITED_META[lim].badgeClass + ' ring-2 ring-primary/20'
									: 'lg-glass--inset border-transparent text-foreground/85'}"
							>
								{tx(LIMITED_META[lim].label)}
							</button>
						{/each}
					</div>
				</div>
			</div>

			<!-- Chân ngăn kéo -->
			<div class="relative z-10 flex items-center gap-2.5 border-t border-border/70 px-6 py-4">
				<button
					type="button"
					onclick={onResetFilter}
					class="lg-glass--inset lg-press inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-foreground hover:text-primary"
				>
					<RotateCcw class="h-3.5 w-3.5" />
					{t('Đặt lại', 'リセット')}
				</button>
				<button
					type="button"
					onclick={() => (drawerOpen = false)}
					class="lg-press inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-b from-primary to-primary-hover px-5 text-xs font-extrabold text-primary-foreground shadow-[0_10px_24px_-8px_rgba(217,47,118,0.55)]"
				>
					<Check class="h-4 w-4" />
					{t(`Xem ${matchedCount} học sinh`, `${matchedCount}人を表示`)}
				</button>
			</div>
		</aside>
	</div>
{/if}
