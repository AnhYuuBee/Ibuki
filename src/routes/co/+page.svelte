<!--
  Cờ Kivotos: cờ nhân phẩm tự đánh với học sinh Blue Archive. Một người chơi và bảy hội trưởng do máy điều khiển.
  Luật nằm trong $lib/core/chess; trang này lo thao tác, còn ChessStage vẽ bàn 3D và diễn trận.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount } from 'svelte';
	import { fade, fly, scale } from 'svelte/transition';
	import { ArrowUp, CircleQuestionMark, Coins, FastForward, Flag, Heart, LockKeyhole, LockKeyholeOpen, Play, RefreshCw, SkipForward, Swords, Trash2, Trophy } from 'lucide-svelte';
	import { ChessStage, type StagePiece } from '#lib/client/chess-stage';
	import ShopCard from '#lib/components/chess/ShopCard.svelte';
	import TraitList from '#lib/components/chess/TraitList.svelte';
	import UnitCard from '#lib/components/chess/UnitCard.svelte';
	import type { UnitInfo } from '#lib/components/chess/unit-info';
	import { getStudentIconUrl } from '#lib/core/assets';
	import type { Fighter } from '#lib/core/chess/battle';
	import {
		battleOf, buy, buyXp, canBuy, completes, fillBoard, interest, move, myPairing, newGame, onBoard, ON_BENCH, reroll, sell, settle,
		type Game, type Outcome
	} from '#lib/core/chess/game';
	import { BENCH, COST_COLOR, countTraits, ENTRY, MAX_LEVEL, ODDS, REROLL_COST, sellPrice, START_HP, XP_COST, XP_NEED, type Cost, type Facts, type Star } from '#lib/core/chess/rules';
	import { num, t } from '#lib/i18n';
	import { prefersReducedMotion, SPRING_POP, SPRING_SMOOTH } from '#lib/motion';

	let { data }: PageProps = $props();

	const SAVE = 'co-kivotos';
	const units = $derived(new Map<number, UnitInfo>(data.units.map((it) => [it.student.id, it])));
	const facts: Facts = $derived(new Map(data.units.map(({ student: s }) => [s.id, { school: s.school, bulletType: s.bulletType, armorType: s.armorType }])));

	/* ---------- Ván cờ ---------- */
	let game = $state<Game | null>(null);
	let phase = $state<'intro' | 'plan' | 'fight' | 'result' | 'over'>('intro');
	let saved = $state<Game | null>(null);
	let outcome = $state.raw<Outcome | null>(null);
	let speed = $state(1);
	let help = $state(false);
	let quitting = $state(false);
	let toast = $state('');
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	const me = $derived(game?.players[0] ?? null);
	const field = $derived(me ? onBoard(me) : []);
	const pairing = $derived(game && phase !== 'over' ? myPairing(game) : null);
	const foe = $derived(game && pairing ? game.players[pairing.away] : null);
	const traits = $derived(countTraits(field.map((it) => it.id), facts));
	const ranking = $derived(game ? [...game.players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.hp - a.hp || a.no - b.no) : []);
	const nameOf = (no: number) => (no === 0 ? t('Bạn', 'あなた') : data.rivals[no - 1].baseName);
	const busy = $derived(phase === 'fight' || phase === 'result');

	function say(text: string): void {
		clearTimeout(toastTimer);
		toast = text;
		toastTimer = setTimeout(() => (toast = ''), 2600);
	}
	function save(): void {
		if (!game || game.over) localStorage.removeItem(SAVE);
		else localStorage.setItem(SAVE, JSON.stringify($state.snapshot(game)));
	}
	/** Ván lưu từ bản cũ có thể chứa quân không còn trong danh sách; khi đó bỏ đi. */
	function readSave(): Game | null {
		try {
			const it = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Game | null;
			if (it?.version !== 1 || it.over || it.players.length !== 8) return null;
			return it.players.every((p) => p.pieces.every(({ id }) => ENTRY.has(id)) && p.shop.every((id) => id === null || ENTRY.has(id))) ? it : null;
		} catch {
			return null;
		}
	}
	function begin(from: Game | null): void {
		game = from ?? newGame((Math.random() * 2 ** 31) | 0, facts);
		outcome = null;
		selected = null;
		saved = null;
		quitting = false;
		stage?.peace();
		phase = 'plan';
		save();
	}
	function quit(): void {
		game = null;
		quitting = false;
		selected = null;
		localStorage.removeItem(SAVE);
		stage?.peace();
		stage?.setPieces([]);
		phase = 'intro';
	}

	/** Mọi thao tác lúc chuẩn bị đều đi qua đây để ván luôn được lưu. */
	function act(change: (g: Game) => void): void {
		if (!game || game.over) return;
		change(game);
		save();
	}
	function buyAt(slot: number): void {
		act((g) => {
			const player = g.players[0];
			const id = player.shop[slot];
			if (id === null) return;
			const risen = buy(g, player, slot);
			if (!risen) say(player.gold < ENTRY.get(id)!.cost ? t('Không đủ vàng.', 'コインが足りません。') : t('Hàng chờ đã đầy.', '控えがいっぱいです。'));
			else if (risen.length) {
				const up = player.pieces.find((it) => it.uid === risen.at(-1));
				if (up) say(t(`${units.get(up.id)?.student.baseName} lên ${up.star} sao!`, `${units.get(up.id)?.student.baseName}が星${up.star}になりました！`));
			}
		});
	}
	const rerollShop = () => act((g) => void (reroll(g, g.players[0]) || say(t('Không đủ vàng.', 'コインが足りません。'))));
	const learn = () => act((g) => void (buyXp(g.players[0]) || say(g.players[0].level >= MAX_LEVEL ? t('Đã đạt cấp cao nhất.', '最大レベルです。') : t('Không đủ vàng.', 'コインが足りません。'))));
	function sellPiece(uid: number): void {
		act((g) => {
			const piece = g.players[0].pieces.find((it) => it.uid === uid);
			// Đang đánh thì chỉ bán được quân ở hàng chờ
			if (!piece || (busy && piece.r !== ON_BENCH)) return;
			sell(g, g.players[0], uid);
			if (selected === uid) selected = null;
		});
	}
	function putPiece(uid: number, c: number, r: number): void {
		act((g) => {
			if (busy && (r !== ON_BENCH || g.players[0].pieces.find((it) => it.uid === uid)?.r !== ON_BENCH)) return;
			const before = g.players[0].pieces.find((it) => it.uid === uid);
			const same = before?.c === c && before.r === r;
			if (!move(g.players[0], uid, c, r) && !same) say(t(`Cấp ${g.players[0].level} chỉ đưa được ${g.players[0].level} quân lên bàn.`, `レベル${g.players[0].level}では${g.players[0].level}人まで配置できます。`));
		});
	}

	function fight(): void {
		if (!game || phase !== 'plan' || !stage) return;
		endDrag(null);
		act((g) => fillBoard(g.players[0]));
		const g = game;
		const mine = myPairing(g);
		if (!mine) return;
		syncBoard();
		selected = null;
		phase = 'fight';
		const plain = $state.snapshot(g) as Game;
		const battle = battleOf(plain, mine, facts);
		stage.speed = speed;
		stage.fight(battle, () => {
			const battles = plain.pairings.map((it) => ({ pairing: it, battle: it === plain.pairings.find((p) => p.home === 0) ? battle : battleOf(plain, it, facts).finish() }));
			const outcomes = settle(g, battles, facts);
			outcome = outcomes.find((it) => it.player === 0) ?? null;
			phase = 'result';
			save();
		});
	}
	function next(): void {
		if (phase !== 'result' || !game) return;
		stage?.peace();
		if (game.over) {
			phase = 'over';
			return;
		}
		phase = 'plan';
	}
	// Kết quả tự đóng sau vài giây; thua chung cuộc thì chờ người chơi tự bấm
	$effect(() => {
		if (phase !== 'result' || game?.over) return;
		const timer = setTimeout(next, 4200);
		return () => clearTimeout(timer);
	});

	/* ---------- Bàn 3D ---------- */
	let canvas: HTMLCanvasElement;
	let overlay: HTMLCanvasElement;
	let stage = $state.raw<ChessStage | null>(null);
	let broken = $state(false);

	onMount(() => {
		saved = readSave();
		let gone = false;
		let made: ChessStage | null = null;
		ChessStage.create(canvas, overlay).then(
			(it) => {
				if (gone) return it.dispose();
				made = stage = it;
			},
			(error) => {
				console.warn('Không dựng được bàn cờ 3D', error);
				broken = true;
			}
		);
		return () => {
			gone = true;
			made?.dispose();
			stage = null;
		};
	});
	function syncBoard(): void {
		if (!stage) return;
		const pieces: StagePiece[] = [];
		if (me) for (const { uid, id, star, c, r } of me.pieces) pieces.push({ uid, id, star, c, r, side: 0 });
		// Thấy trước đội sắp gặp để còn xếp chỗ đối phó
		if (foe && foe !== me) for (const { uid, id, star, c, r } of onBoard(foe)) pieces.push({ uid, id, star, c, r, side: 1 });
		stage.setPieces(pieces);
	}
	$effect(() => {
		if (phase === 'plan') syncBoard();
	});
	$effect(() => {
		if (stage && me && phase === 'plan') stage.preload(me.shop.filter((id) => id !== null));
	});
	$effect(() => {
		if (stage) stage.speed = speed;
	});

	/** Bảng sát thương trong lúc đánh, đọc lại vài lần mỗi giây. */
	let meter = $state.raw<readonly { uid: number; id: number; star: Star; dealt: number; healed: number }[]>([]);
	$effect(() => {
		if (!busy || !stage) return;
		const read = () => {
			meter = (stage?.battle?.fighters ?? [])
				.filter((it: Fighter) => it.side === 0)
				.map(({ uid, id, star, dealt, healed }) => ({ uid, id, star, dealt, healed }))
				.sort((a, b) => b.dealt + b.healed - a.dealt - a.healed);
		};
		read();
		const timer = setInterval(read, 300);
		return () => clearInterval(timer);
	});
	const meterTop = $derived(Math.max(1, ...meter.map((it) => it.dealt + it.healed)));

	/* ---------- Kéo thả ---------- */
	let selected = $state<number | null>(null);
	let held = $state<number | null>(null);
	let overSell = $state(false);
	let pressed: { uid: number; x: number; y: number; id: number } | null = null;
	const chosen = $derived.by(() => {
		if (selected === null || !game) return null;
		for (const player of [me, foe]) {
			const piece = player?.pieces.find((it) => it.uid === selected);
			if (piece) return { piece, mine: player === me };
		}
		return null;
	});
	$effect(() => {
		if (stage) stage.selected = chosen ? selected : null;
	});
	const heldPiece = $derived(held === null ? null : (me?.pieces.find((it) => it.uid === held) ?? null));

	function press(event: PointerEvent): void {
		if (event.button !== 0 || !stage || !game || phase === 'over' || phase === 'intro') return;
		const uid = stage.hit(event.clientX, event.clientY);
		if (uid === null) {
			// Đã chọn một quân của mình thì bấm vào ô nào là chuyển quân tới đó, khỏi phải kéo
			const cell = stage.cellAt(event.clientX, event.clientY);
			if (chosen?.mine && cell) putPiece(chosen.piece.uid, cell.c, cell.r);
			selected = null;
			return;
		}
		const mine = me?.pieces.find((it) => it.uid === uid);
		if (chosen?.mine && mine && chosen.piece.uid !== uid && event.pointerType === 'touch') {
			putPiece(chosen.piece.uid, mine.c, mine.r);
			selected = null;
			return;
		}
		pressed = { uid, x: event.clientX, y: event.clientY, id: event.pointerId };
		canvasBox.setPointerCapture(event.pointerId);
	}
	function dragMove(event: PointerEvent): void {
		if (!pressed || pressed.id !== event.pointerId || !stage) return;
		if (held === null) {
			if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 7) return;
			const piece = me?.pieces.find((it) => it.uid === pressed!.uid);
			if (!piece || (busy && piece.r !== ON_BENCH)) return;
			held = piece.uid;
			selected = null;
			stage.grab(piece.uid);
		}
		stage.drag(event.clientX, event.clientY);
		overSell = Boolean(document.elementsFromPoint(event.clientX, event.clientY).some((el) => el.closest('[data-sell]')));
	}
	function endDrag(event: PointerEvent | null): void {
		const last = pressed;
		pressed = null;
		if (!last || !stage) return;
		if (held === null) {
			if (event?.type === 'pointerup') selected = selected === last.uid ? null : last.uid;
			return;
		}
		const uid = held;
		const cell = event?.type === 'pointerup' ? stage.cellAt(event.clientX, event.clientY) : null;
		const selling = event?.type === 'pointerup' && overSell;
		held = null;
		overSell = false;
		stage.release();
		if (selling) sellPiece(uid);
		else if (cell) putPiece(uid, cell.c, cell.r);
		if (phase === 'plan') syncBoard();
	}
	let canvasBox: HTMLElement;

	function onKey(event: KeyboardEvent): void {
		if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || (event.target as HTMLElement).closest('input, textarea')) return;
		const key = event.key.toLowerCase();
		if (key === 'escape') {
			help = quitting = false;
			selected = null;
			return;
		}
		if (help || quitting || !game || phase === 'over') return;
		if (key === 'd') rerollShop();
		else if (key === 'f') learn();
		else if (key === 'e' && chosen?.mine) sellPiece(chosen.piece.uid);
		else if (key === ' ' && !(event.target as HTMLElement).closest('button')) {
			event.preventDefault();
			if (phase === 'plan') fight();
			else if (phase === 'result') next();
		}
	}

	const calm = prefersReducedMotion();
	const pop = { duration: calm ? 0 : SPRING_POP.duration, easing: SPRING_POP.easing, start: 0.86 };
	const slide = { duration: calm ? 0 : SPRING_SMOOTH.duration, easing: SPRING_SMOOTH.easing };
</script>

<svelte:head>
	<title>{t('Cờ Kivotos', 'キヴォトスチェス')} | Kivotos Archive</title>
	<meta name="description" content={t('Cờ tự động với học sinh Blue Archive: mua quân, ghép sao, xếp hệ và đấu với bảy đối thủ.', 'ブルーアーカイブの生徒で遊ぶオートチェス。集めて、重ねて、7人のライバルと戦おう。')} />
</svelte:head>
<svelte:window onkeydown={onKey} />

<div class="game" class:playing={game}>
	<h1 class="sr-only">{t('Cờ Kivotos', 'キヴォトスチェス')}</h1>

	<aside class="left">
		{#if game}
			{#if busy && meter.length}
				<div class="meter">
					<h2>{t('Sát thương', 'ダメージ')}</h2>
					<ol>
						{#each meter as it (it.uid)}
							<li>
								<img src={getStudentIconUrl(it.id)} alt="" />
								<span class="track">
									<b>{units.get(it.id)?.student.baseName}</b><em>{num(Math.round(it.dealt + it.healed))}</em>
									<i><u style:width="{(it.dealt / meterTop) * 100}%"></u><s style:width="{(it.healed / meterTop) * 100}%"></s></i>
								</span>
							</li>
						{/each}
					</ol>
				</div>
			{/if}
			<div class="synergy" class:dim={busy}><TraitList {traits} {units} /></div>
		{/if}
	</aside>

	<div class="table">
		{#if game}
			<div class="status">
				<span class="round">{t('Vòng', 'ラウンド')} {outcome && phase === 'result' && !game.over ? game.round - 1 : game.round}</span>
				{#if foe && foe !== me && phase !== 'result'}
					<span class="versus">
						<Swords size={17} />
						<img src={getStudentIconUrl(data.rivals[foe.no - 1].id)} alt="" />
						<b>{nameOf(foe.no)}</b>
						<span class="lv">{t('Cấp', 'Lv.')} {foe.level}</span>
						<span class="hp"><Heart size={15} /> {foe.hp}</span>
					</span>
				{/if}
				<span class="tools">
					<button type="button" onclick={() => (help = true)} aria-label={t('Cách chơi', '遊び方')}><CircleQuestionMark size={20} /></button>
					<button type="button" onclick={() => (quitting = true)} aria-label={t('Bỏ ván này', 'ゲームをやめる')}><Flag size={19} /></button>
				</span>
			</div>
		{/if}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="field" class:holding={held !== null} bind:this={canvasBox} onpointerdown={press} onpointermove={dragMove} onpointerup={endDrag} onpointercancel={endDrag}>
			<canvas bind:this={canvas} aria-label={t('Bàn cờ 3D', '3Dチェス盤')}></canvas>
			<canvas class="over" bind:this={overlay} aria-hidden="true"></canvas>
		</div>
		{#if game && me && phase === 'plan'}
			<span class="cap" class:full={field.length >= me.level}>
				{field.length}/{me.level} {t('quân trên bàn', '人配置')}{me.pieces.length - field.length >= BENCH ? t(', hàng chờ đã đầy', '・控え満員') : ''}
			</span>
		{/if}
		{#if chosen && units.get(chosen.piece.id)}
			<div class="info" transition:fly={{ y: 16, ...slide }}>
				<UnitCard
					unit={units.get(chosen.piece.id)!}
					{units}
					star={chosen.piece.star}
					mine={chosen.mine}
					sellable={!busy || chosen.piece.r === ON_BENCH}
					onSell={() => sellPiece(chosen.piece.uid)}
					onClose={() => (selected = null)}
				/>
			</div>
		{/if}

		{#if phase === 'result' && outcome && game}
			<button type="button" class="result lg-pane" class:won={outcome.won} onclick={next} in:scale={pop} out:fade={{ duration: 180 }}>
				<strong>{outcome.won ? t('Thắng!', '勝利！') : outcome.draw ? t('Hòa', '引き分け') : t('Thua', '敗北')}</strong>
				<span>
					{#if outcome.lost}{t(`Mất ${outcome.lost} máu trước ${nameOf(outcome.foe)}`, `${nameOf(outcome.foe)}に${outcome.lost}ダメージを受けた`)}
					{:else if outcome.won}{t(`Hạ đội của ${nameOf(outcome.foe)}`, `${nameOf(outcome.foe)}の部隊を撃破`)}
					{:else}{t('Vòng đầu chưa trừ máu', '序盤はHPが減りません')}{/if}
				</span>
				{#if !game.over}
					<span class="income">
						<b>+{outcome.income.base + outcome.income.interest + outcome.income.streak + outcome.income.win} <Coins size={17} /></b>
						<small>{t('Cơ bản', '基本')} {outcome.income.base}{outcome.income.interest ? ` · ${t('lãi', '利子')} ${outcome.income.interest}` : ''}{outcome.income.streak ? ` · ${t('chuỗi', '連続')} ${outcome.income.streak}` : ''}{outcome.income.win ? ` · ${t('thắng', '勝利')} ${outcome.income.win}` : ''}</small>
					</span>
				{/if}
				<span class="go">{game.over ? t('Xem kết quả', '結果を見る') : t('Tiếp tục', '次へ')}</span>
			</button>
		{/if}
		{#if toast}<p class="toast" role="status" transition:fly={{ y: 10, duration: 220 }}>{toast}</p>{/if}
	</div>

	<aside class="right">
		{#if game}
			<ol class="ranks" aria-label={t('Bảng xếp hạng', 'ランキング')}>
				{#each ranking as player (player.no)}
					<li class:me={player.no === 0} class:out={player.place !== null} class:foe={foe && player.no === foe.no && player.no !== 0}>
						{#if player.no === 0}<span class="face you">{t('Bạn', '自分')}</span>{:else}<img class="face" src={getStudentIconUrl(data.rivals[player.no - 1].id)} alt="" />{/if}
						<span class="who">
							<b>{nameOf(player.no)}</b>
							<i><u style:width="{(player.hp / START_HP) * 100}%"></u></i>
						</span>
						<em>{player.place !== null && player.place > 1 ? `#${player.place}` : player.hp}</em>
					</li>
				{/each}
			</ol>
		{/if}
	</aside>

	{#if game && me}
		<section class="shop" aria-label={t('Cửa hàng', 'ショップ')}>
			<div class="level">
				<span class="lvl"><b>{t('Cấp', 'Lv.')} {me.level}</b>{#if me.level < MAX_LEVEL}<small>{me.xp}/{XP_NEED[me.level]}</small>{/if}</span>
				<i class="xp"><u style:width="{me.level < MAX_LEVEL ? (me.xp / XP_NEED[me.level]) * 100 : 100}%"></u></i>
				<span class="odds" aria-label={t('Tỉ lệ ra quân theo giá', 'コスト別の出現率')}>
					{#each ODDS[me.level] as chance, i (i)}<i style:--cost={COST_COLOR[(i + 1) as Cost]}>{chance}%</i>{/each}
				</span>
			</div>
			<div class="gold">
				<b><Coins size={21} /> {me.gold}</b>
				<small>{t('lãi', '利子')} +{interest(me.gold)}</small>
				{#if Math.abs(me.streak) > 1}<small class="streak" class:cold={me.streak < 0}>{me.streak > 0 ? t(`thắng ${me.streak}`, `${me.streak}連勝`) : t(`thua ${-me.streak}`, `${-me.streak}連敗`)}</small>{/if}
				<button type="button" class="lock" aria-pressed={me.locked} onclick={() => act((g) => (g.players[0].locked = !g.players[0].locked))} title={t('Giữ cửa hàng cho vòng sau', '次のラウンドまで商品をキープ')} aria-label={t('Khóa cửa hàng', 'ショップをロック')}>
					{#if me.locked}<LockKeyhole size={18} />{:else}<LockKeyholeOpen size={18} />{/if}
				</button>
			</div>
			<div class="actions">
				<button type="button" class="act xpbuy lg-press" disabled={me.gold < XP_COST || me.level >= MAX_LEVEL} onclick={learn}><ArrowUp size={18} /><span>{t('Mua EXP', '経験値')}</span><em>{XP_COST}</em></button>
				<button type="button" class="act roll lg-press" disabled={me.gold < REROLL_COST} onclick={rerollShop}><RefreshCw size={17} /><span>{t('Đổi quân', '更新')}</span><em>{REROLL_COST}</em></button>
			</div>
			<div class="cards" class:locked={me.locked}>
				{#each me.shop as id, i (i)}
					{#key id}
						<div class="slot" in:fly={{ y: 18, delay: i * 35, ...slide }}>
							<ShopCard
								unit={id === null ? null : (units.get(id) ?? null)}
								affordable={canBuy(me, id)}
								owned={id === null ? 0 : me.pieces.filter((it) => it.id === id && it.star === 1).length}
								completes={id !== null && completes(me, id)}
								onBuy={() => buyAt(i)}
							/>
						</div>
					{/key}
				{/each}
			</div>
			{#if phase === 'fight'}
				<div class="run">
					<button type="button" class="ghost" onclick={() => (speed = speed === 1 ? 2 : speed === 2 ? 4 : 1)}><FastForward size={19} /> ×{speed}</button>
					<button type="button" class="ghost" onclick={() => stage?.skip()}><SkipForward size={19} /> {t('Bỏ qua', 'スキップ')}</button>
				</div>
			{:else}
				<button type="button" class="ready lg-press" disabled={phase !== 'plan' || !stage || me.pieces.length === 0} onclick={fight}><Play size={22} /><span>{t('Ra trận', '出撃')}</span></button>
			{/if}
			{#if heldPiece}
				<div class="sellzone" class:hot={overSell} data-sell transition:fade={{ duration: 140 }}>
					<Trash2 size={26} />
					<b>{t('Thả vào đây để bán lấy', 'ここにドロップして売却')} {sellPrice(ENTRY.get(heldPiece.id)!.cost, heldPiece.star)} {t('vàng', 'コイン')}</b>
				</div>
			{/if}
		</section>
	{/if}

	{#if phase === 'intro' || phase === 'over' || help || quitting}
		<div class="veil" transition:fade={{ duration: 200 }}>
			<div class="panel lg-pane" role="dialog" aria-modal="true" in:scale={pop}>
				{#if quitting}
					<h2>{t('Bỏ ván này?', 'ゲームをやめますか？')}</h2>
					<p>{t('Ván đang chơi sẽ mất và không khôi phục được.', '進行中のゲームは失われ、元に戻せません。')}</p>
					<div class="choice">
						<button type="button" class="soft lg-press" onclick={() => (quitting = false)}>{t('Chơi tiếp', '続ける')}</button>
						<button type="button" class="main lg-press" onclick={quit}>{t('Bỏ ván', 'やめる')}</button>
					</div>
				{:else if phase === 'over' && me && !help}
					<Trophy size={46} color={me.place === 1 ? '#ffd45e' : '#ffb3d3'} />
					<h2>{me.place === 1 ? t('Vô địch!', '優勝！') : t(`Hạng ${me.place}`, `第${me.place}位`)}</h2>
					<p>{me.place === 1 ? t('Bạn là người cuối cùng còn trụ lại Kivotos.', 'キヴォトスで最後まで勝ち残りました。') : t(`Bạn trụ được tới vòng ${game?.round}.`, `ラウンド${game?.round}まで戦い抜きました。`)}</p>
					<div class="team">
						{#each field as it (it.uid)}<span style:--cost={COST_COLOR[ENTRY.get(it.id)!.cost]}><img src={getStudentIconUrl(it.id)} alt={units.get(it.id)?.student.baseName} /><small>{'★'.repeat(it.star)}</small></span>{/each}
					</div>
					<div class="choice"><button type="button" class="main lg-press" onclick={() => begin(null)}>{t('Chơi ván mới', 'もう一度遊ぶ')}</button></div>
				{:else}
					<h2>{t('Cờ Kivotos', 'キヴォトスチェス')}</h2>
					<ol class="how">
						<li><b>{t('Mua quân', '集める')}</b>{t('Mỗi vòng cửa hàng ra 5 học sinh. Ba em giống nhau ghép thành một em cao sao hơn.', '毎ラウンド5人の生徒がショップに並びます。同じ生徒3人で星が上がります。')}</li>
						<li><b>{t('Xếp bàn', '並べる')}</b>{t('Kéo quân từ hàng chờ lên nửa bàn của bạn. Em chống chịu đứng trước, bắn tỉa đứng sau. Cấp càng cao càng đưa được nhiều quân.', '控えから自陣へドラッグ。タンクは前、スナイパーは後ろへ。レベルが上がると配置数が増えます。')}</li>
						<li><b>{t('Gộp hệ', 'シナジー')}</b>{t('Các em cùng trường hoặc cùng vai trò đứng chung sẽ được cộng sức mạnh. Loại đạn khắc loại giáp như trong trò chơi.', '同じ学園や同じ役割がそろうと強化されます。攻撃タイプと防御タイプの相性もゲームと同じです。')}</li>
						<li><b>{t('Ra trận', '出撃')}</b>{t('Hai đội tự đánh. Thua thì mất máu, hết máu thì bị loại. Để dành mỗi 10 vàng được thêm 1 vàng lãi.', '戦闘は自動。負けるとHPが減り、0になると脱落。10コイン貯めるごとに利子が1つきます。')}</li>
					</ol>
					{#if broken}<p class="bad">{t('Trình duyệt này không mở được đồ họa 3D nên chưa chơi được.', 'このブラウザーでは3D表示ができないため遊べません。')}</p>{/if}
					<div class="choice">
						{#if help}
							<button type="button" class="main lg-press" onclick={() => (help = false)}>{t('Đã hiểu', 'わかった')}</button>
						{:else if saved}
							<button type="button" class="soft lg-press" disabled={broken} onclick={() => begin(null)}>{t('Ván mới', '新しく始める')}</button>
							<button type="button" class="main lg-press" disabled={broken} onclick={() => begin(saved)}>{t(`Chơi tiếp vòng ${saved.round}`, `ラウンド${saved.round}から再開`)}</button>
						{:else}
							<button type="button" class="main lg-press" disabled={broken} onclick={() => begin(null)}>{t('Bắt đầu', 'はじめる')}</button>
						{/if}
					</div>
					{#if !saved || help}<p class="keys">{t('Phím tắt: D đổi quân, F mua EXP, E bán quân đang chọn, dấu cách để ra trận.', 'ショートカット：D 更新、F 経験値、E 売却、スペース 出撃')}</p>{/if}
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.game {
		position: relative;
		display: grid;
		grid-template: 'left table right' minmax(0, 1fr) 'shop shop shop' auto / 226px minmax(0, 1fr) 206px;
		gap: 8px 14px;
		height: calc(100dvh - 72px);
		padding: 6px 20px 14px;
		color: #fff3f9;
		user-select: none;
		-webkit-user-select: none;
	}
	.left {
		grid-area: left;
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.synergy {
		transition: opacity 300ms;
	}
	.table {
		grid-area: table;
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.right {
		grid-area: right;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}

	/* Thanh vòng đấu */
	.status {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
		font-size: 15px;
	}
	.round {
		font-size: 17px;
		font-weight: 800;
		white-space: nowrap;
	}
	.versus {
		display: flex;
		align-items: center;
		gap: 7px;
		margin: 0 auto;
		padding: 3px 14px 3px 12px;
		border-radius: 99px;
		background: rgb(255 111 145 / 0.16);
		box-shadow: inset 0 0 0 1px rgb(255 111 145 / 0.4);
		white-space: nowrap;
	}
	.versus img {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		object-fit: cover;
	}
	.lv {
		color: rgb(255 235 246 / 0.82);
	}
	.hp {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: #ffb0c4;
		font-weight: 700;
	}
	.tools {
		display: flex;
		gap: 6px;
		margin-left: auto;
	}
	.versus + .tools {
		margin-left: 0;
	}
	.tools button {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.1);
		cursor: pointer;
	}
	.tools button:hover {
		background: rgb(255 224 242 / 0.2);
	}

	.field {
		position: relative;
		flex: 1;
		/* Lấn lên dưới thanh trạng thái cho bàn to thêm; hàng địch cuối hiếm khi cao tới đó */
		margin-top: -22px;
		min-height: 0;
		touch-action: none;
		cursor: grab;
	}
	.field.holding {
		cursor: grabbing;
	}
	.field canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.field .over {
		pointer-events: none;
	}
	.cap {
		position: absolute;
		right: 6px;
		bottom: 8px;
		padding: 4px 12px;
		border-radius: 99px;
		background: rgb(30 14 52 / 0.72);
		box-shadow: inset 0 0 0 1px #ffd45e;
		color: #ffe6a3;
		font-size: 14px;
		font-weight: 700;
		pointer-events: none;
	}
	.cap.full {
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2);
		color: rgb(255 235 246 / 0.86);
	}
	.info {
		position: absolute;
		right: -4px;
		bottom: 44px;
		z-index: 6;
		width: 318px;
		max-height: calc(100% - 50px);
		overflow-y: auto;
		border-radius: 22px;
	}

	/* Bảng xếp hạng */
	.ranks {
		display: grid;
		gap: 5px;
	}
	.ranks li {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 5px 12px 5px 6px;
		border-radius: 14px;
		background: rgb(30 14 52 / 0.55);
	}
	.ranks .me {
		background: linear-gradient(90deg, rgb(116 230 174 / 0.24), rgb(30 14 52 / 0.6));
	}
	.ranks .foe {
		box-shadow: inset 0 0 0 1.5px rgb(255 111 145 / 0.7);
	}
	.ranks .out {
		opacity: 0.45;
	}
	.face {
		display: grid;
		place-items: center;
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		object-fit: cover;
	}
	.you {
		background: #74e6ae;
		color: #0d2b1c;
		font-size: 14px;
		font-weight: 800;
	}
	.who {
		flex: 1;
		min-width: 0;
	}
	.who b {
		display: block;
		overflow: hidden;
		font-size: 14px;
		line-height: 1.3;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.who i,
	.xp {
		display: block;
		height: 6px;
		overflow: hidden;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.16);
	}
	.who u {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: #ff8db0;
		transition: width 700ms var(--lg-spring-smooth);
	}
	.me .who u {
		background: #74e6ae;
	}
	.ranks em {
		min-width: 26px;
		font-size: 15px;
		font-style: normal;
		font-weight: 800;
		text-align: right;
	}

	/* Bảng sát thương */
	.meter h2 {
		margin-bottom: 6px;
		font-size: 15px;
		font-weight: 800;
	}
	.meter ol {
		display: grid;
		gap: 4px;
	}
	.meter li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.meter img {
		width: 32px;
		height: 32px;
		border-radius: 9px;
		object-fit: cover;
	}
	.track {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		font-size: 14px;
		line-height: 1.3;
	}
	.track b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.track em {
		font-style: normal;
	}
	.track i {
		grid-column: 1 / -1;
		display: flex;
		height: 6px;
		overflow: hidden;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.14);
	}
	.track :is(u, s) {
		transition: width 300ms linear;
	}
	.track u {
		background: #ff8db0;
	}
	.track s {
		background: #7dffb4;
	}

	/* Cửa hàng */
	.shop {
		grid-area: shop;
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template: 'level cards gold' auto 'actions cards ready' minmax(0, 1fr) / 196px minmax(0, 1fr) 176px;
		gap: 8px 14px;
		height: 186px;
		width: min(100%, 1240px);
		margin: 0 auto;
		padding: 12px 14px;
		border-radius: 26px;
		/* Kính giả: bàn cờ ngay phía trên vẽ lại liên tục, làm mờ nền thật ở đây tốn gần nửa số khung hình */
		background: linear-gradient(180deg, rgb(92 60 124 / 0.62), rgb(34 16 58 / 0.8));
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2), var(--lg-inner-glow), var(--lg-shadow-float);
	}
	.level {
		grid-area: level;
	}
	.lvl {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.lvl b {
		font-size: 18px;
	}
	.lvl small {
		font-size: 14px;
	}
	.xp {
		margin: 3px 0 6px;
	}
	.xp u {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #5cb8ff, #a98bff);
		transition: width 500ms var(--lg-spring-smooth);
	}
	.odds {
		display: flex;
		justify-content: space-between;
	}
	.odds i {
		color: var(--cost);
		font-size: 13px;
		font-style: normal;
		font-weight: 700;
	}
	.actions {
		grid-area: actions;
		display: grid;
		gap: 7px;
	}
	.act {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 8px 0 14px;
		border-radius: 14px;
		background: rgb(92 184 255 / 0.2);
		box-shadow: inset 0 0 0 1px rgb(92 184 255 / 0.45);
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
	}
	.roll {
		background: rgb(255 212 94 / 0.16);
		box-shadow: inset 0 0 0 1px rgb(255 212 94 / 0.42);
	}
	.act em {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		margin-left: auto;
		border-radius: 50%;
		background: #ffd45e;
		color: #2b1500;
		font-style: normal;
		font-weight: 800;
	}
	.act:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.cards {
		grid-area: cards;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 9px;
		border-radius: 18px;
	}
	.cards.locked {
		outline: 2px solid #ffd45e;
		outline-offset: 3px;
	}
	.slot {
		min-width: 0;
		min-height: 0;
	}
	.gold {
		grid-area: gold;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		gap: 0 8px;
	}
	.gold b {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #ffd45e;
		font-size: 25px;
		line-height: 1.2;
	}
	.gold small {
		color: #ffe6a3;
		font-size: 14px;
	}
	.gold .streak {
		order: 5;
		color: #ffab7d;
		font-weight: 700;
	}
	.gold .cold {
		color: #9ccfff;
	}
	.lock {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		margin-left: auto;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.12);
		cursor: pointer;
	}
	.lock[aria-pressed='true'] {
		background: #ffd45e;
		color: #2b1500;
	}
	.ready {
		grid-area: ready;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 9px;
		border-radius: 20px;
		background: linear-gradient(180deg, #ffa9d0, #f7749f);
		box-shadow: inset 0 1px 1px rgb(255 255 255 / 0.6), 0 10px 26px -10px #f7749f;
		color: #2a0a1c;
		font-size: 21px;
		font-weight: 800;
		cursor: pointer;
	}
	.ready:disabled {
		filter: saturate(0.3) brightness(0.7);
		cursor: not-allowed;
	}
	.run {
		grid-area: ready;
		display: grid;
		gap: 7px;
	}
	.ghost {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		border-radius: 14px;
		background: rgb(255 224 242 / 0.12);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2);
		font-size: 16px;
		font-weight: 700;
		cursor: pointer;
	}
	.sellzone {
		position: absolute;
		inset: 0;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		border-radius: inherit;
		background: rgb(46 20 30 / 0.9);
		box-shadow: inset 0 0 0 2px rgb(255 212 94 / 0.6);
		color: #ffe6a3;
		font-size: 18px;
	}
	.sellzone.hot {
		background: rgb(120 68 20 / 0.94);
		box-shadow: inset 0 0 0 3px #ffd45e;
	}

	/* Kết quả một vòng */
	.result {
		position: absolute;
		top: 46%;
		left: 50%;
		isolation: isolate;
		z-index: 5;
		display: grid;
		justify-items: center;
		gap: 4px;
		min-width: 290px;
		padding: 20px 30px 16px;
		border-radius: 28px;
		font-size: 16px;
		translate: -50% -50%;
		cursor: pointer;
	}
	.result strong {
		color: #9ccfff;
		font-size: 42px;
		font-weight: 900;
		line-height: 1.1;
	}
	.result.won strong {
		color: #ffd45e;
	}
	.income {
		display: grid;
		justify-items: center;
		margin-top: 6px;
	}
	.income b {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: #ffd45e;
		font-size: 20px;
	}
	.income small {
		color: rgb(255 235 246 / 0.86);
		font-size: 14px;
	}
	.go {
		margin-top: 8px;
		padding: 6px 20px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.16);
		font-size: 15px;
		font-weight: 700;
	}
	.toast {
		position: absolute;
		bottom: 22%;
		left: 50%;
		z-index: 7;
		padding: 9px 20px;
		border-radius: 99px;
		background: rgb(30 14 52 / 0.92);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.25);
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
		translate: -50% 0;
		pointer-events: none;
	}

	/* Màn mở đầu, kết thúc, cách chơi */
	.veil {
		position: absolute;
		inset: 0;
		z-index: 20;
		display: grid;
		place-items: center;
		padding: 16px;
		overflow-y: auto;
	}
	.playing .veil {
		position: fixed;
		background: rgb(14 5 28 / 0.6);
		z-index: 38;
	}
	.panel {
		position: relative;
		isolation: isolate;
		display: grid;
		justify-items: center;
		gap: 12px;
		width: min(100%, 620px);
		padding: 28px 30px 24px;
		border-radius: 34px;
		text-align: center;
	}
	.panel h2 {
		font-size: 34px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	.panel p {
		font-size: 16px;
	}
	.how {
		display: grid;
		gap: 12px;
		counter-reset: buoc;
		text-align: left;
	}
	.how li {
		position: relative;
		padding-left: 48px;
		font-size: 15px;
		line-height: 1.5;
		counter-increment: buoc;
	}
	.how li::before {
		content: counter(buoc);
		position: absolute;
		top: 3px;
		left: 0;
		display: grid;
		place-items: center;
		width: 34px;
		height: 36px;
		background: #f98cbe;
		color: #2a0a1c;
		font-size: 17px;
		font-weight: 800;
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	.how b {
		display: block;
		font-size: 17px;
	}
	.panel .keys {
		color: rgb(255 235 246 / 0.75);
		font-size: 14px;
	}
	.panel .bad {
		color: #ffb0a0;
	}
	.choice {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
		margin-top: 6px;
	}
	.choice button {
		height: 50px;
		padding: 0 28px;
		border-radius: 99px;
		font-size: 17px;
		font-weight: 800;
		cursor: pointer;
	}
	.choice button:disabled {
		opacity: 0.45;
	}
	.main {
		background: linear-gradient(180deg, #ffa9d0, #f7749f);
		color: #2a0a1c;
	}
	.soft {
		background: rgb(255 224 242 / 0.14);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.25);
	}
	.team {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.team span {
		display: grid;
		justify-items: center;
	}
	.team img {
		width: 56px;
		height: 56px;
		border-radius: 14px;
		box-shadow: 0 0 0 2px var(--cost);
	}
	.team small {
		color: #ffd45e;
		font-size: 14px;
	}
	.game :is(button):focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}

	@media (min-width: 1100px) and (max-height: 799px) {
		.shop {
			height: 160px;
			padding: 10px 12px;
		}
	}
	/* Màn hẹp: xếp dọc, bảng hạng và hệ thành hai hàng cuộn ngang */
	@media (max-width: 1099px) {
		.game {
			grid-template: 'right' auto 'left' auto 'table' minmax(0, 1fr) 'shop' auto / minmax(0, 1fr);
			gap: 6px;
			padding: 4px 12px 10px;
		}
		.ranks {
			display: flex;
			gap: 5px;
			overflow-x: auto;
			scrollbar-width: none;
		}
		.ranks li {
			flex: 1 0 auto;
			gap: 4px;
			padding: 3px 9px 3px 3px;
			border-radius: 99px;
		}
		/* Máu của mình luôn thấy, dù hàng này phải cuộn */
		.ranks .me {
			position: sticky;
			left: 0;
			z-index: 1;
			order: -1;
			background: #1f4a4a;
		}
		.face {
			width: 28px;
			height: 28px;
		}
		.you {
			width: auto;
			padding: 0 8px;
			border-radius: 99px;
		}
		.who {
			display: none;
		}
		.meter {
			display: none;
		}
		.shop {
			grid-template: 'level gold' auto 'cards cards' 116px 'actions ready' 46px / minmax(0, 1fr) minmax(0, 1fr);
			gap: 7px 10px;
			height: auto;
			padding: 10px;
			border-radius: 22px;
		}
		.actions {
			grid-template-columns: 1fr 1fr;
		}
		.act {
			padding: 0 7px 0 10px;
			gap: 5px;
			font-size: 14px;
		}
		.run {
			grid-template-columns: 1fr 1fr;
		}
		.gold {
			flex-wrap: nowrap;
		}
		.gold b {
			font-size: 21px;
		}
		.gold small {
			white-space: nowrap;
		}
		.field {
			margin-top: 0;
		}
		.cap {
			top: 44px;
			right: 0;
			bottom: auto;
		}
		.info {
			right: 0;
			bottom: 4px;
			left: 0;
			width: auto;
			max-width: 420px;
			margin: 0 auto;
		}
	}
	@media (max-width: 767px) {
		.game {
			height: calc(100dvh - 84px - env(safe-area-inset-bottom));
			padding: 0 8px 6px;
		}
		.status {
			min-height: 36px;
			gap: 6px;
		}
		.round {
			font-size: 15px;
		}
		.versus {
			gap: 5px;
			padding: 2px 10px 2px 8px;
			font-size: 14px;
		}
		.versus img {
			width: 26px;
			height: 26px;
		}
		.lv {
			display: none;
		}
		.tools button {
			width: 34px;
			height: 34px;
		}
		.shop {
			grid-template-rows: auto 92px 44px;
		}
		.cards {
			gap: 5px;
		}
		.odds,
		.gold .streak {
			display: none;
		}
		.ghost {
			font-size: 15px;
			white-space: nowrap;
		}
		.run .ghost + .ghost :global(svg) {
			display: none;
		}
		.act span {
			display: none;
		}
		.act {
			justify-content: center;
			padding: 0 8px;
		}
		.act em {
			width: 23px;
			height: 23px;
			margin-left: 2px;
			font-size: 14px;
		}
		.ready {
			border-radius: 15px;
			font-size: 18px;
		}
		.sellzone {
			font-size: 16px;
		}
		.panel {
			padding: 22px 18px 18px;
			border-radius: 28px;
		}
		.panel h2 {
			font-size: 28px;
		}
	}
</style>
