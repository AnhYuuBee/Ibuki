<!-- Mô tả một nhiệm vụ: gặp ai, đội hình của họ ra sao, được gì và thua thì mất gì. Mở ra từ thanh vòng đấu. -->
<script lang="ts">
	import { Skull } from 'lucide-svelte';
	import { getNpcIconUrl, getStudentIconUrl } from '#lib/core/assets';

	import { BONUS, CARDS, RECRUITS } from '#lib/core/chess/campaign';
	import { BOSS_DAMAGE, isDuel, isRest, MOB_DAMAGE, STAGE_DAMAGE } from '#lib/core/chess/economy';
	import { fielded, groupsOf } from '#lib/core/chess/game';
	import { NPC } from '#lib/core/chess/npc';
	import { COST_COLOR, ENTRY } from '#lib/core/chess/rules';
	import { t, tx } from '#lib/i18n';
	import ItemIcon from './ItemIcon.svelte';
	import TraitIcon from './TraitIcon.svelte';
	import { stageOf, STEP_ICON, stepName, type StepView } from './step-info';
	import { groupName, type Units } from './unit-info';

	interface Props {
		step: StepView;
		units: Units;
		/** Mở bảng tuyệt kỹ của boss. */
		onScout: () => void;
	}
	let { step, units, onScout }: Props = $props();

	const Icon = $derived(STEP_ICON[step.kind]);
	const stage = $derived(stageOf(step.round));
	const duel = $derived(isDuel(step.round));
	const past = $derived(step.result !== undefined);
	const status = $derived(
		step.result === 'win' ? t('Thắng', '勝利')
		: step.result === 'loss' ? t('Thua', '敗北')
		: step.result === 'draw' ? t('Hòa', '引き分け')
		: step.result === 'rest' ? t('Đã xong', '完了')
		: step.state === 'now' ? t('Đang chơi', '進行中')
		: step.state === 'next' ? t('Tiếp theo', '次の任務')
		: t(`Còn ${step.away} nhiệm vụ`, `あと${step.away}任務`)
	);
	/** Đội của đối thủ, em đắt và nhiều sao đứng trước. */
	const team = $derived(step.rival ? [...fielded(step.rival)].sort((a, b) => ENTRY.get(b.id)!.cost * b.star - ENTRY.get(a.id)!.cost * a.star) : []);
	const traits = $derived(step.rival ? groupsOf(step.rival).filter((it) => it.tier) : []);
	const perk = $derived(
		step.kind === 'card' ? t(`Chọn 1 trong ${Math.min(3, CARDS[stage].length)} món quà. Nhiệm vụ này không có trận đấu.`, 'プレゼントを3つの中から1つ選択。戦闘はありません。')
		: step.kind === 'recruit' ? t(`Chọn 1 trong ${RECRUITS[stage].length} học sinh hợp với đội. Nhiệm vụ này không có trận đấu.`, `編成に合う生徒${RECRUITS[stage].length}人から1人を選択。戦闘はありません。`)
		: step.kind === 'bonus' ? t(`Trước trận được chọn 1 trong ${BONUS[stage].length} món quà.`, `戦闘前にプレゼントを${BONUS[stage].length}つの中から1つ選択。`)
		: ''
	);
	const risk = $derived(
		past || isRest(step.round) ? ''
		: stage === 1 ? t('Trận diễn tập, thua cũng không mất AP.', '演習のため、負けてもAPは減りません。')
		: step.kind === 'boss' ? t(`Thua mất tối đa ${BOSS_DAMAGE[stage]} AP; boss mất càng nhiều HP thì càng đỡ.`, `敗北時は最大${BOSS_DAMAGE[stage]}AP減少。ボスのHPを削るほど軽減。`)
		: t(`Thua mất ${(duel ? STAGE_DAMAGE : MOB_DAMAGE)[stage]} AP, thêm 1 cho mỗi địch còn đứng.`, `敗北時は${(duel ? STAGE_DAMAGE : MOB_DAMAGE)[stage]}AP減少、残った敵1体ごとに+1。`)
	);
</script>

<section class="brief" aria-label={t(`Nhiệm vụ ${step.name}`, `任務${step.name}`)}>
	<header>
		<span class="badge {step.kind}"><Icon size={20} strokeWidth={2.5} /></span>
		<div><h3>{t('Nhiệm vụ', '任務')} {step.name}</h3><p>{stepName(step.kind)}</p></div>
		<em class={step.result ?? step.state}>{status}</em>
	</header>

	{#if step.rival}
		{@const { rival } = step}
		<div class="who">
			<img src={step.face} alt="" />
			<div>
				<b>{step.title}</b>
				<span>{#if rival.place !== null}{t('Đã rời cuộc chơi', '脱落済み')}{:else}{t('Cấp', 'Lv.')} {rival.level}<i><ItemIcon name="ap" size={23} />{rival.hp}</i>{/if}</span>
			</div>
		</div>
		{#if !past && team.length}
			{#if traits.length}<ul class="traits">{#each traits as it (it.group.key)}<li><TraitIcon rule={it.group} />{groupName(it.group, units)} {it.count}</li>{/each}</ul>{/if}
			<p class="label">{step.state === 'now' ? t('Đội hình', '編成') : t('Đội hình lúc này, tới lúc gặp có thể đã khác', '現在の編成（対戦時には変わることがあります）')}</p>
			<ul class="team">
				{#each team as it (it.uid)}<li style:--cost={COST_COLOR[ENTRY.get(it.id)!.cost]} title={units.get(it.id)?.student.name}><img src={getStudentIconUrl(it.id)} alt={units.get(it.id)?.student.baseName ?? ''} /><span>{'★'.repeat(it.star)}</span></li>{/each}
			</ul>
		{/if}
	{:else if step.foes.length}
		<div class="who">
			{#if step.kind === 'boss'}<img src={step.face} alt="" />{/if}
			<div><b>{step.title}</b>{#if step.kind === 'boss'}<span>{tx(NPC.get(step.foes[0].id)!.raid!.title)}</span>{/if}</div>
		</div>
		{#if step.kind === 'boss'}
			<button type="button" class="scout" onclick={onScout}><Skull size={18} /> {t('Xem chỉ số và tuyệt kỹ', 'ステータスとスキルを見る')}</button>
		{:else}
			<ul class="team">{#each step.foes as { id, many } (id)}<li class="mob" title={tx(NPC.get(id)!.name)}><img src={getNpcIconUrl(id)} alt={tx(NPC.get(id)!.name)} /><span>×{many}</span></li>{/each}</ul>
		{/if}
	{:else if duel}
		<p>{t('Đối thủ sẽ lộ diện sau trận đấu người gần nhất trước đó.', '対戦相手は、直前のライバル戦のあとに決まります。')}</p>
	{/if}

	{#if perk}<p>{perk}</p>{/if}
	{#if step.boxes && !past}<p class="boxes">{step.kind === 'boss' ? t(`Boss giữ ${step.boxes} hộp quà, mất HP tới đâu thì nhả ra tới đó.`, `ボスがプレゼントを${step.boxes}箱所持。HPが減るごとに落とします。`) : t(`Quái giữ ${step.boxes} hộp quà, hạ con nào nhận hộp con đó.`, `敵がプレゼントを${step.boxes}箱所持。倒すと獲得。`)}</p>{/if}
	{#if risk}<p class="risk">{risk}</p>{/if}
</section>

<style>
	.brief {
		display: grid;
		gap: 10px;
		padding: 13px 15px 14px;
		font-size: 15px;
		line-height: 1.4;
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	header div {
		flex: 1;
		min-width: 0;
	}
	h3 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.2;
	}
	header p {
		color: rgb(255 235 246 / 0.84);
		font-size: 14px;
	}
	.badge {
		--tone: #ff9ec6;
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 12px;
		background: var(--tone);
		color: #22102f;
	}
	.badge.card {
		--tone: #b794ff;
	}
	.bonus {
		--tone: #ffcf5a;
	}
	.recruit {
		--tone: #6fd0ff;
	}
	:is(.mob, .elite, .titan) {
		--tone: #ffb07c;
	}
	.boss {
		--tone: #ff7c98;
	}
	em {
		align-self: start;
		padding: 2px 11px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.16);
		font-size: 14px;
		font-style: normal;
		font-weight: 700;
		white-space: nowrap;
	}
	.win {
		background: #ffd45e;
		color: #3a2300;
	}
	.loss {
		background: #7fb0ea;
		color: #0d2140;
	}
	:is(.now, .next) {
		background: #ffa9cf;
		color: #2a0a1c;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 11px;
	}
	.who > img {
		width: 52px;
		height: 52px;
		border-radius: 15px;
		background: rgb(255 224 242 / 0.12);
		object-fit: cover;
	}
	.who b {
		display: block;
		font-size: 18px;
		font-weight: 800;
		line-height: 1.25;
	}
	.who span {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: rgb(255 235 246 / 0.86);
	}
	.who i {
		display: inline-flex;
		align-items: center;
		color: #b6ffc4;
		font-style: normal;
		font-weight: 700;
	}
	.traits {
		--hex: 22px;
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.traits li {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 2px 10px 2px 4px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.12);
		font-size: 14px;
		font-weight: 700;
	}
	.label {
		margin-bottom: -5px;
		color: rgb(255 235 246 / 0.78);
		font-size: 14px;
	}
	.team {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.team li {
		position: relative;
		width: 44px;
	}
	.team img {
		width: 44px;
		height: 44px;
		border: 2px solid var(--cost, #ffb07c);
		border-radius: 12px;
		background: rgb(255 224 242 / 0.12);
		object-fit: cover;
	}
	.team span {
		position: absolute;
		inset: auto 0 -3px;
		color: #ffe27a;
		font-size: 11px;
		letter-spacing: -0.06em;
		line-height: 1;
		text-align: center;
		text-shadow: 0 0 2px #1b0830, 0 0 2px #1b0830, 0 1px 3px #1b0830;
	}
	.team .mob {
		width: 52px;
	}
	.mob img {
		width: 52px;
		height: 52px;
	}
	.mob span {
		inset: auto -4px -4px auto;
		padding: 2px 6px;
		border-radius: 99px;
		background: #2a1238;
		color: #ffd9bd;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0;
		text-shadow: none;
	}
	.scout {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 40px;
		border-radius: 13px;
		background: rgb(255 124 152 / 0.26);
		box-shadow: inset 0 0 0 1px rgb(255 124 152 / 0.7);
		font-weight: 700;
		cursor: pointer;
	}
	.scout:hover {
		background: rgb(255 124 152 / 0.42);
	}
	.scout:focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}
	.boxes {
		color: #ffe6a3;
	}
	.risk {
		padding-top: 9px;
		border-top: 1px solid rgb(255 224 242 / 0.18);
		color: rgb(255 235 246 / 0.86);
		font-size: 14px;
	}
</style>
