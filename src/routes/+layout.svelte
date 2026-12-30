<script lang="ts">
	import type { LayoutProps } from './$types';
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import LiquidGlassFilters from '#lib/components/layout/LiquidGlassFilters.svelte';
	import NightBackdrop from '#lib/components/layout/NightBackdrop.svelte';
	import SiteFooter from '#lib/components/layout/SiteFooter.svelte';
	import SiteHeader from '#lib/components/layout/SiteHeader.svelte';
	import { recallCatalog } from '#lib/stores/last-catalog.svelte';
	import { play } from '#lib/stores/play.svelte';
	import { prefersReducedMotion, SPRING_SMOOTH } from '#lib/motion';

	let { children }: LayoutProps = $props();
	onMount(recallCatalog);

	const isMap = $derived(page.route.id === '/');
	// Trang học sinh chiếm trọn màn hình như bản đồ, tự lo khoảng trống cho thanh điều hướng
	const isStage = $derived(page.route.id === '/hoc-sinh/[slug]');
	// Bàn cờ chiếm vừa khít màn hình, không có chân trang
	const isGame = $derived(page.route.id === '/co');
	const inPlay = $derived(isGame && play.on);
	// Các mẫu giao diện /mau có thanh điều hướng riêng
	const isPrototype = $derived(page.route.id?.startsWith('/mau') ?? false);

	const studentIn = (path?: string) => path?.match(/^\/hoc-sinh\/([^/]+)/)?.[1];

	/**
	 * Tìm ảnh của học sinh để nối thẻ với trang hồ sơ, ưu tiên ảnh đang nằm trong màn hình.
	 * `anywhere`: chấp nhận cả ảnh đã cuộn khuất, để lúc quay về vẫn có ảnh bay từ ngoài vào.
	 */
	function findArt(slug: string | undefined, anywhere = false): HTMLElement | null {
		if (!slug) return null;
		const shown = [...document.querySelectorAll<HTMLElement>(`[data-art="${CSS.escape(slug)}"]`)].filter(
			(el) => el.getBoundingClientRect().width > 0
		);
		const inView = shown.find((el) => {
			const r = el.getBoundingClientRect();
			return r.bottom > 0 && r.top < window.innerHeight;
		});
		return inView ?? (anywhere ? shown[0] : null) ?? null;
	}

	/** Ảnh tải lười chưa kịp hiện thì thẻ đón sẽ trống; chờ giải mã nhưng không giữ người xem quá lâu. */
	async function readyArt(el: HTMLElement | null): Promise<void> {
		const images = el instanceof HTMLImageElement ? [el] : [...(el?.querySelectorAll('img') ?? [])];
		for (const img of images) img.loading = 'eager';
		await Promise.race([
			Promise.allSettled(images.map((img) => img.decode())),
			new Promise((resolve) => setTimeout(resolve, 250))
		]);
	}

	const mark = (el: HTMLElement | null, on: boolean) => {
		if (el) el.style.viewTransitionName = on ? 'student-art' : '';
	};

	onNavigate((navigation) => {
		const from = navigation.from?.url.pathname;
		const to = navigation.to?.url.pathname;
		if (!document.startViewTransition || from === to || prefersReducedMotion()) return;
		const toSlug = studentIn(to);
		const fromSlug = studentIn(from);
		const before = findArt(toSlug) ?? findArt(fromSlug, true);
		mark(before, true);

		return new Promise((resolve) => {
			let after: HTMLElement | null = null;
			const transition = document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
				mark(before, false);
				after = findArt(toSlug ?? fromSlug);
				await readyArt(after);
				mark(after, true);
				if (!(before && after)) {
					document.querySelector('main')?.animate(
						[{ transform: 'translateY(28px) scale(0.98)' }, { transform: 'none' }],
						{ duration: SPRING_SMOOTH.duration, easing: getComputedStyle(document.documentElement).getPropertyValue('--lg-spring-smooth') }
					);
				}
			});
			// Bị một lần chuyển trang khác chen ngang thì `finished` vẫn hoàn tất, `ready` mới báo lỗi
			transition.ready.catch(() => {});
			void transition.finished.finally(() => mark(after, false));
		});
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#120822" />
</svelte:head>

<LiquidGlassFilters />

{#if isMap}
	{@render children()}
{:else}
	<NightBackdrop />
	{#if isPrototype}
		{@render children()}
	{:else}
		<div class="page relative flex min-h-screen flex-col text-foreground" class:stage={isStage} class:play={inPlay}>
			<main class="flex-1">
				{@render children()}
			</main>
			{#if !isGame}<SiteFooter />{/if}
		</div>
	{/if}
{/if}
<!-- Một thanh duy nhất cho mọi trang, nên giọt kính trượt được từ tab này sang tab kia -->
{#if !isPrototype}
	<SiteHeader away={inPlay} />
{/if}

<style>
	.page {
		padding-top: 72px;
	}
	@media (min-width: 1180px) {
		.page.stage {
			padding-top: 0;
		}
		.page.stage > :global(footer) {
			display: none;
		}
	}
	@media (max-width: 767px) {
		.page {
			padding: 8px 0 calc(76px + env(safe-area-inset-bottom));
		}
	}
	/* Trong ván cờ thanh điều hướng đã cất đi, bàn cờ dùng cả màn hình */
	.page.play {
		padding: 0;
	}
</style>
