<!--
  Thẻ Học sinh "Standee Pha Lê HD" (Acrylic Standee × Liquid Glass):
  - Dùng ảnh portrait/*.webp (575×1280px tách nền HD) thay vì collection 200px mờ,
    giúp khuôn mặt, ánh mắt và vòng Halo của học sinh sắc nét hoàn toàn.
  - Phía sau là hào quang pastel nhẹ hòa cùng bảng màu trắng–hồng + watermark học viện (.school-emblem).
  - Bảng tên kính mờ nổi ở chân thẻ. `data-art` để layout nối thẻ với trang hồ sơ khi chuyển trang.
-->
<script lang="ts">
	import { Archive, Coffee, Crown, Gem, Star, Ticket } from 'lucide-svelte';
	import { pauseOffscreen } from '#lib/actions/pause-offscreen';
	import { specular } from '#lib/actions/specular';
	import CombatBadge from '#lib/components/students/CombatBadge.svelte';
	import RarityEffects from '#lib/components/students/RarityEffects.svelte';
	import { getSchoolIconUrl, getStudentPortraitUrl } from '#lib/core/assets';
	import {
		LIMITED_META,
		ROLE_META,
		SHINY_TIER,
		SQUAD_META
	} from '#lib/core/combat-meta';
	import type { BulletType, StudentSummary } from '#lib/core/types';
	import { t, tx } from '#lib/i18n';

	interface Props {
		student: StudentSummary;
		onInviteToCafe?: (student: StudentSummary) => void;
	}

	let { student, onInviteToCafe }: Props = $props();

	const tier = $derived(SHINY_TIER[student.isLimited]);
	const offset = $derived((student.id * 0.618) % 13);
	const RARITY_ICONS = { 1: Gem, 2: Ticket, 3: Crown, 4: Archive } as const;
	const squadMeta = $derived(SQUAD_META[student.squadType]);
	const roleMeta = $derived(ROLE_META[student.tacticRole]);

	const auraClassMap: Record<BulletType, string> = {
		Explosion: 'aura-explosive',
		Pierce: 'aura-piercing',
		Mystic: 'aura-mystic',
		Sonic: 'aura-sonic'
	};

	function handleInviteClick(event: MouseEvent) {
		if (!onInviteToCafe) return;
		event.preventDefault();
		event.stopPropagation();
		onInviteToCafe(student);
	}
</script>

<a
	use:pauseOffscreen
	use:specular
	href="/hoc-sinh/{student.slug}"
	data-art={student.slug}
	class="standee-card {auraClassMap[student.bulletType]} {tier ?? ''} lg-lift group relative flex aspect-[3/5.6] sm:aspect-[3/4.25] w-full flex-col justify-between overflow-hidden rounded-[26px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
>
	<!-- Nền hào quang pastel theo hệ + vòng cung Halo mờ phía sau nhân vật -->
	<div aria-hidden="true" class="standee-aura pointer-events-none absolute inset-0"></div>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute top-7 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full border border-primary/14"
	></div>
	{#if tier}<RarityEffects {tier} part="back" {offset} />{/if}

	<!-- Watermark huy hiệu Học viện mờ nghệ thuật ở nền trên -->
	<img
		src={getSchoolIconUrl(student.school)}
		alt=""
		aria-hidden="true"
		width="120"
		height="120"
		loading="lazy"
		class="school-emblem pointer-events-none absolute top-10 right-[-14px] h-28 w-28 object-contain opacity-[0.08] transition-transform duration-500 group-hover:scale-110"
	/>

	<!-- Ảnh nhân vật tách nền HD (575×1280px) cắt phần thân trên cực sắc nét -->
	<div class="pointer-events-none absolute inset-x-0 top-1 bottom-12 flex justify-center overflow-hidden">
		<img
			src={getStudentPortraitUrl(student.id)}
			alt={student.name}
			width="575"
			height="1280"
			loading="lazy"
			decoding="async"
			class="h-[138%] w-full object-cover object-top drop-shadow-[0_14px_20px_rgba(185,29,95,0.18)] transition-transform duration-500 ease-out group-hover:scale-[1.055] dark:drop-shadow-[0_14px_22px_rgba(0,0,0,0.55)]"
		/>
	</div>

	<!-- Viền pha lê 1px sáng bao quanh standee -->
	<div aria-hidden="true" class="standee-rim pointer-events-none absolute inset-0 rounded-[26px]"></div>
	{#if tier}<RarityEffects {tier} part="front" {offset} />{/if}

	<!-- Hàng huy hiệu góc trên -->
	<div class="relative z-10 flex items-start justify-between gap-2 p-3">
		<div
			class="standee-chip flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-1.5"
			title="{student.schoolLabel}{student.clubLabel ? ` · ${student.clubLabel}` : ''}"
		>
			<img
				src={getSchoolIconUrl(student.school)}
				alt={student.schoolLabel}
				width="22"
				height="22"
				loading="lazy"
				class="school-emblem h-5.5 w-5.5 object-contain"
			/>
		</div>

		<div class="flex min-w-0 flex-col items-end gap-1.5">
			<div
				class="standee-chip inline-flex items-center gap-0.5 rounded-full px-2.5 py-1"
				aria-label={t(`${student.starGrade} sao`, `★${student.starGrade}`)}
			>
				{#each Array(student.starGrade) as _, idx (idx)}
					<Star class="h-3 w-3 fill-amber-400 text-amber-400" />
				{/each}
			</div>

			{#if student.isLimited !== 0}
				{@const Icon = RARITY_ICONS[student.isLimited]}
				<span class="rarity">
					<Icon size={13} strokeWidth={2.4} />{tx(LIMITED_META[student.isLimited].label)}
				</span>
			{/if}

			{#if onInviteToCafe}
				<button
					type="button"
					onclick={handleInviteClick}
					title={t(`Mời ${student.name} vào tiệm cafe`, `${student.name}をカフェに招待`)}
					aria-label={t(`Mời ${student.name} vào tiệm cafe`, `${student.name}をカフェに招待`)}
					class="standee-chip lg-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-primary opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100"
				>
					<Coffee class="h-3.5 w-3.5" />
				</button>
			{/if}
		</div>
	</div>

	<!-- Bảng tên pha lê nổi (Floating Glass Nameplate) lồng gọn ở chân thẻ -->
	<div class="relative z-10 mt-auto p-2.5">
		<div class="standee-nameplate space-y-1.5 rounded-[20px]">
			<!-- Dòng 1: Squad · Role · Vũ khí -->
			<div class="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase">
				<span
					class="shrink-0 rounded-full px-2 py-0.5 whitespace-nowrap {student.squadType === 'Main'
						? 'bg-primary text-primary-foreground'
						: 'bg-sky-500 text-white'}"
				>
					{tx(squadMeta.label)}
				</span>
				<span class="role truncate text-muted-foreground">{tx(roleMeta.label)}</span>
				<span class="ml-auto rounded-full bg-muted px-1.5 py-0.5 text-foreground/80">
					{student.weaponType}
				</span>
			</div>

			<!-- Dòng 2: Tên học sinh + tên ở ngôn ngữ còn lại -->
			<div class="min-w-0 leading-snug">
				<h3
					class="truncate text-[15px] font-extrabold tracking-tight text-foreground transition-colors group-hover:text-primary"
				>
					{student.name}
				</h3>
				<p class="truncate text-[11px] font-medium text-muted-foreground">
					{student.schoolLabel}
					· <span class="font-jp text-primary/85">{student.altName}</span>
				</p>
			</div>

			<!-- Dòng 3: hệ tấn công, loại giáp -->
			<div class="types flex gap-1.5 pt-1">
				<CombatBadge kind="bullet" value={student.bulletType} />
				<CombatBadge kind="armor" value={student.armorType} />
			</div>
		</div>
	</div>
</a>

<style>
	.standee-card {
		container-type: inline-size;
		background: linear-gradient(180deg, #fff9fc 0%, #fceaf4 100%);
		box-shadow:
			0 2px 4px rgba(145, 28, 80, 0.06),
			0 18px 34px -16px rgba(185, 38, 102, 0.24);
	}

	:global(.dark) .standee-card {
		background:
			radial-gradient(circle at 18% 14%, #fff 0 1px, transparent 1.6px),
			radial-gradient(circle at 82% 30%, #ffd3e8 0 1.2px, transparent 1.8px),
			radial-gradient(circle at 12% 46%, #fff 0 0.8px, transparent 1.4px),
			radial-gradient(circle at 70% 9%, #fff 0 0.8px, transparent 1.4px),
			radial-gradient(circle at 91% 56%, #fff 0 1px, transparent 1.6px),
			linear-gradient(180deg, rgb(112 74 148 / 0.4) 0%, rgb(30 14 52 / 0.62) 100%);
		box-shadow:
			0 2px 6px rgb(8 2 16 / 0.3),
			0 20px 38px -16px rgb(8 2 16 / 0.72);
	}

	/* Hai nhãn chia nhau hết bề ngang nên thẻ nào cũng cao bằng nhau */
	.types > :global(*) {
		flex: 1 1 auto;
	}

	/* Nhãn và quầng sáng quanh thẻ theo độ hiếm */
	.rarity {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 3px 10px 3px 8px;
		border-radius: 999px;
		background: rgb(34 17 56 / 0.78);
		box-shadow: inset 0 0 0 1px rgb(255 226 243 / 0.24);
		color: #e9dcf5;
		font-size: 12px;
		font-weight: 750;
		white-space: nowrap;
	}
	.event .rarity {
		background: linear-gradient(100deg, #a5f7e4, #4fd8c4);
		color: #06342f;
	}
	.limited .rarity {
		background: linear-gradient(100deg, #fff0bd, #ffc45e 55%, #ff9f86);
		color: #46220a;
	}
	.fes .rarity {
		background: linear-gradient(100deg, #ffb3da, #ffe3a3 34%, #b2f8de 62%, #a9d4ff);
		box-shadow: 0 0 14px rgb(255 170 230 / 0.6);
		color: #35124f;
	}
	:global(.dark) .standee-card.event {
		box-shadow: 0 18px 36px -16px rgb(8 2 16 / 0.72), 0 0 20px -6px rgb(45 212 191 / 0.55);
	}
	:global(.dark) .standee-card.limited {
		box-shadow: 0 18px 36px -16px rgb(8 2 16 / 0.72), 0 0 28px -5px rgb(255 178 80 / 0.62);
	}
	:global(.dark) .standee-card.fes {
		box-shadow: 0 18px 36px -16px rgb(8 2 16 / 0.72), -8px 0 34px -6px rgb(255 120 200 / 0.6), 8px 0 34px -6px rgb(110 180 255 / 0.65);
	}

	/* Hào quang pastel siêu nhẹ theo Hệ tấn công hòa hợp tông Trắng–Hồng */
	.aura-explosive .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(244, 114, 152, 0.34) 0%, transparent 74%);
	}
	.aura-piercing .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(251, 191, 136, 0.34) 0%, transparent 74%);
	}
	.aura-mystic .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(147, 197, 253, 0.34) 0%, transparent 74%);
	}
	.aura-sonic .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(216, 160, 252, 0.36) 0%, transparent 74%);
	}

	:global(.dark) .aura-explosive .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(244, 63, 94, 0.24) 0%, transparent 74%);
	}
	:global(.dark) .aura-piercing .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(245, 158, 11, 0.22) 0%, transparent 74%);
	}
	:global(.dark) .aura-mystic .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(59, 130, 246, 0.24) 0%, transparent 74%);
	}
	:global(.dark) .aura-sonic .standee-aura {
		background: radial-gradient(80% 62% at 50% 24%, rgba(168, 85, 247, 0.26) 0%, transparent 74%);
	}

	.standee-rim {
		border: 1px solid rgba(255, 252, 254, 0.92);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.95),
			inset 0 -1px 0 rgba(217, 47, 118, 0.12);
		transition: border-color 220ms var(--lg-ease-out);
	}

	:global(.dark) .standee-rim {
		border: 1px solid rgb(255 226 243 / 0.2);
		box-shadow:
			inset 0 1px 1px rgb(255 244 251 / 0.42),
			inset 0 0 20px rgb(255 220 242 / 0.09),
			inset 0 -1px 1px rgb(255 220 242 / 0.2);
	}

	.standee-card:hover .standee-rim {
		border-color: rgba(236, 79, 146, 0.72);
	}

	.standee-chip {
		background: rgba(255, 249, 252, 0.88);
		border: 1px solid rgba(217, 47, 118, 0.16);
		box-shadow: 0 4px 12px -4px rgba(145, 28, 80, 0.18);
	}

	:global(.dark) .standee-chip {
		background: linear-gradient(180deg, rgb(92 58 124 / 0.66), rgb(34 17 56 / 0.72));
		border: 1px solid rgb(255 226 243 / 0.2);
		box-shadow:
			inset 0 1px 1px rgb(255 244 251 / 0.3),
			0 4px 14px -4px rgb(8 2 16 / 0.55);
	}

	.standee-nameplate {
		padding: 12px;
		background: linear-gradient(180deg, rgba(255, 250, 253, 0.92) 0%, rgba(253, 242, 248, 0.96) 100%);
		border: 1px solid rgba(255, 255, 255, 0.92);
		box-shadow:
			0 8px 22px -10px rgba(145, 28, 80, 0.25),
			inset 0 1px 0 rgba(255, 255, 255, 0.95);
	}

	/* Nằm trên ảnh nhân vật nên làm mờ thật; vùng nhỏ và chỉ thẻ đang thấy mới tốn GPU */
	:global(.dark) .standee-nameplate {
		background: linear-gradient(180deg, rgb(74 44 104 / 0.5) 0%, rgb(26 12 46 / 0.68) 100%);
		-webkit-backdrop-filter: blur(14px) saturate(1.7);
		backdrop-filter: blur(14px) saturate(1.7);
		border: 1px solid rgb(255 226 243 / 0.18);
		box-shadow:
			0 10px 24px -10px rgb(8 2 16 / 0.6),
			inset 0 1px 1px rgb(255 244 251 / 0.34);
	}

	/* Thẻ hẹp trên điện thoại: bỏ vai trò, hệ và giáp xếp hai dòng để không bị cắt chữ */
	@container (max-width: 235px) {
		.role {
			display: none;
		}
		.types {
			flex-direction: column;
			gap: 4px;
		}
		.types > :global(.badge) {
			gap: 4px;
			padding-right: 4px;
			font-size: 11.5px;
		}
		.standee-nameplate {
			padding: 9px;
		}
		.rarity {
			gap: 4px;
			padding-inline: 6px 8px;
			font-size: 11px;
		}
	}
</style>
