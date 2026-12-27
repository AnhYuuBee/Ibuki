<!-- Một lá trong cửa hàng: ảnh chân dung, tên, trường, khoa và giá. -->
<script lang="ts">
	import { getStudentPortraitUrl } from '#lib/core/assets';
	import { COST_COLOR } from '#lib/core/chess/rules';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { t } from '#lib/i18n';
	import TraitIcon from './TraitIcon.svelte';
	import { entryOf, groupName, groupsOfUnit, type UnitInfo, type Units } from './unit-info';

	interface Props {
		unit: UnitInfo | null;
		units: Units;
		affordable: boolean;
		/** Đang có mấy bản 1 sao, để nhắc sắp ghép được. */
		owned: number;
		completes: boolean;
		onBuy: () => void;
	}
	let { unit, units, affordable, owned, completes, onBuy }: Props = $props();
	const entry = $derived(unit && entryOf(unit.student.id));
</script>

{#if unit && entry}
	{@const s = unit.student}
	<button type="button" class="card lg-press" class:poor={!affordable} class:owned={owned > 0} class:completes style:--cost={COST_COLOR[entry.cost]} onclick={onBuy}
		aria-label={t(`Mua ${s.name}, ${entry.cost} vàng`, `${s.name}を${entry.cost}コインで購入`)}>
		<img src={getStudentPortraitUrl(s.id)} alt="" draggable="false" />
		<span class="types"><TypeIcon kind="bullet" value={s.bulletType} size={20} /><TypeIcon kind="armor" value={s.armorType} size={20} /></span>
		{#if completes}<span class="up">{t('Lên sao', '★アップ')}</span>{:else if owned}<span class="up have">{owned}/3</span>{/if}
		<span class="traits">{#each groupsOfUnit(s.id) as group (group.key)}<i><TraitIcon rule={group} />{groupName(group, units)}</i>{/each}</span>
		<span class="foot"><b>{s.baseName}</b><em>{entry.cost}</em></span>
	</button>
{:else}
	<div class="card sold" aria-hidden="true"></div>
{/if}

<style>
	.card {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		width: 100%;
		min-width: 0;
		height: 100%;
		overflow: hidden;
		border-radius: 16px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--cost) 34%, #1c0d34), #1c0d34);
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--cost) 70%, transparent);
		color: #fff3f9;
		text-align: left;
		cursor: pointer;
	}
	.card img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 9%;
		transition: transform 500ms var(--lg-spring-smooth);
	}
	@media (hover: hover) {
		.card:hover img {
			transform: scale(1.06);
		}
	}
	.card:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}
	.sold {
		background: rgb(255 224 242 / 0.05);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.1);
		cursor: default;
	}
	.poor img {
		filter: grayscale(0.75) brightness(0.6);
	}
	.owned {
		box-shadow: inset 0 0 0 1.5px var(--cost), 0 0 18px -4px var(--cost);
	}
	.completes {
		animation: glow 1.3s ease-in-out infinite alternate;
	}
	@keyframes glow {
		to {
			box-shadow: inset 0 0 0 2.5px #ffe48a, 0 0 26px 0 rgb(255 212 94 / 0.75);
		}
	}
	.types {
		position: absolute;
		top: 6px;
		right: 6px;
		display: flex;
		gap: 3px;
	}
	.up {
		position: absolute;
		top: 6px;
		left: 6px;
		padding: 1px 8px;
		border-radius: 99px;
		background: #ffd45e;
		color: #2b1500;
		font-size: 13px;
		font-weight: 800;
	}
	.up.have {
		background: rgb(20 8 38 / 0.82);
		color: #ffe9b0;
	}
	.traits {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		padding: 20px 8px 4px;
		background: linear-gradient(180deg, transparent, rgb(20 8 38 / 0.72));
		font-size: 13px;
		font-weight: 600;
		line-height: 1.25;
		text-shadow: 0 1px 3px #14082a;
	}
	.traits i {
		--hex: 19px;
		display: flex;
		align-items: center;
		gap: 5px;
		font-style: normal;
		white-space: nowrap;
	}
	.foot {
		position: relative;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 6px 5px 9px;
		background: color-mix(in srgb, var(--cost) 26%, #180a2e);
	}
	.foot b {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 15px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.foot em {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--cost);
		color: #1a0914;
		font-size: 14px;
		font-style: normal;
		font-weight: 800;
	}
	@media (max-width: 767px) {
		.card {
			border-radius: 12px;
		}
		.traits,
		.types {
			display: none;
		}
		/* Ô chỉ rộng chừng 60 điểm ảnh: tên chiếm trọn hàng dưới, giá nằm trên góc ảnh */
		.foot {
			padding: 2px 3px 3px;
		}
		.foot b {
			font-size: 13px;
			letter-spacing: -0.03em;
			text-align: center;
		}
		.foot em {
			position: absolute;
			right: 4px;
			bottom: calc(100% + 3px);
			width: 20px;
			height: 20px;
			font-size: 13px;
		}
		.up {
			top: 4px;
			left: 4px;
			padding: 0 5px;
			letter-spacing: -0.03em;
			white-space: nowrap;
		}
	}
</style>
