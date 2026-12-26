<!-- Biểu tượng hệ tấn công (kiếm) và loại giáp (khiên) như trong trò chơi, vẽ lại dạng vector. -->
<script lang="ts">
	import { ARMOR_META, BULLET_META } from '#lib/core/combat-meta';
	import type { ArmorType, BulletType } from '#lib/core/types';

	type Props = { size?: number } & ({ kind: 'bullet'; value: BulletType } | { kind: 'armor'; value: ArmorType });
	let { size = 24, ...type }: Props = $props();

	const solid = $derived(type.kind === 'bullet' ? BULLET_META[type.value].solid : ARMOR_META[type.value].solid);
</script>

<svg class="shrink-0" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
	<circle cx="12" cy="12" r="11.5" fill={solid} stroke="#fff" stroke-opacity=".38" />
	{#if type.kind === 'bullet'}
		<g fill="#fff">
			<path d="M18.6 5.2 14 5.4 9.3 11.9l3.2 3 6.1-5.2z" />
			<path d="m6.2 11.2 7 6.6-.9 1-7-6.6z" />
			<path d="m7.7 14.7 2 1.9-1.6 2.4-2.8-2.6z" />
		</g>
	{:else}
		<path
			fill="#fff"
			fill-rule="evenodd"
			d="M12 4.6c1.6 1.5 3.6 2.2 5.9 2.2v5.3c0 3.5-2.3 5.9-5.9 7.4-3.6-1.5-5.9-3.9-5.9-7.4V6.8c2.3 0 4.3-.7 5.9-2.2Zm0 4c-.9.6-1.9 1-3 1.2v2.4c0 1.8 1.1 3 3 4 1.9-1 3-2.2 3-4V9.8c-1.1-.2-2.1-.6-3-1.2Z"
		/>
	{/if}
</svg>
