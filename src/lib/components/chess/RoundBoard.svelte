<!--
	Thanh vòng đấu ở đầu màn hình: một dải mỏng gồm số nhiệm vụ và các nhiệm vụ của khu vực.
	Xong nhiệm vụ nào thì viền ô đó theo kết quả; rê chuột hoặc bấm vào ô nào thì hiện mô tả của nhiệm vụ đó.
-->
<script lang="ts">
	import { isDuel } from '#lib/core/chess/economy';
	import { t } from '#lib/i18n';
	import RoundCard from './RoundCard.svelte';
	import { STEP_ICON, stepName, type StepView } from './step-info';
	import type { Units } from './unit-info';

	interface Props {
		/** Các nhiệm vụ của khu vực này. */
		steps: readonly StepView[];
		now: StepView;
		units: Units;
		/** Đang đánh boss: nhường chỗ cho thanh boss. */
		bossing?: boolean;
		onScout: () => void;
	}
	let { steps, now, units, bossing = false, onScout }: Props = $props();

	const RESULTS = $derived({ win: t('thắng', '勝ち'), loss: t('thua', '負け'), draw: t('hòa', '引き分け'), rest: t('đã xong', '完了') });
	const label = ({ name, kind, title, result, state }: StepView) =>
		`${t('Nhiệm vụ', '任務')} ${name}, ${stepName(kind)}${title && title !== stepName(kind) ? `, ${title}` : ''}${result ? `, ${RESULTS[result]}` : state === 'now' ? t(', đang chơi', '、進行中') : ''}`;

	/* ---------- Bảng mô tả ---------- */
	let hovered = $state<number | null>(null);
	let pinned = $state<number | null>(null);
	let board = $state<HTMLElement>();
	let tip = $state<HTMLElement>();
	const shown = $derived(steps.find((it) => it.round === (hovered ?? pinned)));

	const GAP = 8;
	/** Bảng nằm ngay dưới ô đang xem, không tràn ra ngoài màn hình. */
	$effect(() => {
		const from = shown && board?.querySelector(`[data-round="${shown.round}"]`);
		if (!board || !from || !tip) return;
		if (!tip.matches(':popover-open')) tip.showPopover();
		const box = from.getBoundingClientRect();
		const left = box.left + box.width / 2 - tip.offsetWidth / 2;
		tip.style.left = `${Math.max(GAP, Math.min(innerWidth - tip.offsetWidth - GAP, left))}px`;
		tip.style.top = `${board.getBoundingClientRect().bottom}px`;
	});
	const reach = (round: number) => ({
		'data-round': round,
		'aria-expanded': shown?.round === round,
		onclick: () => (pinned = pinned === round ? null : round),
		onpointerenter: (event: PointerEvent) => event.pointerType === 'mouse' && (hovered = round)
	});
	const close = () => (pinned = hovered = null);
	const dismiss = (event: PointerEvent) => {
		const it = event.target as Node;
		if (pinned !== null && !board?.contains(it) && !tip?.contains(it)) close();
	};
</script>

<svelte:window onpointerdown={dismiss} onkeydown={(event) => event.key === 'Escape' && close()} onresize={close} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="rounds" class:bossing bind:this={board} onpointerleave={() => (hovered = null)}>
	<b class="where"><span class="sr-only">{t('Nhiệm vụ', '任務')}</span>{now.name}</b>
	<ol aria-label={t('Các nhiệm vụ trong khu vực này', 'このエリアの任務')}>
		{#each steps as step (step.round)}
			{@const Icon = STEP_ICON[step.kind]}
			<li class="{step.kind} {step.result ?? ''} {step.state}" class:seen={step.result} class:met={step.face && isDuel(step.round)}>
				<button type="button" aria-label={label(step)} {...reach(step.round)}>
					{#if step.face}<img src={step.face} alt="" draggable="false" />{:else}<Icon size="60%" strokeWidth={2.6} />{/if}
				</button>
			</li>
		{/each}
	</ol>
	<div class="tip" popover="manual" bind:this={tip}>
		{#if shown}<div class="sheet">{#key shown.round}<RoundCard step={shown} {units} onScout={() => (close(), onScout())} />{/key}</div>{/if}
	</div>
</div>

<style>
	.rounds {
		display: flex;
		flex: none;
		align-items: center;
		gap: 10px;
		max-width: 100%;
		height: 40px;
		padding: 0 10px 0 16px;
		border-radius: 99px;
		background: linear-gradient(180deg, rgb(58 38 98 / 0.92), rgb(24 13 48 / 0.92));
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.2), 0 10px 24px -14px rgb(10 2 24 / 0.9);
		line-height: 1;
	}
	.where {
		font-size: 18px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/* Các nhiệm vụ nối nhau bằng một đường */
	ol {
		--disc: 23px;
		display: flex;
		align-items: center;
		min-width: 0;
	}
	li {
		position: relative;
		display: grid;
		flex: 0 1 auto;
		width: 34px;
		place-items: center;
	}
	li + li::before {
		position: absolute;
		top: calc(50% - 1px);
		left: -50%;
		width: 100%;
		height: 2px;
		background: rgb(255 224 242 / 0.2);
		content: '';
	}
	li:is(.seen, .now)::before {
		background: #ffa9cf;
	}
	li button {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: var(--disc);
		height: var(--disc);
		border-radius: 50%;
		background: linear-gradient(var(--fill), var(--fill)) #2b1a50;
		box-shadow: 0 0 0 2px var(--rim, #59437f);
		color: var(--ink);
		cursor: pointer;
		transition: scale 200ms var(--lg-spring-smooth);
	}
	/* Ô nhỏ nhưng vùng bấm cao bằng cả thanh */
	li button::after {
		position: absolute;
		inset: -9px -5px;
		content: '';
	}
	li button > img {
		border-radius: 50%;
	}
	li button:hover {
		scale: 1.16;
	}
	/* Màu của từng loại nhiệm vụ */
	li {
		--fill: rgb(255 224 242 / 0.14);
		--ink: #ead9f7;
	}
	.card {
		--fill: rgb(178 148 255 / 0.4);
		--ink: #e2d4ff;
	}
	.bonus {
		--fill: rgb(255 196 74 / 0.36);
		--ink: #ffe08c;
	}
	.recruit {
		--fill: rgb(96 205 255 / 0.36);
		--ink: #b6ebff;
	}
	:is(.mob, .elite, .titan) {
		--fill: rgb(255 170 120 / 0.55);
	}
	.boss {
		--fill: rgb(255 92 120 / 0.5);
		--rim: #ff6f91;
	}
	.win {
		--rim: #ffd45e;
		--ink: #ffe08c;
	}
	.loss {
		--rim: #7fb0ea;
	}
	.loss img {
		filter: grayscale(0.75) brightness(0.8);
	}
	.draw {
		--rim: #d9c9ea;
	}
	.rest button {
		opacity: 0.62;
	}
	.now {
		--disc: 29px;
		--rim: #ffa9cf;
	}
	.now.win {
		--rim: #ffd45e;
	}
	.now.loss {
		--rim: #7fb0ea;
	}
	.now button {
		box-shadow: 0 0 0 2.5px var(--rim), 0 0 12px 1px var(--rim);
	}
	/* Đã biết sẽ gặp ai */
	.next.met button {
		--rim: #fff3f9;
	}
	button:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}

	/* Lề trên của lớp ngoài nối liền thanh với bảng, đưa chuột xuống không bị mất bảng */
	.tip {
		position: fixed;
		inset: auto;
		width: min(352px, calc(100vw - 16px));
		margin: 0;
		padding: 8px 0 0;
		border: 0;
		background: none;
		color: #fff3f9;
		white-space: normal;
	}
	.sheet {
		max-height: calc(100dvh - 130px);
		overflow-y: auto;
		border-radius: 22px;
		background: rgb(42 24 74 / 0.97);
		box-shadow: inset 0 0 0 1px rgb(255 224 242 / 0.24), 0 24px 48px -16px rgb(10 2 24 / 0.9);
		scrollbar-width: thin;
	}
	@media (prefers-reduced-motion: no-preference) {
		.sheet {
			animation: drop 200ms var(--lg-spring-smooth);
		}
	}
	@keyframes drop {
		from {
			opacity: 0;
			translate: 0 -8px;
		}
	}
	/* Đánh boss trên màn rộng: thanh dạt sang phải, đối xứng với thanh boss; các ô thu lại cho vừa chỗ */
	@media (min-width: 1100px) {
		.bossing {
			flex: 0 1 calc(50% - 84px);
			gap: 8px;
			margin-left: auto;
			padding-left: 13px;
		}
		.bossing ol {
			flex: 1;
			justify-content: flex-end;
			container-type: inline-size;
		}
		.bossing li {
			--disc: min(23px, 7.4cqi);
		}
		.bossing .now {
			--disc: min(29px, 9.4cqi);
		}
	}
	/* Bốn nút ở góc phải lấn sang cột giữa: nhiều khi có chữ, một chút khi màn hẹp */
	@media (min-width: 1380px) {
		.bossing {
			flex-basis: calc(50% - 190px);
			margin-right: 106px;
		}
	}
	@media (min-width: 1100px) and (max-width: 1279px) {
		.bossing {
			flex-basis: calc(50% - 98px);
			margin-right: 20px;
		}
	}
	@media (max-width: 767px) {
		.rounds {
			height: 36px;
			padding: 0 7px 0 13px;
		}
		.where {
			font-size: 16px;
		}
		ol {
			--disc: 21px;
		}
		li {
			width: 29px;
		}
		.now {
			--disc: 26px;
		}
	}
</style>
