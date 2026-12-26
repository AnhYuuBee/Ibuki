<!--
  Khay chọn học sinh: máy tính nằm cố định bên phải, màn hẹp là tấm trượt từ dưới lên.
  Bấm để đưa vào đội hoặc bỏ ra; dùng chuột thì kéo thẳng được vào sân.
-->
<script lang="ts">
	import { Check, Plus, RotateCcw, Search, X } from 'lucide-svelte';
	import { droplet } from '#lib/actions/droplet';
	import { filterAndSortStudents } from '#lib/application/use-cases/list-students';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { getStudentIconUrl } from '#lib/core/assets';
	import { EMPTY_FILTER } from '#lib/core/catalog-url';
	import { ARMOR_META, BULLET_META, POSITION_META, ROLE_META, SQUAD_META } from '#lib/core/combat-meta';
	import { SLOTS } from '#lib/core/formation';
	import { ARMOR_ORDER, BULLET_ORDER } from '#lib/core/type-chart';
	import type { FilterOptions, SquadType, StudentFilterQuery, StudentSummary, TacticRole } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';

	interface Props {
		students: readonly StudentSummary[];
		schools: FilterOptions['schools'];
		filter: StudentFilterQuery;
		/** Sáu chỗ của đội đang xếp. */
		members: readonly (StudentSummary | null)[];
		active: number | null;
		/** Em đang ở đội khác → tên đội đó. */
		elsewhere: ReadonlyMap<number, string>;
		scroller?: HTMLElement;
		onPick: (student: StudentSummary) => void;
		onSelect: (slot: number) => void;
		onGrab: (event: PointerEvent, student: StudentSummary) => void;
		onHover: (student: StudentSummary) => void;
		onClose: () => void;
	}
	let {
		students,
		schools,
		filter = $bindable(),
		members,
		active,
		elsewhere,
		scroller = $bindable(),
		onPick,
		onSelect,
		onGrab,
		onHover,
		onClose
	}: Props = $props();

	const ROLES: readonly TacticRole[] = ['DamageDealer', 'Tanker', 'Supporter', 'Healer', 'Vehicle'];
	const SQUADS: readonly (SquadType | '')[] = ['', 'Main', 'Support'];

	const shown = $derived(filterAndSortStudents(students, filter));
	const chosen = $derived(new Set(members.map((s) => s?.id)));
	const narrowed = $derived(Boolean(filter.q || filter.school || filter.role || filter.bullet || filter.armor));

	function set(patch: Partial<StudentFilterQuery>): void {
		filter = { ...filter, ...patch };
		scroller?.scrollTo({ top: 0 });
	}
	const toggle = <K extends keyof StudentFilterQuery>(key: K, value: StudentFilterQuery[K]) =>
		set({ [key]: filter[key] === value ? '' : value } as Partial<StudentFilterQuery>);
</script>

<div class="picker">
	<header>
		<h2>{t('Chọn học sinh', '生徒を選ぶ')}</h2>
		<span class="count">{t(`${shown.length} em`, `${shown.length}人`)}</span>
		<button type="button" class="done lg-press" onclick={onClose}>{t('Xong', '完了')}</button>
	</header>

	<!-- Màn hẹp: tấm trượt che mất sân nên nhắc lại sáu chỗ ở đây -->
	<div class="strip">
		{#each SLOTS as squad, i (i)}
			{@const member = members[i]}
			<button
				type="button"
				class:support={squad === 'Support'}
				aria-pressed={active === i}
				aria-label="{tx(SQUAD_META[squad].label)} {squad === 'Main' ? i + 1 : i - 3}: {member?.name ?? t('trống', '空き')}"
				onclick={() => onSelect(i)}
			>
				{#if member}<img src={getStudentIconUrl(member.id)} alt="" width="48" height="48" />{:else}<Plus size={18} />{/if}
			</button>
		{/each}
	</div>

	<div class="tools">
		<label class="search">
			<Search size={18} />
			<input
				type="search"
				value={filter.q}
				oninput={(e) => set({ q: e.currentTarget.value })}
				placeholder={t('Tìm tên, trường, vũ khí', '名前・学園・武器で検索')}
				aria-label={t('Tìm học sinh', '生徒を検索')}
			/>
			{#if filter.q}
				<button type="button" onclick={() => set({ q: '' })} aria-label={t('Xóa từ khóa', '検索ワードを消す')}><X size={17} /></button>
			{/if}
		</label>

		<div class="squads" role="group" aria-label={t('Lọc theo vị trí trong đội', '部隊枠で絞り込み')} use:droplet>
			{#each SQUADS as squad (squad)}
				<button type="button" aria-pressed={filter.squad === squad} onclick={() => set({ squad })}>
					{squad ? tx(SQUAD_META[squad].label) : t('Tất cả', 'すべて')}
				</button>
			{/each}
		</div>

		<div class="types" role="group" aria-label={t('Lọc theo hệ và giáp', '攻撃・防御タイプで絞り込み')}>
			{#each BULLET_ORDER as bullet (bullet)}
				<button
					type="button"
					class="lg-press"
					aria-pressed={filter.bullet === bullet}
					title="{t('Hệ tấn công', '攻撃タイプ')}: {tx(BULLET_META[bullet].label)}"
					aria-label="{t('Hệ tấn công', '攻撃タイプ')}: {tx(BULLET_META[bullet].label)}"
					onclick={() => toggle('bullet', bullet)}
				>
					<TypeIcon kind="bullet" value={bullet} size={26} />
				</button>
			{/each}
			<i></i>
			{#each ARMOR_ORDER as armor (armor)}
				<button
					type="button"
					class="lg-press"
					aria-pressed={filter.armor === armor}
					title="{t('Loại giáp', '防御タイプ')}: {tx(ARMOR_META[armor].label)}"
					aria-label="{t('Loại giáp', '防御タイプ')}: {tx(ARMOR_META[armor].label)}"
					onclick={() => toggle('armor', armor)}
				>
					<TypeIcon kind="armor" value={armor} size={26} />
				</button>
			{/each}
		</div>

		<div class="selects">
			<select
				class:on={filter.role}
				value={filter.role}
				onchange={(e) => set({ role: e.currentTarget.value as TacticRole | '' })}
				aria-label={t('Vai trò', '役割')}
			>
				<option value="">{t('Mọi vai trò', 'すべての役割')}</option>
				{#each ROLES as role (role)}<option value={role}>{tx(ROLE_META[role].label)}</option>{/each}
			</select>
			<select
				class:on={filter.school}
				value={filter.school}
				onchange={(e) => set({ school: e.currentTarget.value })}
				aria-label={t('Trường', '学園')}
			>
				<option value="">{t('Mọi trường', 'すべての学園')}</option>
				{#each schools as school (school.value)}<option value={school.value}>{school.label}</option>{/each}
			</select>
			<button
				type="button"
				class="reset lg-press"
				disabled={!narrowed}
				onclick={() => set({ ...EMPTY_FILTER, squad: filter.squad })}
				title={t('Bỏ lọc', '絞り込み解除')}
				aria-label={t('Bỏ lọc', '絞り込み解除')}
			>
				<RotateCcw size={18} />
			</button>
		</div>
	</div>

	<div class="list" bind:this={scroller}>
		{#each shown as s (s.id)}
			{@const inTeam = chosen.has(s.id)}
			{@const other = elsewhere.get(s.id)}
			<button
				type="button"
				class="chip"
				class:in-team={inTeam}
				style:--c={BULLET_META[s.bulletType].solid}
				aria-pressed={inTeam}
				title="{s.name}: {tx(ROLE_META[s.tacticRole].label)}, {tx(POSITION_META[s.position].label)}, {tx(BULLET_META[s.bulletType].label)}, {tx(ARMOR_META[s.armorType].label)}"
				onpointerenter={(e) => e.pointerType === 'mouse' && onHover(s)}
				onpointerdown={(e) => onGrab(e, s)}
				onclick={() => onPick(s)}
			>
				<span class="face">
					<img src={getStudentIconUrl(s.id)} alt="" width="80" height="80" loading="lazy" draggable="false" />
					<span class="type bullet"><TypeIcon kind="bullet" value={s.bulletType} size={21} /></span>
					<span class="type armor"><TypeIcon kind="armor" value={s.armorType} size={21} /></span>
					{#if inTeam}<span class="tick"><Check size={24} strokeWidth={3} /></span>{/if}
				</span>
				<span class="name"><b>{s.baseName}</b>{#if s.variant}<small>{s.variant}</small>{/if}</span>
				{#if other && !inTeam}<span class="other">{other}</span>{/if}
			</button>
		{:else}
			<p class="none">
				{t('Không có học sinh nào khớp.', '該当する生徒がいません。')}
				<button type="button" onclick={() => set({ ...EMPTY_FILTER })}>{t('Bỏ hết bộ lọc', '絞り込みをすべて解除')}</button>
			</p>
		{/each}
	</div>
</div>

<style>
	.picker {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 0;
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 16px 20px 8px;
	}
	h2 {
		font-size: 19px;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	.count {
		color: var(--lg-ink-2);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.done,
	.strip {
		display: none;
	}
	.tools {
		display: grid;
		gap: 10px;
		padding: 0 16px 12px;
		border-bottom: 1px solid var(--border);
	}
	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 44px;
		padding: 0 6px 0 14px;
		border-radius: 999px;
		background: var(--lg-inset-bg);
		color: var(--lg-ink-2);
	}
	.search:focus-within {
		box-shadow: 0 0 0 2px var(--ring);
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		background: none;
		color: var(--lg-ink);
		font-size: 16px;
		outline: none;
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.search input::placeholder {
		color: var(--lg-ink-2);
	}
	.search button {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		cursor: pointer;
	}
	.squads {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		border-radius: 999px;
		background: var(--lg-inset-bg);
	}
	.squads button {
		position: relative;
		height: 40px;
		color: var(--lg-ink-2);
		font-size: 14.5px;
		font-weight: 700;
		cursor: pointer;
	}
	.squads button[aria-pressed='true'] {
		color: #fff;
	}
	.types {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.types button {
		display: grid;
		place-items: center;
		width: 34px;
		height: 38px;
		border-radius: 50%;
		cursor: pointer;
	}
	/* Đang lọc theo một loại thì các loại khác chìm xuống */
	.types:has([aria-pressed='true']) button:not([aria-pressed='true']) {
		opacity: 0.45;
	}
	.types button[aria-pressed='true'] :global(svg) {
		border-radius: 50%;
		box-shadow: 0 0 0 2px #1d0d30, 0 0 0 4px #fff;
	}
	.types i {
		width: 1px;
		height: 22px;
		background: var(--border);
	}
	.selects {
		display: grid;
		grid-template-columns: 1fr 1fr 42px;
		gap: 8px;
	}
	select,
	.reset {
		min-width: 0;
		height: 42px;
		border-radius: 999px;
		background-color: var(--lg-inset-bg);
		color: var(--lg-ink);
		font-size: 14.5px;
		font-weight: 600;
		cursor: pointer;
	}
	select {
		appearance: none;
		padding: 0 30px 0 14px;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23ffc9e0' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m2.5 4.5 3.5 3.5 3.5-3.5'/%3E%3C/svg%3E");
		background-position: right 12px center;
		background-repeat: no-repeat;
		background-size: 12px;
		text-overflow: ellipsis;
	}
	select.on {
		box-shadow: inset 0 0 0 1.5px var(--primary);
	}
	option {
		background: #211036;
	}
	.reset {
		display: grid;
		place-items: center;
	}
	.reset:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.list {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
		align-content: start;
		gap: 14px 10px;
		min-height: 0;
		padding: 14px 16px 24px;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-color: rgb(255 205 230 / 0.35) transparent;
		scrollbar-width: thin;
	}
	.chip {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 5px;
		min-width: 0;
		cursor: pointer;
		user-select: none;
	}
	.face {
		position: relative;
		width: 100%;
		max-width: 88px;
		aspect-ratio: 1;
		border-radius: 20px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--c) 34%, transparent), color-mix(in srgb, var(--c) 12%, transparent));
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy);
	}
	.face img {
		width: 100%;
		height: 100%;
		border-radius: inherit;
		object-fit: cover;
	}
	@media (hover: hover) {
		.chip:hover .face {
			transform: translateY(-3px) scale(1.04);
		}
	}
	.chip:active .face {
		transform: scale(0.94);
	}
	.type {
		position: absolute;
		bottom: -4px;
	}
	.type.bullet {
		left: -3px;
	}
	.type.armor {
		right: -3px;
	}
	.tick {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: inherit;
		background: rgb(30 10 48 / 0.6);
		box-shadow: inset 0 0 0 2.5px var(--primary);
		color: #fff;
	}
	/* Tên ở trên, dạng của em đó ở dưới */
	.name {
		display: grid;
		gap: 1px;
		width: 100%;
		font-size: 14px;
		line-height: 1.25;
		text-align: center;
	}
	.name b {
		font-weight: 700;
		text-wrap: balance;
	}
	.name small {
		color: #ffb3d3;
		font-size: 13px;
		font-weight: 600;
		text-wrap: balance;
	}
	.in-team .name b {
		color: var(--primary);
	}
	.other {
		position: absolute;
		top: 5px;
		left: 50%;
		max-width: 100%;
		padding: 1px 8px;
		overflow: hidden;
		border-radius: 999px;
		background: rgb(24 9 40 / 0.86);
		font-size: 12px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
		transform: translateX(-50%);
	}
	.none {
		grid-column: 1 / -1;
		padding: 32px 12px;
		color: var(--lg-ink-2);
		font-size: 15px;
		text-align: center;
	}
	.none button {
		display: block;
		min-height: 44px;
		margin: 6px auto 0;
		color: var(--primary);
		font-weight: 700;
		cursor: pointer;
	}
	:is(button, select):focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		border-radius: 14px;
	}

	@media (max-width: 1099px) {
		.done {
			display: block;
			height: 40px;
			margin-left: auto;
			padding: 0 20px;
			border-radius: 999px;
			background: linear-gradient(180deg, var(--primary), var(--primary-hover));
			color: var(--primary-foreground);
			font-size: 15px;
			font-weight: 800;
			cursor: pointer;
		}
		.strip {
			display: grid;
			grid-template-columns: repeat(4, 1fr) 6px repeat(2, 1fr);
			gap: 7px;
			max-width: 480px;
			padding: 2px 16px 12px;
		}
		.strip button {
			display: grid;
			place-items: center;
			aspect-ratio: 1;
			overflow: hidden;
			border: 1.5px dashed rgb(255 205 230 / 0.42);
			border-radius: 14px;
			color: var(--lg-ink-2);
			cursor: pointer;
		}
		.strip button.support:nth-child(5) {
			grid-column: 6;
		}
		.strip button:has(img) {
			border: 0;
			background: var(--lg-sakura-100);
		}
		.strip button[aria-pressed='true'] {
			box-shadow: 0 0 0 2px #1d0d30, 0 0 0 4.5px var(--primary);
		}
		.strip img {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}
	@media (max-width: 1099px) and (min-width: 640px) {
		.tools {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
