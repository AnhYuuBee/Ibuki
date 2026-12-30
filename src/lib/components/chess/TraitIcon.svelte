<!-- Huy hiệu lục giác: biểu tượng của khoa, hoặc logo nếu là trường. Khi đang kích hoạt thì là tấm kim loại, màu lấy từ biến --metal; --plate là nền lúc thường. -->
<script lang="ts">
	import { ConciergeBell, Crosshair, Flame, HeartHandshake, House, Medal, Music, PartyPopper, Rocket, ScanEye, Shield, Sparkles, Swords, TrainFront, Waves, Zap } from 'lucide-svelte';
	import { getSchoolIconUrl } from '#lib/core/assets';

	let { rule, on = false }: { rule: { readonly key: string }; on?: boolean } = $props();
	const ICONS: Readonly<Record<string, typeof Shield>> = {
		tank: Shield, raider: Swords, assault: Zap, heavy: Flame, sniper: Crosshair, support: HeartHandshake, intel: ScanEye,
		swimsuit: Waves, battle: Rocket, dress: Sparkles, festive: PartyPopper, stage: Music, sport: Medal, service: ConciergeBell, daily: House,
		Exchange: TrainFront
	};
	const Icon = $derived(ICONS[rule.key]);
</script>

<span class="hex" class:on>{#if Icon}<Icon size="56%" />{:else}<img src={getSchoolIconUrl(rule.key)} alt="" />{/if}</span>

<style>
	.hex {
		display: grid;
		place-items: center;
		flex: none;
		width: var(--hex, 34px);
		aspect-ratio: 34 / 36;
		position: relative;
		background: var(--plate, rgb(255 224 242 / 0.14));
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	.on {
		background: var(--metal);
		color: #2a1236;
	}
	/* Mặt trong lõm nhẹ, chừa một vành sáng quanh mép */
	.on::before {
		position: absolute;
		inset: 2.5px;
		background: linear-gradient(155deg, rgb(60 20 50 / 0.2), transparent 55%, rgb(255 255 255 / 0.28));
		clip-path: inherit;
		content: '';
	}
	.hex > :global(*) {
		position: relative;
	}
	img {
		width: 70%;
		aspect-ratio: 1;
		object-fit: contain;
	}
	.on img {
		filter: brightness(0) opacity(0.82);
	}
</style>
