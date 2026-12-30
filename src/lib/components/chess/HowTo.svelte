<!-- Cách chơi: sáu ý, mỗi ý một hai câu. Số liệu chi tiết đã có trong sổ chi tiêu và sổ tay. -->
<script lang="ts">
	import { Grid3x3, Shapes, Skull, Swords, UserPlus } from 'lucide-svelte';
	import { INTEREST_MAX, LAST_ROUND } from '#lib/core/chess/economy';
	import { WING_LEVELS } from '#lib/core/chess/rules';
	import { t } from '#lib/i18n';
	import ItemIcon from './ItemIcon.svelte';

	let { onClose }: { onClose: () => void } = $props();

	const STEPS: { icon: typeof Swords | null; name: string; text: string }[] = $derived([
		{
			icon: UserPlus,
			name: t('Tuyển học sinh', '生徒募集'),
			text: t('Mua học sinh ở hàng dưới. Ba em giống nhau gộp thành một em cao hơn một sao.', '画面下で生徒を募集。同じ生徒が3人そろうと星が1つ上がります。')
		},
		{
			icon: Grid3x3,
			name: t('Lập đội hình', '部隊編成'),
			text: t(`Kéo Striker lên nửa bàn phía Sensei; bấm vào em nào, các ô hợp với em đó sáng lên. Special có hai chỗ riêng, mở ở cấp ${WING_LEVELS[0]} và ${WING_LEVELS[1]}.`, `Strikerを自陣へドラッグ。生徒を選ぶと最適なマスが光ります。Specialの専用枠はレベル${WING_LEVELS[0]}と${WING_LEVELS[1]}で開きます。`)
		},
		{
			icon: Shapes,
			name: t('Gom Trường - Khoa', '学園と学科'),
			text: t('Đủ số em cùng trường hoặc cùng khoa thì cả nhóm được thêm sức mạnh.', '同じ学園や学科の生徒が一定数そろうと、固有の効果が発動します。')
		},
		{
			icon: Swords,
			name: t('Xuất kích', '出撃'),
			text: t('Hai đội tự đánh, đủ Cost thì tung chiêu EX. Thua thì mất AP, cạn AP là bị loại.', '戦闘は自動。コストがたまるとEXスキルを使います。負けるとAPが減り、0で脱落。')
		},
		{
			icon: Skull,
			name: t('Hạ boss', 'ボス戦'),
			text: t('Boss chờ ở cuối khu vực 2, 3 và 4. Sàn đỏ là chỗ sắp trúng đòn; đầy thanh Choáng thì boss gục.', 'エリア2・3・4の最後に登場。赤い床に攻撃が来ます。グロッキーゲージが満タンになるとボスが倒れます。')
		},
		{
			icon: null,
			name: t('Giữ Credit', 'クレジット'),
			text: t(`Dùng để tuyển lại và lên cấp. Cứ để dành 10 Credit thì mỗi nhiệm vụ được thêm 1, tối đa ${INTEREST_MAX}.`, `再募集やレベルアップに使用。10残すごとに任務後に1増え、最大${INTEREST_MAX}。`)
		}
	]);
	const KEYS = $derived([
		['D', t('Tuyển lại', '再募集')],
		['F', t('Viết báo cáo', 'レポート')],
		['E', t('Cho về trường', '学園に帰す')],
		[t('Dấu cách', 'スペース'), t('Xuất kích', '出撃')]
	]);
</script>

<header>
	<h2>{t('Cách chơi', '遊び方')}</h2>
	<p>{t(`Đi hết ${LAST_ROUND} nhiệm vụ với nhiều AP nhất, hoặc là người cuối cùng trụ lại.`, `全${LAST_ROUND}任務を終えて残りAPで1位になるか、最後の1人になれば優勝。`)}</p>
</header>
<div class="body">
	<ul class="steps">
		{#each STEPS as { icon: Icon, name, text } (name)}
			<li>
				<span class="mark">{#if Icon}<Icon size={24} strokeWidth={2.3} />{:else}<ItemIcon name="credit" size={34} />{/if}</span>
				<h3>{name}</h3>
				<p>{text}</p>
			</li>
		{/each}
	</ul>
	<ul class="keys" aria-label={t('Phím tắt', 'ショートカット')}>
		{#each KEYS as [key, what] (key)}<li><kbd>{key}</kbd>{what}</li>{/each}
	</ul>
</div>
<button type="button" class="done lg-press" onclick={onClose}>{t('Đã hiểu', 'わかった')}</button>

<style>
	header {
		display: grid;
		gap: 4px;
	}
	h2 {
		font-size: 34px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	header p {
		font-size: 16px;
		text-wrap: balance;
	}
	.body {
		display: grid;
		gap: 16px;
		width: 100%;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-color: rgb(255 169 207 / 0.5) transparent;
		scrollbar-width: thin;
	}
	.steps {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
		gap: 10px;
		text-align: left;
	}
	.steps li {
		display: grid;
		grid-template-columns: 46px 1fr;
		align-content: start;
		align-items: center;
		gap: 8px 12px;
		padding: 14px 16px 16px;
		border-radius: 22px;
		background: rgb(20 8 38 / 0.5);
	}
	.mark {
		display: grid;
		place-items: center;
		width: 46px;
		height: 49px;
		background: rgb(255 179 214 / 0.2);
		color: #ffb3d6;
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	h3 {
		font-size: 18px;
		font-weight: 800;
		line-height: 1.25;
	}
	.steps p {
		grid-column: 1 / -1;
		color: rgb(255 240 248 / 0.9);
		font-size: 15px;
		line-height: 1.5;
	}
	.keys {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px 22px;
		font-size: 15px;
	}
	.keys li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	kbd {
		display: grid;
		place-items: center;
		min-width: 30px;
		height: 28px;
		padding: 0 9px;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.16);
		box-shadow: inset 0 -2px 0 rgb(255 224 242 / 0.22);
		font: inherit;
		font-weight: 800;
	}
	.done {
		height: 50px;
		padding: 0 34px;
		border-radius: 99px;
		background: linear-gradient(180deg, #ffa9d0, #f7749f);
		color: #2a0a1c;
		font-size: 17px;
		font-weight: 800;
		cursor: pointer;
	}
	/* Màn hình cảm ứng không có bàn phím */
	@media (hover: none) {
		.keys {
			display: none;
		}
	}
	@media (max-width: 619px) {
		.steps li {
			padding: 11px 13px 13px;
		}
	}
</style>
