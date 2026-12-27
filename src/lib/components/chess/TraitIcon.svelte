<!-- Huy hiệu lục giác: biểu tượng của khoa, hoặc logo nếu là trường. Màu nền lấy từ biến --tier khi đang kích hoạt. -->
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
		background: rgb(255 224 242 / 0.14);
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	.on {
		background: var(--tier);
		color: #22102f;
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
