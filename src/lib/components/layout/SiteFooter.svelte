<script lang="ts">
	import { t } from '#lib/i18n';
</script>

<footer>
	<p>{t(
			'Dự án cộng đồng phi thương mại. Hình ảnh và nhân vật thuộc bản quyền NEXON Games và Yostar. Bản dịch tiếng Việt do người hâm mộ thực hiện.',
			'非営利のファンサイトです。画像およびキャラクターの著作権はNEXON GamesとYostarに帰属します。'
		)}</p>
	<a href="https://schaledb.com" target="_blank" rel="noopener noreferrer">{t('Dữ liệu: SchaleDB', 'データ：SchaleDB')}</a>
</footer>

<style>
	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px 32px;
		max-width: 1280px;
		margin: 72px auto 0;
		padding: 24px 32px 36px;
		color: var(--lg-ink-2);
		font-size: 14px;
	}
	a {
		color: var(--primary);
		font-weight: 600;
	}
	a:hover {
		text-decoration: underline;
	}
	@media (max-width: 640px) {
		footer {
			padding-inline: 16px;
		}
	}
</style>
