<!--
  Nút Menu trong ván: gom các trang của web, ngôn ngữ và nút bỏ ván vào một chỗ.
  Điện thoại không đủ chỗ cho mọi nút nên Sân đấu và Cách chơi cũng nằm ở đây.
-->
<script lang="ts">
	import { CircleQuestionMark, Flag, Menu, Palette } from 'lucide-svelte';
	import { setLang, siteLinks } from '#lib/components/layout/site-links';
	import { LANGS } from '#lib/core/lang';
	import { lang, t } from '#lib/i18n';

	interface Props {
		onYards: () => void;
		onHelp: () => void;
		onQuit: () => void;
		open?: boolean;
	}
	let { onYards, onHelp, onQuit, open = $bindable(false) }: Props = $props();

	let sheet: HTMLElement;
	/** Đang ở trang Đấu cờ rồi nên không cần nhắc lại nó. */
	const links = $derived(siteLinks().filter((it) => it.id !== '/co'));
	const leave = (then: () => void) => () => {
		sheet.hidePopover();
		then();
	};
</script>

<button type="button" class="tile" popovertarget="menu-van" aria-expanded={open}><Menu size={25} strokeWidth={2.4} /><span>{t('Menu', 'メニュー')}</span></button>
<!-- Bấm ra ngoài là đóng menu. Tấm này hứng cú bấm đó, kẻo lỡ tay mua học sinh hay ra trận -->
{#if open}<div class="shade"></div>{/if}
<div class="sheet" id="menu-van" popover="auto" bind:this={sheet} ontoggle={(event) => (open = event.newState === 'open')}>
	<nav aria-label={t('Các trang khác', '他のページ')}>
		{#each links as { href, id, label, icon: Icon } (id)}
			<a class="lg-press" {href}><Icon size={26} /><span>{label}</span></a>
		{/each}
	</nav>
	<p>{t('Rời bàn cờ thì ván vẫn được lưu, quay lại là chơi tiếp được.', 'ページを離れても対局は保存され、続きから遊べます。')}</p>
	<div class="langs" role="group" aria-label={t('Ngôn ngữ', '言語')}>
		{#each LANGS as option (option.code)}
			<button type="button" lang={option.code} aria-pressed={lang() === option.code} onclick={() => setLang(option.code)}>{option.name}</button>
		{/each}
	</div>
	<button type="button" class="row small" onclick={leave(onYards)}><Palette size={21} />{t('Đổi sân đấu', 'ステージを変える')}</button>
	<button type="button" class="row small" onclick={leave(onHelp)}><CircleQuestionMark size={21} />{t('Cách chơi', '遊び方')}</button>
	<button type="button" class="row quit" onclick={leave(onQuit)}><Flag size={21} />{t('Bỏ ván này', 'ゲームをやめる')}</button>
</div>

<style>
	.sheet {
		position: fixed;
		inset: 88px 20px auto auto;
		width: min(328px, calc(100vw - 16px));
		max-height: calc(100dvh - 100px);
		margin: 0;
		padding: 14px;
		overflow-y: auto;
		border: 1px solid rgb(255 224 242 / 0.22);
		border-radius: 26px;
		background: linear-gradient(180deg, rgb(74 46 110 / 0.97), rgb(30 15 54 / 0.98));
		box-shadow: 0 22px 60px -8px rgb(8 2 24 / 0.7);
		color: #fff3f9;
		transform-origin: 85% 0;
		animation: drop 260ms var(--lg-spring-smooth);
	}
	.sheet:popover-open {
		display: grid;
		gap: 10px;
	}
	.shade {
		position: fixed;
		inset: 0;
		background: rgb(14 5 28 / 0.42);
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-10px) scale(0.94);
		}
	}
	nav {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	a {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 15px 8px 12px;
		border-radius: 18px;
		background: rgb(255 224 242 / 0.12);
		font-size: 16px;
		font-weight: 700;
	}
	a > :global(svg) {
		color: #ffb3d6;
	}
	p {
		padding: 0 4px;
		color: rgb(255 235 246 / 0.8);
		font-size: 14px;
		line-height: 1.45;
	}
	.langs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 4px;
		border-radius: 16px;
		background: rgb(14 5 28 / 0.5);
	}
	.langs button {
		height: 42px;
		border-radius: 12px;
		color: rgb(255 238 247 / 0.86);
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
	}
	.langs button[aria-pressed='true'] {
		background: #ffa9d0;
		color: #2a0a1c;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 50px;
		padding: 0 16px;
		border-radius: 16px;
		background: rgb(255 224 242 / 0.12);
		font-size: 16px;
		font-weight: 700;
		cursor: pointer;
	}
	.quit {
		background: rgb(255 96 120 / 0.18);
		color: #ffc2cb;
	}
	@media (hover: hover) {
		:is(a, .row):hover {
			background: rgb(255 224 242 / 0.22);
		}
		.quit:hover {
			background: rgb(255 96 120 / 0.32);
		}
	}
	:is(a, button):focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 2px;
	}
	@media (min-width: 768px) {
		.small {
			display: none;
		}
	}
	@media (max-width: 1099px) {
		.sheet {
			inset: 62px 8px auto auto;
			max-height: calc(100dvh - 74px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet {
			animation: none;
		}
	}
</style>
