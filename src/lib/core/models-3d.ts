import type { Text } from './lang';
import type { StudentModel3D } from './types';

/**
 * Tạo danh sách URL tải tệp .glb mô hình 3D Chibi Blue Archive.
 * - Tệp < 19 MB: ưu tiên cdn.jsdelivr.net (tốc độ CDN toàn cầu, nén gzip, CORS *).
 * - Dự phòng (hoặc tệp >= 19 MB): tải trực tiếp từ raw.githubusercontent.com (không giới hạn 20 MB, CORS *).
 */
export function getStudentModelUrls(model: StudentModel3D): readonly string[] {
	const encoded = encodeURIComponent(model.file);
	const rawUrl = `https://raw.githubusercontent.com/${model.repo}/${model.commit}/${encoded}`;
	const jsdelivrUrl = `https://cdn.jsdelivr.net/gh/${model.repo}@${model.commit}/${encoded}`;

	// jsDelivr giới hạn 20 MB/tệp -> trên 18.5 MB dùng thẳng raw.githubusercontent.com
	if (model.size >= 18_500_000) {
		return [rawUrl];
	}
	return [jsdelivrUrl, rawUrl];
}

export function formatModelSizeMb(bytes: number): string {
	if (bytes <= 0) return '';
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Nhãn cho tên động tác trong tệp .glb; quy tắc nào khớp trước thì dùng. */
const CLIP_RULES: readonly (readonly [pattern: RegExp, vi: string, ja: string])[] = [
	[/^Cafe_Idle/, 'Cafe: đứng nghỉ', 'カフェ：待機'],
	[/^Cafe_Walk/, 'Cafe: đi dạo', 'カフェ：散歩'],
	[/^Cafe_Reaction/, 'Cafe: được vỗ đầu', 'カフェ：なでなで'],
	[/^Formation_Idle/, 'Đội hình: sẵn sàng', '編成：待機'],
	[/^Formation_Pickup/, 'Đội hình: nhấc lên', '編成：つまみ上げ'],
	[/^Rearrange/, 'Đội hình: đổi chỗ', '編成：入れ替え'],
	[/^DiceRace/, 'Đua xúc xắc', 'ダイスレース'],
	[/Cutin/, 'Cảnh kỹ năng EX', 'EXスキル演出'],
	[/^Exs/, 'Kỹ năng EX', 'EXスキル'],
	[/Public/, 'Kỹ năng thường', 'ノーマルスキル'],
	[/^Tactical_Start/, 'Xuất kích', '出撃'],
	[/^Victory_Start/, 'Chiến thắng', '勝利'],
	[/^Victory_End/, 'Mừng chiến thắng', '勝利ポーズ'],
	[/Death/, 'Gục ngã', '戦闘不能'],
	[/Dying/, 'Kiệt sức', '瀕死'],
	[/Panic/, 'Hoảng loạn', '混乱'],
	[/Retreat/, 'Rút lui', '撤退'],
	[/Destr?oy|Destory/, 'Bị phá hủy', '破壊'],
	[/Attack_Start/, 'Giương súng', '射撃開始'],
	[/Attack_Ing/, 'Bắn', '射撃'],
	[/Attack_End/, 'Hạ súng', '射撃終了'],
	[/Attack_Delay/, 'Nghỉ giữa loạt bắn', '射撃の合間'],
	[/Ready/, 'Chuẩn bị bắn', '射撃準備'],
	[/Reload/, 'Nạp đạn', 'リロード'],
	[/Callsign/, 'Ra hiệu', '合図'],
	[/Jump/, 'Nhảy qua vật cản', '障害物を飛び越える'],
	[/Move_End/, 'Dừng lại', '停止'],
	[/Move/, 'Chạy chiến đấu', '戦闘中の移動'],
	[/Interaction/, 'Tương tác', 'インタラクション'],
	[/Idle/, 'Tư thế chờ', '待機']
];
const POSTURES: readonly (readonly [pattern: RegExp, vi: string, ja: string])[] = [
	[/^Kneel/, 'Quỳ', 'しゃがみ'],
	[/^Stand/, 'Đứng', '立ち'],
	[/^Tank/, 'Xe tăng', '戦車']
];

/** Đặt tên cho mọi động tác của một mô hình; các động tác cùng loại được đánh số để không trùng nhau. */
export function nameAnimations(clips: readonly string[]): ReadonlyMap<string, Text> {
	const seen = new Map<string, number>();
	const result = new Map<string, Text>();
	for (const clip of clips) {
		const [, vi, ja] = CLIP_RULES.find(([pattern]) => pattern.test(clip)) ?? [null, 'Động tác khác', 'その他'];
		const posture = POSTURES.find(([pattern]) => pattern.test(clip));
		const label: Text = posture ? { vi: `${posture[1]}: ${vi.toLowerCase()}`, ja: `${posture[2]}：${ja}` } : { vi, ja };
		const nth = (seen.get(label.vi) ?? 0) + 1;
		seen.set(label.vi, nth);
		result.set(clip, nth === 1 ? label : { vi: `${label.vi} ${nth}`, ja: `${label.ja} ${nth}` });
	}
	return result;
}
