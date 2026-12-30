<!--
  Cờ Kivotos: cờ nhân phẩm tự đánh với học sinh Blue Archive. Một người chơi và bảy hội trưởng do máy điều khiển.
  Luật nằm trong $lib/core/chess; trang này lo thao tác, còn ChessStage vẽ bàn 3D và diễn trận.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount } from 'svelte';
	import { fade, fly, scale } from 'svelte/transition';
	import { BookOpen, CircleQuestionMark, FastForward, Flag, Gift as GiftIcon, Info, LockKeyhole, LockKeyholeOpen, Move, Palette, Play, RefreshCw, School, SkipForward, Swords, Trophy } from 'lucide-svelte';
	import { ChessStage, type StagePiece } from '#lib/client/chess-stage';
	import { ARENAS, type ArenaId } from '#lib/client/arena';
	import Arena, { type Mood } from '#lib/components/chess/Arena.svelte';
	import ArenaPicker from '#lib/components/chess/ArenaPicker.svelte';
	import EconomyBook from '#lib/components/chess/EconomyBook.svelte';
	import ItemIcon from '#lib/components/chess/ItemIcon.svelte';
	import ShopCard from '#lib/components/chess/ShopCard.svelte';
	import TraitBook from '#lib/components/chess/TraitBook.svelte';
	import TraitList from '#lib/components/chess/TraitList.svelte';
	import UnitCard from '#lib/components/chess/UnitCard.svelte';
	import TraitIcon from '#lib/components/chess/TraitIcon.svelte';
	import { groupName, groupTitle, type UnitInfo } from '#lib/components/chess/unit-info';
	import { getStudentIconUrl } from '#lib/core/assets';
	import type { Fighter } from '#lib/core/chess/battle';
	import { INTEREST_MAX, interest, MAX_LEVEL, momentOf, ODDS, REROLL_COST, roundName, STAGE_ROUNDS, START_HP, total, WARM_UP, XP_COST, XP_NEED } from '#lib/core/chess/economy';
	import {
		battleOf, buy, buyXp, canBuy, chiefOf, completes, crown, DEBTS, dishOf, FEAST_AT, FESTIVE_EVERY, fielded, fillBoard, groupsOf, lanternsOf, move, movePodium,
		myPairing, newGame, onBoard, onWing, ON_BENCH, ON_WING, podiumOf, reroll, sell, settle, WING_SLOT, type Game, type Gift, type Outcome, type Piece, type Player
	} from '#lib/core/chess/game';
	import { GROUPS } from '#lib/core/chess/groups';
	import { BENCH, COST_COLOR, ENTRY, GROUP, isSpecial, sellPrice, tierOf, WING_LEVELS, wingsAt, type Cost, type Facts, type Star } from '#lib/core/chess/rules';
	import { num, t } from '#lib/i18n';
	import { prefersReducedMotion, SPRING_POP, SPRING_SMOOTH } from '#lib/motion';

	let { data }: PageProps = $props();

	const SAVE = 'co-kivotos';
	const SAVE_ARENA = 'co-san-dau';
	const units = $derived(new Map<number, UnitInfo>(data.units.map((it) => [it.student.id, it])));
	const facts: Facts = $derived(new Map(data.units.map(({ student: s }) => [s.id, { bulletType: s.bulletType, armorType: s.armorType, weaponType: s.weaponType }])));

	/* ---------- Ván cờ ---------- */
	let game = $state<Game | null>(null);
	let phase = $state<'intro' | 'plan' | 'fight' | 'result' | 'over'>('intro');
	let saved = $state<Game | null>(null);
	let outcome = $state.raw<Outcome | null>(null);
	let speed = $state(1);
	let help = $state(false);
	let book = $state(false);
	/** Sổ chi tiêu: cấp Sensei, Credit và AP. */
	let ledger = $state(false);
	/** Bảng giới thiệu những nhóm có mặt trong ván vừa rút. */
	let opening = $state(false);
	/** Sân đấu đang dùng, và bảng để đổi sân. */
	let arena = $state<ArenaId>('shittim');
	let yards = $state(false);
	/** Đang chọn chỗ đặt sân khấu. */
	let placing = $state(false);
	let quitting = $state(false);
	let toast = $state('');
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	const me = $derived(game?.players[0] ?? null);
	const strikers = $derived(me ? onBoard(me).length : 0);
	const specials = $derived(me ? onWing(me).length : 0);
	const wings = $derived(me ? wingsAt(me.level) : 0);
	const benchFull = $derived(me ? me.pieces.length - strikers - specials >= BENCH : false);
	const pairing = $derived(game && phase !== 'over' ? myPairing(game) : null);
	const foe = $derived(game && pairing ? game.players[pairing.away] : null);
	const traits = $derived(me ? groupsOf(me) : []);
	const podium = $derived(me ? podiumOf(me) : []);
	const chief = $derived(me ? chiefOf(me) : null);
	const DISHES = $derived([t('Mì cay', '激辛麺'), t('Trà thảo mộc', '薬草茶'), t('Bánh bao', '黄金饅頭')]);
	const LUCKS = $derived([t('Đại hung', '大凶'), t('Tiểu cát', '小吉'), t('Trung cát', '中吉'), t('Đại cát', '大吉')]);

	/** Dòng tiến độ dưới tên nhóm, cho những nhóm tích lũy qua các vòng. */
	function progress(key: string): string | null {
		if (!game || !me) return null;
		if (key === 'Shanhaijing') {
			if (me.feast) return t('Hôm nay: Đại Tiệc!', '本日：大宴会！');
			return `${t('Hôm nay', '本日')}: ${DISHES[dishOf(game)]} · ${me.pantry}/${FEAST_AT}`;
		}
		if (!tierOf(traits, key)) return null;
		if (key === 'Abydos') return me.paid < DEBTS.length ? t(`Trả nợ ${me.debt}/${DEBTS[me.paid]}`, `返済 ${me.debt}/${DEBTS[me.paid]}`) : t('Đã trả hết nợ', '完済');
		if (key === 'RedWinter') {
			const name = units.get(me.pieces.find((it) => it.uid === chief)?.id ?? 0)?.student.baseName;
			return name ? t(`Hội Trưởng: ${name}`, `会長：${name}`) : null;
		}
		if (key === 'festive') return t(`Bốc quẻ sau ${FESTIVE_EVERY - me.festive} trận`, `あと${FESTIVE_EVERY - me.festive}戦でおみくじ`);
		return null;
	}
	/** Câu báo quà ở bảng kết quả. */
	function giftText({ group, gold, rolls, unit, luck }: Gift): string {
		const got = [
			unit === undefined ? '' : (units.get(unit)?.student.baseName ?? ''),
			gold ? t(`${gold} Credit`, `${gold}クレジット`) : '',
			rolls ? t(`${rolls} vé tuyển lại`, `再募集チケット${rolls}枚`) : ''
		].filter(Boolean).join(' + ');
		if (group === 'Shanhaijing') return t('Đủ nguyên liệu: trận sau mở Đại Tiệc', '食材がそろった：次の戦闘は大宴会');
		if (group === 'Abydos') return t(`Trả xong một đợt nợ: ${got}`, `返済達成：${got}`);
		if (!got) return t(`${LUCKS[0]}: quẻ sau chắc chắn tốt hơn`, `${LUCKS[0]}：次は必ず中吉以上`);
		return `${LUCKS[luck ?? 1]}: ${got}`;
	}
	const ranking = $derived(game ? [...game.players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.hp - a.hp || a.no - b.no) : []);
	const nameOf = (no: number) => (no === 0 ? t('Sensei', '先生') : data.rivals[no - 1].baseName);
	const busy = $derived(phase === 'fight' || phase === 'result');
	/** Lúc xem kết quả thì ván đã sang vòng kế, nhưng màn hình vẫn nói về vòng vừa đánh. */
	const shownRound = $derived(!game ? 1 : phase === 'result' && !game.over ? game.round - 1 : game.round);
	/** Kết quả các vòng trong chặng này; vòng chưa đánh thì để trống. */
	const pips = $derived.by(() => {
		const { stage, step } = momentOf(shownRound);
		const first = shownRound - step;
		return Array.from({ length: stage === 1 ? WARM_UP : STAGE_ROUNDS }, (_, i) => ({ result: me?.results[first + i], now: first + i + 1 === shownRound }));
	});
	const RESULTS = $derived({ win: t('thắng', '勝ち'), loss: t('thua', '負け'), draw: t('hòa', '引き分け') });

	/** Lời Arona nhắc Sensei. */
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
			if (it?.version !== 5 || it.over || it.players.length !== 8) return null;
			return it.roster.every((id) => ENTRY.has(id)) && it.open.every((key) => GROUP.has(key)) ? it : null;
		} catch {
			return null;
		}
	}
	function begin(from: Game | null): void {
		game = from ?? newGame((Math.random() * 2 ** 31) | 0);
		opening = !from;
		placing = false;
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
	const poor = () => t('Sensei ơi, không đủ Credit rồi ạ!', '先生、クレジットが足りません！');
	const crowded = () => t('Phòng trực hết chỗ rồi ạ!', '当番の席がいっぱいです！');
	function buyAt(slot: number): void {
		act((g) => {
			const player = g.players[0];
			const id = player.shop[slot];
			if (id === null) return;
			const risen = buy(g, player, slot);
			if (!risen) say(player.gold < ENTRY.get(id)!.cost ? poor() : crowded());
			else if (risen.length) {
				const up = player.pieces.find((it) => it.uid === risen.at(-1));
				if (up) say(t(`Khai mở thần bí! ${units.get(up.id)?.student.baseName} lên ${up.star} sao rồi ạ!`, `神秘解放！${units.get(up.id)?.student.baseName}さんが星${up.star}になりました！`));
			}
		});
	}
	const rerollShop = () => act((g) => void (reroll(g, g.players[0]) || say(poor())));
	const learn = () => act((g) => void (buyXp(g, g.players[0]) || say(g.players[0].level >= MAX_LEVEL ? t('Sensei đã ở cấp cao nhất rồi ạ!', '先生レベルはもう最大です！') : poor())));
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
			const player = g.players[0];
			const piece = player.pieces.find((it) => it.uid === uid);
			if (!piece || (busy && (r !== ON_BENCH || piece.r !== ON_BENCH))) return;
			const same = piece.c === c && piece.r === r;
			if (!move(player, uid, c, r) && !same) say(refusal(player, piece, c, r));
		});
	}
	/** Vì sao không đặt được em này vào chỗ vừa chọn. */
	function refusal(player: Player, piece: Piece, c: number, r: number): string {
		if (r === ON_BENCH) return crowded();
		if (!isSpecial(piece.id))
			return r === ON_WING
				? t('Chỗ này chỉ dành cho Special thôi ạ.', 'ここはSpecial専用の枠ですよ！')
				: t(`Sensei cấp ${player.level} chỉ dẫn được ${player.level} Striker thôi ạ.`, `先生レベル${player.level}で出撃できるStrikerは${player.level}人までです！`);
		if (piece.r === ON_WING && r !== ON_WING) return t('Special đứng ngoài bàn ạ.', 'Specialは盤の外で戦います！');
		const open = wingsAt(player.level);
		const seat = r === ON_WING ? c : 0;
		if (seat >= open) return t(`Sensei lên cấp ${WING_LEVELS[seat]} thì chỗ Special này mới mở ạ.`, `このSpecial枠は先生レベル${WING_LEVELS[seat]}で開きます！`);
		return t('Hết chỗ Special rồi, Sensei thả lên em muốn thay nhé!', 'Special枠は満員です。交代する生徒の上に置いてください！');
	}
	/** Báo một lần khi lên cấp, dù do mua hay do qua vòng. */
	let levelSeen = 0;
	$effect(() => {
		if (!me) levelSeen = 0;
		else if (phase === 'plan' && me.level > levelSeen) {
			if (levelSeen) {
				const seat = wings > wingsAt(levelSeen) ? t(' và 1 chỗ Special', '、Special枠+1') : '';
				say(t(`Chúc mừng Sensei lên cấp ${me.level}! Thêm ${me.level - levelSeen} chỗ Striker${seat} ạ.`, `先生レベル${me.level}、おめでとうございます！Striker枠+${me.level - levelSeen}${seat}です！`));
			}
			levelSeen = me.level;
		}
	});

	function fight(): void {
		if (!game || phase !== 'plan' || !stage) return;
		endDrag(null);
		act((g) => fillBoard(g.players[0]));
		const g = game;
		const mine = myPairing(g);
		if (!mine) return;
		syncBoard();
		selected = null;
		placing = false;
		phase = 'fight';
		const plain = $state.snapshot(g) as Game;
		const battle = battleOf(plain, mine, facts);
		stage.speed = speed;
		stage.fight(battle, () => {
			const battles = plain.pairings.map((it) => ({ pairing: it, battle: it === plain.pairings.find((p) => p.home === 0) ? battle : battleOf(plain, it, facts).finish() }));
			const outcomes = settle(g, battles);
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

	function pickArena(id: ArenaId): void {
		arena = id;
		localStorage.setItem(SAVE_ARENA, id);
	}
	onMount(() => {
		saved = readSave();
		const yard = localStorage.getItem(SAVE_ARENA);
		if (yard && yard in ARENAS) arena = yard as ArenaId;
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
		if (foe && foe !== me) for (const { uid, id, star, c, r } of fielded(foe)) pieces.push({ uid, id, star, c, r, side: 1 });
		stage.setPieces(pieces);
	}
	$effect(() => {
		if (phase === 'plan') syncBoard();
	});
	$effect(() => {
		if (phase === 'plan') stage?.setPodium(podium, foe && foe !== me ? podiumOf(foe) : [], placing);
	});
	$effect(() => {
		if (phase === 'plan' && game && me) stage?.setLanterns(lanternsOf(game, me), foe && foe !== me ? lanternsOf(game, foe) : []);
	});
	$effect(() => stage?.setWings(wings));
	$effect(() => stage?.setArena(arena));
	$effect(() => {
		if (!podium.length) placing = false;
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
			const battle = stage?.battle;
			const team = battle ? [...battle.fighters, ...battle.specials].filter((it: Fighter) => it.side === 0) : [];
			// Phần của quân được gọi ra bằng EX tính cho em đã gọi
			const sum = (it: Fighter, key: 'dealt' | 'healed') => team.reduce((total, o) => (o.owner === it ? total + o[key] : total), it[key]);
			meter = team
				.filter((it) => !it.owner)
				.map((it) => ({ uid: it.uid, id: it.id, star: it.star, dealt: sum(it, 'dealt'), healed: sum(it, 'healed') }))
				.sort((a, b) => b.dealt + b.healed - a.dealt - a.healed);
		};
		read();
		const timer = setInterval(read, 300);
		return () => clearInterval(timer);
	});
	const meterTop = $derived(Math.max(1, ...meter.map((it) => it.dealt + it.healed)));

	/* ---------- Kéo thả ---------- */
	let selected = $state<number | null>(null);
	/** Đang xem trước một em trong cửa hàng. */
	let peek = $state<number | null>(null);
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
		if (placing) {
			const cell = stage.cellAt(event.clientX, event.clientY);
			if (cell && cell.r >= 0) act((g) => movePodium(g.players[0], cell.c, cell.r));
			placing = false;
			return;
		}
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
		canvasBox!.setPointerCapture(event.pointerId);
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
			peek = null;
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
	let canvasBox = $state.raw<HTMLElement>();
	const mood = $derived<Mood>(phase === 'fight' ? 'fight' : phase === 'result' && outcome && !outcome.draw ? (outcome.won ? 'won' : 'lost') : 'plan');

	function onKey(event: KeyboardEvent): void {
		if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || (event.target as HTMLElement).closest('input, textarea')) return;
		const key = event.key.toLowerCase();
		// Sổ tay tự lo phím Esc của nó
		if (book || ledger) return;
		if (key === 'escape' && yards) {
			yards = false;
			return;
		}
		if (key === 'escape') {
			help = quitting = opening = placing = false;
			selected = peek = null;
			return;
		}
		if (help || quitting || opening || yards || !game || phase === 'over') return;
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
	<meta name="description" content={t('Cờ tự động với học sinh Blue Archive: tuyển học sinh, khai mở thần bí, gom Trường - Khoa và đấu với bảy hội trưởng.', 'ブルーアーカイブの生徒で遊ぶオートチェス。生徒を募集し、神秘を解放して、7人のライバルと戦おう。')} />
</svelte:head>
<svelte:window onkeydown={onKey} />

<div class="game" class:playing={game}>
	<Arena {arena} field={canvasBox} {mood} streak={me?.streak} interest={me ? interest(me.gold) : INTEREST_MAX} />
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
			<div class="synergy" class:dim={busy}><TraitList {traits} {units} {progress} /></div>
		{/if}
	</aside>

	<div class="table">
		{#if game}
			<div class="status">
				<div class="round">
					<b>{t('Nhiệm vụ', '任務')} {roundName(shownRound)}</b>
					<ol aria-label={t('Các nhiệm vụ trong khu vực này', 'このエリアの任務')}>
						{#each pips as { result, now }, i (i)}<li class={result} class:now title={result && RESULTS[result]}><span class="sr-only">{result ? RESULTS[result] : now ? t('đang chơi', '進行中') : t('chưa đánh', '未対戦')}</span></li>{/each}
					</ol>
				</div>
				{#if foe && foe !== me && phase !== 'result'}
					<span class="versus">
						<Swords size={17} />
						<img src={getStudentIconUrl(data.rivals[foe.no - 1].id)} alt="" />
						<b>{nameOf(foe.no)}</b>
						<span class="lv">{t('Cấp', 'Lv.')} {foe.level}</span>
						<span class="ap" title={t('AP: thể lực của đối thủ', 'AP：相手の体力')}><ItemIcon name="ap" size={24} /> {foe.hp}</span>
					</span>
				{/if}
				<span class="tools">
					<button type="button" onclick={() => (book = true)} aria-label={t('Sổ tay Trường - Khoa', '学園と学科の一覧')} title={t('Sổ tay Trường - Khoa', '学園と学科の一覧')}><BookOpen size={19} /></button>
					<button type="button" class="yard" onclick={() => (yards = true)} aria-label={t('Chọn sân đấu', 'ステージを選ぶ')} title={t('Chọn sân đấu', 'ステージを選ぶ')}><Palette size={19} /></button>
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
			<div class="cap">
				{#if benchFull}<span class="warn">{t('Phòng trực đã đầy', '当番満員')}</span>{/if}
				<span class:free={strikers < me.level}>Striker {strikers}/{me.level}</span>
				{#if wings}<span class:free={specials < wings}>Special {specials}/{wings}</span>{/if}
			</div>
			{#if podium.length}
				<button type="button" class="podium" aria-pressed={placing} onclick={() => (placing = !placing)}>
					<Move size={16} /> {placing ? t('Bấm vào ô để đặt sân khấu', 'ステージを置くマスを選択') : t('Dời sân khấu', 'ステージを移動')}
				</button>
			{/if}
		{/if}
		{#if chosen && units.get(chosen.piece.id)}
			<div class="info" transition:fly={{ y: 16, ...slide }}>
				<UnitCard
					unit={units.get(chosen.piece.id)!}
					{units}
					star={chosen.piece.star}
					hearts={chosen.piece.hearts}
					mine={chosen.mine}
					chief={chosen.mine && chosen.piece.uid === chief}
					onCrown={chosen.mine && phase === 'plan' && chief !== null && chosen.piece.r >= 0 && ENTRY.get(chosen.piece.id)?.school === 'RedWinter' ? () => act((g) => crown(g.players[0], chosen!.piece.uid)) : undefined}
					sellable={!busy || chosen.piece.r === ON_BENCH}
					onSell={() => sellPiece(chosen.piece.uid)}
					onClose={() => (selected = null)}
				/>
			</div>
		{:else if peek !== null && units.get(peek) && me?.shop.includes(peek)}
			<div class="info" transition:fly={{ y: 16, ...slide }}>
				{#key peek}<UnitCard unit={units.get(peek)!} {units} star={1} hearts={0} mine={false} sellable={false} onSell={() => {}} onClose={() => (peek = null)} />{/key}
			</div>
		{/if}

		{#if phase === 'result' && outcome && game}
			<button type="button" class="result lg-pane" class:won={outcome.won} onclick={next} in:scale={pop} out:fade={{ duration: 180 }}>
				<strong>{outcome.won ? t('Thắng!', '勝利！') : outcome.draw ? t('Hòa', '引き分け') : t('Thua', '敗北')}</strong>
				<span>
					{#if outcome.lost}{t(`Sensei mất ${outcome.lost} AP trước đội ${nameOf(outcome.foe)}`, `${nameOf(outcome.foe)}に敗れ、APが${outcome.lost}減少`)}
					{:else if outcome.won}{t(`Hạ đội của ${nameOf(outcome.foe)}`, `${nameOf(outcome.foe)}の部隊を撃破`)}
					{:else}{t('Khu vực 1 là diễn tập, chưa mất AP', 'エリア1は演習。APは減りません')}{/if}
				</span>
				{#if !game.over}
					<span class="income">
						<b>+{total(outcome.income)} <ItemIcon name="credit" size={32} /></b>
						<small>{t('Kinh phí', '活動費')} {outcome.income.base}{outcome.income.interest ? ` · ${t('Cafe', 'カフェ')} ${outcome.income.interest}` : ''}{outcome.income.streak ? ` · ${t('Dấu Arona', 'スタンプ')} ${outcome.income.streak}` : ''}{outcome.income.win ? ` · ${t('Thù lao', '報酬')} ${outcome.income.win}` : ''}</small>
					</span>
					{#each outcome.gifts as gift, i (i)}<span class="gift"><GiftIcon size={16} /> {giftText(gift)}</span>{/each}
				{/if}
				<span class="go">{game.over ? t('Xem kết quả', '結果を見る') : t('Tiếp tục', '次へ')}</span>
			</button>
		{/if}
		{#if toast}<p class="toast" role="status" transition:fly={{ y: 10, duration: 220 }}><b>{t('Arona', 'アロナ')}</b>{toast}</p>{/if}
	</div>

	<aside class="right">
		{#if game}
			<ol class="ranks" aria-label={t('Bảng xếp hạng', 'ランキング')}>
				{#each ranking as player (player.no)}
					<li class:me={player.no === 0} class:out={player.place !== null} class:foe={foe && player.no === foe.no && player.no !== 0}>
						{#if player.no === 0}<span class="face you">{t('Sensei', '先生')}</span>{:else}<img class="face" src={getStudentIconUrl(data.rivals[player.no - 1].id)} alt="" />{/if}
						<span class="who">
							<b>{nameOf(player.no)}</b>
							<i><u style:width="{(player.hp / START_HP) * 100}%"></u></i>
						</span>
						<em>{#if player.place !== null && player.place > 1}#{player.place}{:else}{#if player.no === 0}<ItemIcon name="ap" size={24} />{/if}{player.hp}{/if}</em>
					</li>
				{/each}
			</ol>
		{/if}
	</aside>

	{#if game && me}
		<section class="shop" aria-label={t('Tuyển sinh', '生徒募集')}>
			<button type="button" class="level" onclick={() => (ledger = true)} title={t('Mở sổ chi tiêu của Yuuka', 'ユウカの家計簿を開く')}>
				<span class="lvl"><b>{t('Sensei cấp', '先生 Lv.')} {me.level}</b><small>{#if me.level < MAX_LEVEL}{me.xp}/{XP_NEED[me.level]}<span class="unit">&nbsp;EXP</span>{:else}{t('Tối đa', '最大')}{/if}</small></span>
				<i class="xp"><u style:width="{me.level < MAX_LEVEL ? (me.xp / XP_NEED[me.level]) * 100 : 100}%"></u></i>
				<span class="odds" aria-label={t('Tỉ lệ gặp học sinh theo giá tuyển', '募集費用ごとの出現率')}>
					{#each ODDS[me.level] as chance, i (i)}<i style:--cost={COST_COLOR[(i + 1) as Cost]}>{chance}%</i>{/each}
				</span>
			</button>
			<div class="gold">
				<button type="button" class="purse" onclick={() => (ledger = true)} title={t('Mở sổ chi tiêu của Yuuka', 'ユウカの家計簿を開く')}>
					<b><ItemIcon name="credit" size={38} /> {me.gold}</b>
					<small>
						<span class="pips" aria-hidden="true">{#each { length: INTEREST_MAX }, i (i)}<i class:on={interest(me.gold) > i}></i>{/each}</span>
						{t('Cafe', 'カフェ')} +{interest(me.gold)}
					</small>
				</button>
				{#if Math.abs(me.streak) > 1}<small class="streak" class:cold={me.streak < 0}>{me.streak > 0 ? t(`thắng ${me.streak}`, `${me.streak}連勝`) : t(`thua ${-me.streak}`, `${-me.streak}連敗`)}</small>{/if}
				<button type="button" class="lock" aria-pressed={me.locked} onclick={() => act((g) => (g.players[0].locked = !g.players[0].locked))} title={t('Giữ các em này cho nhiệm vụ sau', '次の任務まで募集リストをキープ')} aria-label={t('Giữ danh sách tuyển', '募集リストをキープ')}>
					{#if me.locked}<LockKeyhole size={18} />{:else}<LockKeyholeOpen size={18} />{/if}
				</button>
			</div>
			<div class="actions">
				<button type="button" class="act xpbuy lg-press" disabled={me.gold < XP_COST || me.level >= MAX_LEVEL} onclick={learn}><ItemIcon name="report" size={30} /><span>{t('Viết báo cáo', 'レポート')}</span><em>{XP_COST}</em></button>
				<button type="button" class="act roll lg-press" disabled={me.gold < REROLL_COST && !me.freeRolls} onclick={rerollShop}><RefreshCw size={17} /><span>{t('Tuyển lại', '再募集')}</span>{#if me.freeRolls}<small class="free" title={t(`Còn ${me.freeRolls} vé tuyển lại`, `再募集チケット${me.freeRolls}枚`)}><ItemIcon name="ticket" size={30} /> ×{me.freeRolls}</small>{:else}<em>{REROLL_COST}</em>{/if}</button>
			</div>
			<div class="cards" class:locked={me.locked}>
				{#each me.shop as id, i (i)}
					{#key id}
						<div class="slot" class:wing={i === WING_SLOT} in:fly={{ y: 18, delay: i * 35, ...slide }}>
							<ShopCard
								unit={id === null ? null : (units.get(id) ?? null)}
								{units}
								wing={i === WING_SLOT}
								affordable={canBuy(me, id)}
								owned={id === null ? 0 : me.pieces.filter((it) => it.id === id && it.star === 1).length}
								completes={id !== null && completes(me, id)}
								onBuy={() => buyAt(i)}
							/>
							{#if id !== null}
								<button type="button" class="peek" aria-pressed={peek === id} aria-label={t(`Xem chiêu của ${units.get(id)?.student.name}`, `${units.get(id)?.student.name}のスキルを見る`)} title={t('Xem chiêu EX', 'EXスキルを見る')}
									onclick={() => ([peek, selected] = [peek === id ? null : id, null])}><Info size={17} /></button>
							{/if}
						</div>
					{/key}
				{/each}
				{#if me.shop.length === WING_SLOT}
					<div class="soon"><b>Special</b><LockKeyhole size={18} /><span>{t(`Mở ở cấp ${WING_LEVELS[0]}`, `Lv.${WING_LEVELS[0]}で開放`)}</span></div>
				{/if}
			</div>
			{#if phase === 'fight'}
				<div class="run">
					<button type="button" class="ghost" onclick={() => (speed = speed === 1 ? 2 : speed === 2 ? 4 : 1)}><FastForward size={19} /> ×{speed}</button>
					<button type="button" class="ghost" onclick={() => stage?.skip()}><SkipForward size={19} /> {t('Bỏ qua', 'スキップ')}</button>
				</div>
			{:else}
				<button type="button" class="ready lg-press" disabled={phase !== 'plan' || !stage || me.pieces.length === 0} onclick={fight}><Play size={22} /><span>{t('Xuất kích', '出撃')}</span></button>
			{/if}
			{#if heldPiece}
				<div class="sellzone" class:hot={overSell} data-sell transition:fade={{ duration: 140 }}>
					<School size={26} />
					<b>{t('Thả vào đây để cho em về trường', 'ここで放すと学園に帰ります')}</b>
					<strong>+{sellPrice(ENTRY.get(heldPiece.id)!.cost, heldPiece.star)} <ItemIcon name="credit" size={36} /></strong>
				</div>
			{/if}
		</section>
	{/if}

	{#if phase === 'intro' || phase === 'over' || help || quitting || opening || yards}
		<div class="veil" class:clear={yards} transition:fade={{ duration: 200 }}>
			<div class="panel lg-pane" class:wide={yards} role="dialog" aria-modal="true" in:scale={pop}>
				{#if yards}
					<ArenaPicker {arena} onPick={pickArena} onClose={() => (yards = false)} />
				{:else if quitting}
					<h2>{t('Bỏ ván này?', 'ゲームをやめますか？')}</h2>
					<p>{t('Ván đang chơi sẽ mất và không khôi phục được.', '進行中のゲームは失われ、元に戻せません。')}</p>
					<div class="choice">
						<button type="button" class="soft lg-press" onclick={() => (quitting = false)}>{t('Chơi tiếp', '続ける')}</button>
						<button type="button" class="main lg-press" onclick={quit}>{t('Bỏ ván', 'やめる')}</button>
					</div>
				{:else if opening && game && !help}
					{@const drawn = game}
					<h2>{t('Ván này có', '今回の学園と学科')}</h2>
					<p>{t(`${drawn.roster.length} học sinh và ${drawn.open.length} Trường - Khoa, mỗi ván rút một kiểu.`, `生徒${drawn.roster.length}人、学園と学科は${drawn.open.length}種。毎回変わります。`)}</p>
					{#each [['school', t('Trường', '学園')], ['job', t('Khoa chiến đấu', '戦闘学科')], ['outfit', t('Khoa trang phục', '衣装学科')]] as const as [kind, label] (kind)}
						<div class="drawn">
							<h3>{label}</h3>
							<ul>
								{#each GROUPS.filter((it) => it.kind === kind && drawn.open.includes(it.key)) as group (group.key)}
									<li><TraitIcon rule={group} />{groupName(group, units)}</li>
								{/each}
							</ul>
						</div>
					{/each}
					<div class="choice">
						<button type="button" class="soft lg-press" onclick={() => (book = true)}>{t('Xem hiệu quả', '効果を見る')}</button>
						<button type="button" class="main lg-press" onclick={() => (opening = false)}>{t('Vào ván', 'スタート')}</button>
					</div>
				{:else if phase === 'over' && me && !help}
					<Trophy size={46} color={me.place === 1 ? '#ffd45e' : '#ffb3d3'} />
					<h2>{me.place === 1 ? t('Vô địch!', '優勝！') : t(`Hạng ${me.place}`, `第${me.place}位`)}</h2>
					<p>{me.place === 1 ? t('Sensei là người cuối cùng còn trụ lại Kivotos.', '先生はキヴォトスで最後まで勝ち残りました。') : t(`Sensei cạn AP ở nhiệm vụ ${roundName(game?.round ?? 1)}.`, `任務${roundName(game?.round ?? 1)}で先生のAPが尽きました。`)}</p>
					<div class="team">
						{#each fielded(me) as it (it.uid)}<span style:--cost={COST_COLOR[ENTRY.get(it.id)!.cost]}><img src={getStudentIconUrl(it.id)} alt={units.get(it.id)?.student.baseName} /><small>{'★'.repeat(it.star)}</small></span>{/each}
					</div>
					<div class="choice"><button type="button" class="main lg-press" onclick={() => begin(null)}>{t('Chơi ván mới', 'もう一度遊ぶ')}</button></div>
				{:else}
					<h2>{t('Cờ Kivotos', 'キヴォトスチェス')}</h2>
					<ol class="how">
						<li><b>{t('Tuyển học sinh', '生徒募集')}</b>{t(`Mỗi nhiệm vụ có 5 Striker tới xin tuyển, từ cấp ${WING_LEVELS[0]} thêm một em Special. Tuyển đủ ba em giống nhau thì được khai mở thần bí: gộp thành một em cao hơn một sao.`, `任務ごとにStrikerが5人、レベル${WING_LEVELS[0]}からはSpecialも1人募集に来ます。同じ生徒が3人そろうと神秘解放で星が1つ上がります。`)}</li>
						<li><b>{t('Lập đội hình', '部隊編成')}</b>{t(`Kéo Striker từ phòng trực lên nửa bàn phía Sensei: khoa Phòng thủ đứng trước, khoa Bắn tỉa đứng sau. Sensei cấp bao nhiêu thì dẫn được bấy nhiêu Striker. Special có hai chỗ riêng ngoài bàn, mở ở cấp ${WING_LEVELS[0]} và ${WING_LEVELS[1]}.`, `Strikerは当番席から自陣へドラッグ。防衛科は前、狙撃科は後ろへ。先生レベルと同じ人数まで出撃できます。Specialには盤の外に専用の枠が2つあり、レベル${WING_LEVELS[0]}と${WING_LEVELS[1]}で開きます。`)}</li>
						<li><b>{t('Gom Trường - Khoa', '学園と学科をそろえる')}</b>{t('Mỗi em thuộc một trường và một khoa, vài em có hai khoa. Đủ số em cùng nhóm thì hiệu quả của nhóm được kích hoạt. Mỗi ván rút ngẫu nhiên các nhóm và học sinh khác nhau. Loại đạn khắc loại giáp như trong trò chơi.', '生徒は学園と学科を1つずつ（一部は学科2つ）持ち、同じ仲間が一定数そろうと固有の効果が発動します。登場する学園・学科・生徒は毎回変わります。攻撃タイプと防御タイプの相性もゲームと同じです。')}</li>
						<li><b>{t('Xuất kích', '出撃')}</b>{t('Hai đội tự đánh. Mỗi em nạp đủ số Cost của mình thì tung đúng chiêu EX của em đó. Special không trúng đòn nhưng chỉ tung EX; đội nào hết Striker trước thì thua. Thua thì Sensei mất AP, càng về sau mất càng nhiều, cạn AP thì bị loại.', '戦闘は自動。自分のコスト分のゲージがたまると、その生徒本来のEXスキルを使います。Specialは攻撃を受けませんが、使うのはEXスキルだけ。Strikerが先に全滅した側の負けです。負けると先生のAPが減り、終盤ほど大きく減ります。0になると脱落。')}</li>
						<li><b>{t('Quản lý Credit', 'クレジットの管理')}</b>{t(`Xong mỗi nhiệm vụ, Sensei nhận Credit và 2 EXP. Cứ giữ 10 Credit thì Cafe sinh thêm 1, tối đa ${INTEREST_MAX}. Dùng Credit để tuyển lại, hoặc viết báo cáo để lên cấp, cao nhất là cấp ${MAX_LEVEL}. Yuuka ghi hết các con số trong sổ chi tiêu.`, `任務が終わるとクレジットと2EXPを獲得。10クレジット残すごとにカフェの収益が1つき、最大${INTEREST_MAX}。クレジットは再募集か、先生レベルを上げるレポートに使えます。最大レベルは${MAX_LEVEL}。細かい数字はユウカの家計簿に。`)}</li>
					</ol>
					{#if broken}<p class="bad">{t('Trình duyệt này không mở được đồ họa 3D nên chưa chơi được.', 'このブラウザーでは3D表示ができないため遊べません。')}</p>{/if}
					<div class="books">
						<button type="button" class="open-book lg-press" onclick={() => (yards = true)}><Palette size={18} /> {t('Đổi sân đấu', 'ステージを変える')}</button>
						<button type="button" class="open-book lg-press" onclick={() => (ledger = true)}><ItemIcon name="credit" size={30} /> {t('Sổ chi tiêu của Yuuka', 'ユウカの家計簿')}</button>
						{#if game}<button type="button" class="open-book lg-press" onclick={() => (book = true)}><BookOpen size={18} /> {t('Trường - Khoa của ván này', '今回の学園と学科')}</button>
						{:else}<a class="open-book lg-press" href="/co/truong-khoa"><BookOpen size={18} /> {t('Xem cả 27 Trường - Khoa', '27の学園・学科を見る')}</a>{/if}
					</div>
					<div class="choice">
						{#if help}
							<button type="button" class="main lg-press" onclick={() => (help = false)}>{t('Đã hiểu', 'わかった')}</button>
						{:else if saved}
							<button type="button" class="soft lg-press" disabled={broken} onclick={() => begin(null)}>{t('Ván mới', '新しく始める')}</button>
							<button type="button" class="main lg-press" disabled={broken} onclick={() => begin(saved)}>{t(`Chơi tiếp nhiệm vụ ${roundName(saved.round)}`, `任務${roundName(saved.round)}から再開`)}</button>
						{:else}
							<button type="button" class="main lg-press" disabled={broken} onclick={() => begin(null)}>{t('Bắt đầu', 'はじめる')}</button>
						{/if}
					</div>
					{#if !saved || help}<p class="keys">{t('Phím tắt: D tuyển lại, F viết báo cáo, E cho em đang chọn về trường, dấu cách để xuất kích.', 'ショートカット：D 再募集、F レポート、E 学園に帰す、スペース 出撃')}</p>{/if}
				{/if}
			</div>
		</div>
	{/if}
	{#if book && game}
		<div class="veil top" transition:fade={{ duration: 180 }}>
			<TraitBook {units} open={game.open} roster={game.roster} owned={new Set(me?.pieces.map((it) => it.id))} active={traits} onClose={() => (book = false)} />
		</div>
	{/if}
	{#if ledger}
		<div class="veil top" transition:fade={{ duration: 180 }}>
			<EconomyBook now={game && me && phase !== 'over' ? { level: me.level, xp: me.xp, gold: me.gold, streak: me.streak, round: game.round } : undefined} onClose={() => (ledger = false)} />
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

	/* Thanh nhiệm vụ */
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
		display: grid;
		gap: 3px;
		padding: 5px 14px 7px;
		border-radius: 16px;
		background: rgb(20 12 44 / 0.74);
		font-size: 17px;
		line-height: 1.2;
		white-space: nowrap;
	}
	.round b {
		font-weight: 800;
	}
	/* Mỗi chấm là một nhiệm vụ của khu vực, tô theo kết quả */
	.round ol {
		display: flex;
		gap: 4px;
	}
	.round li {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.2);
	}
	.round .win {
		background: #ffd45e;
	}
	.round .loss {
		background: #6f9fd8;
	}
	.round .draw {
		background: #d9c9ea;
	}
	.round .now {
		box-shadow: 0 0 0 2px #ffa9cf;
	}
	.versus {
		display: flex;
		align-items: center;
		gap: 7px;
		margin: 0 auto;
		padding: 3px 14px 3px 12px;
		border-radius: 99px;
		background: rgb(62 22 56 / 0.84);
		box-shadow: inset 0 0 0 1px rgb(255 111 145 / 0.5);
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
	.ap {
		display: inline-flex;
		align-items: center;
		color: #b6ffc4;
		font-weight: 700;
	}
	.tools {
		display: flex;
		flex: none;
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
		background: rgb(20 12 44 / 0.74);
		cursor: pointer;
	}
	.tools button:hover {
		background: rgb(92 60 124 / 0.9);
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
		display: grid;
		justify-items: end;
		gap: 5px;
		pointer-events: none;
	}
	.cap span {
		padding: 4px 12px;
		border-radius: 99px;
		background: rgb(30 14 52 / 0.72);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2);
		color: rgb(255 235 246 / 0.86);
		font-size: 14px;
		font-weight: 700;
	}
	/* Còn chỗ trống thì viền vàng nhắc xếp thêm người */
	.cap .free,
	.cap .warn {
		box-shadow: inset 0 0 0 1px #ffd45e;
		color: #ffe6a3;
	}
	.podium {
		position: absolute;
		bottom: 8px;
		left: 6px;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 36px;
		padding: 0 14px;
		border-radius: 99px;
		background: rgb(30 14 52 / 0.8);
		box-shadow: inset 0 0 0 1px #ffcf5a;
		color: #ffe6a3;
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
	}
	.podium[aria-pressed='true'] {
		background: #ffcf5a;
		color: #2b1500;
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
		background: rgb(20 12 44 / 0.78);
	}
	.ranks .me {
		background: linear-gradient(90deg, rgb(38 84 82 / 0.9), rgb(20 12 44 / 0.8));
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
		width: auto;
		padding: 0 9px;
		border-radius: 99px;
		background: #74e6ae;
		color: #0d2b1c;
		font-size: 14px;
		font-weight: 800;
	}
	/* Thẻ đã ghi Sensei rồi, cạnh nó chỉ cần thanh AP */
	.you + .who b {
		display: none;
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
		display: inline-flex;
		align-items: center;
		justify-content: flex-end;
		min-width: 26px;
		font-size: 15px;
		font-style: normal;
		font-weight: 800;
		text-align: right;
	}

	/* Bảng sát thương */
	.meter {
		padding: 8px 10px 10px;
		border-radius: 16px;
		background: rgb(20 12 44 / 0.8);
	}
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

	/* Khu tuyển sinh */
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
		background: linear-gradient(180deg, rgb(74 52 116 / 0.8), rgb(28 16 54 / 0.9));
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2), var(--lg-inner-glow), var(--lg-shadow-float);
	}
	.level {
		grid-area: level;
		text-align: left;
	}
	:is(.level, .purse) {
		border-radius: 10px;
		cursor: pointer;
	}
	:is(.level, .purse):hover {
		filter: brightness(1.15);
	}
	.lvl {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		white-space: nowrap;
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
		grid-auto-rows: minmax(0, 1fr);
		gap: 7px;
	}
	.act {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 8px 0 12px;
		border-radius: 14px;
		background: rgb(92 184 255 / 0.2);
		box-shadow: inset 0 0 0 1px rgb(92 184 255 / 0.45);
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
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
	.act .free {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		margin-left: auto;
		color: #bff4ff;
	}
	.act small {
		font-size: 14px;
	}
	.act:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.cards {
		grid-area: cards;
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 9px;
		border-radius: 18px;
	}
	.cards.locked {
		outline: 2px solid #ffd45e;
		outline-offset: 3px;
	}
	.slot {
		position: relative;
		min-width: 0;
		min-height: 0;
	}
	/* Ô thứ sáu chỉ có Special: viền xanh như trong trò chơi */
	.soon {
		display: grid;
		grid-template-rows: auto 1fr 1fr;
		justify-items: center;
		align-items: end;
		gap: 4px;
		min-width: 0;
		overflow: hidden;
		border-radius: 16px;
		background: rgb(47 155 232 / 0.1);
		box-shadow: inset 0 0 0 1.5px rgb(92 184 255 / 0.4);
		color: #bfe2ff;
		font-size: 14px;
		line-height: 1.25;
		text-align: center;
	}
	.soon b {
		width: 100%;
		background: rgb(47 155 232 / 0.45);
		color: #fff;
		font-size: 13px;
		line-height: 20px;
	}
	.soon span {
		align-self: start;
		padding-inline: 3px;
	}
	.peek {
		position: absolute;
		top: 32px;
		right: 5px;
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background: rgb(20 8 38 / 0.72);
		color: #ffe3f1;
		cursor: pointer;
	}
	.peek:hover,
	.peek[aria-pressed='true'] {
		background: #2f9be8;
		color: #fff;
	}
	.peek:focus-visible {
		outline: 2px solid #fff;
	}
	.gold {
		grid-area: gold;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		gap: 0 8px;
	}
	.purse {
		display: grid;
		justify-items: start;
	}
	.pips {
		display: inline-flex;
		gap: 3px;
		margin-right: 3px;
	}
	.pips i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.22);
	}
	.pips .on {
		background: #ffd45e;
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
	.sellzone strong {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 22px;
		font-weight: 900;
	}
	.sellzone.hot {
		background: rgb(120 68 20 / 0.94);
		box-shadow: inset 0 0 0 3px #ffd45e;
	}

	/* Kết quả một nhiệm vụ */
	.result {
		position: absolute;
		top: 46%;
		left: 50%;
		isolation: isolate;
		z-index: 5;
		display: grid;
		justify-items: center;
		gap: 4px;
		width: max-content;
		min-width: 290px;
		max-width: calc(100% - 12px);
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
	.gift {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #9dffd0;
		font-weight: 700;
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
		display: flex;
		align-items: center;
		gap: 10px;
		width: max-content;
		max-width: calc(100% - 12px);
		padding: 8px 20px 8px 8px;
		border-radius: 24px;
		background: rgb(30 14 52 / 0.92);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.25);
		font-size: 15px;
		font-weight: 700;
		line-height: 1.4;
		translate: -50% 0;
		pointer-events: none;
	}
	.toast b {
		flex: none;
		padding: 1px 11px;
		border-radius: 99px;
		background: #7fdcff;
		color: #06283a;
		font-weight: 800;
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
	.veil.top {
		position: fixed;
		z-index: 60;
		grid-template-rows: minmax(0, 1fr);
		background: rgb(14 5 28 / 0.72);
		overflow: hidden;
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
	/* Đang chọn sân thì để lộ sân phía sau */
	.playing .veil.clear {
		background: rgb(14 5 28 / 0.25);
	}
	.panel:has(.how) {
		width: min(100%, 740px);
	}
	.panel.wide {
		width: min(100%, 1040px);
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
	.drawn {
		width: 100%;
		text-align: left;
	}
	.drawn h3 {
		margin-bottom: 6px;
		color: #ffc4e0;
		font-size: 15px;
		font-weight: 800;
	}
	.drawn ul {
		--hex: 26px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.drawn li {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 4px 13px 4px 6px;
		border-radius: 99px;
		background: rgb(255 224 242 / 0.1);
		font-size: 15px;
		font-weight: 700;
	}
	.books {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
	}
	.open-book {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 40px;
		padding: 0 18px;
		border-radius: 99px;
		color: #ffc4e0;
		font-size: 15px;
		font-weight: 800;
		text-decoration: underline;
		text-underline-offset: 4px;
		cursor: pointer;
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
	@media (min-width: 1100px) and (max-width: 1279px) {
		.shop {
			grid-template-columns: 180px minmax(0, 1fr) 176px;
		}
		.act {
			gap: 5px;
			padding: 0 6px 0 9px;
		}
		.unit {
			display: none;
		}
		.cards {
			gap: 7px;
		}
		.cap {
			display: flex;
		}
	}
	/* Màn hẹp: xếp dọc, bảng hạng và Trường - Khoa thành hai hàng cuộn ngang */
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
		/* AP của mình luôn thấy, dù hàng này phải cuộn */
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
		.podium {
			top: 44px;
			bottom: auto;
			left: 0;
			height: 32px;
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
			padding: 3px 9px 5px;
			border-radius: 12px;
			font-size: 15px;
		}
		.round ol {
			gap: 3px;
		}
		.round li {
			width: 8px;
			height: 8px;
		}
		.versus {
			gap: 4px;
			padding: 2px 8px 2px 4px;
			font-size: 14px;
		}
		.versus > :global(svg) {
			display: none;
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
		/* Đã có trong bảng Cách chơi */
		.tools .yard {
			display: none;
		}
		.shop {
			grid-template-rows: auto 92px 44px;
		}
		.cards {
			gap: 4px;
		}
		/* Hai Special của đối thủ đứng giữa mép trên, nút và số quân nép sang hai góc */
		.podium {
			gap: 5px;
			padding-inline: 10px;
		}
		/* Nép vào góc trên phải để chừa giữa thẻ cho việc bấm tuyển */
		.peek {
			top: 2px;
			right: 2px;
			width: 26px;
			height: 26px;
		}
		.wing .peek {
			top: 19px;
		}
		.soon {
			border-radius: 12px;
			font-size: 13px;
		}
		.soon b {
			line-height: 17px;
			letter-spacing: -0.03em;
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
			flex-wrap: wrap;
			align-content: center;
			padding: 12px;
			font-size: 16px;
		}
		.lvl b {
			font-size: 17px;
		}
		.unit {
			display: none;
		}
		.panel {
			padding: 22px 18px 18px;
			border-radius: 28px;
		}
		.panel h2 {
			font-size: 28px;
		}
	}
	/* Điện thoại nhỏ: đối thủ chỉ còn ảnh và AP */
	@media (max-width: 379px) {
		.versus b {
			display: none;
		}
		.tools {
			gap: 4px;
		}
	}
</style>
