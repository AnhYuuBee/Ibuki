<!--
  Thanh điều hướng nổi bằng kính. Máy tính: tên trang bên trái, thanh tab bên phải.
  Điện thoại: thanh tab nằm dưới đáy như iOS. Kéo giọt kính sang tab khác rồi thả để chuyển trang.
-->
<script lang="ts">
	import { Coffee, Hexagon, Languages, LayoutGrid, Sparkles, Telescope, UsersRound } from 'lucide-svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { droplet } from '#lib/actions/droplet';
	import GlassLayer from '#lib/components/ui/GlassLayer.svelte';
	import { LANG_COOKIE, LANGS, type Lang } from '#lib/core/lang';
	import { lang, t } from '#lib/i18n';
	import { lastCatalog } from '#lib/stores/last-catalog.svelte';

	/** Từ trang học sinh bấm Danh bạ là quay về đúng danh sách đang xem dở. */
	const isStudent = $derived(page.route.id === '/hoc-sinh/[slug]');
	const links = $derived([
		{ href: '/', id: '/', label: t('Bầu trời', '星空'), icon: Telescope },
		{ href: `/danh-ba${isStudent ? lastCatalog.search : ''}`, id: '/danh-ba', label: t('Danh bạ', '生徒名簿'), icon: LayoutGrid },
		{ href: '/doi-hinh', id: '/doi-hinh', label: t('Đội hình', '編成'), icon: UsersRound },
		{ href: '/co', id: '/co', label: t('Đấu cờ', 'チェス'), icon: Hexagon },
		{ href: '/cafe', id: '/cafe', label: t('Cafe', 'カフェ'), icon: Coffee }
	]);

	/** Ghi lựa chọn vào cookie để server trả đúng dữ liệu, rồi nạp lại dữ liệu mà vẫn ở nguyên chỗ đang xem. */
	async function setLang(code: Lang): Promise<void> {
		if (code === lang()) return;
		document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
		await invalidateAll();
		document.documentElement.lang = code;
	}
	const path = $derived(page.url.pathname);
	const isMap = $derived(path === '/');
	let scrollY = $state(0);
</script>

<svelte:window bind:scrollY />

<!-- Nội dung cuộn tới mép trên thì mờ dần, để chữ không chạy ngang dưới thanh kính -->
<div class="edge" class:on={!isMap && scrollY > 8} aria-hidden="true"></div>

<header class="site-bar">
	<a class="brand lg-press" href="/" aria-label={t('Kivotos Archive, về bầu trời', 'Kivotos Archive、星空へ')}>
		<GlassLayer />
		<Sparkles size={19} />
		<span>Kivotos Archive</span>
	</a>
	<nav aria-label={t('Điều hướng chính', 'メインメニュー')}>
		<GlassLayer />
		<div class="tabs" use:droplet={{ lens: true }}>
			{#each links as link (link.id)}
				{@const Icon = link.icon}
				<a href={link.href} aria-current={path === link.id || (link.id !== '/' && path.startsWith(`${link.id}/`)) ? 'page' : undefined}>
					<Icon size={18} />
					<span>{link.label}</span>
				</a>
			{/each}
		</div>
	</nav>
	<div class="langs" role="group" aria-label={t('Ngôn ngữ', '言語')}>
		<GlassLayer />
		<div class="tabs" use:droplet>
			{#each LANGS as option (option.code)}
				<button
					type="button"
					lang={option.code}
					aria-pressed={lang() === option.code}
					aria-label={option.name}
					onclick={() => setLang(option.code)}
				>
					<Languages size={18} />
					<span>{option.short}</span>
				</button>
			{/each}
		</div>
	</div>
</header>

<style>
	.edge {
		position: fixed;
		inset: 0 0 auto;
		z-index: 39;
		height: 104px;
		background: linear-gradient(180deg, rgb(18 7 32 / 0.9), rgb(18 7 32 / 0.55) 55%, transparent);
		-webkit-backdrop-filter: blur(6px);
		backdrop-filter: blur(6px);
		-webkit-mask: linear-gradient(180deg, #000 45%, transparent);
		mask: linear-gradient(180deg, #000 45%, transparent);
		opacity: 0;
		pointer-events: none;
		transition: opacity 320ms;
	}
	.edge.on {
		opacity: 1;
	}
	.site-bar {
		position: fixed;
		inset: 14px 0 auto;
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 24px;
		pointer-events: none;
	}
	.brand,
	nav,
	.langs {
		position: relative;
		isolation: isolate;
		border-radius: 999px;
		pointer-events: auto;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		height: 52px;
		padding: 0 20px 0 17px;
		color: #fff3f9;
		font-size: 16px;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	.brand :global(svg) {
		color: #ffa9cf;
	}
	nav {
		margin-left: auto;
	}
	nav,
	.langs {
		padding: 4px;
	}
	.tabs {
		display: flex;
	}
	.tabs :is(a, button) {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 18px;
		border-radius: 999px;
		color: rgb(255 238 247 / 0.86);
		font-size: 15px;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
		transition: color 200ms;
	}
	.langs button {
		padding: 0 15px;
	}
	/* Máy tính hiện cả hai ngôn ngữ nên không cần biểu tượng */
	.langs :global(svg) {
		display: none;
	}
	.tabs :is(a, button):hover,
	.tabs :is([aria-current], [aria-pressed='true']) {
		color: #fff;
	}
	.site-bar :is(a, button):focus-visible {
		outline: 2px solid #ffa9cf;
		outline-offset: 1px;
	}
	/* Máy tính bảng dựng đứng: năm tab chiếm gần hết chỗ nên chỉ giữ biểu tượng trang */
	@media (max-width: 959px) {
		.brand {
			padding: 0 17px;
		}
		.brand span:last-child {
			display: none;
		}
		.site-bar {
			gap: 8px;
			padding: 0 14px;
		}
		.tabs a {
			gap: 6px;
			padding: 0 12px;
		}
		.langs button {
			padding: 0 11px;
		}
	}
	@media (max-width: 767px) {
		.edge {
			height: 44px;
		}
		.site-bar {
			inset: auto 0 calc(12px + env(safe-area-inset-bottom));
			justify-content: center;
			gap: 6px;
			padding: 0 6px;
		}
		nav {
			margin: 0;
		}
		.brand {
			display: none;
		}
		.tabs :is(a, button) {
			flex-direction: column;
			justify-content: center;
			gap: 3px;
			width: min(84px, calc((100vw - 92px) / 5));
			height: 52px;
			padding: 0;
			font-size: 12px;
			letter-spacing: -0.02em;
		}
		/* Chỗ hẹp: chỉ còn một nút, bấm là sang ngôn ngữ kia */
		.langs button {
			width: 54px;
		}
		.langs button[aria-pressed='true'],
		.langs :global(.lg-droplet) {
			display: none;
		}
		.langs :global(svg) {
			display: block;
		}
	}
</style>
