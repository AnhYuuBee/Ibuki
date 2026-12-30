<!-- Sổ chi tiêu của Yuuka: EXP từng cấp Sensei, tỉ lệ tuyển sinh, doanh thu Cafe, dấu Arona và AP mất theo khu vực. Có ván thì tô sáng chỗ người chơi đang đứng. -->
<script lang="ts">
	import { X } from 'lucide-svelte';
	import { modalLayer } from '#lib/actions/modal-layer';
	import {
		baseIncome, BOSS_DAMAGE, FULL_INCOME, incomeOf, INTEREST_MAX, INTEREST_STEP, interest, isDuel, MAX_LEVEL, MOB_DAMAGE, momentOf, nextStreak, ODDS, POOL, REROLL_COST, roundName,
		STAGE_DAMAGE, STAGES, START_LEVEL, STREAKS, total, WARM_UP, WIN_GOLD, XP_COST, XP_GAIN, XP_NEED, XP_ROUND
	} from '#lib/core/chess/economy';
	import { COST_COLOR, WING_LEVELS, wingsAt, type Cost } from '#lib/core/chess/rules';
	import { getStudentIconUrl } from '#lib/core/assets';
	import { t } from '#lib/i18n';
	import ItemIcon from './ItemIcon.svelte';

	interface Props {
		/** Bỏ trống khi xem ngoài ván. */
		now?: { readonly level: number; readonly xp: number; readonly gold: number; readonly streak: number; readonly round: number };
		onClose: () => void;
	}
	let { now, onClose }: Props = $props();

	const YUUKA = 13010;
	const COSTS: readonly Cost[] = [1, 2, 3, 4, 5];
	const LEVELS = Array.from({ length: MAX_LEVEL - START_LEVEL + 1 }, (_, i) => START_LEVEL + i);
	const AREAS = Array.from({ length: STAGES }, (_, i) => i + 1);
	const SAVINGS = Array.from({ length: INTEREST_MAX }, (_, i) => i + 1);

	const stage = $derived(now ? momentOf(now.round).stage : 0);
	/** Chỉ trận với đối thủ mới có thù lao và dấu Arona; đánh quái, đánh boss và vòng nghỉ thì thắng thua nhận như nhau. */
	const duel = $derived(!!now && isDuel(now.round));
	/** Credit sẽ nhận sau trận sắp tới, theo số đang giữ. */
	const forecast = $derived(now ? (duel ? [true, false] : [false]).map((won) => ({ won, income: incomeOf(now.round, now.gold, nextStreak(now.round, now.streak, won), won) })) : []);
	/** Số báo cáo phải viết để lên cấp kế tiếp ngay trong nhiệm vụ này. */
	const buys = $derived(now && now.level < MAX_LEVEL ? Math.ceil((XP_NEED[now.level] - now.xp) / XP_GAIN) : 0);
	const streakOn = (i: number) => {
		const wins = Math.abs(now?.streak ?? 0);
		return wins >= STREAKS[i][0] && wins < (STREAKS[i + 1]?.[0] ?? Infinity);
	};
	/** Yuuka xem số Credit đang giữ rồi nhắc một câu. */
	const advice = $derived.by(() => {
		if (!now) return t('Tiêu gì cũng phải ghi vào đây đấy, Sensei.', '使った分は全部ここに書いてくださいね、先生。');
		const left = INTEREST_STEP - (now.gold % INTEREST_STEP);
		if (now.gold >= INTEREST_STEP * INTEREST_MAX) return t('Cafe đã thu tối đa rồi. Sensei giữ thêm cũng không lời hơn đâu.', 'カフェの収益はもう上限です。これ以上貯めても増えませんよ、先生。');
		if (now.gold < INTEREST_STEP) return t(`Sensei lại tiêu gần hết rồi sao? Thêm ${left} Credit nữa thì Cafe mới có doanh thu.`, `先生、また使いすぎです！あと${left}クレジットないと、カフェの収益が入りませんよ。`);
		return t(`Giữ thêm ${left} Credit nữa là Cafe thu thêm 1 đấy, Sensei.`, `あと${left}クレジット残せば、カフェの収益が1増えますよ、先生。`);
	});
</script>

<div class="book lg-pane" role="dialog" aria-modal="true" aria-labelledby="cap-do" tabindex="-1" use:modalLayer={{ onClose }}>
	<header>
		<img src={getStudentIconUrl(YUUKA)} alt="" width="58" height="58" />
		<div>
			<h2 id="cap-do">{t('Sổ chi tiêu của Yuuka', 'ユウカの家計簿')}</h2>
			<p>{advice}</p>
		</div>
		<button type="button" class="close" onclick={onClose} aria-label={t('Đóng', '閉じる')}><X size={20} /></button>
	</header>
	<div class="body">
		{#if now}
			<section class="next">
				<h3>{t(`Sau nhiệm vụ ${roundName(now.round)}, Sensei nhận`, `任務${roundName(now.round)}の後に受け取るクレジット`)}</h3>
				<dl>
					{#each forecast as { won, income } (won)}
						<div>
							<dt>{!duel ? t('Thắng hay thua đều được', '勝敗に関係なく') : won ? t('Nếu thắng', '勝った場合') : t('Nếu thua', '負けた場合')}</dt>
							<dd>
								<strong>+{total(income)} <ItemIcon name="credit" size={38} /></strong>
								{t(`kinh phí ${income.base}, Cafe ${income.interest}`, `活動費${income.base}・カフェ${income.interest}`)}{duel ? t(`, dấu Arona ${income.streak}`, `・スタンプ${income.streak}`) : ''}{income.win ? t(`, thù lao ${income.win}`, `・任務報酬${income.win}`) : ''}
							</dd>
						</div>
					{/each}
				</dl>
				<p>
					{#if buys}{t(`Còn ${XP_NEED[now.level] - now.xp} EXP nữa là Sensei lên cấp ${now.level + 1}: viết ${buys} báo cáo, hết ${buys * XP_COST} Credit.`, `先生レベル${now.level + 1}まであと${XP_NEED[now.level] - now.xp}EXP。レポート${buys}枚、${buys * XP_COST}クレジットで届きます。`)}
					{:else}{t('Sensei đã đạt cấp cao nhất.', '先生レベルは最大です。')}{/if}
				</p>
			</section>
		{/if}

		<section class="levels">
			<h3>{t('Cấp Sensei', '先生レベル')}</h3>
			<p>{t(`Xong mỗi nhiệm vụ, Sensei nhận ${XP_ROUND} EXP. Viết một báo cáo tốn ${XP_COST} Credit, được thêm ${XP_GAIN} EXP. Cấp càng cao càng dễ gặp học sinh có giá tuyển cao.`, `任務を終えるごとに${XP_ROUND}EXP。${XP_COST}クレジットでレポートを1枚書くと、さらに${XP_GAIN}EXP。レベルが高いほど、募集費用の高い生徒が来やすくなります。`)}</p>
			<table>
				<thead>
					<tr>
						<th scope="col">{t('Cấp', 'Lv.')}</th>
						<th scope="col">EXP</th>
						<th scope="col">{t('Đội', '編成枠')}<span class="wide">{t('\u00a0hình', '')}</span></th>
						{#each COSTS as cost (cost)}<th scope="col" style:color={COST_COLOR[cost]}>{cost}<span class="wide">&nbsp;<ItemIcon name="credit" size={26} /></span></th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each LEVELS as level (level)}
						<tr class:now={now?.level === level}>
							<th scope="row">{level}</th>
							<td>{XP_NEED[level - 1] ?? '–'}</td>
							<td>{level}{#if wingsAt(level)}<em>+{wingsAt(level)}</em>{/if}</td>
							{#each ODDS[level] as chance, i (i)}<td class:none={!chance} style:color={chance ? COST_COLOR[COSTS[i]] : undefined}>{chance ? `${chance}%` : '–'}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
			<p class="note">{t(`EXP là số cần để lên tới cấp đó. Số xanh là chỗ Special, mở ở cấp ${WING_LEVELS[0]} và ${WING_LEVELS[1]}.`, `EXPはそのレベルに上がるために必要な量。青い数字はSpecial枠で、レベル${WING_LEVELS[0]}と${WING_LEVELS[1]}で開きます。`)}</p>
		</section>

		<div class="side">
			<section>
				<h3><ItemIcon name="cafe" size={34} /> {t('Doanh thu Cafe', 'カフェ収益')}</h3>
				<p>{t(`Xong mỗi nhiệm vụ, cứ ${INTEREST_STEP} Credit đang giữ thì Cafe sinh thêm 1, tối đa ${INTEREST_MAX}. Giữ quá ${INTEREST_STEP * INTEREST_MAX} Credit cũng không được thêm.`, `任務終了時、所持${INTEREST_STEP}クレジットごとに1クレジット、最大${INTEREST_MAX}。${INTEREST_STEP * INTEREST_MAX}クレジットを超えて貯めても増えません。`)}</p>
				<ol class="steps">
					{#each SAVINGS as gain (gain)}<li class:on={now && interest(now.gold) >= gain}><b>+{gain}</b>{gain * INTEREST_STEP}</li>{/each}
				</ol>
			</section>
			<section>
				<h3><ItemIcon name="stamp" size={34} /> {t('Dấu của Arona', 'アロナのスタンプ')}</h3>
				<p>{t('Thắng liền hay thua liền các đối thủ, Arona đều đóng dấu động viên Sensei. Mỗi dấu là 1 Credit. Đánh quái và boss không làm đứt chuỗi.', 'ライバル戦の連勝でも連敗でも、アロナがスタンプで励ましてくれます。1個につき1クレジット。敵やボスとの戦いでは途切れません。')}</p>
				<ol class="steps">
					{#each STREAKS as [wins, gold], i (wins)}
						<li class:on={streakOn(i)}><b>+{gold}</b>{i === STREAKS.length - 1 ? t(`từ ${wins} trận`, `${wins}戦〜`) : STREAKS[i + 1][0] - wins > 1 ? t(`${wins}–${STREAKS[i + 1][0] - 1} trận`, `${wins}〜${STREAKS[i + 1][0] - 1}戦`) : t(`${wins} trận`, `${wins}戦`)}</li>
					{/each}
				</ol>
			</section>
			<section>
				<h3>{t('Kinh phí và thù lao', '活動費と任務報酬')}</h3>
				<p>{t(`S.C.H.A.L.E cấp ${baseIncome(2)}, ${baseIncome(3)}, ${baseIncome(4)} Credit sau ba nhiệm vụ đầu, từ nhiệm vụ ${roundName(WARM_UP + 1)} luôn là ${FULL_INCOME}. Thắng một đối thủ thì thêm ${WIN_GOLD} thù lao. Tuyển lại tốn ${REROLL_COST} Credit.`, `シャーレの活動費は最初の3任務が${baseIncome(2)}・${baseIncome(3)}・${baseIncome(4)}クレジット、${roundName(WARM_UP + 1)}からは毎回${FULL_INCOME}。ライバルに勝てば任務報酬+${WIN_GOLD}。再募集は${REROLL_COST}クレジット。`)}</p>
			</section>
		</div>

		<section>
			<h3><ItemIcon name="ap" size={34} /> {t('Thua mất bao nhiêu AP', '敗北で減るAP')}</h3>
			<p>{t('AP là thể lực của Sensei, cạn thì bị loại. Thua đối thủ hoặc quái thì mất số dưới đây, cộng thêm 1 cho mỗi địch còn đứng. Với boss, số này là khi nó còn nguyên HP; đánh được bao nhiêu phần thì bớt đi bấy nhiêu.', 'APは先生の体力で、0になると脱落です。ライバルや敵に負けると下の値に、残った敵1体につき1を加えて減ります。ボスの値はHPが満タンのままの場合で、削った分だけ少なくなります。')}</p>
			<table class="loss">
				<thead>
					<tr>
						<th scope="col">{t('Khu vực', 'エリア')}</th>
						<th scope="col">{t('Đối thủ', 'ライバル')}</th>
						<th scope="col">{t('Quái', '敵')}</th>
						<th scope="col">Boss</th>
					</tr>
				</thead>
				<tbody>
					{#each AREAS as it (it)}
						<tr class:now={stage === it}>
							<th scope="row">{it}</th>
							<td class:none={!STAGE_DAMAGE[it]}>{STAGE_DAMAGE[it] || '–'}</td>
							<td class:none={!MOB_DAMAGE[it]}>{MOB_DAMAGE[it] || '–'}</td>
							<td class:none={!BOSS_DAMAGE[it]}>{BOSS_DAMAGE[it] ?? '–'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
		<section>
			<h3><ItemIcon name="ticket" size={34} /> {t('Danh sách tuyển sinh chung', '共通の募集リスト')}</h3>
			<p>{t('Tám người chơi tuyển từ cùng một danh sách. Em nào nhiều người tuyển thì khó gặp hơn. Số suất của mỗi em theo giá tuyển:', '8人全員が同じリストから募集します。人気の生徒ほど出にくくなります。募集費用ごとの1人あたりの枠数：')}</p>
			<ol class="steps">
				{#each COSTS as cost (cost)}<li style:--cost={COST_COLOR[cost]} class="priced"><b>{POOL[cost]}</b><span>{cost} <ItemIcon name="credit" size={26} /></span></li>{/each}
			</ol>
		</section>
	</div>
</div>

<style>
	.book {
		display: flex;
		flex-direction: column;
		width: min(100%, 1020px);
		max-height: 100%;
		border-radius: 30px;
		outline: none;
		text-align: left;
	}
	header {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 16px 20px 12px 24px;
	}
	header img {
		flex: none;
		width: 58px;
		height: 58px;
		border-radius: 50%;
		background: #cfd8ff;
		object-fit: cover;
	}
	header p {
		color: #cfd8ff;
		font-size: 15px;
		line-height: 1.4;
	}
	h2 {
		font-size: 28px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.2;
	}
	.close {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		flex: none;
		align-self: start;
		margin-left: auto;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.12);
		cursor: pointer;
	}
	.close:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: 10px;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 20px 20px;
		scrollbar-color: rgb(255 169 207 / 0.5) transparent;
		scrollbar-width: thin;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 8px;
		padding: 14px 18px 16px;
		border-radius: 20px;
		background: rgb(20 8 38 / 0.5);
		font-size: 15px;
		line-height: 1.5;
	}
	.side {
		display: grid;
		align-content: stretch;
		gap: 10px;
	}
	h3 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.3;
	}
	section p {
		color: rgb(255 235 246 / 0.86);
	}

	.next {
		grid-column: 1 / -1;
		background: rgb(255 212 94 / 0.12);
		box-shadow: inset 0 0 0 1px rgb(255 212 94 / 0.35);
	}
	.next dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
		gap: 4px 20px;
	}
	dt {
		font-weight: 800;
	}
	dd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 12px;
	}
	dd strong {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #ffd45e;
		font-size: 26px;
		font-weight: 900;
		line-height: 1.25;
	}

	.loss {
		align-self: start;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	thead th {
		padding: 2px 4px 6px;
		text-align: center;
		font-size: 14px;
		font-weight: 800;
		white-space: nowrap;
	}
	:is(tbody th, td) {
		padding: 5px 4px;
		text-align: center;
	}
	tbody th {
		font-size: 17px;
		font-weight: 900;
	}
	td {
		font-weight: 700;
	}
	td em {
		margin-left: 3px;
		color: #8fd0ff;
		font-style: normal;
	}
	.none {
		color: rgb(255 235 246 / 0.35);
	}
	tbody tr {
		border-top: 1px solid rgb(255 224 242 / 0.12);
	}
	tr.now {
		background: rgb(255 212 94 / 0.16);
	}
	tr.now th {
		color: #ffd45e;
	}
	section .note {
		color: rgb(255 235 246 / 0.75);
		font-size: 14px;
	}

	.steps {
		display: flex;
		gap: 6px;
	}
	.steps li {
		display: grid;
		flex: 1;
		justify-items: center;
		padding: 6px 2px 7px;
		border-radius: 13px;
		background: rgb(255 224 242 / 0.09);
		color: rgb(255 235 246 / 0.82);
		font-size: 14px;
		line-height: 1.3;
		white-space: nowrap;
	}
	.steps b {
		color: #fff;
		font-size: 18px;
		font-weight: 900;
	}
	.steps .on {
		background: #ffd45e;
		color: #3a2300;
	}
	.steps .on b {
		color: #22102f;
	}
	.priced b {
		color: var(--cost);
	}

	@media (min-width: 900px) and (max-width: 1059px) {
		.wide {
			display: none;
		}
	}
	@media (max-width: 899px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 767px) {
		header {
			gap: 10px;
			padding: 14px 12px 8px 14px;
		}
		header img {
			width: 48px;
			height: 48px;
		}
		h2 {
			font-size: 20px;
		}
		.body {
			padding: 0 10px 12px;
		}
		section {
			padding: 12px 12px 14px;
		}
		.wide {
			display: none;
		}
		table {
			font-size: 14px;
		}
		:is(tbody th, td, thead th) {
			padding-inline: 1px;
		}
		.steps {
			gap: 4px;
		}
	}
</style>
