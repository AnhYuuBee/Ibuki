<script lang="ts">
	import type { StudentDetail } from '#lib/core/types';
	import { t } from '#lib/i18n';

	let { student }: { student: StudentDetail } = $props();

	const facts = $derived(
		[
			{ label: t('Họ tên', '氏名'), value: student.fullName },
			{ label: t('Tuổi', '年齢'), value: student.age },
			{ label: t('Sinh nhật', '誕生日'), value: student.birthday },
			{ label: t('Chiều cao', '身長'), value: student.heightMetric },
			{ label: t('Năm học', '学年'), value: student.schoolYear },
			{ label: t('Sở thích', '趣味'), value: student.hobby },
			{ label: t('Lồng tiếng', 'CV'), value: student.voiceActor },
			{
				label: t('Họa sĩ', 'イラスト'),
				value:
					student.designer && student.designer !== student.illustrator
						? t(
								`${student.illustrator}, thiết kế: ${student.designer}`,
								`${student.illustrator}（デザイン：${student.designer}）`
							)
						: student.illustrator
			}
		].filter((item) => item.value)
	);
</script>

{#if student.introQuote}
	<blockquote>{t(`“${student.introQuote}”`, `「${student.introQuote}」`)}</blockquote>
{/if}

<dl>
	{#each facts as fact (fact.label)}
		<div>
			<dt>{fact.label}</dt>
			<dd>{fact.value}</dd>
		</div>
	{/each}
</dl>

{#if student.profileIntroduction}
	<h3>{t('Tiểu sử', '紹介')}</h3>
	<div class="bio">
		{#each student.profileIntroduction.split('\n\n') as para, i (i)}
			<p>{para}</p>
		{/each}
	</div>
{/if}

<style>
	blockquote {
		margin-bottom: 24px;
		font-size: 23px;
		font-weight: 600;
		line-height: 1.4;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}
	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 32px;
	}
	dl div {
		padding: 11px 0;
		border-top: 1px solid var(--border);
	}
	dt {
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	dd {
		font-size: 17px;
		font-weight: 650;
		overflow-wrap: anywhere;
	}
	.bio {
		display: grid;
		gap: 14px;
		color: rgb(255 238 247 / 0.9);
		font-size: 16px;
		line-height: 1.7;
	}
	@media (max-width: 480px) {
		dl {
			column-gap: 20px;
		}
		blockquote {
			font-size: 20px;
		}
	}
</style>
