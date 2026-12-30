<!-- Phần đầu của bảng thông tin học sinh, quái và boss: ảnh lớn bên phải, chữ bên trái, nút đóng ở góc. -->
<script lang="ts">
	import { X } from 'lucide-svelte';
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n';

	interface Props {
		art: string;
		/** Màu của vạch dưới ảnh, và của nền khi ảnh là hình cắt rời. */
		tint: string;
		/** Hình cắt rời, nền trong suốt; nếu không thì ảnh có sẵn phong cảnh. */
		cutout?: boolean;
		onClose: () => void;
		children: Snippet;
	}
	let { art, tint, cutout = false, onClose, children }: Props = $props();
</script>

<header class:cutout style:--tint={tint}>
	{#if !cutout}<img class="haze" src={art} alt="" />{/if}
	<img class="art" src={art} alt="" />
	{@render children()}
	<button type="button" class="close" onclick={onClose} aria-label={t('Đóng', '閉じる')}><X size={18} /></button>
</header>

<style>
	header {
		position: relative;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		min-height: 138px;
		margin: 0 calc(-1 * var(--pad));
		padding: 10px var(--pad) 8px;
		overflow: hidden;
		border-bottom: 3px solid var(--tint);
		border-radius: 21px 21px 0 0;
		background: #1c0d34;
		text-shadow: 0 0 5px #14082a, 0 1px 3px #14082a;
	}
	.cutout {
		background: radial-gradient(130% 150% at 78% 60%, color-mix(in srgb, var(--tint) 52%, #1c0d34), #1c0d34 72%);
	}
	/* Chữ nằm trên nền là chính ảnh đó làm mờ */
	.haze {
		position: absolute;
		inset: 0;
		z-index: -2;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 24%;
		filter: blur(16px) brightness(0.45) saturate(1.3);
		scale: 1.25;
	}
	.art {
		position: absolute;
		top: 50%;
		right: 0;
		z-index: -1;
		width: 196px;
		translate: 0 -47%;
		mask: linear-gradient(90deg, transparent, #000 46%);
	}
	.cutout .art {
		top: 4px;
		right: 34px;
		width: auto;
		height: calc(100% - 4px);
		translate: none;
		mask: none;
	}
	.close {
		position: absolute;
		top: 8px;
		right: 8px;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: rgb(20 8 38 / 0.66);
		cursor: pointer;
	}
	.close:focus-visible {
		outline: 2px solid #ffa9cf;
	}
	@media (max-height: 859px) {
		header {
			min-height: 126px;
			padding-block: 7px 5px;
		}
	}
</style>
