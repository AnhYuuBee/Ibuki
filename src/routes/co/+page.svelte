<!--
  Cờ Kivotos: cờ nhân phẩm tự đánh với học sinh Blue Archive. Một người chơi và bảy hội trưởng do máy điều khiển.
  Luật nằm trong $lib/core/chess; trang này lo thao tác, còn ChessStage vẽ bàn 3D và diễn trận.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount } from 'svelte';
	import { fade, fly, scale } from 'svelte/transition';
	import { BookOpen, ChevronRight, CircleQuestionMark, LockKeyhole, LockKeyholeOpen, Move, Palette, RefreshCw, School, Swords, Trophy } from 'lucide-svelte';
	import { ChessStage, type StagePiece } from '#lib/client/chess-stage';
	import { ARENAS, type ArenaId } from '#lib/client/arena';
	import Arena, { type Mood } from '#lib/components/chess/Arena.svelte';
	import ArenaPicker from '#lib/components/chess/ArenaPicker.svelte';
	import DrawnPanel from '#lib/components/chess/DrawnPanel.svelte';
	import EconomyBook from '#lib/components/chess/EconomyBook.svelte';
	import GameMenu from '#lib/components/chess/GameMenu.svelte';
	import HowTo from '#lib/components/chess/HowTo.svelte';
	import ItemIcon from '#lib/components/chess/ItemIcon.svelte';
	import NpcCard from '#lib/components/chess/NpcCard.svelte';
	import OfferPanel from '#lib/components/chess/OfferPanel.svelte';
	import RaidBar from '#lib/components/chess/RaidBar.svelte';
	import ResultPanel from '#lib/components/chess/ResultPanel.svelte';
	import RoundBoard from '#lib/components/chess/RoundBoard.svelte';
	import ShopCard from '#lib/components/chess/ShopCard.svelte';
	import StartScreen from '#lib/components/chess/StartScreen.svelte';
	import TraitBook from '#lib/components/chess/TraitBook.svelte';
	import TraitList from '#lib/components/chess/TraitList.svelte';
	import UnitCard from '#lib/components/chess/UnitCard.svelte';
	import { offerName, prizeText, STEP_ICON, stepAt } from '#lib/components/chess/step-info';
	import { type Gauge, type UnitInfo } from '#lib/components/chess/unit-info';
	import { getStudentIconUrl } from '#lib/core/assets';
	import {
		INTEREST_MAX, interest, isRest, kindOf, LAST_ROUND, MAX_LEVEL, momentOf, ODDS, REROLL_COST, roundName, START_HP, stepsOf, total, XP_COST, XP_GAIN, XP_NEED
	} from '#lib/core/chess/economy';
	import {
		battleOf, bossOf, buy, buyXp, canBuy, chiefOf, choose, crown, DEBTS, dishOf, FEAST_AT, FESTIVE_EVERY, fielded, fillBoard, fits, foesOf, groupsOf, holdingOf, lanternsOf, mendSave, move, movePodium,
		myPairing, newGame, onBoard, onWing, ON_BENCH, ON_WING, podiumOf, reroll, sell, settle, WING_SLOT, type Game, type Outcome, type Piece, type Player
	} from '#lib/core/chess/game';
	import { foeIds } from '#lib/core/chess/campaign';
	import { NPC } from '#lib/core/chess/npc';
	import { reportOf, scoresOf, type Report, type Score } from '#lib/core/chess/report';
	import { BENCH, COST_COLOR, ENTRY, GROUP, isSpecial, LINE_ROWS, sellPrice, tierOf, WING_LEVELS, wingsAt, type Cost, type Facts } from '#lib/core/chess/rules';
	import { num, t, tx } from '#lib/i18n';
	import { prefersReducedMotion, SPRING_POP, SPRING_SMOOTH } from '#lib/motion';
	import { play } from '#lib/stores/play.svelte';

	let { data }: PageProps = $props();

	const SAVE = 'co-kivotos';
	const SAVE_ARENA = 'co-san-dau';
	/** Học sinh của mấy ván gần nhất. */
	const SAVE_PAST = 'co-van-truoc';
	const PAST_GAMES = 20;
	const units = $derived(new Map<number, UnitInfo>(data.units.map((it) => [it.student.id, it])));
	const facts: Facts = $derived(new Map(data.units.map(({ student: s }) => [s.id, { bulletType: s.bulletType, armorType: s.armorType, weaponType: s.weaponType }])));

	/* ---------- Ván cờ ---------- */
	let game = $state<Game | null>(null);
	let phase = $state<'intro' | 'plan' | 'fight' | 'result' | 'over'>('intro');
	let saved = $state<Game | null>(null);
	/** Kết quả và số liệu của trận vừa xong. */
	let ended = $state.raw<{ readonly outcome: Outcome; readonly report: Report } | null>(null);
	let help = $state(false);
	let book = $state(false);
	/** Nhóm cần mở sẵn trong sổ tay. */
	let bookAt = $state<string>();
	function openBook(key?: string): void {
		bookAt = key;
		book = true;
	}
	/** Sổ chi tiêu: cấp Sensei, Credit và AP. */
	let ledger = $state(false);
	/** Bảng giới thiệu những nhóm có mặt trong ván vừa rút. */
	let opening = $state(false);
	/** Sân đấu đang dùng, và bảng để đổi sân. */
	let arena = $state<ArenaId>('shittim');
	let yards = $state(false);
	/** Đang chọn chỗ đặt sân khấu. */
	let placing = $state(false);
	/** Tạm cất bảng chọn quà để xem sân. */
	let tucked = $state(false);
	let quitting = $state(false);
	/** Đã tìm ván chơi dở trong máy xong. */
	let ready = $state(false);
	/** Nút Menu đang mở. */
	let menu = $state(false);
	let toast = $state('');
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	const me = $derived(game?.players[0] ?? null);
	const strikers = $derived(me ? onBoard(me).length : 0);
	const specials = $derived(me ? onWing(me).length : 0);
	const wings = $derived(me ? wingsAt(me.level) : 0);
	const benchFull = $derived(me ? me.pieces.length - strikers - specials >= BENCH : false);
	const pairing = $derived(game && phase !== 'over' ? myPairing(game) : null);
	/** Sensei sẽ gặp; vòng đánh quái, đánh boss hoặc nghỉ thì để trống. */
	const foe = $derived(game && pairing && pairing.away !== null ? game.players[pairing.away] : null);
	const offer = $derived(phase === 'plan' ? (me?.offer ?? null) : null);
	const traits = $derived(me ? groupsOf(me) : []);
	const placed = $derived(new Set(me ? fielded(me).map((it) => it.id) : []));
	const owned = $derived(new Set(me?.pieces.map((it) => it.id)));
	const podium = $derived(me ? podiumOf(me) : []);
	const chief = $derived(me ? chiefOf(me) : null);
	const DISHES = $derived([t('Mì cay', '激辛麺'), t('Trà thảo mộc', '薬草茶'), t('Bánh bao', '黄金饅頭')]);

	/** Dòng tiến độ của những nhóm tích lũy qua các vòng; `full` là lời đầy đủ cho bảng giải thích. */
	function progress(key: string, full = false): string | null {
		if (!game || !me) return null;
		if (key === 'Shanhaijing') {
			if (me.feast) return t('Mở Đại Tiệc!', '大宴会！');
			const dish = DISHES[dishOf(game)];
			return full ? t(`Món hôm nay: ${dish}. Nguyên liệu: ${me.pantry}/${FEAST_AT}.`, `本日のメニュー：${dish}。食材：${me.pantry}/${FEAST_AT}`) : `${dish} ${me.pantry}/${FEAST_AT}`;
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
	const nameOf = (no: number) => (no === 0 ? t('Sensei', '先生') : data.rivals[no - 1].baseName);
	const busy = $derived(phase === 'fight' || phase === 'result');
	/** Ván đang chạy: menu của web cất đi, bàn cờ dùng cả màn hình. */
	const live = $derived(game !== null && phase !== 'over');
	/** Bảng đang mở giữa màn hình, mỗi lúc một bảng. */
	const view = $derived(yards ? 'yards' : quitting ? 'quit' : help ? 'help' : opening && game ? 'drawn' : phase === 'over' && me ? 'over' : phase === 'intro' ? 'start' : null);
	const viewName = $derived(
		{
			yards: t('Chọn sân đấu', 'ステージを選ぶ'), quit: t('Bỏ ván này?', 'ゲームをやめますか？'), help: t('Cách chơi', '遊び方'),
			drawn: t('Ván này có', '今回の顔ぶれ'), over: t('Kết quả ván đấu', '対戦結果'), start: t('Cờ Kivotos', 'キヴォトスチェス')
		}[view ?? 'start']
	);
	$effect(() => {
		play.on = live;
		return () => (play.on = false);
	});
	/** Lúc xem kết quả thì ván đã sang vòng kế, nhưng màn hình vẫn nói về vòng vừa đánh. */
	const shownRound = $derived(!game ? 1 : phase === 'result' && !game.over ? game.round - 1 : game.round);
	const kind = $derived(kindOf(shownRound));
	/** Đội quái hoặc boss của vòng đang xem. */
	const mobs = $derived(game ? foesOf(game, shownRound) : null);
	const StepMark = $derived(STEP_ICON[kind]);
	/** Lịch của khu vực này: đã gặp ai, đang gặp ai và sắp gặp ai. */
	const track = $derived.by(() => {
		if (!game) return [];
		const { stage, step } = momentOf(shownRound);
		return stepsOf(stage).map((_, i) => stepAt(game!, shownRound - step + i + 1, shownRound, data.rivals));
	});
	const stepNow = $derived(track.find((it) => it.round === shownRound));
	const stepNext = $derived(game && shownRound < LAST_ROUND ? stepAt(game, shownRound + 1, shownRound, data.rivals) : null);
	/** Boss của chặng này và sức của nó. */
	const raider = $derived.by(() => {
		if (!game) return null;
		const { stage, step } = momentOf(shownRound);
		const id = bossOf(game, stage);
		const unit = id === null ? undefined : foesOf(game, shownRound - step + stepsOf(stage).length)?.units[0];
		return unit ? { npc: NPC.get(unit.id)!, power: unit.power ?? ([1, 1] as const) } : null;
	});
	/** Đang mở bảng xem trước boss. */
	let scouting = $state(false);
	const scout = () => {
		scouting = !scouting;
		selected = peek = null;
	};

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
			if (it?.version !== 7 || it.over || it.players.length !== 8) return null;
			if (!it.roster.every((id) => ENTRY.has(id)) || !it.open.every((key) => GROUP.has(key)) || !foeIds(it).every((id) => NPC.has(id))) return null;
			mendSave(it);
			return it;
		} catch {
			return null;
		}
	}
	/** Rút ván mới, để dành chỗ cho học sinh và quái vắng mặt ở các ván vừa rồi. */
	function drawNew(): Game {
		let past: number[][] = [];
		try {
			const it: unknown = JSON.parse(localStorage.getItem(SAVE_PAST) ?? '[]');
			if (Array.isArray(it)) past = it as number[][];
		} catch {
			// Dữ liệu hỏng thì coi như chưa chơi ván nào
		}
		const fresh = newGame((Math.random() * 2 ** 31) | 0, past);
		localStorage.setItem(SAVE_PAST, JSON.stringify([[...fresh.roster, ...foeIds(fresh)], ...past].slice(0, PAST_GAMES)));
		return fresh;
	}
	function begin(from: Game | null): void {
		game = from ?? drawNew();
		opening = !from;
		placing = tucked = scouting = false;
		ended = null;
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

	/** Nhận một món ở Rút thẻ, Điểm thưởng hay Chiêu mộ. */
	function take(at: number): void {
		const want = offer?.options[at];
		if (!want) return;
		act((g) => {
			const got = choose(g, g.players[0], at);
			if (!got) return say(crowded());
			peek = null;
			tucked = false;
			const plain = prizeText(got, units).replace('+', '');
			say(got.kind === 'unit' ? t(`${plain} đã tới phòng trực rồi ạ!`, `${plain}さんが当番に来てくれました！`) : t(`Sensei nhận được ${plain}${got.kind === 'gold' ? ' Credit' : got.kind === 'rolls' ? ' tuyển lại' : ''} ạ!`, `${got.kind === 'gold' ? 'クレジット' : got.kind === 'rolls' ? '再募集チケット' : ''}${plain}を受け取りました！`));
		});
	}
	/** Nút lớn: còn quà thì mở bảng quà, vòng nghỉ thì đi tiếp, còn lại là ra trận. */
	function go(): void {
		if (phase !== 'plan' || !game) return;
		if (offer) {
			if (!tucked) say(t('Sensei chọn một món trước đã ạ!', '先に1つ選んでくださいね、先生！'));
			tucked = false;
		} else if (isRest(game.round)) pass();
		else fight();
	}
	function pass(): void {
		if (!game) return;
		endDrag(null);
		selected = null;
		placing = tucked = scouting = false;
		const g = game;
		const got = settle(g, []).find((it) => it.player === 0);
		if (got) say(t(`Xong nhiệm vụ ${roundName(g.round - 1)}, Sensei nhận ${total(got.income)} Credit ạ!`, `任務${roundName(g.round - 1)}完了！${total(got.income)}クレジットを受け取りました！`));
		save();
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
		placing = scouting = false;
		phase = 'fight';
		const plain = $state.snapshot(g) as Game;
		const battle = battleOf(plain, mine, facts);
		stage.fight(battle, () => {
			const battles = plain.pairings.map((it) => ({ pairing: it, battle: it === plain.pairings.find((p) => p.home === 0) ? battle : battleOf(plain, it, facts).finish() }));
			const level = g.players[0].level;
			const outcome = settle(g, battles).find((it) => it.player === 0)!;
			ended = { outcome, report: reportOf(battle, plain, g, level) };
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
		ready = true;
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
		else if (mobs) for (const { uid, id, star, c, r } of mobs.units) pieces.push({ uid, id, star, c, r, side: 1 });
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
	// Boss khá nặng: tải sẵn từ hai nhiệm vụ trước
	$effect(() => {
		if (stage && game && raider && momentOf(game.round).step >= 8) stage.preload([raider.npc.id]);
	});

	/** HP và năng lượng của em đang được xem, khi đang đánh. */
	let gauge = $state.raw<Gauge | null>(null);
	/** Bảng sát thương trong lúc đánh, đọc lại vài lần mỗi giây. */
	let meter = $state.raw<readonly Score[]>([]);
	$effect(() => {
		if (!busy || !stage) return;
		const read = () => {
			const battle = stage?.battle;
			const seen = selected === null || !battle ? undefined : [...battle.fighters, ...battle.specials].find((it) => it.uid === selected);
			gauge = seen ? { hp: Math.max(0, seen.hp), maxHp: seen.maxHp, mana: seen.mana, maxMana: seen.maxMana } : null;
			meter = battle ? scoresOf(battle) : [];
		};
		read();
		const timer = setInterval(read, 300);
		return () => {
			clearInterval(timer);
			gauge = null;
		};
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
	/** Quái hoặc boss đang được chọn, hoặc boss đang xem trước. */
	const beast = $derived.by(() => {
		const unit = selected !== null && phase !== 'result' ? mobs?.units.find((it) => it.uid === selected) : undefined;
		return unit ? { npc: NPC.get(unit.id)!, power: unit.power ?? ([1, 1] as const) } : scouting ? raider : null;
	});
	$effect(() => {
		if (stage) stage.selected = chosen || beast ? selected : null;
	});
	/** Em đang chọn chưa đứng đúng tuyến thì thắp sáng hai hàng hợp với em ấy. */
	$effect(() => {
		const line = phase === 'plan' && chosen?.mine ? ENTRY.get(chosen.piece.id)!.line : null;
		stage?.setHint(line && !LINE_ROWS[line].includes(chosen!.piece.r) ? line : null);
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
			scouting = false;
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
	const mood = $derived<Mood>(phase === 'fight' ? 'fight' : phase === 'result' && ended && !ended.outcome.draw ? (ended.outcome.won ? 'won' : 'lost') : 'plan');

	function onKey(event: KeyboardEvent): void {
		if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || (event.target as HTMLElement).closest('input, textarea')) return;
		const key = event.key.toLowerCase();
		// Sổ tay và menu tự lo phím Esc của chúng
		if (book || ledger || menu) return;
		if (key === 'escape' && yards) {
			yards = false;
			return;
		}
		if (key === 'escape') {
			help = quitting = opening = placing = scouting = false;
			selected = peek = null;
			return;
		}
		if (help || quitting || opening || yards || !game || phase === 'over') return;
		if (key === 'd') rerollShop();
		else if (key === 'f') learn();
		else if (key === 'e' && chosen?.mine) sellPiece(chosen.piece.uid);
		else if (key === ' ' && !(event.target as HTMLElement).closest('button')) {
			event.preventDefault();
			if (phase === 'plan') go();
			else if (phase === 'result') next();
		} else if (offer && !tucked && key >= '1' && key <= '9') take(Number(key) - 1);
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

<div class="game" class:playing={game} class:live>
	<Arena {arena} field={canvasBox} {mood} streak={me?.streak} interest={me ? interest(me.gold) : INTEREST_MAX} />
	<h1 class="sr-only">{t('Cờ Kivotos', 'キヴォトスチェス')}</h1>

	<aside class="left">
		{#if game}
			<TraitList {traits} {units} {progress} {placed} {owned} roster={game.roster} compact={busy && meter.length > 0 && traits.some((it) => it.tier)} />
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
		{/if}
	</aside>

	<div class="table">
		{#if game}
			<div class="status" class:bossing={kind === 'boss' && phase !== 'result'}>
				{#if kind === 'boss' && raider && phase !== 'result'}
					<RaidBar npc={raider.npc} hp={raider.npc.hp * raider.power[0]} battle={() => (phase === 'fight' ? (stage?.battle ?? null) : null)} onOpen={scout} />
				{/if}
				{#if stepNow}<RoundBoard steps={track} now={stepNow} {units} bossing={kind === 'boss' && phase !== 'result'} onScout={scout} />{/if}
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
					at={chosen.piece.r >= 0 ? chosen.piece : null}
					live={gauge}
					onSell={() => sellPiece(chosen.piece.uid)}
					onClose={() => (selected = null)}
				/>
			</div>
		{:else if beast}
			<div class="info" transition:fly={{ y: 16, ...slide }}>
				{#key beast.npc.id}<NpcCard npc={beast.npc} power={beast.power} live={gauge} onClose={() => ((selected = null), (scouting = false))} />{/key}
			</div>
		{:else if peek !== null && units.get(peek) && (me?.shop.includes(peek) || offer?.options.some((it) => it.kind === 'unit' && it.id === peek))}
			<div class="info" transition:fly={{ y: 16, ...slide }}>
				{#key peek}<UnitCard unit={units.get(peek)!} {units} star={1} hearts={0} mine={false} sellable={false} onSell={() => {}} onClose={() => (peek = null)} />{/key}
			</div>
		{/if}

		{#if offer && me && !tucked && !opening}
			<div class="offer" transition:fade={{ duration: 180 }}>
				<OfferPanel {offer} {units} fits={(it) => fits(me, it)} holding={(id) => holdingOf(me, id)} {peek} onPick={take} onPeek={(id) => ([peek, selected, scouting] = [peek === id ? null : id, null, false])} onHide={() => (tucked = true)} />
			</div>
		{/if}
		{#if phase === 'result' && ended && game && me && stepNow}
			<div class="report" out:fade={{ duration: 180 }}>
				<ResultPanel {...ended} {me} {units} step={stepNow} next={game.over ? null : stepNext} over={game.over} {nameOf} onNext={next} />
			</div>
		{/if}
		{#if toast}<p class="toast" role="status" transition:fly={{ y: 10, duration: 220 }}><b>{t('Arona', 'アロナ')}</b>{toast}</p>{/if}
	</div>

	{#if game}
		<div class="tools">
			<button type="button" class="tile yard" onclick={() => (yards = true)}><Palette size={25} /><span>{t('Sân đấu', 'ステージ')}</span></button>
			<button type="button" class="tile yard" onclick={() => (help = true)}><CircleQuestionMark size={25} /><span>{t('Cách chơi', '遊び方')}</span></button>
			<button type="button" class="tile" onclick={() => openBook()} title={t('Sổ tay Trường - Khoa', '学園と学科の一覧')}><BookOpen size={25} /><span>{t('Sổ tay', '学科')}</span></button>
			<GameMenu bind:open={menu} onYards={() => (yards = true)} onHelp={() => (help = true)} onQuit={() => (quitting = true)} />
		</div>
	{/if}

	{#if game && me}
		<section class="shop" aria-label={t('Tuyển sinh', '生徒募集')}>
			<button type="button" class="level" onclick={() => (ledger = true)} title={t('Mở sổ chi tiêu của Yuuka', 'ユウカの家計簿を開く')}>
				<span class="ring" style:--p="{me.level < MAX_LEVEL ? (me.xp / XP_NEED[me.level]) * 100 : 100}%" aria-hidden="true"><b>{me.level}</b></span>
				<span class="lvl">
					<b>{t('Sensei cấp', '先生 Lv.')} {me.level}</b>
					<small>{#if me.level < MAX_LEVEL}<strong>{me.xp}</strong>/{XP_NEED[me.level]} EXP{:else}{t('Cấp cao nhất', '最大レベル')}{/if}</small>
				</span>
				<span class="vital" class:low={me.hp <= 50} class:dire={me.hp <= 25}>
					<ItemIcon name="ap" size={34} /><b>AP</b>
					<i aria-hidden="true"><u style:width="{(Math.max(0, me.hp) / START_HP) * 100}%"></u></i>
					<strong>{Math.max(0, me.hp)}</strong>
				</span>
				<span class="odds" aria-label={t('Tỉ lệ gặp học sinh theo giá tuyển', '募集費用ごとの出現率')}>
					{#each ODDS[me.level] as chance, i (i)}<i class:none={!chance} style:--cost={COST_COLOR[(i + 1) as Cost]}>{chance}%</i>{/each}
				</span>
			</button>
			<div class="actions">
				<button type="button" class="act xpbuy lg-press" disabled={me.gold < XP_COST || me.level >= MAX_LEVEL} onclick={learn}>
					<ItemIcon name="report" size={38} />
					<span><b class="full">{t('Viết báo cáo', 'レポート')}</b><b class="brief" aria-hidden="true">{t('Báo cáo', 'レポート')}</b><small>+{XP_GAIN} EXP <kbd>F</kbd></small></span>
					<em><ItemIcon name="credit" size={29} />{XP_COST}</em>
				</button>
				<button type="button" class="act roll lg-press" disabled={me.gold < REROLL_COST && !me.freeRolls} onclick={rerollShop}>
					<RefreshCw size={25} strokeWidth={2.6} />
					<span>{t('Tuyển lại', '再募集')}<small>{t('Đổi học sinh', '生徒を入れ替え')} <kbd>D</kbd></small></span>
					{#if me.freeRolls}<em class="free" title={t(`Còn ${me.freeRolls} vé tuyển lại`, `再募集チケット${me.freeRolls}枚`)}><ItemIcon name="ticket" size={30} />×{me.freeRolls}</em>{:else}<em><ItemIcon name="credit" size={29} />{REROLL_COST}</em>{/if}
				</button>
			</div>
			<div class="cards" class:locked={me.locked}>
				{#each me.shop as id, i (i)}
					<div class="slot" class:wing={i === WING_SLOT}>
						{#if i === WING_SLOT}<span class="sp">Special</span>{/if}
						{#key id}
							<div class="deal" in:fly={{ y: 18, delay: i * 35, ...slide }}>
								<ShopCard
									unit={id === null ? null : (units.get(id) ?? null)}
									{units}
									ready={canBuy(me, id)}
									short={id !== null && me.gold < ENTRY.get(id)!.cost}
									holding={holdingOf(me, id)}
									peeking={peek !== null && peek === id}
									onBuy={() => buyAt(i)}
									onPeek={() => ([peek, selected] = [peek === id ? null : id, null])}
								/>
							</div>
						{/key}
					</div>
				{/each}
				{#if me.shop.length === WING_SLOT}
					<div class="slot wing">
						<span class="sp">Special</span>
						<div class="soon"><LockKeyhole size={20} /><span>{t(`Mở ở cấp ${WING_LEVELS[0]}`, `Lv.${WING_LEVELS[0]}で開放`)}</span></div>
					</div>
				{/if}
			</div>
			<div class="gold">
				<button type="button" class="purse" onclick={() => (ledger = true)} title={t('Mở sổ chi tiêu của Yuuka', 'ユウカの家計簿を開く')}>
					<ItemIcon name="credit" size={44} /><b class:many={me.gold > 99}>{me.gold}</b>
				</button>
				<button type="button" class="lock" aria-pressed={me.locked} onclick={() => act((g) => (g.players[0].locked = !g.players[0].locked))} title={t('Giữ các em này cho nhiệm vụ sau', '次の任務まで募集リストをキープ')}>
					{#if me.locked}<LockKeyhole size={20} strokeWidth={2.4} />{:else}<LockKeyholeOpen size={20} strokeWidth={2.4} />{/if}<span>{t('Giữ', 'キープ')}</span>
				</button>
				<p>
					<span class="pips" aria-hidden="true">{#each { length: INTEREST_MAX }, i (i)}<i class:on={interest(me.gold) > i}></i>{/each}</span>
					<span class="cafe">{t('Cafe', 'カフェ')} +{interest(me.gold)}</span>
					{#if Math.abs(me.streak) > 1}<span class="streak" class:cold={me.streak < 0}>{me.streak > 0 ? t(`thắng ${me.streak}`, `${me.streak}連勝`) : t(`thua ${-me.streak}`, `${-me.streak}連敗`)}</span>{/if}
				</p>
			</div>
			{#if phase === 'fight'}
				<div class="fighting"><Swords size={24} /><span>{t('Đang giao chiến', '戦闘中')}</span></div>
			{:else if phase === 'result'}
				<button type="button" class="ready lg-press" onclick={next}><span class:long={game.over}>{game.over ? t('Xem kết quả', '結果を見る') : t('Tiếp tục', '次へ')}</span><ChevronRight size={28} strokeWidth={3} /></button>
			{:else}
				<button type="button" class="ready lg-press" disabled={phase !== 'plan' || !stage || (!offer && !isRest(game.round) && me.pieces.length === 0)} onclick={go}>
					{#if offer}<StepMark size={28} strokeWidth={2.4} /><span class="long">{offerName(offer.kind)}</span>
					{:else if isRest(game.round)}<span>{t('Tiếp tục', '次へ')}</span><ChevronRight size={28} strokeWidth={3} />
					{:else}<Swords size={30} strokeWidth={2.4} /><span>{t('Xuất kích', '出撃')}</span>{/if}
				</button>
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

	{#if view}
		<div class="veil" class:clear={yards} class:fit={view === 'help' || view === 'drawn'} transition:fade={{ duration: 200 }}>
			{#key view}
				<div class="panel lg-pane {view}" role={view === 'start' ? 'region' : 'dialog'} aria-modal={view === 'start' ? undefined : 'true'} aria-label={viewName} in:scale={pop}>
					{#if view === 'yards'}
						<ArenaPicker {arena} onPick={pickArena} onClose={() => (yards = false)} />
					{:else if view === 'help'}
						<HowTo onClose={() => (help = false)} />
					{:else if view === 'quit'}
						<h2>{t('Bỏ ván này?', 'ゲームをやめますか？')}</h2>
						<p>{t('Ván đang chơi sẽ mất và không khôi phục được.', '進行中のゲームは失われ、元に戻せません。')}</p>
						<div class="choice">
							<button type="button" class="soft lg-press" onclick={() => (quitting = false)}>{t('Chơi tiếp', '続ける')}</button>
							<button type="button" class="main lg-press" onclick={quit}>{t('Bỏ ván', 'やめる')}</button>
						</div>
					{:else if view === 'drawn' && game}
						<DrawnPanel {game} {units} onGroup={openBook} onStart={() => (opening = false)} />
					{:else if view === 'over' && me}
						<Trophy size={46} color={me.place === 1 ? '#ffd45e' : '#ffb3d3'} />
						<h2>{me.place === 1 ? t('Vô địch!', '優勝！') : t(`Hạng ${me.place}`, `第${me.place}位`)}</h2>
						<p>
							{#if me.hp > 0 && (game?.round ?? 1) >= LAST_ROUND}{t(`Sensei đã đi hết ${LAST_ROUND} nhiệm vụ và còn ${me.hp} AP. Ai còn nhiều AP hơn thì xếp trên.`, `先生は全${LAST_ROUND}任務を完走しました。残りAPは${me.hp}。残りAPが多いほど上位になります。`)}
							{:else if me.place === 1}{t('Sensei là người cuối cùng còn trụ lại Kivotos.', '先生はキヴォトスで最後まで勝ち残りました。')}
							{:else}{t(`Sensei cạn AP ở nhiệm vụ ${roundName(game?.round ?? 1)}.`, `任務${roundName(game?.round ?? 1)}で先生のAPが尽きました。`)}{/if}
						</p>
						<div class="team">
							{#each fielded(me) as it (it.uid)}<span style:--cost={COST_COLOR[ENTRY.get(it.id)!.cost]}><img src={getStudentIconUrl(it.id)} alt={units.get(it.id)?.student.baseName} /><small>{'★'.repeat(it.star)}</small></span>{/each}
						</div>
						<div class="choice"><button type="button" class="main lg-press" onclick={() => begin(null)}>{t('Chơi ván mới', 'もう一度遊ぶ')}</button></div>
					{:else}
						<StartScreen {units} {saved} {ready} {broken} onNew={() => begin(null)} onResume={() => begin(saved)} onHelp={() => (help = true)} onYards={() => (yards = true)} onLedger={() => (ledger = true)} />
					{/if}
				</div>
			{/key}
		</div>
	{/if}
	{#if book && game}
		<div class="veil top" transition:fade={{ duration: 180 }}>
			<TraitBook {units} open={game.open} roster={game.roster} {owned} active={traits} focus={bookAt} onClose={() => (book = false)} />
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
		/* Khoảng đệm phía trên của trang, xem +layout.svelte */
		--above: 72px;
		/* Hai cột bên bằng nhau thì bàn cờ nằm đúng giữa màn hình */
		--side: 226px;
		--gap: 14px;
		grid-template: 'left table tools' minmax(0, 1fr) 'shop shop shop' auto / var(--side) minmax(0, 1fr) var(--side);
		gap: 8px var(--gap);
		height: calc(100dvh - 72px);
		padding: 6px 20px 14px;
		color: #fff3f9;
		user-select: none;
		-webkit-user-select: none;
	}
	.live {
		--above: 0px;
		height: 100dvh;
		padding-top: 14px;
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
	.table {
		grid-area: table;
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	/* Thanh nhiệm vụ */
	.status {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-height: 40px;
		font-size: 16px;
		pointer-events: none;
	}
	.status > :global(*) {
		pointer-events: auto;
	}
	/* Bốn nút chức năng ở góc phải: biểu tượng to, có chữ bên dưới */
	.tools {
		grid-area: tools;
		position: relative;
		z-index: 2;
		display: flex;
		align-self: start;
		justify-self: end;
		gap: 8px;
	}
	/* Mở menu thì tấm che của nó phủ lên mọi thứ khác */
	.tools:has(:global([aria-expanded='true'])) {
		z-index: 30;
	}
	.tools :global(.tile) {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 4px;
		width: 78px;
		height: 64px;
		border-radius: 18px;
		background: linear-gradient(180deg, rgb(74 52 116 / 0.88), rgb(28 16 54 / 0.9));
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2), 0 8px 20px -10px rgb(10 2 24 / 0.8);
		font-size: 14px;
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
		cursor: pointer;
		transition: filter 200ms;
	}
	.tools :global(.tile > svg) {
		color: #ffb3d6;
	}
	.tools :global(.tile:is(:hover, [aria-expanded='true'])) {
		filter: brightness(1.35);
	}

	.field {
		position: relative;
		flex: 1;
		/* Lấn lên dưới thanh trạng thái cho bàn to thêm; hàng địch cuối hiếm khi cao tới đó */
		margin-top: -49px;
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
	/* Số quân đang ra sân nằm ngay trên nút Xuất kích */
	.cap {
		position: absolute;
		/* Màn rất rộng thì cửa hàng không kéo hết chiều ngang, nút Xuất kích lùi vào theo nó */
		right: calc(max(0px, (100vw - 40px - 1480px) / 2) - var(--side) - var(--gap));
		bottom: 88px;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		width: var(--side);
		pointer-events: none;
	}
	.cap span {
		flex: 1 0 auto;
		padding: 5px 12px;
		border-radius: 99px;
		background: rgb(30 14 52 / 0.84);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2);
		color: rgb(255 235 246 / 0.92);
		font-size: 15px;
		font-weight: 700;
		text-align: center;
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
		height: 44px;
		padding: 0 18px;
		border-radius: 99px;
		background: rgb(30 14 52 / 0.84);
		box-shadow: inset 0 0 0 1px #ffcf5a;
		color: #ffe6a3;
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
	}
	.podium[aria-pressed='true'] {
		background: #ffcf5a;
		color: #2b1500;
	}
	/* Nằm trong cột bên phải, phía trên nút Xuất kích, nên không che bàn cờ. Màn thấp thì phủ lên bốn nút góc phải */
	.info {
		position: absolute;
		top: 0;
		right: calc(-1 * var(--side) - var(--gap));
		z-index: 6;
		width: 336px;
		max-height: calc(100% - 84px);
		overflow-y: auto;
		scrollbar-width: thin;
		scrollbar-color: rgb(255 224 242 / 0.32) transparent;
		border-radius: 22px;
		/* Có lúc nằm đè lên bảng chọn quà, nền phải đủ đậm để chữ phía sau không lộ qua */
		background: rgb(42 24 74 / 0.95);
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

	/* Khu tuyển sinh: cấp Sensei và AP bên trái, sáu thẻ ở giữa, Credit và hai nút mua bên phải; nút ra trận đứng riêng phía trên */
	.shop {
		grid-area: shop;
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template: 'level cards gold' auto 'level cards actions' minmax(0, 1fr) / 232px minmax(0, 1fr) 236px;
		gap: 9px 16px;
		height: 222px;
		width: min(100%, 1480px);
		margin: 0 auto;
		padding: 14px;
		border-radius: 26px;
		/* Kính giả: bàn cờ ngay phía trên vẽ lại liên tục, làm mờ nền thật ở đây tốn gần nửa số khung hình */
		background: linear-gradient(180deg, rgb(74 52 116 / 0.86), rgb(28 16 54 / 0.94));
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2), var(--lg-inner-glow), var(--lg-shadow-float);
	}
	.level {
		grid-area: level;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-content: space-between;
		align-items: center;
		gap: 5px 12px;
		text-align: left;
	}
	:is(.level, .purse) {
		border-radius: 14px;
		cursor: pointer;
	}
	:is(.level, .purse):hover {
		filter: brightness(1.15);
	}
	/* Vành quanh số cấp đầy dần theo EXP, như vầng hào quang */
	.ring {
		display: grid;
		place-items: center;
		width: 58px;
		height: 58px;
		border-radius: 50%;
		background: radial-gradient(#33205e 60%, transparent 62%), conic-gradient(#6fd0ff, #a98bff var(--p), rgb(255 224 242 / 0.18) 0);
		box-shadow: 0 0 14px -3px #7fb6ff;
	}
	.ring b {
		font-size: 26px;
		font-weight: 900;
	}
	.lvl {
		display: grid;
		line-height: 1.25;
		white-space: nowrap;
	}
	.lvl b {
		font-size: 19px;
	}
	.lvl small {
		color: #d9cdf2;
		font-size: 16px;
	}
	.lvl strong {
		color: #9fdcff;
	}
	/* AP là thể lực của Sensei, cạn là bị loại: xanh, vàng rồi đỏ dần */
	.vital {
		--ink: #a9ffd0;
		--fill: linear-gradient(180deg, #8ff5bd, #3fce8b);
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 8px;
		height: 42px;
		padding: 0 12px 0 8px;
		border-radius: 14px;
		background: rgb(14 5 28 / 0.55);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.16);
		color: var(--ink);
	}
	.low {
		--ink: #ffe08a;
		--fill: linear-gradient(180deg, #ffe07a, #f5a93a);
	}
	.dire {
		--ink: #ffb0b8;
		--fill: linear-gradient(180deg, #ff8f9c, #ee3f5c);
	}
	.vital b {
		font-size: 15px;
		font-weight: 800;
	}
	.vital i {
		flex: 1;
		overflow: hidden;
		height: 12px;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.16);
	}
	.vital u {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--fill);
		transition: width 700ms var(--lg-spring-smooth);
	}
	.vital strong {
		font-size: 23px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
	}
	/* Tỉ lệ gặp: mỗi ô mang màu của mức giá, trùng màu chân thẻ */
	.odds {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 4px;
	}
	.odds i {
		border-radius: 7px;
		background: color-mix(in srgb, var(--cost) 24%, rgb(20 8 38 / 0.6));
		box-shadow: inset 0 -2px var(--cost);
		color: color-mix(in srgb, var(--cost) 70%, #fff);
		font-size: 14px;
		font-style: normal;
		font-weight: 700;
		line-height: 25px;
		text-align: center;
	}
	.odds .none {
		opacity: 0.4;
	}
	.actions {
		grid-area: actions;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-auto-rows: minmax(0, 1fr);
		gap: 8px;
	}
	.act {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 7px 0 10px;
		border-radius: 15px;
		background: linear-gradient(180deg, #4d9df0, #2f6cc9);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.35);
		color: #fff;
		font-size: 17px;
		font-weight: 800;
		line-height: 1.2;
		text-align: left;
		white-space: nowrap;
		cursor: pointer;
	}
	/* Hai biểu tượng to nhỏ khác nhau, cho chung một ô để chữ thẳng hàng */
	.act > :global(:first-child) {
		flex: none;
		width: 38px;
		margin-inline: -4px;
		object-fit: contain;
	}
	.act b {
		font-weight: inherit;
	}
	.brief {
		display: none;
	}
	.act small {
		display: block;
		font-size: 14px;
		font-weight: 600;
		opacity: 0.88;
	}
	.roll {
		background: linear-gradient(180deg, #ffdb7a, #f2b134);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.6);
		color: #3a1f00;
	}
	kbd {
		margin-left: 2px;
		padding: 0 5px;
		border-radius: 5px;
		box-shadow: inset 0 0 0 1.5px currentColor;
		font: inherit;
		font-size: 13px;
		font-weight: 800;
	}
	@media (hover: none) {
		kbd {
			display: none;
		}
	}
	.act em {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-width: 54px;
		height: 34px;
		margin-left: auto;
		padding: 0 7px 0 5px;
		border-radius: 10px;
		background: rgb(20 8 38 / 0.62);
		color: #ffe08a;
		font-size: 19px;
		font-style: normal;
		font-weight: 900;
	}
	.act .free {
		color: #bff4ff;
	}
	.act:disabled {
		filter: saturate(0.35) brightness(0.62);
		cursor: not-allowed;
	}
	.cards {
		grid-area: cards;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr)) minmax(0, 1.17fr);
		gap: 10px;
		border-radius: 18px;
	}
	.cards.locked {
		outline: 2px solid #ffd45e;
		outline-offset: 4px;
	}
	.slot {
		position: relative;
		min-width: 0;
		min-height: 0;
	}
	.deal {
		height: 100%;
	}
	/* Ô thứ sáu chỉ có Special: tách riêng bằng dải xanh ở cạnh trái, như màu Special trong trò chơi */
	.slot.wing {
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr);
		border-radius: 17px;
		background: linear-gradient(180deg, #45a6f2, #2468b8);
	}
	.sp {
		display: grid;
		place-items: center;
		color: #fff;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.05em;
		writing-mode: vertical-rl;
		rotate: 180deg;
	}
	.soon {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 6px;
		margin: 2px 2px 2px 0;
		border-radius: 15px;
		background: rgb(24 26 74 / 0.86);
		color: #bfe2ff;
		font-size: 14px;
		font-weight: 600;
		line-height: 1.25;
		text-align: center;
	}
	.gold {
		grid-area: gold;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		align-content: center;
		gap: 3px 8px;
	}
	.purse {
		display: flex;
		align-items: center;
		gap: 7px;
	}
	.purse .many {
		font-size: 27px;
	}
	.purse b {
		color: #ffd45e;
		font-size: 34px;
		font-weight: 900;
		line-height: 1.1;
	}
	.gold p {
		display: flex;
		align-items: center;
		gap: 6px;
		grid-column: 1 / -1;
		color: #ffe6a3;
		font-size: 14px;
		white-space: nowrap;
	}
	.pips {
		display: inline-flex;
		gap: 3px;
	}
	.pips i {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: rgb(255 224 242 / 0.22);
	}
	.pips .on {
		background: #ffd45e;
	}
	.streak {
		margin-left: auto;
		color: #ffab7d;
		font-weight: 700;
	}
	.cold {
		color: #9ccfff;
	}
	.lock {
		display: flex;
		align-items: center;
		gap: 7px;
		height: 44px;
		padding: 0 18px 0 14px;
		border-radius: 14px;
		background: rgb(255 224 242 / 0.14);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.18);
		font-size: 16px;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	.lock:hover {
		background: rgb(255 224 242 / 0.22);
	}
	.lock[aria-pressed='true'] {
		background: #ffd45e;
		color: #2b1500;
	}
	/* Nút ra trận đứng riêng ở góc phải, ngay trên cửa hàng */
	:is(.ready, .fighting) {
		position: absolute;
		right: 0;
		bottom: calc(100% + 12px);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 11px;
		width: var(--side);
		height: 68px;
		border-radius: 22px;
		font-weight: 800;
		white-space: nowrap;
	}
	.ready {
		background: linear-gradient(180deg, #ffb0d4, #f7749f);
		box-shadow: inset 0 1px 1px rgb(255 255 255 / 0.65), 0 12px 28px -8px rgb(120 20 70 / 0.75);
		color: #2a0a1c;
		font-size: 26px;
		cursor: pointer;
	}
	.ready .long {
		font-size: 22px;
	}
	.ready:disabled {
		filter: saturate(0.3) brightness(0.75);
		cursor: not-allowed;
	}
	.fighting {
		height: 52px;
		background: rgb(30 14 52 / 0.86);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2);
		color: #ffcfe2;
		font-size: 17px;
	}
	.fighting > :global(svg) {
		animation: clash 1.1s ease-in-out infinite;
	}
	@keyframes clash {
		50% {
			transform: rotate(-9deg) scale(1.14);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.fighting > :global(svg) {
			animation: none;
		}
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

	/* Bảng chọn quà nằm giữa sân, cửa hàng bên dưới vẫn dùng được */
	.offer {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: grid;
		place-items: safe center;
		overflow-y: auto;
		padding: 62px 6px 10px;
		scrollbar-width: none;
	}

	/* Báo cáo sau trận: nằm dưới thanh vòng đấu, sân thấp quá thì phủ lên nó */
	.report {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: grid;
		place-items: center;
		grid-template-rows: minmax(0, 1fr);
		padding: 48px 6px 4px;
		pointer-events: none;
	}
	@media (max-height: 859px) {
		.report:has(:global(.notes)) {
			padding-top: 0;
		}
	}
	@media (max-height: 759px) {
		.report {
			align-items: end;
			padding-top: 0;
		}
	}
	.report > :global(*) {
		pointer-events: auto;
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
	@media (min-width: 768px) {
		/* Hết ván thì thanh điều hướng hiện lại, nằm trên lớp này */
		.playing:not(.live) .veil:not(.top) {
			padding-top: 78px;
		}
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
	.panel.start {
		width: min(100%, 560px);
	}
	.panel:is(.yards, .help, .drawn) {
		width: min(100%, 1040px);
	}
	/* Bảng dài: phần giữa tự cuộn, tiêu đề và nút bấm luôn nằm trong màn hình */
	.veil.fit {
		grid-template-rows: minmax(0, 1fr);
	}
	.panel:is(.help, .drawn) {
		grid-template-rows: auto minmax(0, 1fr) auto;
		max-height: 100%;
		gap: 14px;
		padding-block: 22px;
	}
	.panel h2 {
		font-size: 34px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	.panel p {
		font-size: 16px;
		text-wrap: balance;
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

	@media (min-width: 1100px) {
		/* Màn mở đầu chừa sẵn chỗ cho cửa hàng, để lúc vào ván sân đấu không đổi khung */
		.game:not(.playing) {
			grid-template-rows: minmax(0, 1fr) 204px;
		}
		.bossing {
			justify-content: flex-start;
		}
	}
	@media (min-width: 1100px) and (min-height: 860px) {
		.info {
			top: 76px;
			max-height: calc(100% - 160px);
		}
	}
	@media (min-width: 1700px) {
		.info {
			width: 380px;
		}
	}
	@media (min-width: 1100px) and (max-height: 859px) {
		.shop {
			gap: 6px 16px;
			height: 204px;
			padding: 12px 14px;
		}
		.act {
			line-height: 1.15;
		}
	}
	@media (min-width: 1100px) and (max-width: 1379px) {
		/* Chỗ hẹp dần: bốn nút góc phải chỉ còn biểu tượng */
		.tools :global(.tile) {
			width: 52px;
			height: 52px;
			border-radius: 16px;
		}
		.tools :global(.tile span) {
			position: absolute;
			overflow: hidden;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
	}
	@media (min-width: 1100px) and (max-width: 1279px) {
		.game {
			--side: 206px;
			--gap: 10px;
			grid-template-columns: 226px minmax(0, 1fr) var(--side);
			padding-inline: 14px;
		}
		.shop {
			grid-template-columns: 206px minmax(0, 1fr) 206px;
			column-gap: 12px;
		}
		.cap span {
			padding-inline: 6px;
		}
		kbd {
			display: none;
		}
		.act {
			gap: 6px;
			padding: 0 6px 0 8px;
			font-size: 15px;
		}
		.act > :global(:first-child) {
			width: 30px;
			margin-inline: -3px;
		}
		.act em {
			min-width: 48px;
			font-size: 17px;
		}
		.cards {
			gap: 7px;
		}
	}
	/* Màn hẹp: xếp dọc, Trường - Khoa thành một hàng cuộn ngang cạnh các nút chức năng */
	@media (max-width: 1099px) {
		.game {
			grid-template: 'left tools' auto 'table table' minmax(0, 1fr) 'shop shop' auto / minmax(0, 1fr) auto;
			gap: 6px 8px;
			padding: 4px 12px 10px;
		}
		.live {
			padding: max(8px, env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom));
		}
		.meter {
			display: none;
		}
		.shop {
			grid-template: 'level level gold' auto 'cards cards cards' 122px 'actions ready ready' 58px / minmax(0, 1.2fr) minmax(0, 0.12fr) auto;
			gap: 8px 10px;
			height: auto;
			padding: 10px;
			border-radius: 22px;
		}
		.actions {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.level {
			grid-template-columns: auto auto minmax(0, 1fr);
		}
		.vital {
			grid-column: auto;
			max-width: 320px;
		}
		.odds {
			display: none;
		}
		:is(.ready, .fighting) {
			grid-area: ready;
			position: static;
			width: auto;
			height: auto;
			border-radius: 18px;
		}
		.tools :global(.tile) {
			height: 58px;
		}
		.field {
			margin-top: 0;
		}
		.offer {
			padding: 6px 0;
		}
		.podium {
			top: 92px;
			bottom: auto;
			left: 0;
			height: 40px;
		}
		.cap {
			top: 92px;
			right: 0;
			bottom: auto;
			display: grid;
			justify-items: end;
			width: auto;
		}
		.info {
			top: auto;
			right: 0;
			bottom: 4px;
			left: 0;
			width: auto;
			max-width: 420px;
			max-height: calc(100% - 8px);
			margin: 0 auto;
		}
	}
	@media (max-width: 767px) {
		/* Chừa chỗ cho thanh điều hướng ở đáy, kẻo nút bấm nằm lọt xuống dưới nó */
		.playing:not(.live) .veil:not(.top) {
			padding-bottom: 92px;
		}
		.game {
			--above: 8px;
			height: calc(100dvh - 84px - env(safe-area-inset-bottom));
			padding: 0 8px 6px;
		}
		.live {
			--above: 0px;
			height: 100dvh;
			padding: max(8px, env(safe-area-inset-top)) 8px calc(8px + env(safe-area-inset-bottom));
		}
		.status {
			flex-wrap: wrap;
			min-height: 36px;
			gap: 6px;
		}
		.status > :global(.raid) {
			order: 3;
		}
		/* Che luôn cửa hàng cho đủ chỗ đọc */
		.report {
			position: fixed;
			z-index: 25;
			padding: max(8px, env(safe-area-inset-top)) 8px calc(8px + env(safe-area-inset-bottom));
			background: rgb(14 5 28 / 0.55);
			align-items: center;
			pointer-events: auto;
		}
		/* Thanh boss chiếm thêm một hàng, đẩy số quân xuống dưới nó */
		.cap,
		.podium {
			top: 44px;
		}
		.bossing ~ :is(.cap, .podium) {
			top: 116px;
		}
		/* Đã có trong nút Menu */
		.tools .yard {
			display: none;
		}
		.tools {
			gap: 6px;
		}
		.tools :global(.tile) {
			width: 46px;
			height: 46px;
			border-radius: 15px;
		}
		.tools :global(.tile span) {
			position: absolute;
			overflow: hidden;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
		.shop {
			grid-template-rows: auto 104px 58px;
		}
		.cards {
			gap: 4px;
		}
		/* Hai Special của đối thủ đứng giữa mép trên, nút và số quân nép sang hai góc */
		.podium {
			gap: 5px;
			padding-inline: 10px;
		}
		/* Ô quá hẹp cho dải dọc: chữ Special nằm ngang ở đầu ô */
		.slot.wing {
			grid-template: 17px minmax(0, 1fr) / minmax(0, 1fr);
			border-radius: 13px;
		}
		.sp {
			font-size: 13px;
			letter-spacing: -0.03em;
			writing-mode: horizontal-tb;
			rotate: none;
		}
		.soon {
			margin: 0 2px 2px;
			border-radius: 11px;
			font-size: 13px;
		}
		/* Cấp và AP xếp hai hàng cạnh vành EXP */
		.level {
			grid-template-columns: auto minmax(0, 1fr);
			gap: 2px 9px;
		}
		.ring {
			grid-row: span 2;
			width: 50px;
			height: 50px;
		}
		.ring b {
			font-size: 23px;
		}
		/* Số cấp đã nằm trong vành */
		.lvl b {
			display: none;
		}
		.lvl small {
			padding-left: 3px;
			font-size: 15px;
			font-weight: 600;
		}
		.vital {
			gap: 6px;
			height: 26px;
			padding: 0 8px 0 5px;
			border-radius: 9px;
		}
		.vital :global(img) {
			height: 25px !important;
		}
		.purse :global(img) {
			height: 36px !important;
		}
		.vital b {
			display: none;
		}
		.vital i {
			height: 9px;
		}
		.vital strong {
			font-size: 18px;
		}
		.gold p {
			display: none;
		}
		.purse b {
			font-size: 28px;
		}
		.lock {
			width: 44px;
			padding: 0;
			justify-content: center;
		}
		.lock span {
			position: absolute;
			overflow: hidden;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
		/* Tên nút ở trên, giá ở dưới */
		.actions {
			gap: 6px;
		}
		.act {
			flex-direction: column;
			justify-content: center;
			gap: 3px;
			padding: 0 4px;
			font-size: 15px;
		}
		.act > :global(:first-child),
		.act small,
		.full {
			display: none;
		}
		.brief {
			display: inline;
		}
		.act em {
			min-width: 0;
			height: 25px;
			margin: 0;
			padding: 0 9px 0 6px;
			font-size: 16px;
		}
		.act em :global(img) {
			height: 23px !important;
		}
		.fighting {
			gap: 6px;
			font-size: 15px;
		}
		.ready {
			font-size: 21px;
		}
		.ready .long {
			font-size: 18px;
		}
		.sellzone {
			flex-wrap: wrap;
			align-content: center;
			padding: 12px;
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
