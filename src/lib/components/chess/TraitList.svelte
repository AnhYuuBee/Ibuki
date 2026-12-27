<!-- Các trường và khoa đang có trên bàn và mốc kế tiếp. Màn hẹp thu lại thành một hàng cuộn ngang. -->
<script lang="ts">
	import { TOP_STEP, type GroupCount } from '#lib/core/chess/rules';
	import { t, tx } from '#lib/i18n';
	import TraitIcon from './TraitIcon.svelte';
	import { groupTitle, type Units } from './unit-info';

	interface Props {
		traits: readonly GroupCount[];
		units: Units;
		/** Tiến độ của những nhóm thay đổi qua các vòng: nợ của Abydos, món trong ngày, Hội Trưởng… */
		progress: (key: string) => string | null;
	}
	let { traits, units, progress }: Props = $props();
	let open = $state<string | null>(null);
	/** Đồng, bạc, vàng, bạch kim, kim cương. */
	const TIER_COLOR = ['transparent', '#d99a6c', '#c9d4ea', '#ffd45e', '#86efcf', '#c3a6ff'];
</script>

<ul class="traits" aria-label={t('Trường - Khoa trên bàn', '配置中の学園と学科')}>
	{#each traits as { group: rule, count, tier } (rule.key)}
		{@const note = tier ? progress(rule.key) : null}
		<li class:on={tier > 0} style:--tier={TIER_COLOR[tier]}>
			<button type="button" aria-expanded={open === rule.key} onclick={() => (open = open === rule.key ? null : rule.key)}>
				<TraitIcon {rule} on={tier > 0} />
				<b class="count">{count}</b>
				<span class="info">
					<b>{groupTitle(rule, units)}</b>
					<small>{#each rule.steps as step, i (step)}<i class:now={tier === i + 1} class:shut={step > TOP_STEP.get(rule.key)!}>{step}</i>{/each}</small>
					{#if note}<em>{note}</em>{/if}
				</span>
			</button>
			{#if open === rule.key}
				<div class="more">
					<p>{tx(rule.how)}</p>
					<dl>
						{#each rule.rows as line (line.label.vi)}
							{@const value = line.values[Math.max(0, tier - 1)]}
							{#if value}<div><dt>{tx(line.label)}</dt><dd>{tx(value)}</dd></div>{/if}
						{/each}
					</dl>
				</div>
			{/if}
		</li>
	{:else}
		<li class="none">{t('Đưa quân lên bàn để kích hoạt Trường - Khoa.', '生徒を配置すると学園・学科の効果が発動します。')}</li>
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
	small i.shut {
		opacity: 0.3;
	}
	small i.now {
		color: var(--tier);
		font-weight: 800;
		opacity: 1;
	}
	.info em {
		color: #ffe6a3;
		font-size: 13px;
		font-style: normal;
		font-weight: 600;
		line-height: 1.3;
	}
	.more {
		display: grid;
		gap: 6px;
		padding: 0 12px 9px;
		font-size: 14px;
		line-height: 1.4;
	}
	dl {
		display: grid;
		gap: 2px;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 10px;
	}
	dt {
		opacity: 0.82;
	}
	dd {
		color: #ffe6a3;
		font-weight: 700;
		text-align: right;
	}
	@media (max-width: 1099px) {
		.traits {
			display: flex;
			align-items: flex-start;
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
		.traits {
			--hex: 28px;
		}
		.info b {
			max-width: 112px;
		}
		small {
			display: none;
		}
		.info em {
			max-width: 150px;
			white-space: nowrap;
		}
		.more {
			width: 270px;
		}
	}
</style>
