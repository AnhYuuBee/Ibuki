<script lang="ts">
	import { ChevronRight, Star } from 'lucide-svelte';
	import { specular } from '#lib/actions/specular';
	import { getSchoolIconUrl, getStudentIconUrl } from '#lib/core/assets';
	import {
		getTerrainGrade,
		getTerrainGradeClass,
		POSITION_META,
		ROLE_META,
		SQUAD_META
	} from '#lib/core/combat-meta';
	import type { StudentSummary } from '#lib/core/types';
	import CombatBadge from '#lib/components/students/CombatBadge.svelte';
	import { t, tx } from '#lib/i18n';

	interface Props {
		students: readonly StudentSummary[];
	}

	let { students }: Props = $props();
</script>

<div use:specular class="lg-glass lg-glass--thick overflow-hidden rounded-[28px]">
	<div class="relative z-10 overflow-x-auto">
		<table class="w-full min-w-[840px] text-left text-sm">
			<thead class="border-b border-border/80 bg-primary-soft/35 text-xs text-muted-foreground">
				<tr>
					<th class="px-5 py-3.5 font-bold">{t('Học sinh', '生徒')}</th>
					<th class="px-3 py-3.5 font-bold">{t('Sao', 'レア度')}</th>
					<th class="px-3 py-3.5 font-bold">{t('Trường', '学園')}</th>
					<th class="px-3 py-3.5 font-bold">{t('Đội hình / Vai trò', '部隊・役割')}</th>
					<th class="px-3 py-3.5 font-bold">{t('Hệ tấn công', '攻撃タイプ')}</th>
					<th class="px-3 py-3.5 font-bold">{t('Giáp', '防御タイプ')}</th>
					<th class="px-3 py-3.5 font-bold">{t('Địa hình (Đô thị / Ngoài trời / Trong nhà)', '地形適応（市街地・屋外・屋内）')}</th>
					<th class="px-4 py-3.5 text-right font-bold">{t('Chi tiết', '詳細')}</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-border/60">
				{#each students as student (student.id)}
					{@const urban = getTerrainGrade(student.streetAdaptation)}
					{@const outdoor = getTerrainGrade(student.outdoorAdaptation)}
					{@const indoor = getTerrainGrade(student.indoorAdaptation)}
					<tr class="group transition-colors hover:bg-primary-soft/35">
						<td class="px-5 py-3">
							<a href="/hoc-sinh/{student.slug}" class="flex items-center gap-3">
								<img
									data-art={student.slug}
									src={getStudentIconUrl(student.id)}
									alt={student.name}
									width="44"
									height="44"
									loading="lazy"
									class="h-11 w-11 shrink-0 rounded-2xl border border-primary/25 object-cover shadow-xs"
								/>
								<div class="min-w-0">
									<div class="font-bold text-foreground transition-colors group-hover:text-primary">
										{student.name}
									</div>
									<div class="font-jp text-xs text-muted-foreground">{student.altName}</div>
								</div>
							</a>
						</td>

						<td class="px-3 py-3 whitespace-nowrap">
							<div class="inline-flex items-center gap-0.5 text-amber-400">
								{#each Array(student.starGrade) as _, idx (idx)}
									<Star class="h-3.5 w-3.5 fill-current" />
								{/each}
							</div>
						</td>

						<td class="px-3 py-3 whitespace-nowrap">
							<div class="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
								<img
									src={getSchoolIconUrl(student.school)}
									alt={student.schoolLabel}
									width="22"
									height="22"
									loading="lazy"
									class="school-emblem h-5.5 w-5.5 object-contain"
								/>
								<span>{student.schoolLabel}</span>
							</div>
						</td>

						<td class="px-3 py-3 whitespace-nowrap">
							<div class="flex items-center gap-1.5">
								<span
									class="rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold {SQUAD_META[
										student.squadType
									].badgeClass}"
								>
									{tx(SQUAD_META[student.squadType].label)}
								</span>
								<span class="text-xs font-semibold text-foreground">
									{tx(ROLE_META[student.tacticRole].label)}
								</span>
								<span class="text-[11px] text-muted-foreground">
									· {tx(POSITION_META[student.position].label)}
								</span>
							</div>
						</td>

						<td class="px-3 py-3 whitespace-nowrap">
							<CombatBadge kind="bullet" value={student.bulletType} />
						</td>

						<td class="px-3 py-3 whitespace-nowrap">
							<CombatBadge kind="armor" value={student.armorType} />
						</td>

						<td class="px-3 py-3 whitespace-nowrap">
							<div class="inline-flex items-center gap-1">
								{#each [urban, outdoor, indoor] as grade, idx (idx)}
									<span
										class="inline-flex h-6.5 w-7 items-center justify-center rounded-lg border text-[11px] font-extrabold {getTerrainGradeClass(
											grade
										)}"
									>
										{grade}
									</span>
								{/each}
							</div>
						</td>

						<td class="px-4 py-3 text-right whitespace-nowrap">
							<a
								href="/hoc-sinh/{student.slug}"
								class="lg-press inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary hover:bg-accent"
							>
								{t('Hồ sơ', 'プロフィール')}
								<ChevronRight class="h-3.5 w-3.5" />
							</a>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
