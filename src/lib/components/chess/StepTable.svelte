<!-- Số liệu của một Trường - Khoa qua từng mốc; mốc đang đạt được tô sáng. -->
<script lang="ts">
	import type { Group } from '#lib/core/chess/groups';
	import { t, tx } from '#lib/i18n';

	let { group, tier }: { group: Group; tier: number } = $props();
</script>

<table style:--n={group.steps.length}>
	<thead>
		<tr>
			<th scope="col"><span class="sr-only">{t('Chỉ số', '項目')}</span></th>
			{#each group.steps as step, i (step)}<th scope="col"><i class:now={tier === i + 1}>{step}</i></th>{/each}
		</tr>
	</thead>
	<tbody>
		{#each group.rows as line (line.label.vi)}
			<tr>
				<th scope="row">{tx(line.label)}</th>
				{#each line.values as value, i (i)}<td class:now={tier === i + 1}>{value ? tx(value) : '–'}</td>{/each}
			</tr>
		{/each}
	</tbody>
</table>

<style>
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	thead th {
		padding-bottom: 4px;
	}
	thead i {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		margin: 0 auto;
		border-radius: 9px;
		background: rgb(255 224 242 / 0.12);
		font-size: 15px;
		font-style: normal;
		font-weight: 800;
	}
	thead i.now {
		background: var(--tier, #ffd45e);
		color: #22102f;
	}
	tbody tr {
		border-top: 1px solid rgb(255 224 242 / 0.12);
	}
	tbody th {
		padding: 5px 8px 5px 0;
		color: rgb(255 235 246 / 0.82);
		font-weight: 500;
		line-height: 1.35;
		text-align: left;
	}
	td {
		min-width: 46px;
		padding: 5px 4px;
		font-weight: 700;
		text-align: center;
		white-space: nowrap;
	}
	td.now {
		color: var(--tier, #ffd45e);
	}
	@media (max-width: 767px) {
		/* Màn hẹp: tên chỉ số nằm riêng một dòng phía trên các giá trị */
		table,
		thead,
		tbody {
			display: block;
		}
		tr {
			display: grid;
			grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		}
		thead th:first-child {
			display: none;
		}
		tbody th {
			grid-column: 1 / -1;
			padding: 6px 0 0;
			text-align: center;
		}
		td {
			min-width: 0;
			padding: 1px 0 6px;
		}
	}
</style>
