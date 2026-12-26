<!--
  Xếp đội như trong trò chơi: 4 đội, mỗi đội 4 Striker + 2 Special ở hai khu riêng.
  Mỗi chỗ đứng là một ngôi sao, trong từng khu nối thành chòm sao; cả đội đứng nghỉ bằng nhân vật 3D.
-->
<script lang="ts">
	import type { PageProps } from './$types';
	import { onMount, tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { fade, fly } from 'svelte/transition';
	import { MediaQuery } from 'svelte/reactivity';
	import { Copy, IdCard, Link2, LockKeyhole, Pencil, Plus, RadioTower, Swords, Trash2, Undo2, UserPlus, WandSparkles, X } from 'lucide-svelte';
	import { afterNavigate, goto, snapshot } from '$app/navigation';
	import { page } from '$app/state';
	import { droplet } from '#lib/actions/droplet';
	import { modalLayer } from '#lib/actions/modal-layer';
	import { ChibiLibrary } from '#lib/client/chibi-library';
	import { FieldStage } from '#lib/client/field-stage';
	import { PickupStage } from '#lib/client/pickup-stage';
	import StudentPicker from '#lib/components/students/team/StudentPicker.svelte';
	import TeamAnalysis from '#lib/components/students/team/TeamAnalysis.svelte';
	import TypeIcon from '#lib/components/students/TypeIcon.svelte';
	import GlassLayer from '#lib/components/ui/GlassLayer.svelte';
	import { getStudentIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import { EMPTY_FILTER } from '#lib/core/catalog-url';
	import { ARMOR_META, BULLET_META, POSITION_META, ROLE_META, SQUAD_META } from '#lib/core/combat-meta';
	import {
		autoFill,
		EMPTY_TEAM,
		NAME_MAX,
		serializeBook,
		SLOTS,
		TEAM_COUNT,
		TEAMS_COOKIE,
		teamSearch,
		type Team
	} from '#lib/core/formation';
	import { ARMOR_ORDER } from '#lib/core/type-chart';
	import type { ArmorType, SquadType, StudentFilterQuery, StudentSummary } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';
	import { prefersReducedMotion, SPRING_SMOOTH } from '#lib/motion';

	let { data }: PageProps = $props();

	const calm = prefersReducedMotion();
	const narrow = new MediaQuery('max-width: 1099px', false);
	/** Độ cao thấp của từng ngôi sao, tính theo bề ngang một chỗ đứng. */
	const DIP = [0.01, 0.12, 0.01, 0.12, 0.01, 0.12];
	const ZONES = [
		{ squad: 'Main', icon: Swords, note: { vi: 'Trực tiếp ra trận', ja: '戦場で直接戦う' } },
		{ squad: 'Support', icon: RadioTower, note: { vi: 'Hỗ trợ từ xa', ja: '後方支援' } }
	] as const;

	/* ---------- Dữ liệu đội ---------- */
	// Chỉ lấy lúc mở trang; sau đó mọi thay đổi do người dùng, server chỉ đọc lại từ cookie
	// svelte-ignore state_referenced_locally
	let teams = $state.raw(data.book.teams);
	// svelte-ignore state_referenced_locally
	let shared = $state.raw<Team | null>(data.shared);
	/** Bằng TEAM_COUNT là đang xem đội được chia sẻ. */
	// svelte-ignore state_referenced_locally
	let current = $state(data.shared ? TEAM_COUNT : data.book.current);

	const byId = $derived(new Map(data.students.map((s) => [s.id, s])));
	const team = $derived((current === TEAM_COUNT ? shared : teams[current]) ?? EMPTY_TEAM);
	const slots = $derived(team.ids.map((id) => (id === null ? null : (byId.get(id) ?? null))));
	const members = $derived(slots.filter((s) => s !== null));
	const counts = $derived({
		Main: members.filter((s) => s.squadType === 'Main').length,
		Support: members.filter((s) => s.squadType === 'Support').length
	});
	const nameOf = (item: Team, i: number) => item.name || (i === TEAM_COUNT ? t('Được chia sẻ', '共有された部隊') : t(`Đội ${i + 1}`, `第${i + 1}部隊`));
	const elsewhere = $derived(
		new Map(teams.flatMap((item, i) => (i === current ? [] : item.ids.flatMap((id) => (id === null ? [] : [[id, nameOf(item, i)] as const])))))
	);

	$effect(() => {
		const own = current === TEAM_COUNT ? data.book.current : current;
		const value = encodeURIComponent(serializeBook({ teams, current: own }));
		document.cookie = `${TEAMS_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
	});

	/* ---------- Sửa đội ---------- */
	let active = $state<number | null>(null);
	let filter = $state.raw<StudentFilterQuery>(EMPTY_FILTER);
	let sheetOpen = $state(false);
	let menu = $state<'fill' | 'copy' | null>(null);
	let toast = $state.raw<{ text: string; undo?: () => void } | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	function say(text: string, undo?: () => void): void {
		clearTimeout(toastTimer);
		toast = { text, undo };
		toastTimer = setTimeout(() => (toast = null), undo ? 7000 : 3500);
	}
	function write(patch: Partial<Team>, at = current): void {
		// Đã sửa tiếp thì hoàn tác lần trước sẽ xóa nhầm phần vừa sửa
		if (toast?.undo) toast = null;
		if (at === TEAM_COUNT) shared = { ...(shared ?? EMPTY_TEAM), ...patch };
		else teams = teams.map((item, i) => (i === at ? { ...item, ...patch } : item));
	}
	/** Thay đổi làm mất người đang có thì luôn kèm nút hoàn tác. */
	function writeWithUndo(text: string, patch: Partial<Team>, at = current): void {
		const before = { teams, shared, current };
		write(patch, at);
		say(text, () => {
			({ teams, shared, current } = before);
			active = null;
			toast = null;
		});
	}

	function select(slot: number | null): void {
		active = slot;
		menu = null;
		if (slot !== null && filter.squad !== SLOTS[slot]) filter = { ...filter, squad: SLOTS[slot] };
	}
	function openSlot(slot: number): void {
		select(active === slot && !narrow.current ? null : slot);
		if (narrow.current) sheetOpen = true;
	}

	function put(student: StudentSummary, slot: number): void {
		const ids = [...team.ids];
		const from = ids.indexOf(student.id);
		const replaced = slots[slot];
		if (from === slot) return;
		if (from >= 0) ids[from] = ids[slot];
		ids[slot] = student.id;
		if (replaced && from < 0) {
			writeWithUndo(t(`Đã thay ${replaced.name} bằng ${student.name}.`, `${replaced.name}を${student.name}に入れ替えました。`), { ids });
		} else write({ ids });
	}
	function remove(slot: number): void {
		const student = slots[slot];
		if (!student) return;
		writeWithUndo(t(`Đã bỏ ${student.name}.`, `${student.name}を外しました。`), { ids: team.ids.map((id, i) => (i === slot ? null : id)) });
	}

	/** Bấm một em trong khay: vào chỗ đang chọn, không thì vào chỗ trống đầu tiên hợp với em đó. */
	function pick(student: StudentSummary): void {
		if (suppressClick) return;
		const at = team.ids.indexOf(student.id);
		if (at >= 0) {
			remove(at);
			select(at);
			return;
		}
		const fits = (i: number) => SLOTS[i] === student.squadType;
		const slot = active !== null && fits(active) ? active : SLOTS.findIndex((_, i) => fits(i) && team.ids[i] === null);
		if (slot < 0) {
			const squad = tx(SQUAD_META[student.squadType].label);
			say(t(`Đã đủ chỗ ${squad}. Chọn một em trong đội để thay.`, `${squad}枠は満員です。入れ替える生徒を選んでください。`));
			return;
		}
		put(student, slot);
		// Chuyển sang chỗ trống kế tiếp, ưu tiên cùng loại, để bấm liền tay là đủ đội
		const next = SLOTS.findIndex((_, i) => fits(i) && team.ids[i] === null);
		if (active !== null) select(next >= 0 ? next : team.ids.indexOf(null) >= 0 ? team.ids.indexOf(null) : null);
	}

	function fillFor(armor: ArmorType): void {
		const full = members.length === SLOTS.length;
		const taken = new Set(elsewhere.keys());
		const ids = autoFill(data.students, full ? EMPTY_TEAM.ids : team.ids, armor, taken);
		menu = null;
		active = null;
		writeWithUndo(t(`Đã xếp đội đánh ${tx(ARMOR_META[armor].label).toLowerCase()}.`, `${tx(ARMOR_META[armor].label)}向けに編成しました。`), { ids });
	}
	function clearTeam(): void {
		active = null;
		writeWithUndo(t(`Đã dọn ${nameOf(team, current)}.`, `${nameOf(team, current)}を空にしました。`), { ids: EMPTY_TEAM.ids });
	}
	function switchTo(index: number): void {
		current = index;
		menu = null;
		if (!sheetOpen) active = null;
	}

	/** Tên đội dài thì thanh chọn cuộn ngang; đội đang xem phải luôn hiện đủ. */
	let tabs: HTMLElement;
	$effect(() => {
		const tab = tabs.querySelectorAll('button')[current];
		if (tab) tabs.scrollTo({ left: tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2 });
	});

	/* ---------- Chia sẻ ---------- */
	async function share(): Promise<void> {
		const url = `${location.origin}/doi-hinh${teamSearch(team)}`;
		try {
			if (narrow.current && navigator.share) await navigator.share({ title: nameOf(team, current), url });
			else {
				await navigator.clipboard.writeText(url);
				say(t('Đã chép liên kết của đội này.', '部隊のリンクをコピーしました。'));
			}
		} catch (error) {
			// Người dùng tự đóng bảng chia sẻ thì thôi
			if (!(error instanceof DOMException && error.name === 'AbortError')) {
				say(t('Trình duyệt không cho chép liên kết.', 'リンクをコピーできませんでした。'));
			}
		}
	}
	function closeShared(goTo = data.book.current): void {
		shared = null;
		current = goTo;
		active = null;
		menu = null;
		// Không dùng shallow: quay lại từ trang khác sẽ mở lại đội của liên kết
		void goto('/doi-hinh', { replace: true, reset: false });
	}
	function copyShared(index: number): void {
		if (!shared) return;
		const { name, ids } = shared;
		writeWithUndo(t(`Đã chép vào ${nameOf(teams[index], index)}.`, `${nameOf(teams[index], index)}にコピーしました。`), { ids, name: name || teams[index].name }, index);
		closeShared(index);
	}
	// Mở một liên kết chia sẻ khác ngay khi đang ở trang này
	afterNavigate(({ from, to, shallow }) => {
		if (shallow || from?.route.id !== page.route.id || from?.url.search === to?.url.search) return;
		shared = data.shared;
		current = shared ? TEAM_COUNT : Math.min(current, TEAM_COUNT - 1);
	});

	/* ---------- Kéo thả: chuột kéo được từ khay, ngón tay kéo được giữa các chỗ đứng ---------- */
	let stage: HTMLElement;
	let drag = $state.raw<{ student: StudentSummary; from: number | null; x: number; y: number; over: number | null; outside: boolean } | null>(null);
	/** Nhân vật 3D đang được nhấc; chưa tải kịp thì tạm hiện ảnh nhỏ. */
	let lifted = $state(false);
	/** Em đang rơi xuống sân: ảnh đứng của em đó chờ tới lúc chân chạm đất mới hiện. */
	let falling = $state<number | null>(null);
	let pickup: PickupStage | null = null;
	let field: FieldStage | null = null;
	let canvas: HTMLCanvasElement;
	let ruler: HTMLElement;
	/** Em nào đã có nhân vật 3D trên sân, em nào phải dùng tạm ảnh đứng. */
	let stood = $state.raw<ReadonlyMap<number, boolean>>(new Map());
	let no3d = $state(false);
	const anchors = new Map<number, HTMLElement>();
	let pressed: { student: StudentSummary; from: number | null; x: number; y: number } | null = null;
	let suppressClick = false;

	onMount(() => {
		let gone = false;
		let library: ChibiLibrary | null = null;
		const start = async () => {
			try {
				const loaded = await ChibiLibrary.create();
				if (gone) return loaded.dispose();
				library = loaded;
				field = new FieldStage(loaded, canvas, { calm, onReady: (id, ok) => (stood = new Map(stood).set(id, ok)) });
				for (const [id, node] of anchors) enter(id, node);
				if (calm) return;
				// Các em trên sân dễ được nhấc nhất nên chuẩn bị trước, lần lượt từng em
				await Promise.allSettled(members.map((s) => loaded.load(s.id)));
				if (gone) return;
				const hand = new PickupStage(loaded);
				pickup = hand;
				for (const student of members) if (ChibiLibrary.has(student.id) && !gone) await hand.preload(student.id);
			} catch (error) {
				// Máy không có WebGL hoặc mất mạng thì dùng ảnh đứng và vẫn kéo bằng ảnh nhỏ
				console.warn('Không dựng được nhân vật 3D', error);
				if (!field) no3d = true;
			}
		};
		void start();
		return () => {
			gone = true;
			pickup?.dispose();
			field?.dispose();
			library?.dispose();
			pickup = field = null;
		};
	});
	function enter(id: number, node: HTMLElement): void {
		if (ChibiLibrary.has(id)) field?.add(id, node);
		else stood = new Map(stood).set(id, false);
	}
	/** Đánh dấu chỗ bàn chân; nhân vật 3D bám theo phần tử này, kể cả lúc hai em đang đổi chỗ. */
	function stand(node: HTMLElement, id: number) {
		anchors.set(id, node);
		if (field) enter(id, node);
		return {
			destroy() {
				if (anchors.get(id) === node) anchors.delete(id);
				field?.remove(id, node);
			}
		};
	}
	$effect(() => {
		const away = drag && lifted ? drag.student.id : falling;
		if (field) field.away = away;
	});
	/** Chuột vừa lướt tới một em là tải mô hình của em đó, nên lúc kéo thì đã sẵn sàng. */
	function warm(student: StudentSummary | null): void {
		if (student && ChibiLibrary.has(student.id)) pickup?.preload(student.id).catch(() => {});
	}
	/** Một mét trong trò chơi ứng với bao nhiêu điểm ảnh trên sân. */
	const metre = () => ruler.offsetWidth;

	function grab(event: PointerEvent, student: StudentSummary | null, from: number | null = null): void {
		if (event.button !== 0 || !student || (from === null && event.pointerType === 'touch')) return;
		pressed = { student, from, x: event.clientX, y: event.clientY };
		warm(student);
	}
	function moveDrag({ clientX: x, clientY: y }: PointerEvent): void {
		if (!pressed || (!drag && Math.hypot(x - pressed.x, y - pressed.y) < 7)) return;
		const { student, from } = pressed;
		if (!drag) {
			falling = null;
			lifted = false;
			const held = pressed;
			if (ChibiLibrary.has(student.id)) {
				pickup
					?.lift(student.id, { x, y }, metre(), () => pressed === held && drag !== null)
					.then((shown) => shown && (lifted = true))
					.catch(() => {});
			}
		}
		pickup?.move({ x, y });
		const under = document.elementFromPoint(x, y);
		const slot = Number(under?.closest<HTMLElement>('[data-slot]')?.dataset.slot ?? -1);
		drag = {
			student,
			from,
			x,
			y,
			over: SLOTS[slot] === student.squadType && slot !== from ? slot : null,
			outside: !stage.contains(under)
		};
	}
	function endDrag(event: PointerEvent): void {
		const last = drag;
		const flying = lifted;
		pressed = null;
		drag = null;
		lifted = false;
		if (!last) return;
		suppressClick = true;
		setTimeout(() => (suppressClick = false));
		const away = event.type !== 'pointercancel' && last.outside && last.from !== null;
		// Thả ra ngoài hay thả vào chỗ không hợp thì em trên sân về lại chỗ cũ
		const landing = event.type === 'pointercancel' ? last.from : (last.over ?? (away ? null : last.from));
		if (flying) {
			if (landing === null) void pickup?.leave();
			else void touchDown(last.student.id, landing);
		}
		if (event.type === 'pointercancel') return;
		if (last.over !== null) {
			put(last.student, last.over);
			active = null;
		} else if (away && last.from !== null) remove(last.from);
	}
	async function touchDown(id: number, slot: number): Promise<void> {
		const ring = stage.querySelector(`.star.at${slot} .ring`)?.getBoundingClientRect();
		if (!pickup || !ring) return pickup?.hide();
		falling = id;
		await pickup.drop({ x: ring.x + ring.width / 2, y: ring.y + ring.height * 0.63 });
		if (falling !== id) return;
		// Nhún xuống một nhịp rồi sân nhận lấy em đó; vẽ sân trước khi cất khung nhấc để không chớp
		await new Promise((resolve) => setTimeout(resolve, 320));
		if (falling !== id) return;
		falling = null;
		if (field) {
			field.away = null;
			field.draw(0);
		}
		pickup?.hide();
	}
	function onKey(event: KeyboardEvent, slot: number): void {
		if (event.key !== 'Delete' && event.key !== 'Backspace') return;
		event.preventDefault();
		remove(slot);
	}

	// Làm mới hay quay lại từ trang hồ sơ thì khay vẫn ở đúng chỗ đang chọn
	let scroller = $state<HTMLElement>();
	snapshot({
		id: 'xep-doi',
		capture: () => ({ filter, active, top: scroller?.scrollTop ?? 0 }),
		restore: async (saved) => {
			({ filter, active } = saved);
			await tick();
			scroller?.scrollTo({ top: saved.top, behavior: 'instant' });
		}
	});
</script>

<svelte:head>
	<title>{t('Xếp đội hình', '部隊編成')} | Kivotos Archive</title>
	<meta name="description" content={t(
		'Tự xếp đội Blue Archive gồm 4 Striker và 2 Special, xem ngay đội khắc loại giáp nào.',
		'STRIKER4人とSPECIAL2人でブルーアーカイブの部隊を編成し、有利な防御タイプをその場で確認できます。'
	)} />
</svelte:head>
<svelte:window
	onpointermove={moveDrag}
	onpointerup={endDrag}
	onpointercancel={endDrag}
	onkeydown={(e) => {
		if (e.key === 'Escape') menu = null;
	}}
/>

<div class="room" class:dragging={drag}>
	<div class="main">
		<div class="top">
			<h1>{t('Đội hình', '部隊編成')}</h1>
			<div class="teams">
				<GlassLayer />
				<div class="tabs" role="group" aria-label={t('Chọn đội', '部隊を選択')} use:droplet bind:this={tabs}>
					{#each teams as item, i (i)}
						<button type="button" aria-pressed={current === i} onclick={() => switchTo(i)}><span>{nameOf(item, i)}</span></button>
					{/each}
					{#if shared}
						<button type="button" aria-pressed={current === TEAM_COUNT} onclick={() => switchTo(TEAM_COUNT)}><Link2 size={16} /><span>{nameOf(shared, TEAM_COUNT)}</span></button>
					{/if}
				</div>
			</div>
		</div>

		<div class="bar" class:from-link={current === TEAM_COUNT}>
			{#if current === TEAM_COUNT}
				<p class="shared-note">{t('Đội này đến từ một liên kết. Chép về để giữ lại.', 'リンクから開いた部隊です。コピーすると保存できます。')}</p>
			{:else}
				<label class="rename">
					<input
						value={team.name}
						maxlength={NAME_MAX}
						placeholder={nameOf(EMPTY_TEAM, current)}
						aria-label={t('Tên đội', '部隊名')}
						oninput={(e) => write({ name: e.currentTarget.value })}
						onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
					/>
					<Pencil size={16} />
				</label>
			{/if}

			<div class="actions">
				{#if current === TEAM_COUNT}
					<button type="button" class="primary lg-press" aria-expanded={menu === 'copy'} onclick={() => (menu = menu === 'copy' ? null : 'copy')}>
						<Copy size={18} />{t('Chép về đội của tôi', '自分の部隊にコピー')}
					</button>
					<button type="button" class="lg-press" onclick={() => closeShared()}><X size={18} />{t('Đóng', '閉じる')}</button>
				{:else}
					<button type="button" class="lg-press" aria-expanded={menu === 'fill'} onclick={() => (menu = menu === 'fill' ? null : 'fill')}>
						<WandSparkles size={18} />{t('Xếp nhanh', '自動編成')}
					</button>
					<button type="button" class="lg-press" disabled={members.length === 0} onclick={share}><Link2 size={18} /><span>{t('Chia sẻ', '共有')}</span></button>
					<button type="button" class="lg-press" disabled={members.length === 0} onclick={clearTeam}><Trash2 size={18} /><span>{t('Dọn', 'クリア')}</span></button>
				{/if}

				{#if menu}
					<button type="button" class="closer" tabindex="-1" aria-label={t('Đóng bảng chọn', 'メニューを閉じる')} onclick={() => (menu = null)}></button>
					<div class="menu lg-glass lg-glass--thick" transition:fly={{ y: -10, duration: calm ? 0 : 200 }}>
						<div>
							{#if menu === 'fill'}
								<h2>{t('Địch mặc giáp gì?', '敵の防御タイプは？')}</h2>
								<p>
									{members.length === SLOTS.length
										? t('Đội đang đủ người nên sẽ xếp lại từ đầu.', '満員のため、最初から編成し直します。')
										: t(`Giữ các em đã chọn, điền ${SLOTS.length - members.length} chỗ trống.`, `選んだ生徒はそのままで、空き${SLOTS.length - members.length}枠を埋めます。`)}
								</p>
								{#each ARMOR_ORDER as armor (armor)}
									<button type="button" onclick={() => fillFor(armor)}><TypeIcon kind="armor" value={armor} size={26} />{tx(ARMOR_META[armor].label)}</button>
								{/each}
								<p class="fine">{t('Dựa trên hệ, HP và tấn công; chưa tính kỹ năng.', 'タイプ・HP・攻撃力のみで選びます。スキルは考慮しません。')}</p>
							{:else}
								<h2>{t('Chép vào đội nào?', 'どの部隊にコピーしますか？')}</h2>
								{#each teams as item, i (i)}
									{@const size = item.ids.filter((id) => id !== null).length}
									<button type="button" onclick={() => copyShared(i)}>
										{nameOf(item, i)}<small>{size === 0 ? t('đang trống', '空き') : t(`thay ${size} em đang có`, `今の${size}人と入れ替え`)}</small>
									</button>
								{/each}
							{/if}
						</div>
					</div>
				{/if}
			</div>
		</div>

		<div class="stage-box">
			<div class="stage" class:empty={members.length === 0} bind:this={stage} data-drag={drag?.student.squadType}>
				{#each ZONES as { squad, icon: Icon, note } (squad)}
					<div class="zone {squad}" class:accept={drag?.student.squadType === squad}></div>
					<header class="head {squad}">
						<i><Icon size={23} strokeWidth={2.4} /></i>
						<div>
							<h2>{tx(SQUAD_META[squad].label).toUpperCase()}</h2>
							<p>{tx(note)}</p>
						</div>
						<strong>{counts[squad]}/{SLOTS.filter((s) => s === squad).length}</strong>
					</header>
					{#if drag && drag.student.squadType !== squad}
						<div class="veil {squad}" transition:fade={{ duration: calm ? 0 : 160 }}>
							<LockKeyhole size={24} />{t(`Chỉ nhận ${tx(SQUAD_META[squad].label)}`, `${tx(SQUAD_META[squad].label)}専用`)}
						</div>
					{/if}
				{/each}
				<canvas class="chibis" bind:this={canvas} aria-hidden="true"></canvas>
				<span class="ruler" bind:this={ruler}></span>

				{#each SLOTS as squad, i (i)}
					<div class="star {squad} at{i}" class:filled={slots[i]} class:active={active === i} class:over={drag?.over === i} style:--dip={DIP[i]} aria-hidden="true">
						{#if SLOTS[i + 1] === squad}
							<svg viewBox="0 0 100 30" class:lit={slots[i] && slots[i + 1]}><line x1="0" y1={DIP[i] * 100} x2="100" y2={DIP[i + 1] * 100} /></svg>
						{/if}
						<span class="beam"></span>
						<span class="ring"></span>
					</div>
				{/each}

				{#each slots as student, i (student?.id ?? `trong-${i}`)}
					<div
						class="slot at{i}"
						class:active={active === i}
						class:lifted={drag && drag.from === i}
						class:airborne={drag && lifted && drag.from === i}
						data-slot={i}
						style:--dip={DIP[i]}
						animate:flip={calm ? { duration: 0 } : SPRING_SMOOTH}
					>
						<button
							type="button"
							class="pick"
							aria-pressed={active === i}
							aria-label={student
								? t(`${student.name}, bấm để thay`, `${student.name}、押すと入れ替え`)
								: t(`Chỗ trống ${tx(SQUAD_META[SLOTS[i]].label)}, bấm để thêm`, `${tx(SQUAD_META[SLOTS[i]].label)}の空き枠、押すと追加`)}
							onpointerenter={(e) => {
								warm(student);
								if (field && e.pointerType === 'mouse') field.hover = student?.id ?? null;
							}}
							onpointerleave={() => field && (field.hover = null)}
							onpointerdown={(e) => grab(e, student, i)}
							onclick={() => !suppressClick && openSlot(i)}
							onkeydown={(e) => onKey(e, i)}
						>
							{#if student}
								<span class="figure" style:--c={BULLET_META[student.bulletType].solid}>
									<span class="feet" use:stand={student.id}></span>
									{#if no3d || stood.get(student.id) === false}
										<img class="flat" src={getStudentPortraitUrl(student.id)} alt="" width="575" height="1280" draggable="false" />
									{:else if !stood.has(student.id)}
										<img class="wait" src={getStudentIconUrl(student.id)} alt="" width="72" height="72" draggable="false" out:fade={{ duration: 160 }} />
									{/if}
								</span>
								<span class="plate" in:fade={{ duration: calm ? 0 : 260 }}>
									<span class="tag {student.squadType}">
										<b>{student.baseName}</b>
										{#if student.variant}<small>{student.variant}</small>{/if}
									</span>
									<span class="role">{tx(ROLE_META[student.tacticRole].label)}{#if student.squadType === 'Main'}<i>{tx(POSITION_META[student.position].label)}</i>{/if}</span>
									<span class="icons" title="{tx(BULLET_META[student.bulletType].label)}, {tx(ARMOR_META[student.armorType].label)}">
										<TypeIcon kind="bullet" value={student.bulletType} size={24} /><TypeIcon kind="armor" value={student.armorType} size={24} />
									</span>
								</span>
							{:else}
								<span class="plus"><Plus size={26} /></span>
							{/if}
						</button>
						{#if student}
							<div class="tools">
								<button type="button" class="lg-press" onclick={() => remove(i)} aria-label={t(`Bỏ ${student.name} khỏi đội`, `${student.name}を外す`)} title={t('Bỏ khỏi đội', '外す')}><X size={18} /></button>
								<a class="lg-press" href="/hoc-sinh/{student.slug}" aria-label={t(`Hồ sơ của ${student.name}`, `${student.name}のプロフィール`)} title={t('Xem hồ sơ', 'プロフィール')}><IdCard size={18} /></a>
							</div>
						{/if}
					</div>
				{/each}

				<button type="button" class="cta lg-press" onclick={() => openSlot(Math.max(0, team.ids.indexOf(null)))}>
					<UserPlus size={24} />
					{members.length === 0 ? t('Chọn học sinh', '生徒を選ぶ') : members.length < SLOTS.length ? t('Thêm học sinh', '生徒を追加') : t('Đổi học sinh', '生徒を入れ替え')}
				</button>
			</div>
		</div>

		{#if members.length > 0}
			<TeamAnalysis {members} />
		{:else}
			<p class="start">
				{narrow.current
					? t('Bấm vào một ngôi sao để chọn học sinh cho chỗ đó. Đội được tự lưu trên máy này.', '星を押すと、その枠に入れる生徒を選べます。編成はこの端末に自動で保存されます。')
					: t('Bấm hoặc kéo học sinh từ khay bên phải vào sân. Đội được tự lưu trên máy này.', '右の一覧から生徒を押すか、ドラッグして配置します。編成はこの端末に自動で保存されます。')}
			</p>
		{/if}
	</div>

	{#if narrow.current && sheetOpen}
		<button type="button" class="backdrop" aria-label={t('Đóng khay học sinh', '生徒一覧を閉じる')} use:modalLayer={{ onClose: () => (sheetOpen = false) }} onclick={() => (sheetOpen = false)} transition:fade={{ duration: 220 }}></button>
	{/if}
	<aside class="tray lg-glass lg-glass--thick" class:open={sheetOpen} inert={narrow.current && !sheetOpen} aria-label={t('Khay học sinh', '生徒一覧')}>
		<StudentPicker
			students={data.students}
			schools={data.schools}
			bind:filter
			bind:scroller
			members={slots}
			{active}
			{elsewhere}
			onPick={pick}
			onSelect={select}
			onGrab={grab}
			onHover={warm}
			onClose={() => (sheetOpen = false)}
		/>
	</aside>
</div>

{#if drag}
	<div class="ghost" class:in-3d={lifted} class:away={drag.from !== null && drag.outside} style:left="{drag.x}px" style:top="{drag.y}px" style:--c={BULLET_META[drag.student.bulletType].solid} aria-hidden="true">
		{#if !lifted}<img src={getStudentIconUrl(drag.student.id)} alt="" width="88" height="88" />{/if}
		{#if drag.from !== null && drag.outside}<span class="hint">{t('Thả để bỏ ra', '離すと外す')}</span>{/if}
	</div>
{/if}

<div class="toast-area" role="status">
	{#if toast}
		{#key toast}
			<div class="toast" in:fly={{ y: 24, ...(calm ? { duration: 0 } : SPRING_SMOOTH) }} out:fade={{ duration: 140 }}>
				<GlassLayer />
				<span>{toast.text}</span>
				{#if toast.undo}<button type="button" class="lg-press" onclick={toast.undo}><Undo2 size={17} />{t('Hoàn tác', '元に戻す')}</button>{/if}
			</div>
		{/key}
	{/if}
</div>

<style>
	.room {
		display: grid;
		grid-template-columns: minmax(0, 1fr) clamp(348px, 27vw, 404px);
		gap: 36px;
		max-width: 1560px;
		margin: 0 auto;
		padding: 20px 28px 0 40px;
	}
	.room.dragging {
		cursor: grabbing;
		user-select: none;
	}
	.main {
		min-width: 0;
		/* Phần phân tích xếp cột theo bề ngang này */
		container-type: inline-size;
	}

	/* ---------- Đầu trang ---------- */
	.top,
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
	}
	h1 {
		font-size: 40px;
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.2;
		white-space: nowrap;
	}
	.teams {
		position: relative;
		min-width: 0;
		padding: 4px;
		border-radius: 999px;
		isolation: isolate;
	}
	.tabs {
		display: flex;
		overflow-x: auto;
		border-radius: 999px;
		scrollbar-width: none;
	}
	.tabs button {
		position: relative;
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 7px;
		max-width: 168px;
		height: 42px;
		padding: 0 19px;
		border-radius: 999px;
		color: rgb(255 238 247 / 0.86);
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
	}
	.tabs button > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tabs button[aria-pressed='true'] {
		color: #fff;
	}
	.bar {
		position: relative;
		z-index: 5;
		min-height: 44px;
		margin-top: 12px;
	}
	.rename {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		color: var(--lg-ink-2);
		cursor: text;
	}
	.rename input {
		width: 100%;
		min-width: 60px;
		height: 44px;
		background: none;
		color: var(--lg-ink);
		field-sizing: content;
		font-size: 20px;
		font-weight: 700;
		outline: none;
	}
	.rename input::placeholder {
		color: var(--lg-ink);
		opacity: 1;
	}
	.rename:focus-within {
		box-shadow: 0 2px 0 var(--primary);
	}
	.rename :global(svg) {
		flex: none;
	}
	.shared-note {
		color: var(--lg-ink-2);
		font-size: 15px;
	}
	.actions {
		position: relative;
		display: flex;
		flex: none;
		gap: 4px;
	}
	.actions > button:not(.closer) {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 14px;
		border-radius: 999px;
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	.actions > button:not(.closer) :global(svg) {
		color: var(--primary);
	}
	.actions > button:hover:not(:disabled, .closer, .primary),
	.actions > button[aria-expanded='true']:not(.primary) {
		background: var(--muted);
	}
	.actions > button:disabled {
		opacity: 0.42;
		cursor: default;
	}
	.actions > button.primary {
		background: linear-gradient(180deg, var(--primary), var(--primary-hover));
		color: var(--primary-foreground);
	}
	.actions > button.primary :global(svg) {
		color: inherit;
	}
	.closer {
		position: fixed;
		inset: 0;
		z-index: 1;
	}
	.menu {
		position: absolute;
		top: calc(100% + 8px);
		right: 0;
		z-index: 2;
		width: 310px;
		padding: 16px 12px 14px;
		border-radius: 26px;
	}
	.menu.lg-glass {
		position: absolute;
		background: linear-gradient(180deg, rgb(78 46 108 / 0.86), rgb(34 16 56 / 0.92));
	}
	.menu > div {
		position: relative;
		z-index: 3;
	}
	.menu h2 {
		padding: 0 10px;
		font-size: 17px;
		font-weight: 800;
	}
	.menu p {
		padding: 2px 10px 8px;
		color: var(--lg-ink-2);
		font-size: 14px;
		line-height: 1.45;
	}
	.menu .fine {
		padding: 8px 10px 0;
	}
	.menu button {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 46px;
		padding: 0 10px;
		border-radius: 14px;
		font-size: 15.5px;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
	}
	.menu button:hover {
		background: var(--accent);
	}
	.menu small {
		margin-left: auto;
		color: var(--lg-ink-2);
		font-size: 14px;
		font-weight: 500;
	}

	/* ---------- Sân: hai khu tách rời, mỗi cột là một ngôi sao, --w là bề ngang một cột, --m là một mét ---------- */
	.stage-box {
		margin-top: 16px;
		container-type: inline-size;
	}
	.stage {
		--gap: 22px;
		--w: calc((100cqw - var(--gap)) / 6);
		--m: min(calc(var(--w) * 1.24), 27vh);
		/* Từ đỉnh vầng sáng tới bàn chân */
		--tall: calc(var(--m) * 1.26);
		--sink: calc(var(--w) * 0.12);
		position: relative;
		display: grid;
		grid-template-rows: auto auto;
		grid-template-columns: repeat(4, var(--w)) var(--gap) repeat(2, var(--w));
		padding-bottom: 24px;
	}
	.zone {
		--tint: #ff6f91;
		grid-area: 1 / 1 / 3 / 5;
		border: 1px solid color-mix(in srgb, var(--tint) 34%, transparent);
		border-radius: 30px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--tint) 13%, transparent), transparent 34%, color-mix(in srgb, var(--tint) 17%, transparent));
		transition: border-color 220ms, box-shadow 220ms;
	}
	.zone.Support,
	.head.Support,
	.star.Support {
		--tint: #5cb8ff;
	}
	.zone.Support {
		grid-area: 1 / 6 / 3 / 8;
	}
	.zone.accept {
		border-color: var(--tint);
		box-shadow: 0 0 34px color-mix(in srgb, var(--tint) 38%, transparent), inset 0 0 0 1px var(--tint);
	}
	.head {
		--tint: #ff6f91;
		display: flex;
		align-items: center;
		gap: 12px;
		grid-area: 1 / 1 / 2 / 5;
		min-width: 0;
		padding: 16px 20px 4px 16px;
	}
	.head.Support {
		grid-area: 1 / 6 / 2 / 8;
	}
	.head > i {
		display: grid;
		flex: none;
		place-items: center;
		width: 42px;
		height: 42px;
		border-radius: 14px;
		background: color-mix(in srgb, var(--tint) 88%, #1a0a2c);
		color: #1d0a24;
	}
	.head div {
		min-width: 0;
	}
	.head h2 {
		color: color-mix(in srgb, var(--tint) 62%, #fff);
		font-size: 20px;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.2;
	}
	.head p {
		color: var(--lg-ink-2);
		font-size: 14px;
		line-height: 1.35;
	}
	.head strong {
		margin-left: auto;
		font-size: 20px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.veil {
		grid-area: 1 / 1 / 3 / 5;
		z-index: 4;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 8px;
		border-radius: 30px;
		background: rgb(20 8 36 / 0.74);
		font-size: 16px;
		font-weight: 700;
		text-align: center;
		pointer-events: none;
	}
	.veil.Support {
		grid-area: 1 / 6 / 3 / 8;
	}
	.at0 {
		grid-area: 2 / 1;
	}
	.at1 {
		grid-area: 2 / 2;
	}
	.at2 {
		grid-area: 2 / 3;
	}
	.at3 {
		grid-area: 2 / 4;
	}
	.at4 {
		grid-area: 2 / 6;
	}
	.at5 {
		grid-area: 2 / 7;
	}

	.star {
		--tint: #ff6f91;
		--floor: calc(var(--tall) + var(--dip) * var(--w));
		position: relative;
		/* Vòng sao nằm trọn dưới khung vẽ nhân vật */
		z-index: 0;
		pointer-events: none;
	}
	.star svg {
		position: absolute;
		top: var(--tall);
		left: 50%;
		width: 100%;
		height: calc(var(--w) * 0.3);
		overflow: visible;
	}
	line {
		stroke: color-mix(in srgb, var(--tint) 46%, transparent);
		stroke-width: 1.5;
		stroke-dasharray: 3 7;
		vector-effect: non-scaling-stroke;
		transition: stroke 400ms;
	}
	.lit line {
		stroke: color-mix(in srgb, var(--tint) 55%, #fff);
		stroke-dasharray: none;
		filter: drop-shadow(0 0 5px var(--tint));
	}
	.ring {
		position: absolute;
		z-index: 1;
		top: var(--floor);
		left: 50%;
		width: 76%;
		aspect-ratio: 3.3;
		border: 2px solid color-mix(in srgb, var(--tint) 62%, #fff);
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(14 4 26 / 0.75), color-mix(in srgb, var(--tint) 44%, #1a0a2c) 78%);
		box-shadow: 0 0 24px color-mix(in srgb, var(--tint) 58%, transparent), 0 9px 0 -3px rgb(16 5 30 / 0.55);
		transform: translate(-50%, -50%);
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy), box-shadow 240ms;
	}
	.star:not(.filled) .ring {
		border: 2px dashed color-mix(in srgb, var(--tint) 62%, transparent);
		background: radial-gradient(closest-side, #3a1d50, #210e36);
		box-shadow: none;
	}
	.beam {
		position: absolute;
		top: 0;
		left: 12%;
		width: 76%;
		height: var(--floor);
		background: linear-gradient(0deg, color-mix(in srgb, var(--tint) 48%, transparent), transparent 88%);
		opacity: 0;
		mask: linear-gradient(90deg, transparent, #000 22% 78%, transparent);
		transition: opacity 260ms;
	}
	:is(.active, .over) .beam {
		opacity: 1;
	}
	.star:is(.active, .over) .ring {
		border: 2.5px solid #fff;
		box-shadow: 0 0 34px var(--tint);
	}
	.over .ring {
		transform: translate(-50%, -50%) scale(1.12);
	}

	/* Khung vẽ cả đội; rộng hơn sân một chút để cánh và vũ khí không bị cắt */
	.chibis {
		position: absolute;
		inset: -30px -28px 0;
		z-index: 1;
		width: calc(100% + 56px);
		height: calc(100% + 30px);
		pointer-events: none;
	}
	.ruler,
	.feet {
		position: absolute;
		width: var(--m);
		height: 0;
		pointer-events: none;
	}
	.ruler {
		visibility: hidden;
	}
	.feet {
		top: calc(var(--tall) + var(--dip) * var(--w) + var(--w) * 0.03);
		left: calc(50% - var(--m) / 2);
	}

	.slot {
		position: relative;
		z-index: 2;
		min-width: 0;
		transition: opacity 200ms;
	}
	.pick {
		position: relative;
		display: grid;
		align-content: start;
		width: 100%;
		/* Đội trống thì sân vẫn đủ cao cho người sắp vào */
		min-height: calc(var(--tall) + var(--w) * 0.5);
		height: 100%;
		border-radius: 26px;
		cursor: pointer;
		touch-action: pan-y;
		user-select: none;
	}
	.slot:has(.figure) .pick {
		cursor: grab;
	}
	.figure {
		position: relative;
		display: grid;
		place-items: end center;
		height: calc(var(--tall) + var(--sink));
	}
	/* Mô hình đang tải: ảnh nhỏ chờ trên vòng sao */
	.wait {
		width: calc(var(--w) * 0.44);
		max-width: 72px;
		height: auto;
		margin-bottom: calc(var(--w) * 0.24);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 46%, #2a1440);
		box-shadow: 0 0 0 2px rgb(255 226 243 / 0.6);
		animation: breathe 1.1s ease-in-out infinite alternate;
	}
	@keyframes breathe {
		to {
			opacity: 0.55;
			transform: translateY(-5px);
		}
	}
	/* Máy không dựng được 3D thì vẫn có ảnh đứng */
	.flat {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: auto;
		max-width: calc(var(--w) * 1.2);
		height: 100%;
		object-fit: contain;
		object-position: bottom;
		transform: translateX(-50%);
	}
	.lifted:not(.airborne) .flat {
		opacity: 0.3;
	}
	.airborne .plate {
		opacity: 0;
	}
	@media (hover: hover) {
		.pick:hover .plus {
			color: #fff;
			transform: translate(-50%, -50%) scale(1.18);
		}
	}
	.plate {
		display: grid;
		justify-items: center;
		gap: 3px;
		padding: calc(var(--w) * 0.14 + 8px) 6px 20px;
		text-align: center;
	}
	/* Bảng tên hai nửa: tên ở trên, dạng của em đó ở dưới; em không có dạng riêng thì tên chiếm cả bảng */
	.tag {
		--tint: #ff6f91;
		display: grid;
		grid-template-rows: 32px 25px;
		width: 100%;
		max-width: 150px;
		margin-bottom: 4px;
	}
	.tag.Support {
		--tint: #5cb8ff;
	}
	.tag > * {
		overflow: hidden;
		padding: 0 6px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tag b {
		border-radius: 12px;
		background: rgb(18 6 32 / 0.62);
		font-size: 17px;
		font-weight: 800;
		line-height: 31px;
	}
	.tag b:not(:only-child) {
		border-radius: 12px 12px 0 0;
	}
	.tag b:only-child {
		display: grid;
		grid-row: 1 / 3;
		place-items: center;
		line-height: 1.2;
		white-space: normal;
	}
	.tag small {
		border-radius: 0 0 12px 12px;
		background: color-mix(in srgb, var(--tint) 88%, #fff);
		color: #26091f;
		font-size: 14px;
		font-weight: 700;
		line-height: 24px;
	}
	.role {
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	/* Vị trí đứng luôn xuống dòng riêng để cả hàng thẳng nhau */
	.role i {
		display: block;
		font-style: normal;
	}
	.icons {
		display: flex;
		gap: 5px;
		margin-top: 3px;
	}
	.plus {
		position: absolute;
		top: calc(var(--tall) + var(--dip) * var(--w));
		left: 50%;
		color: color-mix(in srgb, var(--tint, #ffd6ec) 30%, #fff);
		transform: translate(-50%, -50%);
		transition: transform var(--lg-bouncy-ms) var(--lg-spring-bouncy);
	}
	.tools {
		position: absolute;
		top: 6px;
		right: 4px;
		display: grid;
		gap: 6px;
		opacity: 0;
		transition: opacity 160ms;
	}
	.slot:is(:hover, :focus-within, .active) .tools {
		opacity: 1;
	}
	.dragging .tools {
		visibility: hidden;
	}
	.tools :is(a, button) {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: rgb(46 22 72 / 0.88);
		box-shadow: inset 0 0 0 1px rgb(255 226 243 / 0.28);
		color: #fff;
		cursor: pointer;
	}
	.tools :is(a, button):hover {
		background: rgb(96 52 130 / 0.95);
	}
	.cta {
		display: none;
	}
	.start {
		padding-top: 20px;
		border-top: 1px solid var(--border);
		color: var(--lg-ink-2);
		font-size: 16px;
	}

	/* ---------- Khay, bóng kéo, thông báo ---------- */
	.tray {
		position: sticky;
		top: 82px;
		height: calc(100dvh - 100px);
		overflow: hidden;
		border-radius: 30px;
	}
	.ghost {
		position: fixed;
		z-index: 70;
		pointer-events: none;
		transform: translate(-50%, -60%) rotate(-4deg);
	}
	.ghost img {
		width: 88px;
		height: 88px;
		border-radius: 24px;
		background: color-mix(in srgb, var(--c) 46%, #2a1440);
		box-shadow: 0 0 0 3px var(--c), 0 24px 34px -10px rgb(8 2 16 / 0.8);
	}
	.ghost.away img {
		opacity: 0.55;
	}
	/* Đang có nhân vật 3D thì chỉ còn dòng nhắc, đặt dưới chân */
	.ghost.in-3d {
		transform: translate(-50%, 130px);
	}
	.ghost.in-3d span.hint {
		position: static;
		transform: none;
	}
	.ghost span {
		position: absolute;
		top: calc(100% + 8px);
		left: 50%;
		padding: 4px 12px;
		border-radius: 999px;
		background: rgb(24 9 40 / 0.92);
		font-size: 14px;
		font-weight: 700;
		white-space: nowrap;
		transform: translateX(-50%) rotate(4deg);
	}
	.toast-area {
		position: fixed;
		inset: auto 0 26px;
		z-index: 60;
		display: grid;
		justify-items: center;
		padding: 0 14px;
		pointer-events: none;
	}
	.toast {
		position: relative;
		display: flex;
		grid-area: 1 / 1;
		align-items: center;
		gap: 14px;
		min-height: 52px;
		padding: 6px 8px 6px 22px;
		border-radius: 999px;
		font-size: 15px;
		font-weight: 600;
		isolation: isolate;
		pointer-events: auto;
	}
	.toast > span:last-child {
		padding-right: 14px;
	}
	.toast button {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 7px;
		height: 40px;
		padding: 0 16px;
		border-radius: 999px;
		background: rgb(255 176 214 / 0.24);
		font-weight: 700;
		cursor: pointer;
	}
	.backdrop {
		display: none;
	}
	:is(.room, .toast) :is(button, a):focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}

	@container (max-width: 760px) {
		.head,
		.head.Support {
			gap: 8px;
			padding: 14px 14px 4px 12px;
		}
		.head > i {
			width: 34px;
			height: 34px;
			border-radius: 11px;
		}
		.head h2,
		.head strong {
			font-size: 17px;
			letter-spacing: 0;
		}
	}
	@media (max-width: 1099px) {
		.room {
			display: block;
			padding: 20px 28px 0;
		}
		.backdrop {
			position: fixed;
			inset: 0;
			z-index: 49;
			display: block;
			background: rgb(14 7 25 / 0.55);
		}
		.tray,
		.tray.lg-glass {
			position: fixed;
			inset: auto 0 0;
			z-index: 50;
			height: min(86dvh, 860px);
			border-radius: 30px 30px 0 0;
			transform: translateY(104%);
			visibility: hidden;
			transition: transform var(--lg-smooth-ms) var(--lg-spring-smooth), visibility 0s 500ms;
		}
		.tray.open {
			transform: none;
			visibility: visible;
			transition-delay: 0s;
		}
	}
	@media (max-width: 767px) {
		.room {
			padding: 14px 16px 0;
		}
		.top {
			flex-wrap: wrap;
		}
		.from-link {
			flex-wrap: wrap;
		}
		/* Chữ vẫn còn cho trình đọc màn hình */
		.actions > button > span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		h1 {
			font-size: 32px;
		}
		.teams {
			width: 100%;
		}
		.tabs button {
			flex: 1 0 auto;
			justify-content: center;
			max-width: 140px;
			padding: 0 12px;
		}
		.bar {
			margin-top: 10px;
		}
		.actions {
			margin-right: -10px;
		}
		.actions > button:not(.closer) {
			min-width: 44px;
			padding: 0 12px;
		}
		.menu {
			right: 10px;
		}
		/* Striker một hàng bốn em, Special nằm dưới cạnh nút thêm */
		.stage {
			--gap: 0px;
			--w: calc(100cqw / 4);
			--m: calc(var(--w) * 1.2);
			grid-template-rows: repeat(4, auto);
			grid-template-columns: repeat(4, var(--w));
		}
		.zone,
		.veil {
			border-radius: 24px;
		}
		.zone.Support,
		.veil.Support {
			grid-area: 3 / 1 / 5 / 3;
		}
		.zone.Support,
		.head.Support,
		.veil.Support {
			margin-top: 14px;
		}
		.head,
		.head.Support {
			gap: 7px;
			padding: 12px 11px 4px 9px;
		}
		.head.Support {
			grid-area: 3 / 1 / 4 / 3;
		}
		.head > i {
			width: 32px;
			height: 32px;
			border-radius: 10px;
		}
		.head h2,
		.head strong {
			letter-spacing: 0;
			font-size: min(16px, 4.1vw);
		}
		.head.Support p {
			display: none;
		}
		.at4 {
			grid-area: 4 / 1;
		}
		.at5 {
			grid-area: 4 / 2;
		}
		.chibis {
			inset-inline: -16px;
			width: calc(100% + 32px);
		}
		.role {
			display: none;
		}
		.plate {
			padding: calc(var(--w) * 0.14 + 8px) 2px 14px;
		}
		.tag {
			grid-template-rows: 28px 22px;
			margin-bottom: 2px;
		}
		.tag > * {
			padding: 0 2px;
		}
		.tag b {
			font-size: 15px;
			line-height: 27px;
		}
		.tag small {
			font-size: 13px;
			line-height: 21px;
			letter-spacing: -0.03em;
		}
		.tools {
			top: 0;
			right: 0;
		}
		.cta {
			display: grid;
			grid-area: 3 / 3 / 5 / 5;
			place-content: center;
			place-self: center;
			justify-items: center;
			gap: 8px;
			width: calc(100% - 16px);
			min-height: 108px;
			border-radius: 26px;
			background: linear-gradient(180deg, var(--primary), var(--primary-hover));
			color: var(--primary-foreground);
			font-size: 16px;
			font-weight: 800;
			cursor: pointer;
		}
		.toast-area {
			inset: calc(12px + env(safe-area-inset-top)) 0 auto;
		}
	}
	@media (max-width: 380px) {
		.head.Support > i {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ring,
		.beam,
		.zone,
		.plus,
		.tray,
		.tray.open {
			transition: none;
		}
		.wait {
			animation: none;
		}
	}
</style>
