<!-- Biểu tượng vật phẩm thật của Blue Archive, dùng cạnh chữ. -->
<script lang="ts">
	import { getGiftIconUrl } from '#lib/core/assets';

	const FILES = {
		credit: 'currency_icon_gold',
		ap: 'currency_icon_ap',
		report: 'item_icon_expitem_1',
		ticket: 'item_icon_recruitticket_normal_1',
		stamp: 'collectible_icon_guidemission01',
		cafe: 'item_icon_caferank_2'
	} as const;
	interface Props {
		name: keyof typeof FILES;
		/** Chiều cao, tính bằng px. */
		size?: number;
	}
	let { name, size = 22 }: Props = $props();
</script>

<img src={getGiftIconUrl(FILES[name])} alt="" draggable="false" width={Math.round((size * 146) / 116)} height={size} style:height="{size}px" />

<style>
	/* Ảnh gốc chừa lề khá rộng quanh hình, kéo lại cho sát chữ */
	img {
		display: inline-block;
		flex: none;
		width: auto;
		max-width: none;
		margin: -4px -3px;
		vertical-align: middle;
	}
</style>
