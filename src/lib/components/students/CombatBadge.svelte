<!-- Nhãn hệ tấn công hoặc loại giáp: biểu tượng trong trò chơi trên nền cùng màu. -->
<script lang="ts">
	import { ARMOR_META, BULLET_META } from '#lib/core/combat-meta';
	import type { ArmorType, BulletType } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';
	import TypeIcon from './TypeIcon.svelte';

	type Props = { kind: 'bullet'; value: BulletType } | { kind: 'armor'; value: ArmorType };
	let type: Props = $props();

	const meta = $derived(type.kind === 'bullet' ? BULLET_META[type.value] : ARMOR_META[type.value]);
</script>

<span class="badge" style:--solid={meta.solid} title="{type.kind === 'bullet' ? t('Hệ tấn công', '攻撃タイプ') : t('Loại giáp', '防御タイプ')}: {tx(meta.label)}">
	<TypeIcon {...type} size={22} />
	<span>{tx(meta.label)}</span>
</span>

<style>
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-width: 0;
		padding: 3px 8px 3px 3px;
		border-radius: 999px;
		background: linear-gradient(90deg, color-mix(in srgb, var(--solid) 78%, transparent), color-mix(in srgb, var(--solid) 34%, transparent));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--solid) 60%, rgb(255 255 255 / 0.4));
		color: #fff;
		font-size: 12.5px;
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
	}
	.badge span {
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
