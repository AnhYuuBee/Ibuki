<!-- Khung chung của 3 mẫu giao diện: thanh chuyển mẫu ở trên, nội dung chiếm trọn màn hình. -->
<script lang="ts">
	import type { LayoutProps } from './$types';
	import { ArrowLeft } from 'lucide-svelte';
	import { page } from '$app/state';

	let { children }: LayoutProps = $props();

	const tabs = [
		{ href: '/', label: 'Chòm sao' },
		{ href: '/mau/san-khau', label: 'Sân khấu' },
		{ href: '/mau/ban-chien-thuat', label: 'Bàn chiến thuật' }
	];
</script>

<div class="proto">
	<header class="proto-bar">
		<a class="back" href="/" aria-label="Về trang chủ">
			<ArrowLeft size={18} />
			<span>Trang chủ</span>
		</a>
		<nav aria-label="Các mẫu giao diện">
			{#each tabs as tab (tab.href)}
				<a href={tab.href} aria-current={page.url.pathname === tab.href ? 'page' : undefined}>{tab.label}</a>
			{/each}
		</nav>
	</header>
	<main>{@render children()}</main>
</div>

<style>
	.proto {
		--bar-h: 56px;
		--bar-ink: var(--lg-ink);
		--bar-ink-2: var(--lg-ink-2);
		position: relative;
		min-height: 100dvh;
		color: var(--lg-ink);
	}
	.proto-bar {
		position: absolute;
		inset: 0 0 auto;
		z-index: 30;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		height: var(--bar-h);
		padding: 0 20px;
		color: var(--bar-ink);
		pointer-events: none;
	}
	.proto-bar > * {
		pointer-events: auto;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-width: 44px;
		min-height: 44px;
		color: var(--bar-ink-2);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
	.back {
		justify-self: start;
	}
	.back:hover {
		color: var(--bar-ink);
	}
	nav {
		display: flex;
		gap: 4px;
	}
	nav a {
		position: relative;
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 14px;
		color: var(--bar-ink-2);
		font-size: 14px;
		font-weight: 700;
		white-space: nowrap;
		transition: color 160ms;
	}
	nav a:hover,
	nav a[aria-current] {
		color: var(--bar-ink);
	}
	nav a[aria-current]::after {
		content: '';
		position: absolute;
		inset: auto 14px 7px;
		height: 3px;
		border-radius: 2px;
		background: var(--lg-sakura-400);
	}
	:is(.back, nav a):focus-visible {
		outline: 2px solid var(--lg-sakura-400);
		outline-offset: -4px;
		border-radius: 10px;
	}
	@media (max-width: 640px) {
		.proto-bar {
			padding: 0 6px;
			grid-template-columns: auto 1fr auto;
		}
		.back span {
			display: none;
		}
		.back {
			justify-content: center;
		}
		nav {
			justify-content: center;
			gap: 0;
		}
		nav a {
			padding: 0 9px;
			font-size: 13px;
		}
		nav a[aria-current]::after {
			inset: auto 9px 7px;
		}
	}
</style>
