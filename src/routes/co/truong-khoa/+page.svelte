<!--
  Tra cứu 27 Trường - Khoa: chọn một nhóm ở danh sách bên trái để đọc hiệu quả, số liệu từng mốc
  và học sinh của nhóm. Hai tab cuối: những em có hai khoa, và bảng giá. Nhóm đang xem nằm trên địa chỉ (?nhom=).
-->
<script lang="ts">
	import type { PageData, PageProps } from './$types';
	import { ArrowLeft, ArrowRight, Hexagon } from 'lucide-svelte';
	import { page } from '$app/state';
	import { droplet } from '#lib/actions/droplet';
	import TraitIcon from '#lib/components/chess/TraitIcon.svelte';
	import GlassLayer from '#lib/components/ui/GlassLayer.svelte';
	import { getStudentIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import { GROUPS, SHIFTERS, type Group, type GroupKind } from '#lib/core/chess/groups';
	import { COST_COLOR, TOP_STEP, type Cost } from '#lib/core/chess/rules';
	import type { Text } from '#lib/core/lang';
	import { t, tx } from '#lib/i18n';
	import { DEFAULT_SKY, sky } from '#lib/stores/sky.svelte';

	let { data }: PageProps = $props();
	type Student = PageData['students'][number];

	const KINDS: readonly { key: GroupKind; label: Text; short: Text }[] = [
		{ key: 'school', label: { vi: 'Trường', ja: '学園' }, short: { vi: 'Trường', ja: '学園' } },
		{ key: 'job', label: { vi: 'Khoa chiến đấu', ja: '戦闘学科' }, short: { vi: 'Chiến đấu', ja: '戦闘' } },
		{ key: 'outfit', label: { vi: 'Khoa trang phục', ja: '衣装学科' }, short: { vi: 'Trang phục', ja: '衣装' } }
	];
	const COST_RULE: Readonly<Record<Cost, Text>> = {
		5: { vi: 'Học sinh Anniversary, và Cherino, Shunling (Đồ bơi), Niko, Kanoe, Misaka Mikoto', ja: '周年・ハーフアニバーサリーの生徒と、チェリノ、シュン（水着）、ニコ、カノエ、御坂美琴' },
		4: { vi: 'Phần lớn là 3★ giới hạn và 3★ có EX từ 6 Cost', ja: '主に★3限定と、EXコスト6以上の★3' },
		3: { vi: 'Phần lớn là 3★ có EX 4–5 Cost', ja: '主にEXコスト4〜5の★3' },
		2: { vi: 'Phần lớn là 3★ có EX tối đa 3 Cost', ja: '主にEXコスト3以下の★3' },
		1: { vi: 'Phần lớn là học sinh 1★ và 2★', ja: '主に★1と★2の生徒' }
	};
	const COSTS: readonly Cost[] = [5, 4, 3, 2, 1];

	const colorOf = (it: Group) => it.color ?? data.colors[it.key] ?? DEFAULT_SKY;
	const pricing = $derived(page.url.searchParams.has('gia'));
	const doubles = $derived(page.url.searchParams.has('hai-khoa'));
	const group = $derived(GROUPS.find((it) => it.key === page.url.searchParams.get('nhom')) ?? GROUPS[0]);
	const siblings = $derived(GROUPS.filter((it) => it.kind === group.kind));
	const at = $derived(GROUPS.indexOf(group));
	const color = $derived(colorOf(group));
	const members = $derived(data.students.filter((it) => it.school === group.key || it.khoa.includes(group.key)).sort((a, b) => b.cost - a.cost || a.id - b.id));
	const shifters = $derived(SHIFTERS.filter(({ id }) => members.some((it) => it.id === id)));
	const people = $derived(new Set(members.map((it) => it.person)).size);

	let squad = $state<'all' | 'striker' | 'special'>('all');
	const priced = $derived(data.students.filter((it) => squad === 'all' || it.special === (squad === 'special')));

	const nameOf = (it: Group) => (it.name ? tx(it.name) : (data.students.find((s) => s.school === it.key)?.home ?? it.key));
	/** Tên đứng một mình: "Khoa Bắn tỉa"; trường thì giữ nguyên tên. */
	const titleOf = (it: Group) => (it.kind === 'school' ? nameOf(it) : t(`Khoa ${nameOf(it)}`, nameOf(it)));
	const groupName = (key: string) => {
		const found = GROUPS.find((it) => it.key === key);
		return found ? nameOf(found) : key;
	};
	const byCost = (list: readonly Student[], cost: Cost) => list.filter((it) => it.cost === cost);
	const otherForm = (id: number) => SHIFTERS.find((it) => it.id === id)?.forms.find((it) => it.id !== id);
	/** Dòng phụ dưới tên: trường và khoa của em ấy, trừ nhóm đang xem. Nhóm Liên Tuyến gồm nhiều trường nên vẫn ghi tên trường. */
	const alsoIn = (it: Student, skip?: string) =>
		[...(skip === it.school && skip !== 'Exchange' ? [] : [it.home]), ...it.khoa.filter((key) => key !== skip).map(groupName)]
			.map((name) => name.replaceAll(' ', '\u00a0'))
			.join(' · ');

	$effect(() => {
		sky.color = pricing || doubles ? DEFAULT_SKY : color;
		return () => (sky.color = DEFAULT_SKY);
	});

	/** Màn hình hẹp: danh sách nhóm là dải cuộn ngang, đưa nhóm đang xem vào giữa. */
	let list = $state<HTMLElement>();
	$effect(() => {
		const active = list?.querySelector<HTMLElement>(`[data-key="${group.key}"]`);
		if (list && active) list.scrollTo({ left: active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2 });
	});
</script>

<svelte:head>
	<title>{pricing ? t('Giá tiền học sinh', '生徒のコスト') : doubles ? t('Học sinh có hai khoa', '2つの学科を持つ生徒') : `${titleOf(group)} · ${t('Trường - Khoa', '学園と学科')}`} | Kivotos Archive</title>
	<meta name="description" content={t('Hiệu quả của 27 Trường - Khoa và giá tiền của 286 học sinh trong Cờ Kivotos.', 'キヴォトスチェスの27の学園・学科の効果と、生徒286人のコスト。')} />
</svelte:head>

{#snippet card(it: Student, skip?: string)}
	<li>
		<a class="student" href="/hoc-sinh/{it.slug}" style:--cost={COST_COLOR[it.cost]}>
			<img src={getStudentIconUrl(it.id)} alt="" width="52" height="52" loading="lazy" data-art={it.slug} />
			{#if otherForm(it.id)}<img class="twin" src={getStudentIconUrl(otherForm(it.id)!.id)} alt="" loading="lazy" />{/if}
			<b>{it.cost}</b>
			<span>
				<strong>{it.name}</strong>
				<small>{alsoIn(it, skip)}</small>
				{#if otherForm(it.id)}<small class="shift">{t('Biến hình 2 dạng', '2つの姿に変身')}</small>{/if}
			</span>
		</a>
	</li>
{/snippet}

<div class="page">
	<header class="top">
		<div>
			<h1>{t('Trường - Khoa', '学園と学科')}</h1>
			<p>{t('Mỗi ván chỉ mở một phần trong 27 nhóm này. Học sinh Special chưa ra sân được.', '1ゲームに登場するのは27種類のうち一部です。スペシャルの生徒はまだ出撃できません。')}</p>
		</div>
		<a class="play lg-glass lg-press" href="/co"><Hexagon size={18} /> {t('Vào ván cờ', 'チェスで遊ぶ')}</a>
	</header>

	<nav class="kinds" aria-label={t('Loại nhóm', '種類')}>
		<GlassLayer />
		<div class="track" use:droplet>
			{#each KINDS as kind (kind.key)}
				<a href="?nhom={GROUPS.find((it) => it.kind === kind.key)?.key}" aria-current={!pricing && !doubles && group.kind === kind.key ? 'page' : undefined}>
					<span class="long">{tx(kind.label)}</span><span class="short">{tx(kind.short)}</span>
				</a>
			{/each}
			<a href="?hai-khoa" aria-current={doubles ? 'page' : undefined}>
				<span class="long">{t('Hai khoa', '2学科')}</span><span class="short">{t('2 khoa', '2学科')}</span>
			</a>
			<a href="?gia" aria-current={pricing ? 'page' : undefined}>
				<span class="long">{t('Giá tiền', 'コスト')}</span><span class="short">{t('Giá', 'コスト')}</span>
			</a>
		</div>
	</nav>

	{#if pricing}
		<div class="squads" role="group" aria-label={t('Lọc theo vị trí', '編成枠で絞り込み')}>
			{#each [['all', t('Tất cả', 'すべて')], ['striker', 'Striker'], ['special', 'Special']] as const as [key, label] (key)}
				<button type="button" aria-pressed={squad === key} onclick={() => (squad = key)}>{label}</button>
			{/each}
		</div>
		{#each COSTS as cost (cost)}
			{@const some = byCost(priced, cost)}
			<section class="price" style:--cost={COST_COLOR[cost]}>
				<header>
					<h2>{t(`${cost} vàng`, `コスト${cost}`)}</h2>
					<p>{tx(COST_RULE[cost])}</p>
					<span>{t(`${some.length} thẻ`, `${some.length}枚`)}</span>
				</header>
				<ul class="students">{#each some as it (it.id)}{@render card(it)}{/each}</ul>
			</section>
		{/each}
	{:else if doubles}
		{@const pairs = data.students.filter((it) => it.why)}
		<p class="lead-in">{t(
			`Mỗi em thuộc 1 trường và 1 khoa: bản thường vào khoa chiến đấu, bản trang phục vào khoa trang phục. Riêng ${pairs.length} em dưới đây có thêm một khoa chiến đấu, vì kỹ năng thật của các em ấy có hai vai rõ ràng. Mọi em 5 vàng đều có hai khoa.`,
			`生徒は学園1つと学科1つに所属します。通常の姿は戦闘学科、衣装違いは衣装学科です。以下の${pairs.length}人だけは、実際のスキルに2つの役割があるため戦闘学科がもう1つ加わります。コスト5の生徒は全員が2学科です。`
		)}</p>
		{#each COSTS as cost (cost)}
			{@const some = byCost(pairs, cost)}
			<section class="price" style:--cost={COST_COLOR[cost]}>
				<header>
					<h2>{t(`${cost} vàng`, `コスト${cost}`)}</h2>
					<span>{t(`${some.length} em`, `${some.length}人`)}</span>
				</header>
				<ul class="pairs">
					{#each some as it (it.id)}
						<li>
							<a href="/hoc-sinh/{it.slug}">
								<img src={getStudentIconUrl(it.id)} alt="" width="60" height="60" loading="lazy" data-art={it.slug} />
								<span>
									<strong>{it.name}</strong>
									<em>{alsoIn(it)}</em>
									<small>{it.why}</small>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{:else}
		<div class="body" style:--tone={color}>
			<nav class="list" bind:this={list} aria-label={t('Danh sách nhóm', '一覧')}>
				{#each siblings as it (it.key)}
					<a href="?nhom={it.key}" data-key={it.key} aria-current={it === group ? 'page' : undefined} style:--tone={colorOf(it)}>
						<TraitIcon rule={it} />
						<span><strong>{nameOf(it)}</strong><small>{tx(it.motto)}</small></span>
					</a>
				{/each}
			</nav>

			{#key group.key}
				<article>
					<div class="hero">
						<img class="lead" src={getStudentPortraitUrl(group.lead)} alt="" />
						<TraitIcon rule={group} />
						<h2>{titleOf(group)}</h2>
						<p class="motto">{tx(group.motto)}</p>
						<p class="how">{tx(group.how)}</p>
						<dl class="facts">
							<div><dt>{t('Lối chơi', '戦い方')}</dt><dd>{tx(group.style)}</dd></div>
							{#if group.lore}<div><dt>{t('Lấy cảm hứng từ', '元ネタ')}</dt><dd>{tx(group.lore)}</dd></div>{/if}
						</dl>
					</div>

					<table class="steps" class:wide={group.steps.length > 4} style:--n={group.steps.length}>
						<thead>
							<tr>
								<th scope="col"><span class="sr-only">{t('Chỉ số', '項目')}</span></th>
								{#each group.steps as step (step)}<th scope="col" class:shut={step > TOP_STEP.get(group.key)!}><b>{step}</b> {t('em', '人')}</th>{/each}
							</tr>
						</thead>
						<tbody>
							{#each group.rows as line (line.label.vi)}
								<tr>
									<th scope="row">{tx(line.label)}</th>
									{#each line.values as value, i (i)}
										<td class:none={value === null} class:shut={group.steps[i] > TOP_STEP.get(group.key)!}>{value === null ? '–' : tx(value)}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>

					{#if group.steps.some((step) => step > TOP_STEP.get(group.key)!)}
						<p class="wait">{t(
							`Mốc ${group.steps.at(-1)} chưa với tới được: phải chờ khu Special mở thêm chỗ cho đội hình.`,
							`${group.steps.at(-1)}人の効果はまだ発動できません。スペシャル枠が追加されると解放されます。`
						)}</p>
					{/if}
					{#if group.extras}
						<ul class="extras">
							{#each group.extras as extra (extra.name.vi)}
								<li><h3>{tx(extra.name)}</h3><p>{tx(extra.text)}</p></li>
							{/each}
						</ul>
					{/if}

					{#each [false, true] as special (special)}
						{@const some = members.filter((it) => it.special === special)}
						{#if some.length}
							<section class="members">
								<h3>{special ? 'Special' : 'Striker'} <span>{t(`${some.length} thẻ`, `${some.length}枚`)}</span></h3>
								<ul class="students">{#each some as it (it.id)}{@render card(it, group.key)}{/each}</ul>
							</section>
						{/if}
					{/each}
					{#each shifters as shifter (shifter.id)}
						<section class="members">
							<h3>{t('Quân biến hình', '変身する生徒')}</h3>
							<p class="change">{tx(shifter.how)}</p>
							<ul class="extras forms">
								{#each shifter.forms as form (form.id)}
									<li>
										<img src={getStudentIconUrl(form.id)} alt="" width="72" height="72" loading="lazy" />
										<div><h3>{tx(form.label)}</h3><p>{tx(form.text)}</p></div>
									</li>
								{/each}
							</ul>
						</section>
					{/each}
					{#if people < members.length}
						<p class="note">{t(
							`${members.length} thẻ này là của ${people} học sinh, vì có em có nhiều bản trang phục.`,
							`衣装違いを含むため、${members.length}枚は${people}人分です。`
						)}</p>
					{/if}

					<nav class="turn" aria-label={t('Nhóm khác', '前後の項目')}>
						{#if GROUPS[at - 1]}<a class="lg-glass lg-press" href="?nhom={GROUPS[at - 1].key}"><ArrowLeft size={18} /> {titleOf(GROUPS[at - 1])}</a>{/if}
						{#if GROUPS[at + 1]}<a class="next lg-glass lg-press" href="?nhom={GROUPS[at + 1].key}">{titleOf(GROUPS[at + 1])} <ArrowRight size={18} /></a>{/if}
					</nav>
				</article>
			{/key}
		</div>
	{/if}
</div>

<style>
	.page {
		max-width: 1280px;
		margin: 0 auto;
		padding: 36px 24px 0;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 14px 32px;
	}
	h1 {
		font-size: clamp(34px, 4.4vw, 48px);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.1;
	}
	.top p {
		margin-top: 6px;
		color: var(--lg-ink-2);
		font-size: 16px;
	}
	.play {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 20px 0 16px;
		border-radius: 99px;
		font-size: 15px;
		font-weight: 700;
	}
	.kinds {
		position: relative;
		isolation: isolate;
		width: fit-content;
		max-width: 100%;
		margin-top: 22px;
		padding: 4px;
		border-radius: 99px;
	}
	.track {
		display: flex;
	}
	.track a {
		display: grid;
		place-items: center;
		height: 44px;
		padding: 0 22px;
		border-radius: 99px;
		color: rgb(255 238 247 / 0.86);
		font-size: 16px;
		font-weight: 700;
		white-space: nowrap;
	}
	.track [aria-current] {
		color: #fff;
	}
	.short {
		display: none;
	}

	/* ---------- Danh sách nhóm ---------- */
	.body {
		display: grid;
		grid-template-columns: 264px minmax(0, 1fr);
		gap: 40px;
		margin-top: 24px;
	}
	.list {
		position: sticky;
		top: 84px;
		display: grid;
		gap: 2px;
		align-self: start;
		max-height: calc(100dvh - 96px);
		overflow-y: auto;
		scrollbar-width: none;
	}
	.list a {
		--hex: 32px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 6px 12px 6px 10px;
		border-radius: 16px;
		transition: background-color 200ms;
	}
	.list a:hover {
		background: rgb(255 224 242 / 0.08);
	}
	.list [aria-current] {
		background: color-mix(in oklab, var(--tone) 34%, rgb(40 20 66 / 0.8));
	}
	.list span {
		min-width: 0;
	}
	.list strong {
		display: block;
		font-size: 16px;
		font-weight: 700;
		line-height: 1.3;
	}
	.list small {
		display: block;
		overflow: hidden;
		color: var(--lg-ink-2);
		font-size: 14px;
		line-height: 1.3;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* ---------- Phần đọc ---------- */
	article {
		animation: arrive 320ms var(--lg-ease-out) both;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	.hero {
		--hex: 60px;
		position: relative;
		min-height: 400px;
		padding: 6px 330px 26px 0;
	}
	.lead {
		position: absolute;
		top: -56px;
		right: 0;
		z-index: -1;
		width: 320px;
		height: calc(100% + 56px);
		object-fit: cover;
		object-position: 50% 0;
		--side: linear-gradient(90deg, transparent, #000 16% 84%, transparent);
		-webkit-mask: linear-gradient(180deg, #000 72%, transparent), var(--side);
		-webkit-mask-composite: source-in;
		mask: linear-gradient(180deg, #000 72%, transparent), var(--side);
		mask-composite: intersect;
		pointer-events: none;
	}
	h2 {
		font-size: clamp(32px, 4vw, 46px);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.15;
	}
	.hero h2 {
		margin-top: 12px;
	}
	.motto {
		color: color-mix(in oklab, var(--tone) 55%, #fff);
		font-size: 20px;
		font-weight: 700;
	}
	.how {
		margin-top: 16px;
		font-size: 19px;
		line-height: 1.6;
		text-wrap: pretty;
	}
	.facts {
		display: grid;
		gap: 8px;
		margin-top: 20px;
		font-size: 16px;
		line-height: 1.5;
	}
	.facts div {
		display: grid;
		grid-template-columns: 136px 1fr;
		gap: 12px;
	}
	dt {
		color: var(--lg-ink-2);
	}
	dd {
		font-weight: 600;
	}

	.steps {
		width: 100%;
		overflow: hidden;
		border-spacing: 0;
		border-radius: 24px;
		background: rgb(30 14 52 / 0.72);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.14);
		table-layout: fixed;
	}
	.steps thead th {
		padding: 14px 10px;
		background: color-mix(in oklab, var(--tone) 24%, transparent);
		font-size: 16px;
		font-weight: 600;
		text-align: center;
	}
	.steps thead b {
		font-size: 24px;
		font-weight: 800;
	}
	.steps thead th:first-child {
		width: 38%;
	}
	.steps tbody th {
		padding: 14px 12px 14px 22px;
		font-size: 16px;
		font-weight: 600;
		line-height: 1.4;
		text-align: left;
	}
	.steps td {
		padding: 14px 8px;
		font-size: 23px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.01em;
		line-height: 1.25;
		text-align: center;
	}
	.steps td:last-child {
		color: color-mix(in oklab, var(--tone) 45%, #fff);
	}
	.steps .shut {
		opacity: 0.5;
	}
	.wait {
		margin-top: 12px;
		color: var(--lg-ink-2);
		font-size: 16px;
	}
	.steps .none {
		color: rgb(255 235 246 / 0.4);
	}
	.steps tbody tr + tr > * {
		border-top: 1px solid rgb(255 224 242 / 0.1);
	}

	.extras {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
		gap: 12px;
		margin-top: 12px;
	}
	.extras li {
		padding: 16px 22px 18px;
		border-radius: 24px;
		background: color-mix(in oklab, var(--tone) 26%, rgb(30 14 52 / 0.8));
	}
	.extras h3 {
		font-size: 18px;
		font-weight: 800;
	}
	.extras p {
		margin-top: 2px;
		font-size: 16px;
		line-height: 1.5;
	}

	/* ---------- Học sinh ---------- */
	.members {
		margin-top: 34px;
	}
	.members h3 {
		font-size: 22px;
		font-weight: 800;
	}
	.members h3 span {
		margin-left: 6px;
		color: var(--lg-ink-2);
		font-size: 16px;
		font-weight: 600;
	}
	.students {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 216px), 1fr));
		gap: 4px 12px;
		margin-top: 10px;
	}
	.student {
		position: relative;
		display: flex;
		align-items: center;
		gap: 14px;
		height: 100%;
		padding: 7px 8px;
		border-radius: 18px;
		transition: background-color 200ms;
	}
	.student:hover {
		background: rgb(255 224 242 / 0.09);
	}
	.student img {
		flex: none;
		width: 52px;
		height: 52px;
		border-radius: 15px;
		background: rgb(255 224 242 / 0.08);
		box-shadow: 0 0 0 2px var(--cost);
	}
	.student b {
		position: absolute;
		top: calc(50% + 7px);
		left: 48px;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--cost);
		color: #1d0c2e;
		font-size: 14px;
		font-weight: 800;
	}
	.student span {
		min-width: 0;
	}
	.student strong {
		display: block;
		font-size: 15px;
		font-weight: 700;
		line-height: 1.3;
	}
	.student small {
		display: block;
		color: var(--lg-ink-2);
		font-size: 14px;
		line-height: 1.35;
	}
	.student .twin {
		position: absolute;
		top: calc(50% - 32px);
		left: 34px;
		width: 28px;
		height: 28px;
		border-radius: 10px;
		background: #2a1546;
	}
	.student .shift {
		color: var(--cost);
		font-weight: 700;
	}
	.change {
		margin-top: 6px;
		font-size: 17px;
		line-height: 1.55;
	}
	.forms {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
	}
	.forms li {
		display: flex;
		gap: 16px;
	}
	.forms img {
		flex: none;
		width: 72px;
		height: 72px;
		border-radius: 20px;
		box-shadow: 0 0 0 2px var(--tone);
	}
	.forms h3 {
		font-size: 18px;
	}
	.note {
		margin-top: 18px;
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	.turn {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 10px;
		margin-top: 38px;
	}
	.turn a {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		height: 48px;
		padding: 0 22px;
		border-radius: 99px;
		font-size: 16px;
		font-weight: 700;
	}
	.next {
		margin-left: auto;
	}

	/* ---------- Bảng giá ---------- */
	.squads {
		display: flex;
		gap: 8px;
		margin-top: 22px;
	}
	.squads button {
		height: 40px;
		padding: 0 18px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.1);
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
	}
	.squads [aria-pressed='true'] {
		background: #f98cbe;
		color: #2a0a1c;
	}
	.price {
		margin-top: 30px;
	}
	.price header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 16px;
		padding-bottom: 8px;
		border-bottom: 2px solid var(--cost);
	}
	.price h2 {
		color: var(--cost);
		font-size: 30px;
	}
	.price p {
		font-size: 16px;
	}
	.price header span {
		margin-left: auto;
		color: var(--lg-ink-2);
		font-size: 16px;
	}
	.lead-in {
		max-width: 860px;
		margin-top: 22px;
		font-size: 17px;
		line-height: 1.6;
		text-wrap: pretty;
	}
	.pairs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
		gap: 4px 20px;
		margin-top: 10px;
	}
	.pairs a {
		display: flex;
		gap: 16px;
		height: 100%;
		padding: 10px 8px;
		border-radius: 20px;
		transition: background-color 200ms;
	}
	.pairs a:hover {
		background: rgb(255 224 242 / 0.09);
	}
	.pairs img {
		flex: none;
		width: 60px;
		height: 60px;
		border-radius: 17px;
		background: rgb(255 224 242 / 0.08);
		box-shadow: 0 0 0 2px var(--cost);
	}
	.pairs :is(strong, em, small) {
		display: block;
		line-height: 1.4;
	}
	.pairs strong {
		font-size: 17px;
		font-weight: 700;
	}
	.pairs em {
		color: var(--cost);
		font-size: 15px;
		font-style: normal;
		font-weight: 700;
	}
	.pairs small {
		margin-top: 2px;
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	.page :is(a, button):focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}

	@media (max-width: 1099px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			gap: 26px;
			margin-top: 16px;
		}
		.list {
			position: relative;
			top: 0;
			display: flex;
			gap: 4px;
			margin: 0 -24px;
			padding: 0 24px;
			overflow-x: auto;
		}
		.list a {
			flex: none;
			gap: 9px;
			padding: 7px 16px 7px 9px;
		}
		.list small {
			display: none;
		}
		.lead {
			top: 0;
			height: 100%;
		}
	}
	@media (max-width: 767px) {
		.page {
			padding: 20px 16px 0;
		}
		.kinds {
			width: 100%;
		}
		.track a {
			flex: 1 1 auto;
			padding: 0 4px;
			font-size: 14px;
		}
		.long {
			display: none;
		}
		.short {
			display: inline;
		}
		.list {
			margin: 0 -16px;
			padding: 0 16px;
		}
		.hero {
			--hex: 52px;
			min-height: 0;
			padding: 0 0 22px;
		}
		/* Ảnh chỉ chiếm góc trên bên phải, phần chữ dài chạy hết bề ngang bên dưới */
		.lead {
			top: -14px;
			width: 172px;
			height: 210px;
		}
		.hero h2,
		.motto {
			padding-right: 158px;
		}
		.motto {
			min-height: 74px;
			font-size: 18px;
		}
		.how {
			margin-top: 12px;
			font-size: 18px;
		}
		.facts div {
			grid-template-columns: 1fr;
			gap: 0;
		}
		/* Bảng hẹp: tên chỉ số nằm riêng một dòng phía trên các giá trị */
		.steps,
		.steps :is(thead, tbody) {
			display: block;
		}
		.steps tr {
			display: grid;
			grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		}
		.steps thead th:first-child {
			display: none;
		}
		.steps tbody th {
			grid-column: 1 / -1;
			padding: 12px 16px 0;
			text-align: center;
		}
		.steps tbody tr + tr > td {
			border-top: 0;
		}
		.steps td {
			padding: 4px 6px 12px;
			font-size: 21px;
		}
		.steps.wide thead th {
			padding-inline: 2px;
			font-size: 14px;
			white-space: nowrap;
		}
		.steps.wide thead b {
			font-size: 21px;
		}
		.steps.wide td {
			padding-inline: 2px;
			font-size: 18px;
			white-space: nowrap;
		}
		.students {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		article {
			animation: none;
		}
	}
</style>
