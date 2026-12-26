<script lang="ts">
	import { Heart } from 'lucide-svelte';
	import { getFurnitureIconUrl, getGiftIconUrl } from '#lib/core/assets';
	import type { Text } from '#lib/core/lang';
	import type { GiftAffinity, StudentDetail } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';

	let { student }: { student: StudentDetail } = $props();

	const TIERS: { tier: GiftAffinity['tier']; label: Text }[] = [
		{ tier: 'adored', label: { vi: 'Cực thích', ja: '大好物' } },
		{ tier: 'loved', label: { vi: 'Yêu thích', ja: 'とても好き' } },
		{ tier: 'liked', label: { vi: 'Thích', ja: '好き' } }
	];
	const groups = $derived(
		TIERS.map((level) => ({ ...level, gifts: student.gifts.filter((g) => g.tier === level.tier) })).filter((g) => g.gifts.length > 0)
	);
</script>

<div class="groups">
{#each groups as group (group.tier)}
	<section class={group.tier}>
	<h3>{tx(group.label)}</h3>
	<ul>
		{#each group.gifts as gift (gift.id)}
			<li title={gift.desc}>
				<img src={getGiftIconUrl(gift.icon)} alt="" width="72" height="72" loading="lazy" />
				<b>{gift.name}</b>
				<small><Heart size={13} fill="currentColor" strokeWidth={0} /> +{gift.expBonus}</small>
			</li>
		{/each}
	</ul>
	</section>
{/each}
</div>

{#if student.furniture.length > 0}
	<h3>{t('Nội thất tương tác riêng', '専用リアクションのある家具')}</h3>
	{#each student.furniture as item (item.id)}
		<div class="furniture">
			<img src={getFurnitureIconUrl(item.icon)} alt="" width="104" height="104" loading="lazy" />
			<div>
				<h4>{item.name}</h4>
				<p class="facts">{t(
						`Thoải mái +${item.comfortBonus}, chiếm ${item.size[0]}×${item.size[1]} ô`,
						`快適度 +${item.comfortBonus}、サイズ ${item.size[0]}×${item.size[1]}`
					)}</p>
				{#if item.desc}<p>{item.desc}</p>{/if}
			</div>
		</div>
	{/each}
{/if}

<style>
	.groups {
		display: flex;
		flex-wrap: wrap;
		column-gap: 40px;
	}
	.groups section:first-child :global(h3),
	.adored + .loved :global(h3) {
		margin-top: 0;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 14px 10px;
	}
	li {
		width: 122px;
	}
	.liked {
		width: 100%;
	}
	.liked ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
	}
	.liked li {
		width: auto;
	}
	li {
		display: grid;
		justify-items: center;
		align-content: start;
		text-align: center;
	}
	li img {
		width: 72px;
		height: 72px;
		object-fit: contain;
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy);
	}
	li:hover img {
		transform: scale(1.14) rotate(-4deg);
	}
	li b {
		font-size: 14px;
		font-weight: 600;
		line-height: 1.35;
	}
	li small {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: #ffb3d6;
		font-size: 14px;
	}
	.adored img {
		width: 96px;
		height: 96px;
		filter: drop-shadow(0 0 18px rgb(255 150 200 / 0.6));
	}
	.adored b {
		font-size: 16px;
	}
	.furniture {
		display: flex;
		gap: 18px;
		align-items: center;
	}
	.furniture + .furniture {
		margin-top: 18px;
	}
	.furniture img {
		flex: none;
		width: 104px;
		height: 104px;
		object-fit: contain;
	}
	h4 {
		font-size: 18px;
		font-weight: 750;
	}
	.furniture p {
		font-size: 16px;
		line-height: 1.6;
	}
	.furniture .facts {
		color: #ffb3d6;
		font-weight: 650;
	}
	@media (prefers-reduced-motion: reduce) {
		li img {
			transition: none;
		}
	}
</style>
