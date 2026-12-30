import type { ArmorType, BulletType } from '../types';
import type { Text } from '../lang';
import { make, x, type Npc, type RaidKit } from './npc-kit';

/** Boss của Tổng lực chiến. Con nào cũng có thể trấn giữ bất kỳ khu vực nào; sức của nó theo khu vực, xem campaign.ts. */

const boss = (id: number, name: Text, { bullet, plate, armor = 30, rate = 0.5, tall, gun = 'RG', person }: { bullet: BulletType; plate: ArmorType; armor?: number; rate?: number; tall: number; gun?: string; person?: boolean }, raid: RaidKit) =>
	make(id, name, { hp: 1, atk: 1, rate, range: 99, armor, bullet, plate, job: 'tank', tall, gun, person }, raid);

export const BOSSES: readonly Npc[] = [
	boss(701001, x('Perorodzilla', 'ペロロジラ'), { bullet: 'Mystic', plate: 'Unarmed', armor: 15, tall: 2.75 }, {
		tint: '#ff9ec4',
		title: x('Quái thú khổng lồ', '巨大な怪獣'),
		hint: x('Hạ Peroro Minion để làm đầy thanh Choáng.', 'ペロロミニオンを倒すとグロッキーゲージが大きく溜まります。'),
		shake: { ex: 48, cc: 14, minion: 36 }, soft: 0.5,
		moves: [
			{
				name: x('Tia nhìn rực lửa', '白熱眼光'), note: x('Quét tia sáng theo hình quạt vào chỗ đông học sinh nhất.', '生徒が最も多い方向へ扇形に光線を放つ。'), act: 0, wind: 1.7, last: 3.4,
				does: [{ area: 'fan', deg: 46, pct: 62, beats: 2, gap: 0.6, look: 'beam', aim: 'crowd' }]
			},
			{
				name: x('Triệu hồi Peroro Minion', 'ペロロミニオン召喚'), note: x('Gọi hai Peroro Minion vào sân.', 'ペロロミニオンを2体呼び出す。'), act: 2, wind: 1, last: 2,
				does: [{ call: 700031, count: 2, hp: 0.3, atk: 0.5 }]
			},
			{
				name: x('Bong bóng nước', '泡沫'), note: x('Phun bong bóng vào hai chỗ, học sinh trúng đòn bắn chậm lại.', '2か所に泡を放ち、当たった生徒の攻撃速度を下げる。'), act: 1, wind: 1.8, last: 3,
				does: [{ area: 'circle', r: 1, count: 2, gap: 0.3, pct: 90, look: 'bubble', aim: 'crowd', fx: [{ stats: { spd: -25 }, s: 16 }] }]
			}
		],
		ult: {
			name: x('Hyper Spiral Nhiệt Thị Tuyến', 'ハイパースパイラル熱視線'), note: x('Xoáy tia nhiệt quét qua cả đội.', '渦巻く熱線で全員を攻撃する。'), act: 3, wind: 2.6, last: 4.4,
			does: [{ area: 'all', pct: 52, beats: 3, gap: 0.4, look: 'spiral' }]
		}
	}),
	boss(701002, x('KAITEN FX Mk.0', 'KAITEN FX Mk.0'), { bullet: 'Pierce', plate: 'LightArmor', armor: 25, rate: 0.7, tall: 2.75, gun: 'MG' }, {
		tint: '#ff7a6b',
		title: x('Robot sushi băng chuyền', '回転寿司ロボ'),
		hint: x('Phá được Khiên đĩa ULTRA trước khi hết giờ thì thanh Choáng đầy thêm hơn một nửa.', 'ULTRAお皿シールドを時間内に破壊すると、グロッキーゲージが半分以上溜まります。'),
		shake: { ex: 34, cc: 12, ward: 60 }, soft: 0.5,
		moves: [
			{
				name: x('Súng máy tôm SUPER', '無限回転・SUPER海老マシンガン'), note: x('Nã liên tục vào một chỗ đông học sinh.', '生徒が集まる場所に連射する。'), act: 0, wind: 1.5, last: 3.2,
				does: [{ area: 'circle', r: 1, pct: 34, beats: 4, gap: 0.3, look: 'bullet', aim: 'crowd' }]
			},
			{
				name: x('Khiên đĩa ULTRA', 'ULTRAお皿シールド'), note: x('Giơ đĩa làm khiên trong 8 giây.', '8秒間、お皿のシールドを構える。'), act: 2, wind: 0.6, last: 1.8,
				does: [{ ward: 0.09, s: 8 }]
			},
			{
				name: x('Tên lửa cá mòi HYPER', 'HYPER鰯ミサイル'), note: x('Phóng tên lửa cá mòi xuống năm chỗ.', '5か所に鰯ミサイルを撃ち込む。'), act: 1, wind: 1.7, last: 3.4,
				does: [{ area: 'circle', r: 1, count: 5, gap: 0.18, pct: 52, look: 'missile', aim: 'crowd' }]
			}
		],
		ult: {
			name: x('Nhát chém cá thu FINAL', 'FINAL鯖スラッシュ'), note: x('Vung kiếm cá thu chém cả đội.', '鯖の剣で全員を斬る。'), act: 3, wind: 2.8, last: 4.4,
			does: [{ area: 'all', pct: 150, look: 'slash' }]
		}
	}),
	boss(701003, x('Goz', 'ゴズ'), { bullet: 'Explosion', plate: 'Unarmed', armor: 20, tall: 2.75, gun: 'HG' }, {
		tint: '#9fe08a',
		title: x('Ảo thuật gia của công viên Slumpia', 'スランピアの魔術師'),
		hint: x('Three-Light Monte chỉ chừa một vòng xanh an toàn, hiện ở chỗ đông học sinh nhất. Xếp các em đứng gần nhau thì nhiều em né được.', 'スリーライトモンテの安全な緑の輪は、生徒が最も多い場所に1つだけ現れます。近くに固めて配置すると、多くの生徒が避けられます。'),
		shake: { ex: 66, cc: 20 }, soft: 0.5,
		moves: [
			{
				name: x('Mũ xu ma thuật', 'マジカルコインハット'), note: x('Đẩy xu theo ba đường, làm choáng học sinh trúng đòn.', '3本のレーンにコインを放ち、当たった生徒を気絶させる。'), act: 1, wind: 1.8, last: 3.2,
				does: [{ area: 'line', w: 0.45, count: 3, gap: 0.25, pct: 74, look: 'coin', aim: 'far', fx: [{ push: 1 }, { cc: 'stun', s: 2.4 }] }]
			},
			{
				name: x('Now You See Us', 'Now You See Us'), note: x('Gạt bỏ mọi hiệu ứng xấu và đánh mạnh hơn một lúc.', '弱体効果をすべて解除し、しばらく攻撃力を上げる。'), act: 0, wind: 0.9, last: 2,
				does: [{ rally: { atk: 25, spd: 30 }, s: 28, clean: true }]
			},
			{
				name: x('Món quà bất ngờ', 'サプライズプレゼント'), note: x('Tặng bom cho học sinh mạnh nhất, nổ lan sang bên cạnh.', '最も強い生徒に爆弾を贈り、周囲も巻き込む。'), act: 2, wind: 2, last: 3,
				does: [{ area: 'circle', r: 1, pct: 145, look: 'bomb', aim: 'strong' }]
			}
		],
		ult: {
			name: x('Three-Light Monte', 'スリーライトモンテ'), note: x('Ánh đèn phủ kín sân, chỉ chừa lại một vòng an toàn.', '安全な輪を1つだけ残して、場全体を照らす。'), act: 3, wind: 2.8, last: 4.2,
			does: [{ area: 'all', pct: 190, safe: 1, look: 'card' }]
		}
	}),
	boss(701011, x('Chesed', 'ケセド'), { bullet: 'Explosion', plate: 'HeavyArmor', armor: 45, rate: 0, tall: 1.9 }, {
		tint: '#ffb45e',
		title: x('Decagrammaton: Quyền năng Từ bi', '慈悲深き苦痛を持って断罪する裁定者'),
		hint: x('Vỏ của nó giảm 45% sát thương. Hạ hết lính Automata thì vỏ mở ra và lõi chịu thêm 130%.', '外殻がダメージを45%軽減します。オートマタを倒し切ると殻が開き、コアが130%多くダメージを受けます。'),
		shake: { ex: 14, cc: 8, minion: 30 }, soft: 1.3, shell: 0.45,
		moves: [
			{
				name: x('Tiếng gọi tới ngai vàng', '玉座への喚び声は此処にありて'), note: x('Gọi ba lính Automata ra trận.', 'オートマタの兵士を3体呼び出す。'), act: 0, wind: 1.2, last: 2.4,
				does: [{ call: 700006, count: 1, hp: 0.42, atk: 0.35 }, { call: 700005, count: 2, hp: 0.24, atk: 0.6 }]
			},
			{
				name: x('Hãy chứng kiến quyền năng chí cao', '至高の権能を目撃せよ'), note: x('Tiếp sức cho lính Automata và bắn sập ba chỗ.', 'オートマタを強化し、3か所を砲撃する。'), act: 1, wind: 1.8, last: 3,
				does: [{ rally: { atk: 40, spd: 30 }, s: 32 }, { area: 'circle', r: 1, count: 3, gap: 0.25, pct: 64, look: 'light', aim: 'crowd' }]
			}
		],
		ult: {
			name: x('Đức vua ban phát từ bi', '王は慈悲を施すものなり'), note: x('Ánh sáng từ vòng hào quang giáng xuống cả đội.', 'ヘイローの光が全員に降り注ぐ。'), act: 3, wind: 2.8, last: 4.2,
			does: [{ area: 'all', pct: 58, beats: 3, gap: 0.4, look: 'light' }]
		}
	}),
	boss(701012, x('Hod', 'ホド'), { bullet: 'Mystic', plate: 'HeavyArmor', armor: 40, tall: 3 }, {
		tint: '#ff8a4d',
		title: x('Decagrammaton: Vinh quang', '輝きに証明されし栄光'),
		hint: x('Khống chế làm đầy thanh Choáng rất nhanh. Tháp Xâm Nhập còn đứng thì nó đỡ bớt 20% sát thương mỗi tháp.', '状態異常でグロッキーゲージが大きく溜まります。ピラーが残っていると、1基につき被ダメージが20%減ります。'),
		shake: { ex: 32, cc: 34, minion: 22 }, soft: 0.6, cover: 0.2,
		moves: [
			{
				name: x('Destruction Type II', 'デストラクションTypeII'), note: x('Bắn tia năng lượng dọc sân.', '直線上にエネルギー光線を放つ。'), act: 1, wind: 1.8, last: 3.4,
				does: [{ area: 'line', w: 0.75, pct: 120, look: 'beam', aim: 'crowd' }]
			},
			{
				name: x('Dựng Tháp Xâm Nhập', 'インベイドピラー生成'), note: x('Dựng hai tháp vừa bắn vừa che chở cho nó.', '自身を守りながら攻撃するピラーを2基生成する。'), act: 2, wind: 1.1, last: 2.4,
				does: [{ call: 700032, count: 2, hp: 0.34, atk: 0.5 }]
			},
			{
				name: x('Destruction Type I', 'デストラクションTypeI'), note: x('Sóng năng lượng nổ rộng quanh một học sinh.', '生徒1人の周囲に大きな衝撃波を起こす。'), act: 0, wind: 2, last: 3.4,
				does: [{ area: 'circle', r: 2, pct: 96, look: 'light', aim: 'crowd' }]
			}
		],
		ult: {
			name: x('Ánh hào quang vinh hiển', '栄光の輝き'), note: x('Quá tải năng lượng, đánh cả đội và làm choáng.', 'エネルギーを過負荷させ、全員を攻撃して気絶させる。'), act: 3, wind: 3, last: 4.6,
			does: [{ area: 'all', pct: 165, look: 'beam', fx: [{ cc: 'stun', s: 3 }] }]
		}
	}),
	boss(701013, x('Hieronymus', 'ヒエロニムス'), { bullet: 'Explosion', plate: 'LightArmor', armor: 30, tall: 2.4 }, {
		tint: '#ff7a5c',
		title: x('Bản tụng ca bị ruồng bỏ', '受肉せし教義'),
		hint: x('Máu hồi cho đội cũng làm đầy thanh Choáng, nên đội có nhiều hồi máu đánh rất lợi.', '味方への回復でもグロッキーゲージが溜まるため、ヒーラーの多いチームが有利です。'),
		shake: { ex: 18, cc: 8, heal: 26 }, soft: 0.6,
		moves: [
			{
				name: x('Lời mời của Damascus', 'ダマススの招請'), note: x('Đánh em yếu máu nhất; máu càng thấp càng đau.', 'HPが最も低い生徒を狙い、HPが低いほど威力が上がる。'), act: 0, wind: 1.7, last: 3.2,
				does: [{ area: 'circle', r: 1, pct: 84, low: 1.8, look: 'light', aim: 'weak' }]
			},
			{
				name: x('Vulgata', 'ウルガータ'), note: x('Nguyền rủa ba chỗ, máu được hồi ở đó giảm một nửa.', '3か所を呪い、受ける回復量を半減させる。'), act: 1, wind: 2.1, last: 3.4,
				does: [{ area: 'circle', r: 1, count: 3, gap: 0.3, pct: 70, look: 'curse', aim: 'crowd', fx: [{ stats: { heal: -50 }, s: 24 }] }]
			},
			{
				name: x('Sự cứu rỗi của sư tử', '獅子の救済'), note: x('Lửa thiêng nổ rộng rồi còn cháy trên sàn.', '聖なる炎が広く爆発し、床に燃え残る。'), act: 2, wind: 2, last: 3.4,
				does: [{ area: 'circle', r: 2, pct: 80, look: 'fire', aim: 'crowd', burn: [16, 4] }]
			}
		],
		ult: {
			name: x('Nỗi đau của sa mạc', '砂漠の苦痛'), note: x('Cả đội chịu sát thương rồi bốc cháy thêm một lúc.', '全員を攻撃し、しばらく燃やし続ける。'), act: 3, wind: 3, last: 4.8,
			does: [{ area: 'all', pct: 130, look: 'fire', fx: [{ dot: 'burn', pct: 40, s: 16 }] }]
		}
	}),
	boss(701021, x('Binah', 'ビナー'), { bullet: 'Pierce', plate: 'HeavyArmor', armor: 45, tall: 3, gun: 'cannon' }, {
		tint: '#ffa53d',
		title: x('Decagrammaton: Kẻ thấu hiểu sự khác biệt', '違いを痛感する静観の理解者'),
		hint: x('Tia Atziluth xuyên cả đường thẳng, đừng xếp nhiều học sinh nối đuôi nhau. Sát thương EX làm nó choáng nhanh nhất.', 'アツィルトの光は直線上を貫くので、縦に並べすぎないように。EXダメージが最もよくグロッキーゲージを溜めます。'),
		shake: { ex: 30, cc: 8 }, soft: 0.6,
		moves: [
			{
				name: x('Ánh sáng Atziluth', 'アツィルトの光'), note: x('Tia sáng khổng lồ xuyên thẳng qua chỗ đông học sinh nhất.', '生徒が最も多い方向へ巨大な光線を放つ。'), act: 0, wind: 2.1, last: 4,
				does: [{ area: 'line', w: 0.95, pct: 62, beats: 3, gap: 0.3, look: 'beam', aim: 'crowd' }]
			},
			{
				name: x('Kiếp hỏa của đại đạo', '大道の劫火'), note: x('Tên lửa rơi xuống bốn học sinh ở gần nhất, để lại lửa cháy.', '最も近い4人にミサイルを撃ち込み、床を燃やす。'), act: 1, wind: 1.9, last: 3.4,
				does: [{ area: 'circle', r: 0, count: 4, gap: 0.2, pct: 104, look: 'missile', aim: 'near', burn: [20, 4] }]
			}
		],
		ult: {
			name: x('Cơn bão thanh tẩy', '浄化の嵐'), note: x('Bão cát cuốn cả đội và làm giảm phòng thủ.', '砂嵐が全員を襲い、防御力を下げる。'), act: 3, wind: 3, last: 4.6,
			does: [{ area: 'all', pct: 60, beats: 3, gap: 0.4, look: 'spiral', fx: [{ stats: { def: -20 }, s: 24 }] }]
		}
	}),
	boss(701022, x('Gregorius', 'グレゴリオ'), { bullet: 'Mystic', plate: 'LightArmor', armor: 35, tall: 2.8 }, {
		tint: '#8f9bff',
		title: x('Người nhạc trưởng của Thánh ca', '聖歌の指揮者'),
		hint: x('Ca đoàn hát cho nó mạnh lên. Hạ ca đoàn sớm để làm đầy thanh Choáng.', '聖歌隊が歌って力を与えます。早めに倒せばグロッキーゲージも溜まります。'),
		shake: { ex: 20, cc: 8, minion: 20 }, soft: 0.6,
		moves: [
			{
				name: x('Lời thì thầm của thánh nhân', '聖者の囁き'), note: x('Âm thanh vang tới cả đội.', '囁きが全員に響き渡る。'), act: 0, wind: 1.8, last: 3.2,
				does: [{ area: 'all', pct: 58, look: 'light' }]
			},
			{
				name: x('Thánh ca Gregorio', 'グレゴリオ聖歌'), note: x('Gọi ca đoàn; nó và ca đoàn cùng đánh mạnh hơn.', '聖歌隊を呼び、自身と聖歌隊の攻撃力を上げる。'), act: 2, wind: 1.2, last: 2.6,
				does: [{ call: 700033, count: 2, hp: 0.3, atk: 0.5 }, { rally: { atk: 20 }, s: 40 }]
			},
			{
				name: x('Sám hối trang nghiêm', '厳粛なる悔悟'), note: x('Phán xét ba chỗ đông học sinh.', '生徒が集まる3か所を裁く。'), act: 1, wind: 2, last: 3.4,
				does: [{ area: 'circle', r: 1, count: 3, gap: 0.3, pct: 92, look: 'curse', aim: 'crowd' }]
			}
		],
		ult: {
			name: x('Cứu tế vạn người', '万人の救恤'), note: x('Khúc cao trào giáng xuống cả đội bốn lần.', '最終楽章が全員に4回降り注ぐ。'), act: 3, wind: 3, last: 5,
			does: [{ area: 'all', pct: 50, beats: 4, gap: 0.4, look: 'light' }]
		}
	}),
	boss(701023, x('Geburah', 'ゲブラ'), { bullet: 'Mystic', plate: 'LightArmor', armor: 40, tall: 1.95 }, {
		tint: '#7fd8ff',
		title: x('Decagrammaton: Uy nghiêm lý trí', '理性を通した畏敬の具現者'),
		hint: x('Nước biển làm bắn chậm, núi băng đóng băng cả đội. Khống chế và EX đều làm nó choáng.', '海水は攻撃速度を下げ、氷山は全員を凍らせます。状態異常とEXの両方でグロッキーを狙えます。'),
		shake: { ex: 24, cc: 14 }, soft: 0.6,
		moves: [
			{
				name: x('Trong lửa, dưới nước', '火の中水の底'), note: x('Ba cột nước biển phun lên, làm bắn chậm.', '3本の海水柱が噴き上がり、攻撃速度を下げる。'), act: 1, wind: 1.9, last: 3.6,
				does: [{ area: 'circle', r: 1, count: 3, gap: 0.35, pct: 78, look: 'water', aim: 'crowd', fx: [{ stats: { spd: -30 }, s: 18 }] }]
			},
			{
				name: x('Con đường tới chân lý', '真理への道'), note: x('Bắn tia sáng vào cả đội.', '光線で全員を攻撃する。'), act: 0, wind: 1.7, last: 3,
				does: [{ area: 'all', pct: 60, look: 'beam' }]
			},
			{
				name: x('Dũng khí vượt trên lý lẽ', '合理を越えた勇猛'), note: x('Ngư lôi lao theo hai đường thẳng.', '2本の直線に魚雷を放つ。'), act: 2, wind: 1.9, last: 3.6,
				does: [{ area: 'line', w: 0.55, count: 2, gap: 0.4, pct: 100, look: 'missile', aim: 'crowd' }]
			}
		],
		ult: {
			name: x('Người phân xử thần thánh', '神聖なる仲裁者'), note: x('Núi băng rơi xuống, đóng băng cả đội.', '氷山を落とし、全員を凍らせる。'), act: 3, wind: 3, last: 4.8,
			does: [{ area: 'all', pct: 160, look: 'ice', fx: [{ cc: 'stun', s: 4.5 }] }]
		}
	}),
	boss(701031, x('Shiro', 'シロ'), { bullet: 'Explosion', plate: 'Unarmed', armor: 15, rate: 0.6, tall: 2.4, gun: 'HG', person: true }, {
		tint: '#9fd4d8',
		title: x('Mimesis của công viên Slumpia', 'スランピアのミメシス'),
		hint: x('Bom lăn đụng phải học sinh Phòng thủ thì dội ngược lại, làm đầy gần nửa thanh Choáng.', '転がる爆弾が防衛科の生徒に当たると跳ね返り、グロッキーゲージが半分近く溜まります。'),
		shake: { ex: 34, cc: 12 }, soft: 0.6,
		moves: [
			{
				name: x('Bùm chéooo!!', 'ドッカァーン！！'), note: x('Ném bom vào ba chỗ đông học sinh.', '生徒が集まる3か所に爆弾を投げる。'), act: 0, wind: 1.9, last: 3.6,
				does: [{ area: 'circle', r: 1, count: 3, gap: 0.3, pct: 88, look: 'bomb', aim: 'crowd' }]
			},
			{
				name: x('Lăn nào lăn nào!', '転がれ転がれー！'), note: x('Lăn một quả bom khổng lồ dọc sân.', '巨大な爆弾を直線上に転がす。'), act: 1, wind: 1.9, last: 3.4,
				does: [{ area: 'line', w: 0.8, pct: 125, look: 'bomb', aim: 'crowd', bounce: 45 }]
			}
		],
		ult: {
			name: x('Bùm chéooo!! Hết cỡ', 'ドッカァーン！！全開'), note: x('Rải bom băng khắp sân, em nào trúng thì bắn chậm hẳn.', '氷の爆弾をばらまき、当たった生徒の攻撃速度を大きく下げる。'), act: 3, wind: 2.8, last: 4.8,
			does: [{ area: 'all', pct: 72, beats: 2, gap: 0.5, look: 'bomb', fx: [{ stats: { spd: -35 }, s: 20 }] }]
		}
	}),
	boss(701032, x('Kuro', 'クロ'), { bullet: 'Pierce', plate: 'Unarmed', armor: 20, tall: 2.45, person: true }, {
		tint: '#c9a2ff',
		title: x('Mimesis của công viên Slumpia', 'スランピアのミメシス'),
		hint: x('Kuro nhắm em mạnh nhất để làm rã rời. Khống chế và sát thương EX đều làm nó choáng.', '最も強い生徒を狙って弱らせます。状態異常とEXダメージの両方でグロッキーを狙えます。'),
		shake: { ex: 34, cc: 22 }, soft: 0.6,
		moves: [
			{
				name: x('Xung phong!!!', '突進だぁ！！！'), note: x('Cho đoàn tàu của công viên lao dọc sân.', '遊園地の乗り物を直線上に突進させる。'), act: 0, wind: 1.8, last: 3.4,
				does: [{ area: 'line', w: 0.75, pct: 118, look: 'spiral', aim: 'crowd' }]
			},
			{
				name: x('Hội chứng Thờ Ơ', 'アパシー・シンドローム'), note: x('Đánh em mạnh nhất, làm em ấy bắn yếu và chậm hẳn đi.', '最も強い生徒を攻撃し、攻撃力と攻撃速度を大きく下げる。'), act: 1, wind: 1.6, last: 3.2,
				does: [{ area: 'circle', r: 1, pct: 95, look: 'curse', aim: 'strong', fx: [{ stats: { atk: -30, spd: -30 }, s: 28 }] }]
			}
		],
		ult: {
			name: x('Nỗi kinh hoàng của Slumpia', 'スランピアの恐怖'), note: x('Phủ nỗi sợ lên cả đội, ai cũng khiếp vía một lúc.', '全員に恐怖を与え、しばらく動けなくする。'), act: 3, wind: 2.8, last: 4.8,
			does: [{ area: 'all', pct: 150, look: 'curse', fx: [{ cc: 'fear', s: 4 }] }]
		}
	}),
	boss(701033, x('Kurokage', 'クロカゲ'), { bullet: 'Mystic', plate: 'ElasticArmor', armor: 30, tall: 2, gun: 'RG' }, {
		tint: '#ff4f7a',
		title: x('Miêu quỷ bước ra từ chuyện kể đêm', '怪談より生まれし猫鬼'),
		hint: x('Hạ các hóa thân nó gọi ra để làm đầy thanh Choáng, và đừng để cả đội đứng dồn một chỗ.', '呼び出した化身を倒すとグロッキーゲージが大きく溜まります。密集しすぎないように。'),
		shake: { ex: 26, cc: 10, minion: 30 }, soft: 0.6,
		moves: [
			{
				name: x('Miêu quỷ rung đất', '猫鬼の地響き'), note: x('Nhảy bổ xuống, chấn động cả một vùng rộng.', '飛びかかって広い範囲を揺らす。'), act: 0, wind: 2, last: 3.6,
				does: [{ area: 'circle', r: 2, pct: 92, look: 'curse', aim: 'crowd' }]
			},
			{
				name: x('Tiếng khóc gọi hóa thân', '化身を呼ぶ鬼哭'), note: x('Gọi hai hóa thân lao vào đội học sinh.', '生徒に襲いかかる化身を2体呼び出す。'), act: 2, wind: 1.2, last: 2.8,
				does: [{ call: 700034, count: 2, hp: 0.26, atk: 0.55 }]
			},
			{
				name: x('Miêu quỷ gầm', '猫鬼の咆哮'), note: x('Tiếng gầm dội xuống ba chỗ.', '咆哮が3か所に響き渡る。'), act: 1, wind: 1.9, last: 3.4,
				does: [{ area: 'circle', r: 1, count: 3, gap: 0.3, pct: 90, look: 'fire', aim: 'crowd' }]
			}
		],
		ult: {
			name: x('Lời đồn lan khắp phố', '広がる街談巷説'), note: x('Lửa quỷ thiêu cả đội hai lượt.', '鬼火が全員を2度焼く。'), act: 3, wind: 3, last: 5,
			does: [{ area: 'all', pct: 84, beats: 2, gap: 0.6, look: 'fire', fx: [{ dot: 'burn', pct: 20, s: 12 }] }]
		}
	})
];
