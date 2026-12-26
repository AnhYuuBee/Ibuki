<!--
  Tấm kính nằm dưới nội dung của một thanh nổi (thanh tab, bàn điều khiển).
  Để kính ở lớp riêng thay vì trên chính thanh đó: phần tử có backdrop-filter sẽ chặn
  các tấm kính con bên trong nhìn xuyên ra nền phía sau.
-->
<script lang="ts">
	import { liquidRefraction, type LensOptions } from '#lib/actions/liquid-refraction';
	import { specular } from '#lib/actions/specular';

	let { lens }: { lens?: LensOptions } = $props();
</script>

<span class="lg-glass lg-glass--bar layer" aria-hidden="true" use:liquidRefraction={lens} use:specular={{ host: true }}></span>

<style>
	.layer {
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: inherit;
	}
</style>
