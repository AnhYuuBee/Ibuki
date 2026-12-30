import type { Text } from '../lang';
import type { ArmorType, BulletType } from '../types';
import type { Fx, Op, Stats } from './ex';
import { make, x, type Body, type Npc, type Skill } from './npc-kit';

/**
 * Quái và các phe của chúng. Mỗi ván rút một phe khác nhau cho từng nhiệm vụ, rồi rút tiếp trong phe đó con nào ra trận;
 * xem `drawFoes` trong campaign.ts. Muốn thêm một phe thì khai báo quái ở MOBS rồi ghi tên phe vào CLANS.
 */

/* ---------- Khuôn chung ---------- */

/** Chỉ số ở mức 1 theo cách đánh; sức mạnh thật do từng nhiệm vụ quyết định nên ở đây chỉ cần đúng tỉ lệ với nhau. */
const KITS = {
	/** Áp sát giật điện. */
	melee: { hp: 320, atk: 23, rate: 0.75, range: 1, armor: 12, job: 'raider', gun: 'SMG', tall: 0.72 },
	SMG: { hp: 400, atk: 21, rate: 1.1, range: 2, armor: 15, job: 'raider', gun: 'SMG' },
	SG: { hp: 520, atk: 36, rate: 0.6, range: 1, armor: 28, job: 'tank', gun: 'SG' },
	AR: { hp: 370, atk: 27, rate: 0.85, range: 4, armor: 15, job: 'assault', gun: 'AR' },
	MG: { hp: 420, atk: 17, rate: 1.4, range: 3, armor: 18, job: 'assault', gun: 'MG' },
	HG: { hp: 340, atk: 27, rate: 0.9, range: 3, armor: 12, job: 'support', gun: 'HG' },
	SR: { hp: 280, atk: 56, rate: 0.4, range: 6, armor: 5, job: 'sniper', gun: 'SR' },
	RL: { hp: 350, atk: 34, rate: 0.5, range: 5, armor: 15, job: 'heavy', gun: 'RL' },
	GL: { hp: 350, atk: 32, rate: 0.55, range: 4, armor: 15, job: 'heavy', gun: 'GL' },
	shield: { hp: 760, atk: 22, rate: 0.6, range: 1, armor: 45, job: 'tank', gun: 'SMG', tall: 1.3 },
	/** Drone bay lơ lửng: mỏng nhưng bắn dai. */
	drone: { hp: 260, atk: 21, rate: 1, range: 3, armor: 5, job: 'assault', gun: 'MG', tall: 1.4 },
	bomber: { hp: 280, atk: 27, rate: 0.6, range: 4, armor: 5, job: 'heavy', gun: 'RL', tall: 1.4 },
	/** Quái trung, thủ lĩnh của một phe. */
	tank: { hp: 1500, atk: 60, rate: 0.45, range: 5, armor: 48, job: 'heavy', gun: 'cannon', wide: 1.6 },
	boxer: { hp: 1700, atk: 48, rate: 0.7, range: 2, armor: 45, job: 'tank', gun: 'MG', wide: 1.6, tall: 1.65 },
	chief: { hp: 1350, atk: 46, rate: 0.85, range: 4, armor: 32, job: 'assault', gun: 'AR', tall: 1.35 },
	/** Quái to nhất, chỉ có ở nhiệm vụ 4-9. */
	titan: { hp: 3500, atk: 80, rate: 0.55, range: 4, armor: 60, job: 'heavy', gun: 'cannon', wide: 1.6, tall: 1.7 }
} as const satisfies Record<string, Omit<Body, 'bullet' | 'plate'>>;
type Kit = keyof typeof KITS;
const PLATE = { light: 'LightArmor', heavy: 'HeavyArmor', bare: 'Unarmed', elastic: 'ElasticArmor', mixed: 'CompositeArmor' } as const satisfies Record<string, ArmorType>;
const mob = (id: number, name: Text, kit: Kit, bullet: BulletType, plate: keyof typeof PLATE, more: Partial<Body> = {}) =>
	make(id, name, { ...KITS[kit], bullet, plate: PLATE[plate], ...more });
/** Học sinh: ngã xuống thì rút lui chứ không nổ tung. */
const girl = (id: number, name: Text, kit: Kit, bullet: BulletType, plate: keyof typeof PLATE, more: Partial<Body> = {}) => mob(id, name, kit, bullet, plate, { person: true, ...more });

/* ---------- Chiêu ---------- */

const skill = (cost: number, frames: number, ...ops: Op[]): Skill => ({ cost, frames, ops });
/** Nổ một vùng nhỏ. */
const boom = (pct = 220, frames = 65, ...fx: Fx[]) => skill(4, frames, { op: 'hit', pct, area: 'circle', r: 1, out: 50, fx });
/** Quét đạn hình quạt. */
const sweep = (pct = 90, deg = 45, frames = 60, ...fx: Fx[]) => skill(4, frames, { op: 'hit', pct, area: 'fan', r: 4, deg, shots: 3, fx });
/** Bắn xuyên một đường thẳng. */
const lance = (pct = 230, frames = 90, ...fx: Fx[]) => skill(5, frames, { op: 'hit', pct, area: 'line', r: 7, w: 0.5, fx });
/** Một phát thật đau vào một em. */
const snap = (pct = 260, frames = 70, ...fx: Fx[]) => skill(4, frames, { op: 'hit', pct, fx });
const guard = skill(4, 40, { op: 'shield', to: 'self', pct: 200, s: 20 });
/** Thổi còi cho cả phe rồi mới bắn. */
const rally = (stats: Stats, frames: number, ...ops: Op[]) => skill(5, frames, { op: 'buff', to: 'allies', stats, s: 24 }, ...ops);
const STUN = (s = 2): Fx => ({ cc: 'stun', s });
const slow = (spd: number): Fx => ({ stats: { spd: -spd }, s: 16 });
const thin = (def: number): Fx => ({ stats: { def: -def }, s: 20 });

/* ---------- Danh sách ---------- */

export const MOBS: readonly Npc[] = [
	// Bầy Sweeper
	mob(700001, x('Sweeper cải tiến', '改造型スイーパー'), 'melee', 'Mystic', 'heavy', { hp: 380, armor: 20 }),
	mob(700002, x('Sweeper', 'スイーパー'), 'melee', 'Mystic', 'light'),
	mob(700231, x('Sweeper Neon Xanh', 'ネオンブルースイーパー'), 'melee', 'Mystic', 'bare', { skill: snap(200, 40, slow(25)) }),
	mob(700232, x('Sweeper Neon Đỏ', 'ネオンレッドスイーパー'), 'melee', 'Explosion', 'light', { atk: 27, hp: 300 }),
	mob(700233, x('Sweeper Neon Vàng', 'ネオンイエロースイーパー'), 'melee', 'Pierce', 'elastic', { hp: 260, rate: 1 }),
	mob(700237, x('Cá sấu máy', 'メカワニ'), 'boxer', 'Explosion', 'bare', {
		range: 3, gun: 'FT', tall: 1.05,
		skill: skill(5, 120, { op: 'hit', pct: 90, area: 'fan', r: 4, deg: 60, shots: 2, fx: [{ dot: 'burn', pct: 24, s: 12 }] })
	}),

	// Tập đoàn PMC Kaiser
	mob(700003, x('Drone quân dụng (Vulcan)', '軍用ドローン（Vulcan）'), 'drone', 'Pierce', 'light'),
	mob(700004, x('Drone quân dụng (tên lửa)', '軍用ドローン（Missile）'), 'bomber', 'Explosion', 'light', { skill: boom(220, 60) }),
	mob(700005, x('Automata quân dụng (AR)', '軍用オートマタ（AR）'), 'AR', 'Pierce', 'heavy'),
	mob(700006, x('Automata quân dụng (khiên)', '軍用オートマタ（Shield）'), 'shield', 'Pierce', 'heavy', { skill: guard }),
	mob(700007, x('Automata quân dụng (RL)', '軍用オートマタ（RL）'), 'RL', 'Explosion', 'heavy', { skill: boom(230, 70) }),
	mob(700011, x('Xe tăng quân dụng', '軍用戦車（Cannon）'), 'tank', 'Explosion', 'heavy', { skill: boom(260, 100, STUN()) }),
	mob(700012, x('Power Loader của PMC', 'PMCのパワーローダー'), 'boxer', 'Pierce', 'heavy', { skill: skill(5, 110, { op: 'salvo', pct: 200, count: 4, splash: 80, r: 1 }) }),
	mob(700021, x('Crusader', 'クルセイダー'), 'titan', 'Explosion', 'heavy', { range: 5, tall: 1.35, skill: boom(260, 110, STUN(3)) }),

	// Máy thử nghiệm của Decagrammaton
	mob(700101, x('Automata thử nghiệm (AR)', '実験用オートマタ（AR）'), 'AR', 'Mystic', 'heavy'),
	mob(700102, x('Automata thử nghiệm (RL)', '実験用オートマタ（RL）'), 'RL', 'Mystic', 'heavy', { skill: boom(210, 70, thin(15)) }),
	mob(700103, x('Automata thử nghiệm (khiên)', '実験用オートマタ（Shield）'), 'shield', 'Mystic', 'heavy', { skill: guard }),
	mob(700104, x('Drone thử nghiệm (Vulcan)', '実験用ドローン（Vulcan）'), 'drone', 'Mystic', 'heavy'),
	mob(700105, x('Drone thử nghiệm (tên lửa)', '実験用ドローン（Missile）'), 'bomber', 'Explosion', 'heavy', { skill: boom(220, 60) }),
	mob(700013, x('Goliath', 'ゴリアテ'), 'boxer', 'Pierce', 'heavy', { range: 3, rate: 0.9, atk: 42, skill: sweep(110, 60, 100) }),
	mob(700107, x('Xe tăng thử nghiệm (railgun)', '実験用戦車（Railgun）'), 'tank', 'Mystic', 'heavy', { gun: 'RG', tall: 0.95, skill: lance(240, 110) }),
	mob(700022, x('Kether Type.C', 'ケテル Type.C'), 'titan', 'Mystic', 'heavy', { gun: 'RG', skill: lance(230, 150, thin(20)) }),
	mob(700109, x('Kether Type.V', 'ケテル Type.V'), 'titan', 'Pierce', 'heavy', { gun: 'MG', rate: 0.8, atk: 58, range: 3, skill: sweep(130, 70, 140) }),

	// Hội Mũ Bảo Hiểm
	girl(700111, x('Thành viên Mũ Bảo Hiểm (AR)', 'ヘルメット団員（AR）'), 'AR', 'Pierce', 'light'),
	girl(700112, x('Thành viên Mũ Bảo Hiểm (SG)', 'ヘルメット団員（SG）'), 'SG', 'Explosion', 'light'),
	girl(700113, x('Thành viên Mũ Bảo Hiểm (SR)', 'ヘルメット団員（SR）'), 'SR', 'Pierce', 'light'),
	mob(700114, x('Automata Mũ Bảo Hiểm', 'ヘルメット団のオートマタ（AR）'), 'AR', 'Explosion', 'heavy', { hp: 440, armor: 25, range: 3 }),
	mob(700117, x('Đội trưởng xung kích Mũ Bảo Hiểm', 'ヘルメット団の突撃隊長'), 'chief', 'Explosion', 'heavy', { range: 2, rate: 1.05, atk: 42, hp: 1600, armor: 40, gun: 'SMG', tall: 1.6, wide: 1.3, skill: rally({ spd: 25 }, 78, { op: 'hit', pct: 80, area: 'fan', r: 3, deg: 60, shots: 3 }) }),
	mob(700118, x('Xe tăng nhẹ Mũ Bảo Hiểm', 'ヘルメット団の軽戦車'), 'tank', 'Pierce', 'light', { gun: 'MG', rate: 0.9, atk: 36, range: 4, armor: 35, tall: 1, skill: sweep(105, 50, 65) }),
	mob(700119, x('Xe tăng hạng nặng Mũ Bảo Hiểm', 'ヘルメット団の重戦車'), 'titan', 'Explosion', 'heavy', { range: 5, tall: 1.3, skill: boom(270, 135, STUN(3)) }),

	// Chợ Đen
	mob(700121, x('Automata Chợ Đen (AR)', 'ブラックマーケットオートマタ（AR）'), 'AR', 'Explosion', 'heavy'),
	mob(700122, x('Automata Chợ Đen (RL)', 'ブラックマーケットオートマタ（RL）'), 'RL', 'Explosion', 'light', { skill: boom(230, 70) }),
	mob(700123, x('Automata Chợ Đen (khiên)', 'ブラックマーケットオートマタ（Shield）'), 'shield', 'Explosion', 'heavy', { skill: guard }),
	mob(700124, x('Drone Chợ Đen (Vulcan)', 'ブラックマーケットドローン（Vulcan）'), 'drone', 'Pierce', 'elastic'),
	mob(700125, x('Drone Chợ Đen (tên lửa)', 'ブラックマーケットドローン（Missile）'), 'bomber', 'Explosion', 'elastic', { skill: boom(220, 60) }),
	mob(700127, x('Xe tăng Chợ Đen (railgun)', 'ブラックマーケット戦車（Railgun）'), 'tank', 'Pierce', 'heavy', { gun: 'RG', tall: 0.95, skill: lance(250, 110) }),
	mob(700129, x('Trực thăng Apache Chợ Đen', 'ブラックマーケットのアパッチ'), 'titan', 'Explosion', 'light', { gun: 'MG', rate: 0.9, atk: 56, armor: 45, range: 3, tall: 2.1, skill: skill(5, 105, { op: 'salvo', pct: 210, count: 3, splash: 60, r: 1 }) }),

	// Sukeban và băng mô tô
	girl(700131, x('Sukeban (SMG)', 'スケバン（SMG）'), 'SMG', 'Explosion', 'light'),
	girl(700132, x('Sukeban (SR)', 'スケバン（SR）'), 'SR', 'Pierce', 'light', { skill: snap(230, 75) }),
	girl(700133, x('Sukeban (MG)', 'スケバン（MG）'), 'MG', 'Pierce', 'light'),
	girl(700134, x('Băng mô tô (SG)', '暴走族（SG）'), 'SG', 'Explosion', 'elastic'),
	girl(700137, x('Trùm băng mô tô đầy tham vọng', '野望あふれる暴走族ボス'), 'chief', 'Explosion', 'elastic', { skill: rally({ atk: 25 }, 100, { op: 'hit', pct: 260 }) }),

	// AMAS của Millennium
	mob(700141, x('AMAS (AR)', 'AMAS（AR）'), 'AR', 'Pierce', 'heavy'),
	mob(700142, x('AMAS (SMG)', 'AMAS（SMG）'), 'SMG', 'Mystic', 'heavy', { hp: 460, armor: 25 }),
	mob(700143, x('AMAS (Vulcan)', 'AMAS（Vulcan）'), 'MG', 'Pierce', 'heavy', { skill: sweep(80, 40, 70) }),
	mob(700147, x('Avant-Garde-kun', 'アバンギャルド君'), 'boxer', 'Mystic', 'heavy', { range: 3, tall: 1.9, skill: rally({ def: 30 }, 110, { op: 'hit', pct: 95, area: 'fan', r: 4, deg: 60, shots: 3 }) }),
	mob(700149, x('Track Crusher', 'トラック·クラッシャー'), 'titan', 'Explosion', 'elastic', { gun: 'MG', rate: 0.85, atk: 58, range: 3, skill: skill(5, 135, { op: 'hit', pct: 210, area: 'line', r: 7, w: 0.8, fx: [{ push: 1 }] }) }),

	// Học viện Cảnh sát Valkyrie
	girl(700151, x('Học sinh Valkyrie (AR)', 'ヴァルキューレ警察学校の生徒（AR）'), 'AR', 'Pierce', 'light', { skill: sweep(60, 35, 75) }),
	girl(700152, x('Học sinh Valkyrie (SG)', 'ヴァルキューレ警察学校の生徒（SG）'), 'shield', 'Explosion', 'light', { gun: 'SG', tall: 1.2, armor: 38, skill: guard }),
	girl(700153, x('Học sinh Valkyrie (SR)', 'ヴァルキューレ警察学校の生徒（SR）'), 'SR', 'Pierce', 'light', { skill: snap(180, 70, slow(20)) }),
	mob(700157, x('Xe bọc thép Valkyrie', 'ヴァルキューレの装甲車'), 'boxer', 'Pierce', 'heavy', { range: 3, tall: 1.2, skill: sweep(80, 55, 85) }),

	// Hội Thánh Justina
	mob(700161, x('Tín đồ Justina (AR)', 'ユスティナ信徒（AR）'), 'AR', 'Mystic', 'bare', { person: true }),
	mob(700162, x('Tín đồ Justina (SMG)', 'ユスティナ信徒（SMG）'), 'SMG', 'Mystic', 'bare', { person: true }),
	mob(700163, x('Tín đồ Justina (SR)', 'ユスティナ信徒（SR）'), 'SR', 'Mystic', 'bare', { person: true, skill: snap(230, 70, thin(20)) }),
	mob(700167, x('Barbara', 'バルバラ'), 'chief', 'Mystic', 'bare', { person: true, gun: 'MG', rate: 1.1, atk: 40, hp: 1700, range: 3, tall: 1.7, skill: sweep(105, 70, 90) }),
	mob(700169, x('Ambrosius', 'アンブロジウス'), 'titan', 'Mystic', 'bare', { person: true, gun: 'RG', armor: 45, tall: 2.2, skill: skill(5, 145, { op: 'hit', pct: 170, area: 'circle', r: 2, fx: [thin(15)] }) }),

	// Công viên Slumpia
	mob(700171, x('Robot thỏ', 'うさロボ（AR）'), 'AR', 'Explosion', 'heavy', { tall: 1.25, skill: sweep(75, 35, 80) }),
	mob(700172, x('Nero ban ngày', '昼のネロ'), 'HG', 'Mystic', 'light', { fixed: true, range: 9, rate: 0.5, atk: 16, hp: 420, tall: 1.3, gun: 'RG', skill: skill(4, 45, { op: 'heal', to: 'weak', count: 1, pct: 330 }) }),
	mob(700173, x('Nero', 'ネロ'), 'HG', 'Mystic', 'bare', { fixed: true, range: 9, rate: 0.55, atk: 26, hp: 420, tall: 1.3, gun: 'RG', skill: snap(190, 45, { stats: { atk: -20 }, s: 20 }) }),
	mob(700177, x('Robot gấu', 'くまロボ（SG）'), 'boxer', 'Explosion', 'heavy', { range: 1, gun: 'SG', rate: 0.6, atk: 60, hp: 1900, tall: 1.75, wide: 1.4, skill: skill(5, 75, { op: 'hit', pct: 190, area: 'around', r: 1, fx: [{ push: 1 }] }) }),

	// Yêu quái Hyakkiyako
	mob(700181, x('Yêu quái Daruma', '化けだるま（MG）'), 'MG', 'Explosion', 'elastic', { hp: 560, armor: 30, tall: 0.85, skill: sweep(80, 50, 85) }),
	mob(700182, x('Yêu quái đèn lồng', '化け提灯（SR）'), 'SR', 'Mystic', 'elastic', { tall: 1.3, gun: 'RG', skill: snap(210, 80, { dot: 'burn', pct: 30, s: 12 }) }),
	mob(700183, x('Yêu quái ô giấy', '化け傘（SG）'), 'SG', 'Mystic', 'elastic', { tall: 1.45, skill: skill(4, 80, { op: 'hit', pct: 170, area: 'fan', r: 2, deg: 90, fx: [{ push: 1 }] }) }),
	mob(700189, x('Katashiro Vô Diện', '無貌の形代'), 'titan', 'Mystic', 'elastic', { fixed: true, range: 9, gun: 'RG', armor: 45, tall: 2.3, skill: skill(5, 150, { op: 'hit', pct: 150, area: 'circle', r: 2, fx: [{ cc: 'fear', s: 4 }] }) }),

	// Chimi Ichiza
	girl(700191, x('Chimi Ichiza (SG)', '魑魅一座・路上流（SG）'), 'SG', 'Mystic', 'elastic', { skill: skill(4, 50, { op: 'hit', pct: 180, area: 'fan', r: 2, deg: 70 }) }),
	girl(700192, x('Chimi Ichiza (MG)', '魑魅一座・路上流（MG）'), 'MG', 'Pierce', 'elastic'),
	girl(700193, x('Chimi Ichiza (RL)', '魑魅一座・路上流（RL）'), 'RL', 'Explosion', 'elastic', { skill: boom(230, 70) }),
	girl(700197, x('Chimi Ichiza đeo mặt nạ Hannya', '般若面の魑魅一座'), 'chief', 'Mystic', 'elastic', { gun: 'SR', rate: 0.45, atk: 88, range: 6, armor: 25, tall: 1.7, skill: lance(210, 90, thin(20)) }),

	// Đội cận vệ Red Winter
	girl(700201, x('Cận vệ Red Winter (AR)', 'レッドウィンター親衛隊（AR）'), 'AR', 'Pierce', 'light'),
	girl(700202, x('Cận vệ Red Winter (GL)', 'レッドウィンター親衛隊（GL）'), 'GL', 'Explosion', 'light', { tall: 1.25, skill: boom(190, 90, { dot: 'chill', pct: 25, s: 12 }) }),
	girl(700203, x('Cận vệ Red Winter (SMG)', 'レッドウィンター親衛隊（SMG）'), 'SMG', 'Pierce', 'light'),
	girl(700207, x('Tiểu đội trưởng cận vệ Red Winter', 'レッドウィンター親衛隊小隊長'), 'chief', 'Pierce', 'light', { tall: 1.55, skill: rally({ atk: 15, spd: 15 }, 70, { op: 'hit', pct: 75, area: 'fan', r: 4, deg: 45, shots: 3 }) }),

	// Kaitenger: mỗi người chỉ có một
	girl(700211, x('Kaitenger Đỏ', 'カイテンジャーレッド'), 'AR', 'Explosion', 'light', { hp: 440, skill: sweep(80, 40, 55) }),
	girl(700212, x('Kaitenger Hồng', 'カイテンジャーピンク'), 'RL', 'Explosion', 'light', { skill: boom(230, 70) }),
	girl(700213, x('Kaitenger Vàng', 'カイテンジャーイエロー'), 'SR', 'Pierce', 'light', { skill: snap(230, 70) }),
	girl(700214, x('Kaitenger Xanh Lá', 'カイテンジャーグリーン'), 'MG', 'Pierce', 'light', { hp: 620, range: 1, armor: 35, job: 'tank', skill: guard }),
	girl(700215, x('Kaitenger Đen', 'カイテンジャーブラック'), 'HG', 'Mystic', 'light', { range: 2, atk: 32, skill: snap(220, 45, STUN()) }),
	mob(700219, x('KAITEN FX Mk.1', 'KAITEN FX Mk.1'), 'titan', 'Explosion', 'heavy', { gun: 'AR', rate: 0.9, atk: 54, range: 3, tall: 1.4, skill: skill(5, 140, { op: 'salvo', pct: 220, count: 5, splash: 80, r: 1 }) }),

	// Kẻ bảo vệ vô danh
	mob(700221, x('Kẻ bảo vệ vô danh Type.F', '無名の守護者Type.F'), 'melee', 'Mystic', 'mixed', { hp: 420, armor: 22, gun: 'HG', tall: 1 }),
	mob(700222, x('Kẻ bảo vệ vô danh Type.M', '無名の守護者Type.M'), 'AR', 'Mystic', 'mixed', { hp: 520, armor: 25, gun: 'RG', rate: 0.6, atk: 38, tall: 1.65, skill: snap(220, 75, thin(20)) }),
	mob(700227, x('Kẻ bảo vệ vô danh Type.B', '無名の守護者Type.B'), 'tank', 'Mystic', 'mixed', { gun: 'RG', hp: 1700, tall: 1, skill: lance(230, 120, slow(30)) }),

	// Quân do boss gọi ra; HP và sức bắn tính theo boss
	mob(700031, x('Peroro Minion', 'ペロロミニオン'), 'HG', 'Mystic', 'bare', { hp: 1, atk: 1, rate: 0.7, range: 1, armor: 0, job: 'raider', tall: 1 }),
	mob(700032, x('Tháp Xâm Nhập', 'インベイドピラー'), 'HG', 'Mystic', 'heavy', { hp: 1, atk: 1, rate: 0.5, range: 9, armor: 0, fixed: true, tall: 1.6, gun: 'RG' }),
	mob(700033, x('Ca đoàn', '聖歌隊'), 'HG', 'Mystic', 'light', { hp: 1, atk: 1, rate: 0.5, range: 6, armor: 0, tall: 1.3, gun: 'RG' }),
	mob(700034, x('Tùy tùng của Kurokage', 'クロカゲの従者'), 'melee', 'Mystic', 'elastic', { hp: 1, atk: 1, armor: 0, gun: 'HG', tall: 0.75 })
];

/* ---------- Phe ---------- */

export interface Clan {
	readonly name: Text;
	/** Quân thường; phe nào có `solo` thì mỗi người chỉ ra trận một lần. */
	readonly soldiers: readonly number[];
	/** Quái trung, đứng đầu ở nhiệm vụ 2-9 và 3-9. */
	readonly leaders: readonly number[];
	/** Quái to nhất, dành cho nhiệm vụ 4-9. */
	readonly titans: readonly number[];
	readonly solo?: true;
}
export const CLANS = {
	sweeper: { name: x('Bầy Sweeper', 'スイーパーの群れ'), soldiers: [700001, 700002, 700231, 700232, 700233], leaders: [700237], titans: [] },
	kaiser: { name: x('PMC Kaiser', 'カイザーPMC'), soldiers: [700003, 700004, 700005, 700006, 700007], leaders: [700011, 700012], titans: [700021] },
	tester: { name: x('Robot Decagrammaton', 'デカグラマトンの実験機'), soldiers: [700101, 700102, 700103, 700104, 700105], leaders: [700013, 700107], titans: [700022, 700109] },
	helmet: { name: x('Hội Mũ Bảo Hiểm', 'ヘルメット団'), soldiers: [700111, 700112, 700113, 700114], leaders: [700117, 700118], titans: [700119] },
	market: { name: x('Chợ Đen', 'ブラックマーケット'), soldiers: [700121, 700122, 700123, 700124, 700125], leaders: [700127], titans: [700129] },
	sukeban: { name: x('Sukeban và băng mô tô', 'スケバンと暴走族'), soldiers: [700131, 700132, 700133, 700134], leaders: [700137], titans: [] },
	amas: { name: x('AMAS mất kiểm soát', '暴走したAMAS'), soldiers: [700141, 700142, 700143], leaders: [700147], titans: [700149] },
	police: { name: x('Đội tuần tra Valkyrie', 'ヴァルキューレ警備隊'), soldiers: [700151, 700152, 700153], leaders: [700157], titans: [] },
	justina: { name: x('Hội Thánh Justina', 'ユスティナ聖徒会'), soldiers: [700161, 700162, 700163], leaders: [700167], titans: [700169] },
	slumpia: { name: x('Công viên Slumpia', 'スランピア'), soldiers: [700171, 700172, 700173], leaders: [700177], titans: [] },
	yokai: { name: x('Yêu quái Hyakkiyako', '百鬼夜行の妖怪'), soldiers: [700181, 700182, 700183], leaders: [], titans: [700189] },
	chimi: { name: x('Chimi Ichiza', '魑魅一座'), soldiers: [700191, 700192, 700193], leaders: [700197], titans: [] },
	guard: { name: x('Đội cận vệ Red Winter', 'レッドウィンター親衛隊'), soldiers: [700201, 700202, 700203], leaders: [700207], titans: [] },
	kaitenger: { name: x('Kaitenger', 'カイテンジャー'), soldiers: [700211, 700212, 700213, 700214, 700215], leaders: [], titans: [700219], solo: true },
	nameless: { name: x('Kẻ bảo vệ vô danh', '無名の守護者'), soldiers: [700221, 700222], leaders: [700227], titans: [] }
} as const satisfies Record<string, Clan>;
export type ClanKey = keyof typeof CLANS;
/** Con quái này thuộc phe nào; quân do boss gọi ra thì không có. */
export const CLAN_OF: ReadonlyMap<number, ClanKey> = new Map(
	Object.entries<Clan>(CLANS).flatMap(([key, { soldiers, leaders, titans }]) => [...soldiers, ...leaders, ...titans].map((id) => [id, key as ClanKey] as const))
);
