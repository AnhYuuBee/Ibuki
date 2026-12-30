<!--
	Báo cáo sau một trận: thắng thua, còn đứng mấy em, học sinh nổi bật, Credit và EXP nhận được, quà, và nhiệm vụ kế tiếp.
	Nút ở cuối tự đếm rồi đi tiếp; đang rê chuột hoặc chạm vào bảng thì ngừng đếm để đọc cho xong.
-->
<script lang="ts">
	import { ChevronRight, Clock, Crown, Flame, Gift as GiftIcon, HeartPulse, LogOut, Package, Shield, Snowflake, Swords } from 'lucide-svelte';
	import { getStudentCollectionUrl, getStudentIconUrl } from '#lib/core/assets';
	import { MAX_LEVEL, momentOf, START_HP, total, XP_NEED, XP_ROUND } from '#lib/core/chess/economy';
	import type { Gift, Outcome, Player } from '#lib/core/chess/game';
	import type { Report, Score } from '#lib/core/chess/report';
	import { COST_COLOR, ENTRY, PLAYERS } from '#lib/core/chess/rules';
	import { num, t } from '#lib/i18n';
	import { prefersReducedMotion, SPRING_POP } from '#lib/motion';
	import ItemIcon from './ItemIcon.svelte';
	import { PRIZE_ICON, prizeText, STEP_ICON, stepGoal, stepName, type StepView } from './step-info';
	import type { Units } from './unit-info';

	interface Props {
		outcome: Outcome;
		report: Report;
		/** Sensei sau khi đã nhận thưởng. */
		me: Player;
		units: Units;
		/** Nhiệm vụ vừa xong và nhiệm vụ kế tiếp. */
		step: StepView;
		next: StepView | null;
		/** Sensei đã hết AP, hoặc đã đi hết nhiệm vụ cuối. */
		over: boolean;
		nameOf: (no: number) => string;
		onNext: () => void;
	}
	let { outcome, report, me, units, step, next, over, nameOf, onNext }: Props = $props();

	const tone = $derived(outcome.won ? 'won' : outcome.draw ? 'even' : 'lost');
	const boss = $derived(outcome.kind === 'boss');
	const nick = (id: number) => units.get(id)?.student.baseName ?? '';

	/** Câu tóm tắt trận vừa xong. */
	const verdict = $derived.by(() => {
		const { won, draw, left } = outcome;
		if (outcome.foe !== null) return won ? t(`Hạ đội của ${step.title}`, `${step.title}の部隊を撃破`) : draw ? t('Hai đội cùng gục', '相打ち') : t(`Đội của ${step.title} mạnh hơn`, `${step.title}の部隊に敗北`);
		if (boss) return won ? t(`Hạ được ${step.title}`, `${step.title}を討伐`) : t(`${step.title} còn ${Math.ceil(left * 100)}% HP`, `${step.title}の残りHP${Math.ceil(left * 100)}%`);
		return won ? t('Đã hạ hết quái', '敵を全滅') : t('Vẫn còn quái đứng', '敵を倒しきれず');
	});

	/** Người đứng đầu từng mặt; ai cũng bằng 0 thì bỏ mặt đó. */
	const best = (key: 'dealt' | 'taken' | 'healed') => report.scores.reduce<Score | null>((top, it) => (it[key] > (top?.[key] ?? 0) ? it : top), null);
	const star = $derived(report.scores[0]);
	const feats = $derived(
		[
			{ key: 'dealt', icon: Swords, label: t('Sát thương', '与ダメージ'), it: best('dealt') },
			{ key: 'taken', icon: Shield, label: t('Đỡ đòn', '被ダメージ'), it: best('taken') },
			{ key: 'healed', icon: HeartPulse, label: t('Hồi HP, khiên', '回復量'), it: best('healed') }
		].flatMap(({ key, icon, label, it }) => (it ? [{ key, icon, label, id: it.id, value: it[key as 'dealt' | 'taken' | 'healed'] }] : []))
	);

	const income = $derived(outcome.income);
	/** Từng khoản Credit; khoản nào không có thì thôi. */
	const purse = $derived(
		[
			[t('Kinh phí', '活動費'), income.base],
			[t('Cafe', 'カフェ'), income.interest],
			[t('Dấu Arona', 'スタンプ'), income.streak],
			[t('Thù lao', '報酬'), income.win]
		].filter((it) => it[1]) as [string, number][]
	);
	const risen = $derived(me.level > report.level);
	const LUCKS = $derived([t('Đại hung', '大凶'), t('Tiểu cát', '小吉'), t('Trung cát', '中吉'), t('Đại cát', '大吉')]);
	/** Quà từ các Trường - Khoa. */
	function giftText({ group, gold, rolls, unit, luck }: Gift): string {
		const got = [unit === undefined ? '' : nick(unit), gold ? t(`${gold} Credit`, `${gold}クレジット`) : '', rolls ? t(`${rolls} vé tuyển lại`, `再募集チケット${rolls}枚`) : ''].filter(Boolean).join(' + ');
		if (group === 'Shanhaijing') return t('Đủ nguyên liệu: trận sau mở Đại Tiệc', '食材がそろった：次の戦闘は大宴会');
		if (group === 'Abydos') return t(`Trả xong một đợt nợ: ${got}`, `返済達成：${got}`);
		if (!got) return t(`${LUCKS[0]}: quẻ sau chắc chắn tốt hơn`, `${LUCKS[0]}：次は必ず中吉以上`);
		return `${LUCKS[luck ?? 1]}: ${got}`;
	}

	/** Tự đi tiếp sau chừng này giây; có quà thì để lâu hơn. Hết ván hoặc máy đặt giảm chuyển động thì chờ bấm. */
	const wait = $derived(outcome.loot.length || outcome.gifts.length ? 13 : 10);
	const rise = (node: HTMLElement) => ({
		duration: prefersReducedMotion() ? 0 : SPRING_POP.duration,
		css: (at: number) => {
			const e = SPRING_POP.easing(at);
			return `opacity:${Math.min(1, at * 4)};transform:translateY(${(1 - e) * 26}px) scale(${0.92 + e * 0.08})`;
		}
	});
</script>

{#snippet side(name: string, { alive, all }: { alive: number; all: number }, face: string | null)}
	<div class="side">
		{#if face}<img src={face} alt="" />{/if}
		<p><b>{name}</b><span><i>{t('Còn đứng', '生存')}&nbsp;</i>{alive}/{all}</span></p>
		<i class="pips" aria-hidden="true">{#each { length: all }, i (i)}<u class:on={i < alive}></u>{/each}</i>
	</div>
{/snippet}

<section class="result {tone}" class:boss in:rise aria-labelledby="ket-qua">
	<header>
		<i class="rays" aria-hidden="true"></i>
		<svg class="halo" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" /><circle cx="60" cy="60" r="40" /><path d="M60 2v16M60 102v16M2 60h16M102 60h16" /></svg>
		<h2 id="ket-qua" role="status">{outcome.won ? t('Thắng!', '勝利！') : outcome.draw ? t('Hòa', '引き分け') : t('Thua', '敗北')}<span class="sr-only">. {verdict}</span></h2>
		<p><b>{verdict}</b><span>{t('Nhiệm vụ', '任務')} {step.name} · {stepName(step.kind)}</span></p>
	</header>

	<div class="scroll">
		<div class="score">
			{@render side(t('Đội Sensei', '先生の部隊'), report.stood[0], null)}
			<span class="time"><Clock size={16} strokeWidth={2.6} />{t(`${Math.round(report.time)} giây`, `${Math.round(report.time)}秒`)}</span>
			{#if boss}
				<div class="side foe">
					<img src={step.face} alt="" />
					<p><b>{step.title}</b><span>HP {Math.ceil(outcome.left * 100)}%</span></p>
					<i class="gauge" aria-hidden="true"><u style:width="{outcome.left * 100}%"></u></i>
				</div>
			{:else}
				<div class="foe">{@render side(step.title, report.stood[1], step.face)}</div>
			{/if}
		</div>

		<div class="body">
			{#if star}
				<figure style:--cost={COST_COLOR[ENTRY.get(star.id)!.cost]}>
					<img src={getStudentCollectionUrl(star.id)} alt="" />
					<figcaption><span><Crown size={15} strokeWidth={2.8} />MVP</span><b>{nick(star.id)}</b></figcaption>
				</figure>
			{/if}
			<div class="feats">
				<h3>{t('Thành tích của đội', '部隊の活躍')}</h3>
				<ul>
					{#each feats as { key, icon: Icon, label, id, value } (key)}
						<li class={key}><img src={getStudentIconUrl(id)} alt="" /><p><span><Icon size={15} strokeWidth={2.6} />{label}</span><b>{nick(id)}</b></p><strong>{num(Math.round(value))}</strong></li>
					{/each}
				</ul>
			</div>
			<div class="gains">
				<h3>{over ? t('Sensei', '先生') : t('Sensei nhận được', '獲得したもの')}</h3>
				{#if !over}
					<p class="credit"><ItemIcon name="credit" size={42} /><b>+{total(income)}</b><span>{t(`Đang có ${me.gold}`, `所持 ${me.gold}`)}</span></p>
					<ul class="purse">{#each purse as [name, value] (name)}<li>{name}<b>+{value}</b></li>{/each}</ul>
				{/if}
				<ul class="facts">
					<li class="ap" class:hurt={outcome.lost}>
						<span>AP</span><b>{Math.max(0, me.hp)}</b>{#if outcome.lost}<em>−{outcome.lost}</em>{/if}
						<i aria-hidden="true"><u style:width="{(Math.max(0, me.hp) / START_HP) * 100}%"></u><s style:width="{(outcome.lost / START_HP) * 100}%"></s></i>
					</li>
					{#if over}
						<li><span>{t('Cấp', 'Lv.')}</span><b>{me.level}</b></li>
						<li><span>{t('Hạng chung cuộc', '最終順位')}</span><b>{me.place}<small>/{PLAYERS}</small></b></li>
					{:else}
						<li class="xp" class:risen>
							<span>{t('Cấp', 'Lv.')}</span><b>{me.level}</b><em>{#if risen}{t('Lên cấp!', 'UP！')}{:else if me.level < MAX_LEVEL}+{XP_ROUND}<i>&nbsp;EXP</i>{:else}{t('cao nhất', '最大')}{/if}</em>
							<i aria-hidden="true"><u style:width="{me.level < MAX_LEVEL ? (me.xp / XP_NEED[me.level]) * 100 : 100}%"></u></i>
						</li>
						{#if momentOf(step.round).stage > 1}
							<li><span>{t('Hạng', '順位')}</span><b>{report.rank}<small>/{report.left}</small></b></li>
							{#if Math.abs(me.streak) > 1}<li class={me.streak > 0 ? 'hot' : 'cold'}><span>{me.streak > 0 ? t('Thắng liền', '連勝') : t('Thua liền', '連敗')}</span><b>{Math.abs(me.streak)}</b>{#if me.streak > 0}<Flame size={17} />{:else}<Snowflake size={17} />{/if}</li>{/if}
						{/if}
					{/if}
				</ul>
			</div>
		</div>

		{#if outcome.loot.length}
			<div class="loot">
				<h3><Package size={17} strokeWidth={2.5} />{t(`Hộp quà ${outcome.loot.length}/${step.boxes}`, `プレゼント ${outcome.loot.length}/${step.boxes}`)}</h3>
				<ul>
					{#each outcome.loot as prize, i (i)}
						<li class:pupil={prize.kind === 'unit'} style:--i={i} style:--cost={prize.kind === 'unit' ? COST_COLOR[ENTRY.get(prize.id)!.cost] : undefined}>
							{#if prize.kind === 'unit'}<img src={getStudentIconUrl(prize.id)} alt="" />{:else}<ItemIcon name={PRIZE_ICON[prize.kind]} size={40} />{/if}
							<b>{prizeText(prize, units)}</b>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if outcome.gifts.length || report.out.length}
			<ul class="notes">
				{#each outcome.gifts as gift, i (i)}<li class="gift"><GiftIcon size={17} />{giftText(gift)}</li>{/each}
				{#each report.out as no (no)}<li><LogOut size={17} />{t(`${nameOf(no)} rời cuộc chơi`, `${nameOf(no)}が脱落`)}</li>{/each}
			</ul>
		{/if}
	</div>

	<button type="button" class="go" onclick={onNext}>
		{#if !over}<i class="count" style:animation-duration="{wait}s" onanimationend={onNext}></i>{/if}
		{#if next && !over}
			{@const Icon = STEP_ICON[next.kind]}
			{#if next.face}<img src={next.face} alt="" />{:else}<i class="mark"><Icon size={24} strokeWidth={2.4} /></i>{/if}
			<span><small>{t('Tiếp theo', '次の任務')} · {next.name}</small><b>{stepGoal(next)}</b></span>
			<strong>{t('Tiếp tục', '次へ')}</strong>
		{:else}
			<strong class="alone">{t('Xem kết quả', '結果を見る')}</strong>
		{/if}
		<ChevronRight size={26} strokeWidth={3} />
	</button>
</section>

<style>
	.result {
		--tone: #ffd45e;
		--deep: #a35a10;
		position: relative;
		isolation: isolate;
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		width: min(780px, 100%);
		max-height: 100%;
		overflow: hidden;
		border-radius: 28px;
		background: linear-gradient(180deg, rgb(56 34 96 / 0.97), rgb(27 14 54 / 0.98));
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tone) 60%, transparent), 0 30px 70px -20px rgb(8 2 20 / 0.95), 0 0 60px -18px var(--tone);
		font-size: 15px;
		line-height: 1.35;
	}
	.lost {
		--tone: #86bdf5;
		--deep: #234a86;
	}
	.even {
		--tone: #d8c3f2;
		--deep: #5c4687;
	}

	/* Dải tiêu đề: tia sáng và vầng hào quang phía sau chữ */
	header {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		flex: none;
		align-items: center;
		gap: 20px;
		min-height: 78px;
		padding: 6px 24px 6px 30px;
		background: linear-gradient(100deg, color-mix(in srgb, var(--tone) 92%, #fff) 0 34%, var(--deep) 82%);
		color: #2b1500;
	}
	.rays {
		position: absolute;
		inset: 0;
		z-index: -1;
		background: repeating-linear-gradient(118deg, rgb(255 255 255 / 0.2) 0 16px, transparent 16px 46px);
		mask: linear-gradient(90deg, #000, transparent 72%);
	}
	.halo {
		position: absolute;
		top: 50%;
		left: 62px;
		z-index: -1;
		width: 150px;
		fill: none;
		stroke: rgb(255 255 255 / 0.55);
		stroke-width: 3;
		translate: 0 -50%;
	}
	h2 {
		flex: none;
		font-size: 46px;
		font-weight: 900;
		letter-spacing: -0.01em;
		line-height: 1;
	}
	.lost h2 {
		color: #0c2144;
	}
	.even h2 {
		color: #2a1748;
	}
	header p {
		display: grid;
		min-width: 0;
		margin-left: auto;
		color: #fff;
		text-align: right;
		text-shadow: 0 1px 4px rgb(20 8 4 / 0.55);
	}
	header p b {
		font-size: 20px;
		font-weight: 800;
		line-height: 1.25;
	}

	.scroll {
		display: grid;
		gap: 12px;
		min-height: 0;
		overflow-y: auto;
		padding: 13px 18px 12px;
		scrollbar-width: thin;
		scrollbar-color: rgb(255 224 242 / 0.32) transparent;
	}
	/* Hai đội còn đứng mấy em */
	.score {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 14px;
	}
	.side {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 3px 10px;
	}
	.side p {
		display: flex;
		grid-column: 2;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		min-width: 0;
	}
	.side b {
		overflow: hidden;
		font-size: 16px;
		font-weight: 800;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.side span i {
		font-style: normal;
	}
	.side span {
		flex: none;
		color: rgb(255 235 246 / 0.86);
	}
	.side img {
		grid-row: span 2;
		width: 42px;
		height: 42px;
		border-radius: 13px;
		background: rgb(255 224 242 / 0.12);
		object-fit: cover;
	}
	.side :is(.pips, .gauge) {
		grid-column: 2;
	}
	.pips {
		display: flex;
		gap: 3px;
	}
	.pips u {
		flex: 1;
		height: 8px;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.17);
	}
	.pips .on {
		background: #7dffb4;
	}
	.foe .pips .on {
		background: #ff7c98;
	}
	.gauge {
		overflow: hidden;
		height: 9px;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.17);
	}
	.gauge u {
		display: block;
		height: 100%;
		background: #ff5a5a;
	}
	.time {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 4px 12px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.13);
		font-weight: 700;
		white-space: nowrap;
	}

	.body {
		display: grid;
		grid-template-columns: 128px minmax(0, 1.12fr) minmax(0, 1fr);
		gap: 12px;
	}
	/* Em nổi bật nhất, trình bày như thẻ tuyển */
	figure {
		position: relative;
		overflow: hidden;
		min-height: 176px;
		border-radius: 18px;
		background: #1b0c36;
		box-shadow: inset 0 0 0 2px var(--cost);
	}
	figure img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 12%;
	}
	figure::after {
		position: absolute;
		inset: 0;
		border: 2px solid var(--cost);
		border-radius: inherit;
		background: linear-gradient(180deg, transparent 48%, rgb(20 8 38 / 0.92) 84%);
		content: '';
	}
	figcaption {
		position: absolute;
		inset: auto 11px 8px;
		z-index: 1;
		display: grid;
		line-height: 1.25;
	}
	figcaption span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: #ffd45e;
		font-size: 14px;
		font-weight: 700;
	}
	figcaption b {
		overflow: hidden;
		font-size: 18px;
		font-weight: 900;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:is(.feats, .gains) {
		padding: 9px 13px 11px;
		border-radius: 18px;
		background: rgb(255 224 242 / 0.08);
	}
	h3 {
		margin-bottom: 6px;
		color: rgb(255 235 246 / 0.86);
		font-size: 15px;
		font-weight: 700;
	}
	.feats {
		display: flex;
		flex-direction: column;
	}
	.feats ul {
		display: grid;
		flex: 1;
		align-content: space-evenly;
		gap: 6px;
	}
	.feats li {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.feats img {
		width: 40px;
		height: 40px;
		border-radius: 12px;
		object-fit: cover;
	}
	.feats p {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25;
	}
	.feats span {
		display: flex;
		align-items: center;
		gap: 5px;
		color: var(--ink);
		font-size: 14px;
		white-space: nowrap;
	}
	.feats b {
		overflow: hidden;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.feats strong {
		font-size: 18px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.dealt {
		--ink: #ffa6c4;
	}
	.taken {
		--ink: #9fd8ff;
	}
	.healed {
		--ink: #92ffc2;
	}
	.credit {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.credit b {
		color: #ffd45e;
		font-size: 27px;
		font-weight: 900;
		line-height: 1;
	}
	.credit span {
		margin-left: auto;
		white-space: nowrap;
		color: rgb(255 235 246 / 0.86);
	}
	.purse {
		display: flex;
		flex-wrap: wrap;
		gap: 0 12px;
		margin: 5px 0 7px;
		color: rgb(255 235 246 / 0.86);
		font-size: 14px;
	}
	.purse b {
		margin-left: 5px;
		color: #ffe08c;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 7px 16px;
	}
	.facts li {
		--ink: #7dffb4;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 7px;
		white-space: nowrap;
	}
	.facts span {
		color: rgb(255 235 246 / 0.86);
	}
	.facts b {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.2;
	}
	.facts small {
		font-size: 15px;
		font-weight: 600;
	}
	.facts em {
		margin-left: auto;
		color: rgb(255 235 246 / 0.86);
		font-size: 14px;
		font-style: normal;
	}
	.facts em i {
		font-style: normal;
	}
	.facts li > i {
		display: flex;
		flex: 1 0 100%;
		overflow: hidden;
		height: 7px;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.16);
	}
	.facts u {
		background: var(--ink);
	}
	.facts s {
		background: #ff5a5a;
	}
	.facts .hurt em {
		color: #ff9a9a;
		font-size: 17px;
		font-weight: 800;
	}
	.facts :is(.hot, .cold) {
		flex-wrap: nowrap;
		gap: 6px;
	}
	.hot :global(svg) {
		color: #ffa45c;
	}
	.cold :global(svg) {
		color: #9fd8ff;
	}
	.facts .xp {
		--ink: #6fc3ff;
	}
	.risen em {
		color: #ffe08c;
		font-weight: 800;
	}

	.loot {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 14px;
		padding: 8px 14px;
		border-radius: 18px;
		background: rgb(255 212 94 / 0.12);
		box-shadow: inset 0 0 0 1px rgb(255 212 94 / 0.36);
	}
	.loot h3 {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		margin: 0;
		color: #ffe6a3;
		font-weight: 800;
	}
	.loot ul {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
	}
	.loot li {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 46px;
		padding: 0 15px 0 9px;
		border-radius: 14px;
		background: rgb(255 212 94 / 0.17);
	}
	.loot .pupil {
		padding-left: 4px;
		background: color-mix(in srgb, var(--cost) 30%, transparent);
		box-shadow: inset 0 0 0 1.5px var(--cost);
	}
	.loot li img {
		border-radius: 11px;
	}
	.loot .pupil img {
		width: 38px;
		height: 38px;
		object-fit: cover;
	}
	.notes {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.notes li {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 4px 13px 4px 10px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.12);
		font-weight: 600;
	}
	.notes .gift {
		background: rgb(125 255 180 / 0.18);
		color: #a9ffd2;
	}

	/* Nút đi tiếp cũng là lời giới thiệu nhiệm vụ sau; nền đầy dần theo thời gian chờ */
	.go {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		flex: none;
		align-items: center;
		gap: 12px;
		min-height: 60px;
		margin: 0 14px 14px;
		padding: 6px 14px 6px 8px;
		border-radius: 19px;
		background: linear-gradient(180deg, #ffb0d4, #f7749f);
		box-shadow: inset 0 1px 1px rgb(255 255 255 / 0.65);
		color: #2a0a1c;
		text-align: left;
		cursor: pointer;
	}
	.go:hover {
		filter: brightness(1.07);
	}
	.go :is(img, .mark) {
		display: grid;
		flex: none;
		place-items: center;
		width: 46px;
		height: 46px;
		border-radius: 14px;
		background: #ffe3f0;
		object-fit: cover;
	}
	.go span {
		display: grid;
		flex: 1;
		min-width: 0;
		padding-left: 4px;
		line-height: 1.25;
	}
	.go small {
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
	}
	.go b {
		overflow: hidden;
		font-size: 18px;
		font-weight: 800;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.go strong {
		flex: none;
		font-size: 19px;
		font-weight: 900;
	}
	.go .alone {
		margin-left: auto;
	}
	.alone + :global(svg) {
		margin-right: auto;
	}
	.count {
		position: absolute;
		inset: 0;
		z-index: -1;
		background: rgb(255 255 255 / 0.34);
		transform-origin: 0 50%;
		animation: count 10s linear both;
	}
	@keyframes count {
		from {
			scale: 0 1;
		}
	}
	/* Đang đọc thì ngừng đếm */
	.result:is(:hover, :active) .count,
	.result:has(.scroll:focus-within) .count {
		animation-play-state: paused;
	}
	.go:focus-visible {
		outline: 3px solid #fff;
		outline-offset: -5px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.halo {
			animation: spin 22s linear infinite;
		}
		:is(.score, .body > *, .loot, .notes) {
			animation: rise 460ms var(--lg-spring-smooth) backwards;
		}
		.score {
			animation-delay: 90ms;
		}
		.body > :nth-child(1) {
			animation-delay: 150ms;
		}
		.body > :nth-child(2) {
			animation-delay: 210ms;
		}
		.body > :nth-child(3) {
			animation-delay: 270ms;
		}
		.loot {
			animation-delay: 340ms;
		}
		.loot li {
			animation: pop 420ms calc(430ms + var(--i) * 110ms) var(--lg-spring-smooth) backwards;
		}
		.notes {
			animation-delay: 400ms;
		}
	}
	@keyframes spin {
		to {
			rotate: 360deg;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 14px;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			scale: 0.6;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.count {
			display: none;
		}
	}

	/* Màn rộng đã có nút Tiếp tục lớn ở góc phải, nên dải này nhạt hơn và chỉ nói nhiệm vụ sau là gì */
	@media (min-width: 1100px) {
		.go {
			background: rgb(255 224 242 / 0.1);
			box-shadow: inset 0 0 0 1.5px rgb(255 169 207 / 0.7);
			color: #fff3f9;
		}
		.go small {
			color: #ffbfdc;
		}
		.mark {
			color: #7a2a55;
		}
		.go strong:not(.alone) {
			display: none;
		}
		.count {
			background: linear-gradient(90deg, rgb(247 116 159 / 0.34), rgb(247 116 159 / 0.6));
		}
	}
	/* Màn thấp: bớt khoảng thở để thấy hết mà không phải cuộn */
	@media (min-width: 768px) and (max-height: 859px) {
		header {
			min-height: 66px;
		}
		h2 {
			font-size: 40px;
		}
		.scroll {
			gap: 9px;
			padding-block: 10px 9px;
		}
		.loot {
			padding-block: 4px;
		}
		.loot li {
			height: 42px;
		}
		.go {
			min-height: 54px;
			margin-bottom: 11px;
			padding-block: 4px;
		}
		.go :is(img, .mark) {
			width: 42px;
			height: 42px;
		}
	}
	/* Hơi chật: bớt chữ phụ */
	@container (max-width: 690px) {
		.body {
			grid-template-columns: 104px minmax(0, 1.06fr) minmax(0, 1fr);
			gap: 10px;
		}
		.feats span :global(svg),
		.facts em i,
		.side span i {
			display: none;
		}
		.facts {
			column-gap: 12px;
		}
	}
	/* Bảng hẹp: ảnh em nổi bật nằm ngang trên hai khung số liệu */
	@container (max-width: 600px) {
		.body {
			grid-template-columns: 104px minmax(0, 1fr);
		}
		.gains {
			grid-column: 1 / -1;
		}
		figure {
			min-height: 150px;
		}
	}
	@container (max-width: 460px) {
		header {
			gap: 12px;
			min-height: 74px;
			padding: 8px 16px 8px 18px;
		}
		.halo {
			left: 26px;
			width: 120px;
		}
		h2 {
			font-size: 34px;
		}
		header p b {
			font-size: 17px;
		}
		header p span {
			font-size: 14px;
		}
		.scroll {
			gap: 10px;
			padding: 11px 12px;
		}
		.score {
			gap: 9px;
		}
		.score .side {
			grid-template-columns: minmax(0, 1fr);
		}
		.score .side img {
			display: none;
		}
		.score .side :is(p, .pips, .gauge) {
			grid-column: 1;
		}
		.score .side p {
			display: grid;
			gap: 0;
		}
		.score .side b {
			white-space: normal;
		}
		.feats img {
			width: 36px;
			height: 36px;
		}
		.facts em i,
		.side span i {
			display: inline;
		}
		.time {
			padding-inline: 9px;
		}
		.body {
			gap: 9px;
		}
		.feats strong {
			font-size: 16px;
		}
		/* Quà lên trước số liệu, kẻo máy nhỏ phải cuộn mới thấy */
		.body {
			order: 1;
		}
		.notes {
			order: 2;
		}
		.loot {
			grid-template-columns: minmax(0, 1fr);
			gap: 7px;
		}
		.loot ul {
			justify-content: flex-start;
		}
		.go {
			margin: 0 10px 10px;
			box-shadow: inset 0 1px 1px rgb(255 255 255 / 0.65), 0 -10px 14px -2px rgb(27 14 54);
		}
	}
	@container (max-width: 360px) {
		.go strong:not(.alone) {
			display: none;
		}
	}
</style>
