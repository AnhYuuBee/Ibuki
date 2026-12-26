<!-- Đội này mạnh yếu trước giáp nào, dễ dính hệ nào, hợp địa hình nào và còn thiếu gì. -->
<script lang="ts">
	import { CircleCheck, TriangleAlert } from 'lucide-svelte';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import { ARMOR_META, BULLET_META, getTerrainGrade, TERRAIN_META } from '#lib/core/combat-meta';
	import { averageTerrain, damageDealers, damageDealt, damageTaken } from '#lib/core/formation';
	import { ARMOR_ORDER, BULLET_ORDER } from '#lib/core/type-chart';
	import type { StudentSummary } from '#lib/core/types';
	import { num, t, tx } from '#lib/i18n';

	let { members }: { members: readonly StudentSummary[] } = $props();

	const strikers = $derived(members.filter((s) => s.squadType === 'Main'));
	const dealers = $derived(damageDealers(members));
	const dealt = $derived(ARMOR_ORDER.map((armor) => ({ armor, value: damageDealt(members, armor) })));
	const taken = $derived(BULLET_ORDER.map((bullet) => ({ bullet, value: damageTaken(members, bullet) })));
	const terrain = $derived([
		{ label: TERRAIN_META.Street.label, grade: getTerrainGrade(averageTerrain(members, 'streetAdaptation')) },
		{ label: TERRAIN_META.Outdoor.label, grade: getTerrainGrade(averageTerrain(members, 'outdoorAdaptation')) },
		{ label: TERRAIN_META.Indoor.label, grade: getTerrainGrade(averageTerrain(members, 'indoorAdaptation')) }
	]);

	type Tone = 'good' | 'even' | 'bad';
	const tone = (value: number): Tone => (value >= 1.25 ? 'good' : value < 0.95 ? 'bad' : 'even');
	const FLIP: Record<Tone, Tone> = { good: 'bad', even: 'even', bad: 'good' };
	const DEALT = $derived({ good: t('Khắc', '有利'), even: t('Thường', '普通'), bad: t('Kém', '不利') });
	const TAKEN = $derived({ good: t('Chịu tốt', '有利'), even: t('Thường', '普通'), bad: t('Dễ gục', '不利') });
	const times = (value: number) => `×${num(Math.round(value * 100) / 100)}`;

	const missing = $derived(
		[
			strikers.length === 0 && t('Chưa có Striker nào trên sân.', 'STRIKERがまだいません。'),
			strikers.length > 0 &&
				!strikers.some((s) => s.tacticRole === 'Tanker') &&
				t('Chưa có ai chống chịu.', 'タンクがいません。'),
			!members.some((s) => s.tacticRole === 'Healer') && t('Chưa có ai hồi phục.', 'ヒーラーがいません。'),
			!members.some((s) => s.tacticRole === 'DamageDealer') && t('Chưa có ai tấn công.', 'アタッカーがいません。')
		].filter((line) => line !== false)
	);
</script>

{#snippet meter(value: number, mood: Tone, word: string)}
	<span class="bar"><span class={mood} style:transform="scaleX({value / 2})"></span></span>
	<b>{times(value)}</b>
	<em class={mood}>{word}</em>
{/snippet}

<div class="analysis">
	<section>
		<h2>{t('Đội đánh vào', '与えるダメージ')}</h2>
		<p>
			{dealers.some((s) => s.tacticRole === 'DamageDealer')
				? t(`Trung bình của ${dealers.length} em tấn công`, `アタッカー${dealers.length}人の平均`)
				: t('Trung bình cả đội, vì chưa có ai tấn công', 'アタッカーがいないため全員の平均')}
		</p>
		<ul>
			{#each dealt as { armor, value } (armor)}
				<li>
					<TypeIcon kind="armor" value={armor} size={26} />
					<span class="label">{tx(ARMOR_META[armor].label)}</span>
					{@render meter(value, tone(value), DEALT[tone(value)])}
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h2>{t('Địch đánh vào đội', '受けるダメージ')}</h2>
		<p>{t('Trung bình theo giáp của các Striker', 'STRIKERの防御タイプの平均')}</p>
		{#if strikers.length > 0}
			<ul>
				{#each taken as { bullet, value } (bullet)}
					{@const mood = FLIP[tone(value)]}
					<li>
						<TypeIcon kind="bullet" value={bullet} size={26} />
						<span class="label">{tx(BULLET_META[bullet].label)}</span>
						{@render meter(value, mood, TAKEN[mood])}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="last">
		<h2>{t('Địa hình', '地形適性')}</h2>
		<p>{t('Trung bình cả đội', '全員の平均')}</p>
		<dl>
			{#each terrain as { label, grade } (label.ja)}
				<div>
					<dd>{grade}</dd>
					<dt>{tx(label)}</dt>
				</div>
			{/each}
		</dl>
		<ul class="notes">
			{#each missing as line (line)}
				<li><TriangleAlert size={18} />{line}</li>
			{:else}
				<li class="ok"><CircleCheck size={18} />{t('Đủ tấn công, chống chịu và hồi phục.', 'アタッカー・タンク・ヒーラーが揃っています。')}</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.analysis {
		display: grid;
		grid-template-columns: 1.15fr 1.15fr 1fr;
		gap: 28px 36px;
		padding-top: 24px;
		border-top: 1px solid var(--border);
	}
	h2 {
		font-size: 18px;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	p {
		margin-top: 2px;
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	ul {
		display: grid;
		gap: 10px;
		margin-top: 14px;
	}
	section:not(.last) li {
		display: grid;
		grid-template-columns: 26px 1fr auto auto;
		align-items: center;
		gap: 5px 10px;
		font-size: 15px;
	}
	.label {
		font-weight: 600;
	}
	li b {
		font-size: 16px;
		font-variant-numeric: tabular-nums;
	}
	.bar {
		position: relative;
		grid-row: 2;
		grid-column: 2 / -1;
		height: 6px;
		overflow: hidden;
		border-radius: 3px;
		background: var(--lg-inset-bg);
	}
	.bar > span {
		position: absolute;
		inset: 0;
		border-radius: 3px;
		background: var(--tone);
		transform-origin: left;
		transition: transform var(--lg-smooth-ms) var(--lg-spring-smooth), background-color 240ms;
	}
	/* Vạch ×1: dài hơn là lợi, ngắn hơn là thiệt */
	.bar::after {
		content: '';
		position: absolute;
		inset: 0 auto 0 50%;
		width: 2px;
		background: #fff;
		opacity: 0.75;
	}
	.good {
		--tone: #6fe3b0;
	}
	.even {
		--tone: #d9c2ea;
	}
	.bad {
		--tone: #ff8f86;
	}
	em {
		min-width: 58px;
		color: var(--tone);
		font-size: 14px;
		font-style: normal;
		font-weight: 700;
		text-align: right;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(3, auto);
		justify-content: space-between;
		margin-top: 12px;
	}
	dl div {
		display: grid;
	}
	dd {
		font-size: 30px;
		font-weight: 800;
		line-height: 1.15;
	}
	dt {
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	.notes {
		gap: 6px;
		padding-top: 14px;
		border-top: 1px solid var(--border);
	}
	.notes li {
		display: flex;
		align-items: center;
		gap: 9px;
		font-size: 15px;
	}
	.notes :global(svg) {
		flex: none;
		color: #ffc980;
	}
	.notes .ok :global(svg) {
		color: #6fe3b0;
	}
	@container (max-width: 800px) {
		.analysis {
			grid-template-columns: 1fr 1fr;
		}
		.last {
			grid-column: 1 / -1;
		}
		dl {
			justify-content: start;
			gap: 40px;
		}
	}
	@container (max-width: 540px) {
		.analysis {
			grid-template-columns: 1fr;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar > span {
			transition: none;
		}
	}
</style>
