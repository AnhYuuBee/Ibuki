<!-- Các hệ đang có trên bàn và mốc kế tiếp. Màn hẹp thu lại thành một hàng cuộn ngang. -->
<script lang="ts">
	import { Crosshair, Flame, HeartHandshake, Shield, Swords, Zap } from 'lucide-svelte';
	import { getSchoolIconUrl } from '#lib/core/assets';
	import type { JobKey, TraitCount } from '#lib/core/chess/rules';
	import { t } from '#lib/i18n';
	import { traitName, traitText, type Units } from './unit-info';

	let { traits, units }: { traits: readonly TraitCount[]; units: Units } = $props();
	const JOB_ICON: Readonly<Record<JobKey, typeof Shield>> = { tank: Shield, raider: Swords, assault: Zap, heavy: Flame, sniper: Crosshair, support: HeartHandshake };
	let open = $state<string | null>(null);
	const TIER_COLOR = ['transparent', '#d99a6c', '#c9d4ea', '#ffd45e'];
</script>

<ul class="traits" aria-label={t('Hệ đang kích hoạt', '発動中のシナジー')}>
	{#each traits as { rule, count, tier } (rule.key)}
		{@const Icon = rule.kind === 'job' ? JOB_ICON[rule.key as JobKey] : null}
		<li class:on={tier > 0} style:--tier={TIER_COLOR[tier]}>
			<button type="button" aria-expanded={open === rule.key} onclick={() => (open = open === rule.key ? null : rule.key)}>
				<span class="hex">{#if Icon}<Icon size={19} />{:else}<img src={getSchoolIconUrl(rule.key)} alt="" />{/if}</span>
				<b class="count">{count}</b>
				<span class="info">
					<b>{traitName(rule, units)}</b>
					<small>{#each rule.steps as step, i (step)}<i class:now={tier === i + 1}>{step}</i>{/each}</small>
				</span>
			</button>
			{#if open === rule.key}<p>{traitText(rule)}</p>{/if}
		</li>
	{:else}
		<li class="none">{t('Đưa quân lên bàn để kích hoạt hệ.', '生徒を配置するとシナジーが発動します。')}</li>
	{/each}
</ul>

<style>
	.traits {
		display: grid;
		gap: 5px;
		align-content: start;
	}
	li {
		border-radius: 14px;
		background: rgb(30 14 52 / 0.55);
		color: rgb(255 235 246 / 0.72);
	}
	li.on {
		background: linear-gradient(90deg, color-mix(in srgb, var(--tier) 26%, rgb(30 14 52 / 0.75)), rgb(30 14 52 / 0.6));
		color: #fff3f9;
	}
	.none {
		padding: 10px 12px;
		font-size: 14px;
	}
	button {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 5px 10px 5px 6px;
		text-align: left;
		cursor: pointer;
	}
	.hex {
		display: grid;
		place-items: center;
		flex: none;
		width: 34px;
		height: 36px;
		background: rgb(255 224 242 / 0.14);
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	.on .hex {
		background: var(--tier);
		color: #22102f;
	}
	.hex img {
		width: 24px;
		height: 24px;
		object-fit: contain;
	}
	.on .hex img {
		filter: brightness(0) opacity(0.82);
	}
	.count {
		min-width: 15px;
		font-size: 18px;
		text-align: center;
	}
	.info {
		display: grid;
		min-width: 0;
		line-height: 1.25;
	}
	.info b {
		overflow: hidden;
		font-size: 14px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		display: flex;
		gap: 7px;
		font-size: 13px;
	}
	small i {
		opacity: 0.6;
		font-style: normal;
	}
	small i.now {
		color: var(--tier);
		font-weight: 800;
		opacity: 1;
	}
	li p {
		padding: 0 12px 9px;
		font-size: 14px;
		line-height: 1.4;
	}
	@media (max-width: 1099px) {
		.traits {
			display: flex;
			overflow-x: auto;
			scrollbar-width: none;
		}
		li {
			flex: none;
		}
		.none {
			padding: 7px 12px;
		}
		button {
			gap: 5px;
			padding: 3px 10px 3px 4px;
		}
		.hex {
			width: 28px;
			height: 30px;
		}
		.hex img {
			width: 19px;
			height: 19px;
		}
		.info b {
			max-width: 96px;
		}
		small {
			display: none;
		}
		li p {
			width: 230px;
		}
	}
</style>
