<!--
  Chín bậc sao như trong trò chơi: 5 sao vàng rồi 4 sao xanh của vũ khí đặc trưng.
  Dưới hàng sao ghi bậc đang chọn mở thêm điều gì.
-->
<script lang="ts">
	import { Star } from 'lucide-svelte';
	import { BULLET_META, getTerrainGrade, TERRAIN_META } from '#lib/core/combat-meta';
	import { blueStars, GOLD_STARS, MAX_STAR, weaponLevelOf } from '#lib/core/stat-calculator';
	import type { StudentDetail } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';

	let { student, star, onpick }: { student: StudentDetail; star: number; onpick: (star: number) => void } = $props();

	const starName = (n: number) =>
		n > GOLD_STARS ? t(`5 sao vàng, ${blueStars(n)} sao xanh`, `★5・固有武器★${blueStars(n)}`) : t(`${n} sao vàng`, `★${n}`);

	const perk = $derived.by(() => {
		const { weapon } = student;
		const cap = t(`Vũ khí đặc trưng lên tới cấp ${weaponLevelOf(star)}.`, `固有武器がLv.${weaponLevelOf(star)}まで強化可能。`);
		switch (blueStars(star)) {
			case 0:
				if (star === student.starGrade) return t('Bậc sao khi vừa nhận về.', '加入時の★です。');
				return star === GOLD_STARS
					? t('Đủ điều kiện mở vũ khí đặc trưng và tiềm năng.', '固有武器と能力解放が解禁されます。')
					: t('Tăng HP, sức tấn công và sức hồi máu.', '最大HP、攻撃力、治癒力が上昇します。');
			case 1:
				return t(`Mở vũ khí đặc trưng ${weapon?.name ?? ''}, tối đa cấp 30.`, `固有武器「${weapon?.name ?? ''}」を装備（最大Lv.30）。`);
			case 2: {
				const passive = student.skills.weaponPassive?.name;
				return cap + (passive ? t(` Kỹ năng bị động mạnh lên thành ${passive}.`, `パッシブスキルが「${passive}」に強化。`) : '');
			}
			case 3: {
				if (!weapon?.adaptationType) return cap;
				const base = { Street: student.streetAdaptation, Outdoor: student.outdoorAdaptation, Indoor: student.indoorAdaptation }[weapon.adaptationType];
				const place = tx(TERRAIN_META[weapon.adaptationType].label);
				const [from, to] = [getTerrainGrade(base), getTerrainGrade(base + weapon.adaptationValue)];
				return cap + t(` Địa hình ${place} tăng từ ${from} lên ${to}.`, `${place}の地形適応が${from}から${to}に上昇。`);
			}
			default:
				return student.squadType === 'Main'
					? cap + t(` Sát thương ${tx(BULLET_META[student.bulletType].label)} khi khắc hệ được cộng thêm 10%.`, `${tx(BULLET_META[student.bulletType].label)}特効が10%加算。`)
					: cap + t(' Giới hạn Cost của cả đội tăng thêm 0,5.', '部隊のコスト上限が0.5上昇。');
		}
	});
</script>

<div class="stars" role="group" aria-label={t('Bậc sao', '神秘解放')}>
	{#each { length: MAX_STAR } as _, i (i)}
		{@const n = i + 1}
		<button
			type="button"
			class="lg-press"
			class:blue={n > GOLD_STARS}
			class:lit={n <= star}
			class:here={n === star}
			disabled={n < student.starGrade || (n > GOLD_STARS && !student.weapon)}
			aria-pressed={n === star}
			aria-label={starName(n)}
			onclick={() => onpick(n)}
		>
			<Star fill="currentColor" strokeWidth={0} />
		</button>
	{/each}
</div>
<p><b>{starName(star)}</b><br />{perk}</p>

<style>
	.stars {
		display: grid;
		grid-template-columns: repeat(9, minmax(0, 46px));
		margin-left: -8px;
	}
	button {
		display: grid;
		place-items: center;
		height: 48px;
		color: rgb(255 214 140 / 0.24);
		cursor: pointer;
	}
	button :global(svg) {
		width: 30px;
		height: 30px;
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy);
	}
	.blue {
		color: rgb(140 214 255 / 0.26);
	}
	.lit {
		color: #ffd166;
		filter: drop-shadow(0 0 7px rgb(255 190 80 / 0.5));
	}
	.blue.lit {
		color: #74d4ff;
		filter: drop-shadow(0 0 8px rgb(80 190 255 / 0.6));
	}
	.here :global(svg) {
		transform: scale(1.24);
	}
	button:disabled {
		cursor: default;
	}
	button:focus-visible {
		outline: 2px solid #ffa9cf;
		border-radius: 14px;
	}
	p {
		/* Hai dòng cố định để biểu đồ bên dưới không nhảy khi đổi sao */
		min-height: 78px;
		margin: 6px 0 14px;
		text-wrap: pretty;
		color: var(--lg-ink-2);
		font-size: 16px;
		line-height: 1.55;
	}
	b {
		color: #fff;
		font-size: 17px;
	}
	@media (max-width: 480px) {
		button :global(svg) {
			width: 26px;
			height: 26px;
		}
		p {
			min-height: 104px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button :global(svg) {
			transition: none;
		}
	}
</style>
