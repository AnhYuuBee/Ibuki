<!-- Bốn chỉ số của một học sinh hoặc quái, mỗi ô một biểu tượng. `brief` là boss: đánh theo nhịp riêng và tới mọi ô nên bỏ tốc độ và tầm bắn. -->
<script lang="ts">
	import { Crosshair, MoveHorizontal, Shield, Timer } from 'lucide-svelte';
	import { num, t } from '#lib/i18n';

	let { stats, brief = false }: { stats: { readonly atk: number; readonly rate: number; readonly range: number; readonly armor: number }; brief?: boolean } = $props();
	const cells = $derived([
		{ icon: Crosshair, label: t('Sức bắn', '攻撃力'), value: num(Math.round(stats.atk)) },
		...(brief
			? []
			: [
					{ icon: Timer, label: t('Phát/giây', '発/秒'), value: num(stats.rate) },
					{ icon: MoveHorizontal, label: t('Tầm bắn', '射程'), value: t(`${stats.range} ô`, `${stats.range}マス`) }
				]),
		{ icon: Shield, label: t('Giáp', '防御力'), value: num(Math.round(stats.armor)) }
	]);
</script>

<dl>
	{#each cells as { icon: Icon, label, value } (label)}
		<div><dt>{label}</dt><dd><Icon size={16} strokeWidth={2.6} />{value}</dd></div>
	{/each}
</dl>

<style>
	dl {
		display: grid;
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
		gap: 6px;
	}
	div {
		display: flex;
		flex-direction: column-reverse;
		padding: 5px 2px;
		border-radius: 10px;
		background: rgb(255 224 242 / 0.08);
		text-align: center;
	}
	dt {
		color: rgb(255 235 246 / 0.78);
		font-size: 14px;
		line-height: 1.3;
		white-space: nowrap;
	}
	dd {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		font-size: 16px;
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
	}
	dd > :global(svg) {
		flex: none;
		color: #ffb8da;
	}
</style>
