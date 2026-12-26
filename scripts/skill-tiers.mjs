/**
 * Kỹ năng có số liệu mạnh dần theo cộng dồn, trạng thái hay số lần dùng.
 *
 * Mô tả gốc chỉ ghi giá trị cơ bản kèm "tăng 1,5 lần"; giá trị thật của từng mức nằm trong
 * `Effects` của SchaleDB. Bảng dưới nói lấy hiệu ứng nào và gọi tên từng mức ra sao.
 *
 * Khóa: "PathName.Slot" hoặc "PathName.Slot.n" với dạng phụ thứ n (ExtraSkills, đếm từ 1).
 * `from` là số: mỗi dòng của Effects[from].Value là một mức. Là mảng: mỗi phần tử là một hiệu ứng, null là không có.
 */
const x = (vi, ja) => ({ vi, ja });
/** Mức đếm bằng số: "0 cái", "3 người"… */
const counts = (list, vi, ja) => list.map((n) => x(`${n} ${vi}`, `${n}${ja}`));

const CHARGE_TITLE = x('Theo mức nạp năng lượng', 'エネルギーのチャージ段階別');
const CHARGE_ROWS = [x('Chưa nạp', 'チャージなし'), x('Nạp mức 1', '1段階'), x('Nạp mức 2', '2段階')];
const clubmates = (title) => ({ title, rows: counts([0, 1, 2, 3], 'người', '人') });

export const SKILL_TIERS = {
	'neru.Ex': [{ title: x('Theo trạng thái', '状態別'), rows: [x('Bình thường', '通常時'), x('Đang nổi giận', '激怒時')], cols: [{ from: [0, 1] }] }],
	'aris.Ex': [{ title: CHARGE_TITLE, rows: CHARGE_ROWS, cols: [{ from: [0, 1, 2] }] }],
	'aris.ExtraPassive': [{ title: CHARGE_TITLE, rows: CHARGE_ROWS, cols: [{ from: 0 }] }],
	'cherino.ExtraPassive': [{ ...clubmates(x('Tổng mức tăng theo số học sinh Red Winter khác trong đội', '編成した他のレッドウィンター生徒の人数別（合計）')), cols: [{ from: 0 }] }],
	'michiru.GearPublic': [{ ...clubmates(x('Tổng mức tăng theo số học sinh cùng câu lạc bộ trong đội', '編成した忍術研究部の生徒の人数別（合計）')), cols: [{ from: 0 }] }],
	'michiru.ExtraPassive': [{ ...clubmates(x('Tổng mức tăng theo số học sinh cùng câu lạc bộ trong đội', '編成した忍術研究部の生徒の人数別（合計）')), cols: [{ from: 0 }] }],
	'serina_christmas.Ex': [
		{ title: x('Hiệu quả xuyên phá cộng thêm theo số "Phước lành đêm thánh"', '「聖夜の祝福」の個数別、貫通特効の増加量'), rows: counts([1, 5, 10, 15], 'cái', '個'), cols: [{ from: 2, pick: [0, 4, 9, 14] }] }
	],
	'hanae_christmas.Ex': [
		{ title: x('Lượng hồi mỗi lần theo số "Phước lành đêm thánh"', '「聖夜の祝福」の個数別、1回の回復量'), rows: counts([1, 5, 10, 15], 'cái', '個'), cols: [{ from: [0, 4, 9, 14] }] }
	],
	'mine.Ex': [{ title: x('Mức giảm né tránh và phòng thủ', '回避値と防御力の減少量'), rows: [x('Kẻ địch thường', '通常の敵'), x('Kẻ địch cỡ vừa', '中型の敵')], cols: [{ from: [2, 3] }] }],
	'yukari.Ex': [
		{ title: x('Sát thương chí mạng thêm theo số "Cầu nguyện" tiêu hao', '消耗した「祈願」の個数別、確定会心ダメージ'), rows: counts([10, 20, 30, 40, 50], 'cái', '個'), cols: [{ from: [1, 2, 3, 4, 5] }] }
	],
	'kazusa_band.ExtraPassive': [{ title: x('Theo số "Sugar Rush"', '「シュガーラッシュ」の個数別'), rows: counts([1, 2], 'cái', '個'), cols: [{ from: [0, 1] }] }],
	'yoshimi_band.Public': [
		{ title: x('Theo số "Sugar Rush" của cả đội', '味方全体の「シュガーラッシュ」の個数別'), rows: counts([0, 2, 4, 6, 8], 'cái', '個'), cols: [{ from: [0, 2, 4, 6, 8] }] }
	],
	'neru_uniform.Ex.1': [
		{
			title: x('Sát thương theo số "Bá khí"', '「覇気」の個数別ダメージ'),
			rows: counts([1, 2, 3, 4, 5], 'cái', '個'),
			cols: [
				{ name: x('Kẻ địch khác', '他の敵'), from: [0, 2, 4, 6, 8] },
				{ name: x('Kẻ địch đang đối chiến', '対戦状態の敵'), from: [1, 3, 5, 7, 9] }
			]
		}
	],
	'pina_guide.Ex': [{ title: x('Theo trạng thái "Dẫn đoàn xong"', '「引率完了」の有無'), rows: [x('Không có', 'なし'), x('Đang có', '保有時')], cols: [{ from: [0, 1] }] }],
	'hasumi_swimsuit.Public': [
		{ title: x('Tỉ lệ chí mạng tăng thêm theo số "Dưa hấu cắt miếng"', '「カットスイカ」の個数別、会心値の増加量'), rows: counts([1, 2, 3, 4], 'cái', '個'), cols: [{ from: 1, pick: [1, 2, 3, 4] }] }
	],
	'eri.Ex': [
		{
			title: x('Theo số "Ma lực sạc điện"', '「充電式魔力」の個数別'),
			rows: [x('0–1 cái', '0～1個'), x('2 cái', '2個'), x('2 cái, mục tiêu có "Sách phép" (cần món đồ yêu thích)', '2個＋対象が「魔導書」を保有（愛用品が必要）')],
			cols: [{ from: [0, 1, 2] }]
		}
	],
	'kanoe.ExtraPassive': [{ ...clubmates(x('Tổng mức tăng theo số đồng đội giáp nặng', '重装甲の味方の人数別（合計）')), cols: [{ from: 0 }] }],
	'miyo.Ex': [
		{
			title: x('Mức tăng tốc độ đánh', '攻撃速度の増加量'),
			rows: [x('Bình thường', '通常時'), x('Khi có 2 "Kế hoạch tác chiến"', '「作戦計画」を2個保有時')],
			cols: [
				{ name: x('Đồng đội', '味方'), from: 1 },
				{ name: x('Bản thân', '自身'), from: 0 }
			]
		}
	],
	'toki_battle.Ex': [{ title: x('Thời gian choáng theo mức nạp năng lượng', 'チャージ段階別の気絶時間'), rows: CHARGE_ROWS, cols: [{ from: [1, 2, 3] }] }],
	'aris_battle.Ex.1': [
		{
			title: CHARGE_TITLE,
			rows: CHARGE_ROWS,
			cols: [
				{ name: x('Mục tiêu chính', '指定した敵'), from: [0, 2, 4] },
				{ name: x('Kẻ địch khác', 'その他の敵'), from: [1, 3, 5] }
			]
		}
	],
	'koyuki_pajama.Ex': [
		{ title: x('Mức tăng sát thương chí mạng', '会心ダメージ率の増加量'), rows: [x('Không giải được hiệu ứng nào', '解除なし'), x('Giải được hiệu ứng bất lợi', '弱体状態を解除した場合')], cols: [{ from: 1 }] }
	],
	'niko.ExtraPassive': [{ title: x('Theo số "Dò địch" của cả đội', '味方全体の「索敵」の個数別'), rows: counts([1, 2, 3, 4, 5, 6], 'cái', '個'), cols: [{ from: 0 }] }],
	'shun_swimsuit.ExtraPassive': [{ title: x('Theo mức của "Nụ hoa"', '「つぼみ」の段階別'), rows: [x('Mức 1', '1段階'), x('Mức 2', '2段階'), x('Mức 3', '3段階')], cols: [{ from: 0 }] }],
	'shunling_swimsuit.Ex': [
		{ title: x('Theo số lần đã dùng trong trận', '戦闘中の使用回数別'), rows: [x('Lần 1', '1回目'), x('Lần 2', '2回目'), x('Lần 3', '3回目'), x('Từ lần 4', '4回目以降')], cols: [{ from: [0, 1, 2, 3] }] }
	],
	'ibuki_swimsuit.Ex.1': [
		{ title: x('Mức tăng sát thương chí mạng', '会心ダメージ率の増加量'), rows: [x('Bình thường', '通常時'), x('Khi có "Hoa vỏ sò"', '「貝殻のお花」保有時')], cols: [{ from: 0 }] }
	],
	'ibuki_swimsuit.Public': [
		{
			title: x('Theo vai trò của 2 người bạn', '友達2人のクラス別'),
			rows: [x('Chống chịu', 'タンク'), x('Tấn công', 'アタッカー'), x('Hỗ trợ', 'サポーター'), x('Hồi phục', 'ヒーラー')],
			cols: [
				{ name: x('Khác vai trò', '異なる場合'), from: [[1, 0], [0, 0], 2, [4, 0]] },
				{ name: x('Cùng vai trò', '同じ場合'), from: [[1, 1], [0, 1], 3, [4, 1]] }
			]
		}
	],
	'hifumi_racing.Ex': [
		{
			title: x('Theo số "Hơi nóng đường đua" tiêu hao', '消耗した「サーキットの熱気」の個数別'),
			rows: [x('0 cái', '0個'), x('1–3 cái', '1～3個'), x('4 cái', '4個')],
			cols: [
				{ name: x('Đòn chính', 'メイン'), from: [0, 1, 7] },
				{ name: x('Mỗi quả đạn thêm', '追加砲弾1発'), from: [null, 2, 8] }
			]
		}
	]
};

/** Cách ghi số giống hệt mô tả gốc: cắt bớt chứ không làm tròn, từ 100% trở lên thì bỏ phần lẻ. */
export function formatEffect(effect, value) {
	const v = Math.abs(value);
	if (effect.Type === 'CrowdControl') return `${Math.floor(v / 100 + 1e-6) / 10}秒`;
	const stat = effect.Stat ?? '';
	if (stat.endsWith('_Base') && !stat.startsWith('Enhance')) return String(Math.floor(v + 1e-6));
	return v >= 10000 ? `${Math.floor(v / 100 + 1e-6)}%` : `${Math.floor(v / 10 + 1e-6) / 10}%`;
}

export function buildTiers(key, effects) {
	const tables = SKILL_TIERS[key];
	if (!tables) return undefined;
	const levels = (index, row = 0) => {
		const effect = effects?.[index];
		const values = effect?.Value?.[row] ?? (row === 0 ? effect?.Scale : undefined);
		if (!values) throw new Error(`skill-tiers: ${key} không còn hiệu ứng ${index}, dòng ${row}`);
		return values.map((v) => formatEffect(effect, v));
	};
	return tables.map(({ title, rows, cols }) => ({
		Title: title,
		...(cols[0].name ? { Cols: cols.map((c) => c.name) } : {}),
		Rows: rows.map((label, i) => ({
			Label: label,
			Values: cols.map(({ from, pick }) => {
				if (!Array.isArray(from)) return levels(from, pick ? pick[i] : i);
				const at = from[i];
				return at === null ? [] : Array.isArray(at) ? levels(...at) : levels(at);
			})
		}))
	}));
}

/** Có mức cường hóa mà cả mô tả lẫn bảng trên đều chưa ghi giá trị: cần thêm vào SKILL_TIERS. */
export function missingTiers(key, skill) {
	if (SKILL_TIERS[key]) return false;
	const text = [skill.Desc ?? '', ...(skill.Parameters ?? []).map((p) => p.at(-1))].join(' ');
	return (skill.Effects ?? []).some((e) => {
		if (e.Type === 'Special') return false;
		const rows = e.Value?.length > 1 ? e.Value : e.Group !== undefined && e.Scale ? [e.Scale] : [];
		return rows.some((r) => {
			const shown = formatEffect(e, r.at(-1));
			return r.at(-1) !== 0 && !text.includes(shown);
		});
	});
}
