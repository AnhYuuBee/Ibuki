<!-- Sổ tay Trường - Khoa: hiệu quả, số liệu từng mốc và học sinh của từng nhóm. Trong ván thì chỉ có những nhóm đang mở. -->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { X } from 'lucide-svelte';
	import { modalLayer } from '#lib/actions/modal-layer';
	import { getStudentIconUrl } from '#lib/core/assets';
	import { GROUPS, type Group, type GroupKind } from '#lib/core/chess/groups';
	import { COST_COLOR, ENTRY, GROUP, tierOf, type GroupCount } from '#lib/core/chess/rules';
	import { t, tx } from '#lib/i18n';
	import { groupTitle, wrapName, type Units } from './unit-info';
	import StepTable from './StepTable.svelte';
	import TraitIcon from './TraitIcon.svelte';

	interface Props {
		units: Units;
		/** Trường - Khoa và học sinh có mặt trong ván. */
		open: readonly string[];
		roster: readonly number[];
		/** Học sinh đang có trên bàn và ở hàng chờ. */
		owned: ReadonlySet<number>;
		/** Các nhóm đang có trên bàn. */
		active: readonly GroupCount[];
		/** Mở đúng thẻ và cuộn tới nhóm này. */
		focus?: string;
		onClose: () => void;
	}
	let { units, open, roster, owned, active, focus, onClose }: Props = $props();
	let kind = $state<GroupKind>(untrack(() => GROUP.get(focus ?? '')?.kind ?? 'school'));
	let list = $state<HTMLElement>();
	onMount(() => {
		const found = list?.querySelector<HTMLElement>('.found');
		if (list && found) list.scrollTop = found.offsetTop - list.offsetTop - 4;
	});

	const KINDS = $derived([
		{ key: 'school', label: t('Trường', '学園') },
		{ key: 'job', label: t('Chiến đấu', '戦闘学科') },
		{ key: 'outfit', label: t('Trang phục', '衣装学科') }
	] as const);
	const groups = $derived(GROUPS.filter((it) => it.kind === kind && open.includes(it.key)));
	const entries = $derived(roster.map((id) => ENTRY.get(id)!).sort((a, b) => a.cost - b.cost));
	const members = (group: Group) => entries.filter((it) => it.groups.includes(group.key));
</script>

<div class="book lg-pane" role="dialog" aria-modal="true" aria-labelledby="so-tay" tabindex="-1" use:modalLayer={{ onClose }}>
	<header>
		<h2 id="so-tay">{t('Trường - Khoa', '学園と学科')}</h2>
		<div class="tabs">
			{#each KINDS as { key, label } (key)}
				<button type="button" aria-pressed={kind === key} onclick={() => (kind = key)}>{label}</button>
			{/each}
		</div>
		<button type="button" class="close" onclick={onClose} aria-label={t('Đóng', '閉じる')}><X size={20} /></button>
	</header>
	{#key kind}
		<ul class="rules" bind:this={list}>
			{#each groups as group (group.key)}
				{@const tier = tierOf(active, group.key)}
				<li class:found={group.key === focus}>
					<div class="head">
						<TraitIcon rule={group} />
						<div>
							<h3>{groupTitle(group, units)}</h3>
							<p class="motto">{tx(group.motto)}</p>
						</div>
					</div>
					<p>{tx(group.how)}</p>
					<StepTable {group} {tier} />
					{#each group.extras ?? [] as extra (extra.name.vi)}
						<p class="extra"><b>{tx(extra.name)}.</b> {tx(extra.text)}</p>
					{/each}
					<ul class="members">
						{#each members(group) as { id, cost } (id)}
							<li class:have={owned.has(id)} style:--cost={COST_COLOR[cost]}>
								<img src={getStudentIconUrl(id)} alt="" loading="lazy" />
								<span>{wrapName(units.get(id)?.student.baseName)}</span>
							</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	{/key}
</div>

<style>
	.book {
		--hex: 42px;
		display: flex;
		flex-direction: column;
		width: min(100%, 1060px);
		max-height: 100%;
		border-radius: 30px;
		outline: none;
		text-align: left;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 18px;
		padding: 18px 20px 14px 26px;
	}
	h2 {
		font-size: 28px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.2;
	}
	.tabs {
		display: flex;
		gap: 4px;
		padding: 4px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.1);
	}
	.tabs button {
		height: 36px;
		padding: 0 18px;
		border-radius: 99px;
		font-size: 15px;
		font-weight: 800;
		cursor: pointer;
	}
	.tabs [aria-pressed='true'] {
		background: #f98cbe;
		color: #2a0a1c;
	}
	.close {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		margin-left: auto;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.12);
		cursor: pointer;
	}
	.rules {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr));
		gap: 10px;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 20px 20px;
		scrollbar-color: rgb(255 169 207 / 0.5) transparent;
		scrollbar-width: thin;
	}
	.rules > .found {
		box-shadow: inset 0 0 0 2px #f98cbe;
	}
	.rules > li {
		display: grid;
		align-content: start;
		gap: 9px;
		padding: 14px 16px;
		border-radius: 20px;
		background: rgb(20 8 38 / 0.5);
		font-size: 15px;
		line-height: 1.5;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 11px;
	}
	h3 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.25;
	}
	.motto {
		color: #ffc4e0;
		font-size: 14px;
		line-height: 1.3;
	}
	.extra {
		color: rgb(255 235 246 / 0.86);
		font-size: 14px;
	}
	.extra b {
		color: #ffc4e0;
	}
	.members {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(58px, 1fr));
		gap: 7px 4px;
	}
	.members li {
		display: grid;
		justify-items: center;
		gap: 3px;
		min-width: 0;
		color: rgb(255 235 246 / 0.8);
		font-size: 13px;
		line-height: 1.2;
	}
	.members img {
		width: 42px;
		height: 42px;
		border-radius: 12px;
		box-shadow: 0 0 0 2px var(--cost);
	}
	.members span {
		max-width: 100%;
		overflow-wrap: anywhere;
		text-align: center;
	}
	.members .have {
		color: #ffe48a;
		font-weight: 800;
	}
	.members .have img {
		box-shadow: 0 0 0 2px var(--cost), 0 0 14px 2px var(--cost);
	}
	button:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}
	@media (max-width: 767px) {
		header {
			padding: 14px 14px 10px 18px;
		}
		h2 {
			font-size: 23px;
		}
		.tabs {
			order: 1;
			width: 100%;
		}
		.tabs button {
			flex: 1;
			padding-inline: 4px;
			white-space: nowrap;
		}
		.rules {
			padding: 0 10px 12px;
		}
	}
</style>
