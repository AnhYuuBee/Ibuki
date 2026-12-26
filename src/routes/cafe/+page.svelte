<script lang="ts">
	import type { PageProps } from './$types';
	import KivotosCafe from '#lib/components/students/cafe/KivotosCafe.svelte';
	import { pickDailyCafeVisitors } from '#lib/core/cafe-rotation';
	import { t } from '#lib/i18n';

	let { data }: PageProps = $props();

	// 0 là 5 khách cố định của hôm nay; mỗi vé mời đổi sang một lượt khách khác
	let rotation = $state(0);
	let keepInvited = $state(true);

	const visitors = $derived.by(() => {
		const base =
			rotation === 0 ? data.dailyCafeVisitors : pickDailyCafeVisitors(data.allStudents, data.cafeDateKey, 5, rotation);
		const guest = keepInvited ? data.invited : null;
		if (!guest || base.some((s) => s.id === guest.id)) return base;
		return [...base.slice(0, 4), guest];
	});
</script>

<svelte:head>
	<title>{t('Tiệm cafe', 'カフェ')} | Kivotos Archive</title>
	<meta name="description" content={t('Tiệm cafe Kivotos với 5 học sinh ghé thăm mỗi ngày.', '毎日5人の生徒が遊びに来るキヴォトスのカフェ。')} />
</svelte:head>

<KivotosCafe
	{visitors}
	dateKey={data.cafeDateKey}
	isCustomRotation={rotation !== 0 || (keepInvited && data.invited !== null)}
	totalStudents={data.allStudents.length}
	totalSchools={data.totalSchools}
	onRotateVisitors={() => {
		keepInvited = false;
		rotation += 1;
	}}
	onResetDailyVisitors={() => {
		keepInvited = false;
		rotation = 0;
	}}
/>
