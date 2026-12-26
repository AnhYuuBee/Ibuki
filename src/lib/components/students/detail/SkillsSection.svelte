<!--
  Bốn kỹ năng là bốn ngôi sao nối nhau. Chọn một sao thì đọc riêng kỹ năng đó ở cỡ chữ lớn,
  gồm đủ các dạng nó đổi thành trong trận, kỹ năng đi kèm và số liệu từng mức cường hóa.
-->
<script lang="ts">
	import { droplet } from '#lib/actions/droplet';
	import { getSkillIconUrl } from '#lib/core/assets';
	import { parseSkillDescription } from '#lib/core/skill-parser';
	import type { SkillData, SkillType, StudentDetail } from '#lib/core/types';
	import SkillDescription from './SkillDescription.svelte';
	import StarLevel from './StarLevel.svelte';
	import { t } from '#lib/i18n';

	let { student }: { student: StudentDetail } = $props();

	interface Slot {
		readonly key: string;
		readonly label: string;
		/** Tên đầy đủ của loại kỹ năng. */
		readonly kind: string;
		readonly base: SkillData;
		readonly upgrade: SkillData | null;
		/** Điều kiện để mở bản nâng cấp. */
		readonly via: string;
	}

	const slots = $derived.by(() => {
		const { ex, normal, gearNormal, passive, weaponPassive, sub } = student.skills;
		return [
			{ key: 'ex', label: 'EX', kind: t('Kỹ năng EX', 'EXスキル'), base: ex, upgrade: null, via: '' },
			{ key: 'normal', label: t('Thường', 'ノーマル'), kind: t('Kỹ năng thường', 'ノーマルスキル'), base: normal, upgrade: gearNormal, via: t('món đồ yêu thích', '愛用品') },
			{ key: 'passive', label: t('Bị động', 'パッシブ'), kind: t('Kỹ năng bị động', 'パッシブスキル'), base: passive, upgrade: weaponPassive, via: t('vũ khí cấp 40', '固有武器') },
			{ key: 'sub', label: t('Phụ', 'サブ'), kind: t('Kỹ năng phụ', 'サブスキル'), base: sub, upgrade: null, via: '' }
		].filter((s): s is Slot => s.base !== null);
	});

	let picked = $state('ex');
	let exLevel = $state(5);
	let normalLevel = $state(10);
	let upgraded = $state(false);

	// Theo mã chứ không theo `student`: đổi ngôn ngữ cũng tạo đối tượng mới nhưng vẫn là một người
	const id = $derived(student.id);
	$effect(() => {
		void id;
		picked = slots[0]?.key ?? 'ex';
		upgraded = false;
	});

	const slot = $derived(slots.find((s) => s.key === picked) ?? slots[0]);
	const isEx = $derived(slot?.key === 'ex');
	const skill = $derived(slot && upgraded && slot.upgrade ? slot.upgrade : slot?.base);

	const COMPANION_KINDS: Readonly<Record<SkillType, readonly [vi: string, ja: string]>> = {
		Ex: ['Kỹ năng EX', 'EXスキル'],
		Public: ['Kỹ năng thường đi kèm', '付随するノーマルスキル'],
		GearPublic: ['Kỹ năng thường đi kèm', '付随するノーマルスキル'],
		Passive: ['Kỹ năng bị động đi kèm', '付随するパッシブスキル'],
		ExtraPassive: ['Kỹ năng phụ đi kèm', '付随するサブスキル']
	};

	interface Form {
		readonly data: SkillData;
		readonly kind: string;
		/** Kỹ năng đi kèm thẻ EX vẫn tính theo thang 10 cấp. */
		readonly tenLevels: boolean;
	}

	/** Mọi dạng của kỹ năng đang chọn: bản chính, các dạng nó đổi thành, và kỹ năng đi kèm. */
	const forms = $derived.by((): Form[] => {
		if (!slot || !skill) return [];
		const extras = skill.extraSkills ?? [];
		const isVariant = (type: SkillType) => (isEx ? type === 'Ex' : type === 'Public' || type === 'GearPublic');
		const numbered = !skill.selectable && extras.some((e) => isVariant(e.type));
		const nth = (n: number) => (numbered ? t(`${slot.kind}, dạng ${n}`, `${slot.kind}・形態${n}`) : slot.kind);

		let count = 1;
		const list = extras.map((extra): Form => {
			const variant = isVariant(extra.type);
			const kind = !variant
				? t(...COMPANION_KINDS[extra.type])
				: extra.selection === 'Self'
					? t('Khi chọn bản thân', '自身を指定した場合')
					: extra.selection === 'Enemy'
						? t('Khi chọn kẻ địch', '敵を指定した場合')
						: nth(++count);
			return { data: extra, kind, tenLevels: !isEx || !variant };
		});
		return skill.selectable ? list : [{ data: skill, kind: nth(1), tenLevels: !isEx }, ...list];
	});
	const hasCompanion = $derived(isEx && forms.some((f) => f.tenLevels));

	function pick(key: string): void {
		picked = key;
		upgraded = false;
	}
	const at = (values: readonly string[], level: number) => values[Math.min(values.length, level) - 1] ?? '–';
	const costOf = (s: SkillData) => s.cost?.[Math.min(s.cost.length, exLevel) - 1];
</script>

{#if slot && skill}
	<div class="nodes" role="tablist" aria-label={t('Kỹ năng', 'スキル')} style:--hit="var(--combat-{ { Explosion: 'explosive', Pierce: 'piercing', Mystic: 'mystic', Sonic: 'sonic' }[student.bulletType] })">
		{#each slots as s (s.key)}
			<button type="button" role="tab" aria-selected={s.key === slot.key} onclick={() => pick(s.key)}>
				<span class="orb"><img src={getSkillIconUrl(s.base.icon)} alt="" width="52" height="52" /></span>
				{s.label}
			</button>
		{/each}
	</div>

	{#key `${student.id}-${slot.key}`}
		<div class="skill">
			{#if slot.upgrade}
				<div class="versions" role="group" aria-label={t('Phiên bản kỹ năng', 'スキルの強化段階')} use:droplet>
					<button type="button" aria-pressed={!upgraded} onclick={() => (upgraded = false)}>{t('Bản gốc', '通常')}</button>
					<button type="button" aria-pressed={upgraded} onclick={() => (upgraded = true)}>{t(`Nâng cấp nhờ ${slot.via}`, `${slot.via}で強化`)}</button>
				</div>
			{/if}

			<div class="level">
				{#if isEx}
					<p>{t('Cấp kỹ năng EX', 'EXスキルレベル')}</p>
					<StarLevel bind:value={exLevel} max={5} label={t('Cấp kỹ năng EX', 'EXスキルのレベル')} />
				{/if}
				{#if !isEx || hasCompanion}
					<p>{hasCompanion ? t('Cấp kỹ năng đi kèm', '付随スキルのレベル') : t('Cấp kỹ năng', 'スキルレベル')}</p>
					<StarLevel bind:value={normalLevel} max={10} label={hasCompanion ? t('Cấp kỹ năng đi kèm', '付随スキルのレベル') : t(`Cấp ${slot.kind.toLowerCase()}`, `${slot.kind}のレベル`)} />
				{/if}
			</div>

			{#if skill.selectable}
				<div class="choice">
					<h3>{skill.name}</h3>
					<p>{t(`Thẻ EX này gồm ${forms.length} kỹ năng, dùng cái nào tùy mục tiêu bạn chọn.`, `指定した対象によって、${forms.length}つのスキルを使い分けるEXスキルです。`)}</p>
				</div>
			{/if}

			{#each forms as form, i (i)}
				{@const level = form.tenLevels ? normalLevel : exLevel}
				{@const cost = costOf(form.data)}
				<article>
					<header>
						{#if forms.length > 1 && form.data.icon}
							<img src={getSkillIconUrl(form.data.icon)} alt="" width="48" height="48" />
						{/if}
						<div>
							<h3>{form.data.name}</h3>
							<p class="kind">{form.kind}</p>
						</div>
						{#if cost !== undefined}
							<p class="cost"><b>{cost}</b>{t('Cost', 'コスト')}</p>
						{/if}
					</header>

					<SkillDescription tokens={parseSkillDescription(form.data, level, student.buffNames)} />

					{#each form.data.tiers ?? [] as table, k (k)}
						<table>
							<caption>{table.title}</caption>
							{#if table.cols}
								<thead>
									<tr>
										<td></td>
										{#each table.cols as col (col)}<th scope="col">{col}</th>{/each}
									</tr>
								</thead>
							{/if}
							<tbody>
								{#each table.rows as row (row.label)}
									<tr>
										<th scope="row">{row.label}</th>
										{#each row.values as values, c (c)}<td>{at(values, level)}</td>{/each}
									</tr>
								{/each}
							</tbody>
						</table>
					{/each}
				</article>
			{/each}
		</div>
	{/key}
{/if}

<style>
	.nodes {
		position: relative;
		display: flex;
		justify-content: space-between;
		margin: 6px 4px 26px;
	}
	/* Đường nối các sao */
	.nodes::before {
		content: '';
		position: absolute;
		top: 38px;
		right: 44px;
		left: 44px;
		border-top: 2px dotted rgb(255 225 242 / 0.42);
	}
	.nodes button {
		position: relative;
		width: 92px;
		color: var(--lg-ink-2);
		font-size: 15px;
		font-weight: 650;
		cursor: pointer;
		transition: color 200ms;
	}
	.nodes button:is(:hover, [aria-selected='true']) {
		color: #fff;
	}
	.orb {
		display: grid;
		place-items: center;
		width: 76px;
		height: 76px;
		margin: 0 auto 8px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--hit) 52%, #2a1540);
		transform: scale(0.76);
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy), box-shadow 260ms, background 260ms;
	}
	.nodes button:hover .orb {
		transform: scale(0.84);
	}
	.nodes [aria-selected='true'] .orb,
	.nodes [aria-selected='true']:hover .orb {
		background: color-mix(in srgb, var(--hit) 82%, #2a1540);
		box-shadow: 0 0 0 3px #fff, 0 0 38px 4px color-mix(in srgb, var(--hit) 70%, transparent);
		transform: scale(1);
	}
	.nodes button:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 4px;
		border-radius: 18px;
	}
	.skill {
		animation: arrive var(--lg-smooth-ms) var(--lg-spring-smooth);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(16px);
		}
	}
	article + article,
	.choice + article {
		margin-top: 26px;
		padding-top: 24px;
		border-top: 1px solid var(--border);
	}
	header {
		display: flex;
		align-items: flex-start;
		gap: 14px;
		margin-bottom: 12px;
	}
	header img {
		flex: none;
		width: 48px;
		height: 48px;
	}
	header div {
		flex: 1;
		min-width: 0;
	}
	.choice p {
		margin-top: 6px;
		color: var(--lg-ink-2);
		font-size: 16px;
	}
	h3 {
		margin: 0;
		font-size: 26px;
		font-weight: 800;
		line-height: 1.2;
		letter-spacing: -0.025em;
	}
	.kind {
		margin-top: 4px;
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	.cost {
		flex: none;
		color: var(--lg-ink-2);
		font-size: 14px;
		text-align: center;
	}
	.cost b {
		display: block;
		color: #fff;
		font-size: 38px;
		font-weight: 800;
		line-height: 1;
	}
	.versions {
		display: flex;
		width: fit-content;
		margin-bottom: 14px;
		padding: 4px;
		border-radius: 999px;
		background: var(--lg-inset-bg);
	}
	.versions button {
		height: 38px;
		padding: 0 16px;
		border-radius: 999px;
		color: var(--lg-ink-2);
		font-size: 15px;
		font-weight: 650;
		cursor: pointer;
	}
	.versions [aria-pressed='true'] {
		color: #fff;
	}
	.level {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 18px;
		margin-bottom: 18px;
		border-bottom: 1px solid var(--border);
	}
	.level > p {
		margin-top: 7px;
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	table {
		width: 100%;
		margin-top: 18px;
		border-collapse: collapse;
		font-size: 16px;
	}
	caption {
		padding-bottom: 6px;
		color: #fff;
		font-weight: 700;
		text-align: left;
	}
	tr {
		border-top: 1px solid var(--border);
	}
	th,
	td {
		padding: 9px 0 9px 16px;
		text-align: right;
	}
	th {
		color: var(--lg-ink-2);
		font-weight: 600;
	}
	th[scope='row'] {
		padding-left: 0;
		text-align: left;
	}
	tbody td {
		color: #ffb3d6;
		font-size: 17px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 480px) {
		.level {
			grid-template-columns: 1fr;
			row-gap: 4px;
		}
		.nodes {
			margin-inline: -8px;
		}
		.nodes button {
			width: 78px;
			font-size: 14px;
		}
		.orb {
			width: 66px;
			height: 66px;
		}
		.nodes::before {
			top: 33px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.skill {
			animation: none;
		}
		.orb {
			transition: none;
		}
	}
</style>
