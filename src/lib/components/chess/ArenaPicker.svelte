<!-- Bảng chọn sân đấu; bấm vào ảnh nào thì sân phía sau đổi ngay. -->
<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { ARENAS, type ArenaId } from '#lib/client/arena';
	import { t, tx } from '#lib/i18n';

	let { arena, onPick, onClose }: { arena: ArenaId; onPick: (id: ArenaId) => void; onClose: () => void } = $props();
</script>

<h2>{t('Chọn sân đấu', 'ステージを選ぶ')}</h2>
<div class="yards" role="radiogroup" aria-label={t('Sân đấu', 'ステージ')}>
	{#each Object.entries(ARENAS) as [id, it] (id)}
		<button type="button" role="radio" aria-checked={arena === id} onclick={() => onPick(id as ArenaId)}>
			<span class="view"><img src="/san-dau/{id}.webp" alt="" width="640" height="343" />{#if arena === id}<i><Check size={20} strokeWidth={3} /></i>{/if}</span>
			<b>{tx(it.name)}</b>
			<small>{tx(it.about)}</small>
		</button>
	{/each}
</div>
<button type="button" class="done lg-press" onclick={onClose}>{t('Xong', '決定')}</button>

<style>
	h2 {
		font-size: 34px;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	.yards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
		gap: 16px;
		width: 100%;
	}
	.yards button {
		display: flex;
		flex-direction: column;
		gap: 6px;
		border-radius: 22px;
		text-align: left;
		cursor: pointer;
	}
	.view {
		position: relative;
		overflow: hidden;
		border-radius: 20px;
	}
	.view img {
		display: block;
		width: 100%;
		height: auto;
		transition: scale 500ms var(--lg-spring-smooth);
	}
	button:hover .view img {
		scale: 1.05;
	}
	/* Viền phải nằm trên ảnh */
	.view::after {
		content: '';
		position: absolute;
		inset: 0;
		border: 3px solid rgb(255 255 255 / 0.18);
		border-radius: inherit;
	}
	[aria-checked='true'] .view::after {
		border-color: #ff9ccb;
	}
	.view i {
		position: absolute;
		top: 10px;
		right: 10px;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: #ff9ccb;
		color: #2a0a1c;
	}
	b {
		padding: 0 4px;
		font-size: 19px;
		font-weight: 800;
	}
	small {
		padding: 0 4px;
		color: rgb(255 235 246 / 0.8);
		font-size: 14px;
		line-height: 1.5;
	}
	.done {
		min-width: 190px;
		height: 52px;
		padding: 0 30px;
		border-radius: 99px;
		background: linear-gradient(180deg, #ffa9d0, #f7749f);
		color: #2a0a1c;
		font-size: 18px;
		font-weight: 800;
		cursor: pointer;
	}
	@media (max-width: 560px) {
		h2 {
			font-size: 28px;
		}
		.yards {
			grid-template-columns: 1fr;
			gap: 14px;
		}
		.yards button {
			display: grid;
			grid-template-columns: 132px 1fr;
			grid-template-rows: auto 1fr;
			gap: 2px 8px;
		}
		.view {
			grid-row: 1 / 3;
			align-self: start;
			border-radius: 16px;
		}
		.view i {
			top: 6px;
			right: 6px;
			width: 28px;
			height: 28px;
		}
		b {
			font-size: 17px;
			line-height: 1.25;
		}
	}
</style>
