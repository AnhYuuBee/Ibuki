<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import { t } from '#lib/i18n';
</script>

<svelte:head>
	<title>{t('Không tìm thấy trang', 'ページが見つかりません')} | Kivotos Archive</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-24 sm:py-36">
	<h1 class="text-4xl font-extrabold tracking-[-0.03em] text-balance sm:text-5xl">
		{page.status === 404
			? t('Vùng trời này chưa có ngôi sao nào', 'この空に、まだ星はありません')
			: t('Bầu trời đang bị mây che', '空が雲に覆われています')}
	</h1>
	<p class="text-lg text-muted-foreground">
		{page.status === 404
			? t('Đường dẫn không đúng hoặc học sinh này chưa có trong danh bạ.', 'URLが間違っているか、この生徒はまだ名簿に登録されていません。')
			: t(`Trang gặp lỗi ${page.status}. Bạn thử tải lại sau ít phút nhé.`, `エラー${page.status}が発生しました。しばらくしてからもう一度お試しください。`)}
	</p>
	<div class="mt-3 flex flex-wrap gap-3">
		<Button href="/">{t('Về bầu trời', '星空へ戻る')}</Button>
		<Button href="/danh-ba" variant="ghost">{t('Mở danh bạ', '生徒名簿を開く')}</Button>
	</div>
</div>
