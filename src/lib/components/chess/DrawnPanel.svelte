<!-- "Ván này có": những thứ đáng biết trước khi vào ván, gồm Trường - Khoa đang mở, học sinh 5 Credit và ba boss. -->
<script lang="ts">
	import { getNpcIconUrl, getStudentIconUrl } from '#lib/core/assets';
	import type { Game } from '#lib/core/chess/game';
	import { GROUPS } from '#lib/core/chess/groups';
	import { NPC } from '#lib/core/chess/npc';
	import { COST_COLOR, ENTRY } from '#lib/core/chess/rules';
	import { t, tx } from '#lib/i18n';
	import TraitIcon from './TraitIcon.svelte';
	import { groupName, wrapName, type Units } from './unit-info';

	interface Props {
		game: Game;
		units: Units;
		/** Xem hiệu quả và học sinh của một nhóm. */
		onGroup: (key: string) => void;
		onStart: () => void;
	}
	let { game, units, onGroup, onStart }: Props = $props();

	const KINDS = $derived([
		['school', t('Trường', '学園')],
		['job', t('Khoa chiến đấu', '戦闘学科')],
		['outfit', t('Khoa trang phục', '衣装学科')]
	] as const);
	const stars = $derived(game.roster.filter((id) => ENTRY.get(id)!.cost === 5));
	const bosses = $derived(Object.entries(game.bosses).map(([stage, id]) => ({ stage, id, name: tx(NPC.get(id)!.name), tint: NPC.get(id)!.raid?.tint })));
</script>

<header>
	<h2>{t('Ván này có', '今回の顔ぶれ')}</h2>
	<p>{t('Bấm vào một nhóm để xem hiệu quả và học sinh của nhóm đó.', '学園や学科を押すと、効果と生徒を確認できます。')}</p>
</header>
<div class="body">
	<div class="kinds">
		{#each KINDS as [kind, label] (kind)}
			<section class={kind}>
				<h3>{label}</h3>
				<ul>
					{#each GROUPS.filter((it) => it.kind === kind && game.open.includes(it.key)) as group (group.key)}
						<li><button type="button" class="lg-press" onclick={() => onGroup(group.key)}><TraitIcon rule={group} />{groupName(group, units)}</button></li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
	<div class="who">
		<section>
			<h3>{t('Học sinh 5 Credit', '5クレジットの生徒')}</h3>
			<ul class="stars">
				{#each stars as id (id)}<li style:--cost={COST_COLOR[5]}><img src={getStudentIconUrl(id)} alt="" /><span>{wrapName(units.get(id)?.student.baseName)}</span></li>{/each}
			</ul>
		</section>
		<section>
			<h3>{t('Boss', 'ボス')}</h3>
			<ul class="bosses">
				{#each bosses as { stage, id, name, tint } (stage)}<li style:--tint={tint}><img src={getNpcIconUrl(id)} alt="" /><span><small>{t(`Khu vực ${stage}`, `エリア${stage}`)}</small>{name}</span></li>{/each}
			</ul>
		</section>
	</div>
</div>
<button type="button" class="start lg-press" onclick={onStart}>{t('Vào ván', 'スタート')}</button>

<style>
	header {
		display: grid;
		gap: 4px;
	}
	h2 {
		font-size: 34px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	header p {
		font-size: 16px;
		text-wrap: balance;
	}
	.body {
		display: grid;
		gap: 12px;
		width: 100%;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-color: rgb(255 169 207 / 0.5) transparent;
		scrollbar-width: thin;
		text-align: left;
	}
	h3 {
		margin-bottom: 6px;
		color: #ffc4e0;
		font-size: 15px;
		font-weight: 800;
	}
	.kinds {
		display: grid;
		grid-template-columns: 7fr 4.4fr;
		gap: 10px 22px;
	}
	.school {
		grid-column: 1 / -1;
	}
	.kinds ul {
		--hex: 40px;
		display: flex;
		gap: 6px;
	}
	.kinds li {
		flex: 1 1 auto;
	}
	.kinds button {
		display: grid;
		justify-items: center;
		gap: 5px;
		width: 100%;
		padding: 9px 5px 7px;
		border-radius: 16px;
		background: rgb(255 224 242 / 0.08);
		font-size: 14px;
		font-weight: 700;
		letter-spacing: -0.01em;
		line-height: 1.25;
		white-space: nowrap;
		cursor: pointer;
		transition: background 200ms;
	}
	.kinds button:hover {
		background: rgb(255 224 242 / 0.2);
	}
	.school button {
		--plate: rgb(255 155 200 / 0.3);
	}
	.job button {
		--plate: rgb(131 210 255 / 0.26);
	}
	.outfit button {
		--plate: rgb(255 212 94 / 0.26);
	}
	.who {
		display: grid;
		grid-template-columns: 7fr 4.4fr;
		gap: 12px 22px;
		padding-top: 12px;
		border-top: 1px solid rgb(255 224 242 / 0.16);
	}
	.stars {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
		gap: 8px 4px;
	}
	.stars li {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		justify-items: center;
		gap: 4px;
		font-size: 14px;
		font-weight: 700;
		line-height: 1.2;
		text-align: center;
	}
	.stars span {
		word-break: keep-all;
	}
	.stars img {
		width: 54px;
		height: 54px;
		border-radius: 15px;
		background: rgb(20 8 38 / 0.5);
		box-shadow: 0 0 0 2px var(--cost);
	}
	.bosses {
		display: grid;
		gap: 6px;
	}
	.bosses li {
		display: flex;
		align-items: center;
		gap: 11px;
		padding-right: 10px;
		border-radius: 15px;
		background: color-mix(in srgb, var(--tint) 17%, transparent);
		font-size: 16px;
		font-weight: 800;
		line-height: 1.2;
	}
	.bosses img {
		width: 52px;
		height: 52px;
		border-radius: 15px;
		background: linear-gradient(160deg, color-mix(in srgb, var(--tint) 62%, #1a0c30), rgb(20 8 38 / 0.7));
	}
	.bosses small {
		display: block;
		color: rgb(255 235 246 / 0.78);
		font-size: 14px;
		font-weight: 700;
	}
	.start {
		height: 50px;
		padding: 0 44px;
		border-radius: 99px;
		background: linear-gradient(180deg, #ffa9d0, #f7749f);
		color: #2a0a1c;
		font-size: 18px;
		font-weight: 900;
		cursor: pointer;
	}
	@media (max-width: 1000px) {
		.kinds,
		.who {
			grid-template-columns: minmax(0, 1fr);
		}
		.kinds ul {
			flex-wrap: wrap;
		}
		.kinds li {
			flex: 0 0 auto;
			min-width: 96px;
		}
		.bosses {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@media (max-width: 767px) {
		/* Điện thoại: mỗi nhóm là một viên nhỏ nằm ngang cho bảng đỡ dài */
		.kinds ul {
			--hex: 26px;
			gap: 5px;
		}
		.kinds li {
			min-width: 0;
		}
		.kinds button {
			display: flex;
			align-items: center;
			gap: 7px;
			padding: 6px 12px 6px 8px;
			border-radius: 99px;
		}
		.stars {
			grid-template-columns: repeat(auto-fill, minmax(62px, 1fr));
		}
		.stars img {
			width: 48px;
			height: 48px;
		}
		.bosses li {
			flex-direction: column;
			gap: 5px;
			padding: 8px 4px;
			font-size: 14px;
			text-align: center;
			overflow-wrap: anywhere;
		}
	}
</style>
