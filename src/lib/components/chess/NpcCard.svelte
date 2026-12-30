<!-- Bảng thông tin của quái hoặc boss: chỉ số, mẹo đánh và các tuyệt kỹ theo thứ tự nó tung. -->
<script lang="ts">
	import { Lightbulb } from 'lucide-svelte';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { getNpcIconUrl } from '#lib/core/assets';
	import { ARMOR_META, BULLET_META } from '#lib/core/combat-meta';
	import { exText } from '#lib/core/chess/ex';
	import { CLAN_OF, CLANS } from '#lib/core/chess/mobs';
	import type { Npc } from '#lib/core/chess/npc';
	import { npcStats } from '#lib/core/chess/npc-kit';
	import { num, t, tx } from '#lib/i18n';
	import CardHead from './CardHead.svelte';
	import GaugeBar from './GaugeBar.svelte';
	import StatGrid from './StatGrid.svelte';
	import type { Gauge } from './unit-info';

	interface Props {
		npc: Npc;
		/** Nhân vào HP và sức tấn công gốc, theo nhiệm vụ. */
		power: readonly [number, number];
		/** HP và năng lượng ngay lúc này, khi đang giao chiến. */
		live?: Gauge | null;
		onClose: () => void;
	}
	let { npc, power, live = null, onClose }: Props = $props();
	const { bulletType, armorType } = $derived(npc.facts);
	const stats = $derived(npcStats(npc, power));
	/** Danh xưng của boss, hoặc phe của quái. */
	const clan = $derived(CLAN_OF.get(npc.id));
	const tint = $derived(npc.raid?.tint ?? '#ffb07c');
	const title = $derived(npc.raid?.title ?? (clan && CLANS[clan].name));
</script>

<section class="npc lg-pane" style:--tint={tint} aria-label={tx(npc.name)}>
	<CardHead art={getNpcIconUrl(npc.id)} {tint} cutout {onClose}>
		<h2>{tx(npc.name)}</h2>
		{#if title}<p class="title">{tx(title)}</p>{/if}
		<p class="types">
			<TypeIcon kind="bullet" value={bulletType} size={20} />{tx(BULLET_META[bulletType].label)}
			<TypeIcon kind="armor" value={armorType} size={20} />{tx(ARMOR_META[armorType].label)}
		</p>
	</CardHead>
	<div class="bars">
		<GaugeBar kind="foe" label="HP" full={live?.maxHp ?? stats.hp} now={live?.hp} />
		{#if live && !npc.raid && !npc.mute}<GaugeBar kind="mana" label={t('Năng lượng', 'エネルギー')} full={live.maxMana} now={live.mana} />{/if}
	</div>
	<StatGrid {stats} brief={!!npc.raid} />
	{#if npc.raid}
		{@const { hint, moves, ult } = npc.raid}
		<p class="hint"><Lightbulb size={18} strokeWidth={2.4} />{tx(hint)}</p>
		<ol>
			{#each moves as move, i (i)}<li><b>{tx(move.name)}</b>{tx(move.note)}</li>{/each}
			<li class="ult"><b>{tx(ult.name)}</b>{t('Tung khi đầy thanh ATG. ', 'ATGゲージが満タンになると発動。')}{tx(ult.note)}</li>
		</ol>
	{:else if !npc.mute}
		<ol><li><b>{t(`Chiêu, ${npc.entry.ex.cost} Cost`, `スキル・コスト${npc.entry.ex.cost}`)}</b>{tx(exText(npc.entry.ex, stats, num))}</li></ol>
	{/if}
</section>

<style>
	.npc {
		--pad: 12px;
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 10px;
		padding: 0 var(--pad) var(--pad);
		border-radius: 22px;
		color: #fff3f9;
		font-size: 14px;
		line-height: 1.45;
	}
	/* Mép dưới mờ dần, để biết phía dưới còn chữ */
	.npc::after {
		content: '';
		position: sticky;
		bottom: 0;
		height: 16px;
		margin: -14px calc(-1 * var(--pad)) calc(-1 * var(--pad));
		border-radius: 0 0 21px 21px;
		background: linear-gradient(transparent, #37205a);
		pointer-events: none;
	}
	h2 {
		max-width: calc(100% - 150px);
		margin-top: auto;
		font-size: 20px;
		font-weight: 900;
		line-height: 1.2;
	}
	.title {
		max-width: calc(100% - 150px);
		color: color-mix(in srgb, var(--tint) 60%, #fff);
		font-weight: 700;
		line-height: 1.3;
	}
	.types {
		display: flex;
		align-items: center;
		gap: 5px;
		margin-top: 3px;
		font-weight: 600;
	}
	.types > :global(:nth-child(2)) {
		margin-left: 5px;
	}
	.bars {
		display: grid;
		gap: 5px;
	}
	.hint {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 9px;
		padding: 9px 12px;
		border-radius: 14px;
		background: rgb(255 212 94 / 0.16);
		color: #ffeab5;
		font-size: 15px;
	}
	.hint > :global(svg) {
		margin-top: 2px;
	}
	ol {
		display: grid;
		gap: 8px;
	}
	li {
		padding-left: 11px;
		border-left: 3px solid color-mix(in srgb, var(--tint) 55%, #3a1f5c);
		color: rgb(255 235 246 / 0.88);
	}
	li b {
		display: block;
		color: #fff;
		font-size: 15px;
		font-weight: 800;
		line-height: 1.35;
	}
	.ult {
		border-color: #ffd45e;
	}
	.ult b {
		color: #ffe08a;
	}
</style>
