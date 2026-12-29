import type { Text } from '../lang';

/**
 * 27 Trường - Khoa: tên, mốc, số liệu và lời giải thích. Trang /co/truong-khoa, sổ tay trong ván và trận đấu
 * đều đọc từ đây, nên đổi một con số là đổi ở mọi nơi. Cách từng hiệu quả chạy nằm ở battle.ts và game.ts.
 */
export type GroupKind = 'school' | 'job' | 'outfit';

/** Tính "một người" khác với tên trong hồ sơ: Shiroko*Terror là một Shiroko khác, còn Shunling là dạng nhỏ của Shun. */
export const PERSON: Readonly<Record<number, string>> = { 10100: 'Shiroko*Terror', 10011: 'Shun', 10025: 'Shun', 10143: 'Shun', 10144: 'Shun' };

/** Một chỉ số qua từng mốc: `nums` để tính trong trận, `values` là cách viết ra; null là mốc đó chưa có. */
export interface Row {
	readonly label: Text;
	readonly nums: readonly (number | null)[];
	readonly values: readonly (Text | null)[];
}
export interface Group {
	readonly key: string;
	readonly kind: GroupKind;
	/** Trường có tên sẵn trong hồ sơ học sinh thì để null. */
	readonly name: Text | null;
	readonly motto: Text;
	/** Học sinh đứng cạnh tên nhóm. */
	readonly lead: number;
	/** Màu riêng; trường thì lấy màu của trường trên bầu trời. */
	readonly color?: string;
	/** Lối chơi hợp với nhóm. */
	readonly style: Text;
	/** Chất liệu Blue Archive đứng sau hiệu quả. */
	readonly lore?: Text;
	readonly how: Text;
	readonly steps: readonly number[];
	readonly rows: readonly Row[];
	/** Những phần đáng chú ý: hiệu quả ở mốc cao, các món trong thực đơn… */
	readonly extras?: readonly { readonly name: Text; readonly text: Text }[];
}

const x = (vi: string, ja: string): Text => ({ vi, ja });

/** Quân gộp từ hai thẻ, đổi qua lại giữa hai dạng ngay trong trận. `id` là thẻ đại diện, có trong students.json. */
export interface Shifter {
	readonly id: number;
	readonly how: Text;
	readonly forms: readonly { readonly id: number; readonly label: Text; readonly text: Text }[];
}
export const SHIFTERS: readonly Shifter[] = [
	{
		id: 10144,
		how: x('Vào trận ở dạng nhỏ. Tung EX xong thì lớn lên trong 9 giây, sau đó nhỏ lại và nạp năng lượng từ đầu.', '小さい姿で戦闘開始。EXを使うと9秒間大きい姿になり、その後小さい姿に戻ってEXゲージを溜め直す。'),
		forms: [
			{
				id: 10144, label: x('Dạng nhỏ', '小さい姿'),
				text: x('Đầu trận nạp năng lượng cho cả đội, càng đông đồng đội càng nhiều. EX “Bế em đi!” bắn một phát rất mạnh vào một địch, mỗi lần dùng lại yếu đi một chút, tối đa 3 lần.', '開始時、味方の人数に応じて全員のEXゲージが上昇。EX「抱っこしてください！」は敵1人に大ダメージを与えるが、使うたびに少しずつ弱くなる（最大3回）。')
			},
			{
				id: 10143, label: x('Dạng lớn', '大きい姿'),
				text: x('Cứ 3 giây sức mạnh tăng một bậc, tối đa 3 bậc. Hết 9 giây thì tung “Các em nghe cho kỹ nhé?”, dồn hết sức vào một phát bắn rồi nhỏ lại.', '3秒ごとに力が1段階上がる（最大3段階）。9秒経つと「ちゃんと聞いてくださいね？」で全ての力を一撃に込め、小さい姿に戻る。')
			}
		]
	},
	{
		id: 10098,
		how: x('Vào trận ở dạng đỡ đòn. Khiên vỡ hoặc hết giờ thì chuyển sang dạng tấn công; tung EX của dạng tấn công xong thì quay về đỡ đòn.', '防御の姿で戦闘開始。盾が壊れるか時間切れになると攻撃の姿へ切り替わり、攻撃の姿でEXを使うと防御の姿に戻る。'),
		forms: [
			{
				id: 10098, label: x('Dạng đỡ đòn', '防御の姿'),
				text: x('EX “Củng cố thế thủ” dựng khiên lớn làm vật che chắn và tăng phòng thủ, khiên đứng tối đa 8 giây. Tấm giáp gắn thêm giúp nhận ít sát thương hơn.', 'EX「防御姿勢強化」で遮蔽物になる大盾を構え、防御力も上昇。盾は最大8秒間持続する。追加プレートで受けるダメージも減る。')
			},
			{
				id: 10099, label: x('Dạng tấn công', '攻撃の姿'),
				text: x('Đòn đánh xuyên phần lớn giáp địch. EX “Tập trung đột phá” nã một phát cực mạnh vào một địch và nổ lan ra xung quanh.', '攻撃が敵の防御力の大半を無視する。EX「集中突破」は敵1人に強力な一撃を放ち、周囲の敵も巻き込む。')
			}
		]
	}
];

/** Cách viết một con số: tiếng Việt dùng dấu phẩy thập phân, tiếng Nhật dùng dấu chấm. */
type Format = (n: number) => Text;
const write = (before: string, after: string, afterJa = after): Format => (n) => x(before + String(n).replace('.', ',') + after, before + n + afterJa);
const UP = write('+', '%');
const DOWN = write('−', '%');
const PART = write('', '%');
const OF_HP = write('', '% HP');
const GAIN = write('+', '');
const PLAIN = write('', '');
const SECONDS = write('', ' giây', '秒');
const CELLS = write('', ' ô', 'マス');
const EVERY: Format = (n) => x(`${String(n).replace('.', ',')} giây`, `${n}秒ごと`);
const LUCK: Format = (n) => [x('Thường', '普通'), x('Tốt', '良い'), x('Rất tốt', 'とても良い')][n - 1];
const row = (label: Text, format: Format, ...nums: (number | null)[]): Row => ({ label, nums, values: nums.map((n) => (n === null ? null : format(n))) });

const DAMAGE = x('Sát thương', '与ダメージ');
const HP = x('HP tối đa', '最大HP');
const RATE = x('Tốc độ bắn', '攻撃速度');

export const GROUPS: readonly Group[] = [
	/* ---------- Trường ---------- */
	{
		key: 'Gehenna', kind: 'school', name: null, lead: 10004,
		motto: x('Tự do và hỗn loạn', '自由と混沌'),
		style: x('Đánh nhanh, thiêu cả đám', '速攻・延焼'),
		lore: x('Khẩu hiệu “Tự do và hỗn loạn”, những vụ nổ của CLB Phát triển suối nước nóng, và xe tăng Toramaru của Iroha.', '校風「自由と混沌」、温泉開発部の爆破騒ぎ、そしてイロハの戦車「虎丸」。'),
		how: x('Học sinh Gehenna gây thêm sát thương. EX của các em châm Cháy Nổ: địch mất dần HP trong 4 giây và hồi máu ít đi 35%. Cháy Nổ không cộng dồn, trúng lại thì cháy lại từ đầu.', 'ゲヘナ生の与ダメージが増加。EXが命中した敵は「炎上」し、4秒かけてHPを失い、受ける回復も35%減る。炎上は重複せず、再び受けると時間が更新される。'),
		steps: [2, 4, 6, 8, 10],
		rows: [row(DAMAGE, UP, 10, 18, 25, 38, 54), row(x('Cháy Nổ, theo HP của địch', '炎上（敵の最大HP比）'), PART, 6, 7, 8, 11, 15), row(x('Toramaru nã pháo', '虎丸の砲撃'), EVERY, null, null, 6, 5, 4)],
		extras: [
			{ name: x('Đủ 4 em: Nổ dây chuyền', '4人：連鎖爆発'), text: x('Địch gục khi đang cháy thì phát nổ, lửa lan sang những địch đứng cạnh.', '炎上中の敵が倒れると爆発し、隣の敵にも炎上が広がる。') },
			{ name: x('Đủ 6 em: Toramaru xuất kích', '6人：虎丸出撃'), text: x('Xe tăng nã pháo từ sau hàng quân vào chỗ địch đứng đông nhất và châm lửa tại đó. Đủ 8 em thì bắn dồn dập hơn.', '戦車が後方から敵の最も密集した場所を砲撃し、炎上させる。8人で砲撃の間隔が短くなる。') },
			{ name: x('Đủ 10 em: Bão pháo Gehenna', '10人：ゲヘナ砲撃の嵐'), text: x('Mỗi lượt Toramaru nã liền ba phát vào ba chỗ.', '虎丸が一度に3か所を砲撃する。') }
		]
	},
	{
		key: 'Millennium', kind: 'school', name: null, lead: 10015,
		motto: x('Công nghệ và logic', '技術と論理'),
		style: x('Tung kỹ năng liên tục', 'EX連発'),
		lore: x('CLB Kỹ thuật món gì cũng gắn thêm Bluetooth, và robot Avant-Garde do Rio chế tạo.', '何にでもBluetoothを付けたがるエンジニア部と、リオが作った「アバンギャルド君」。'),
		how: x('Học sinh Millennium nạp năng lượng nhanh hơn. Đầu trận, CLB Kỹ thuật gắn cho mỗi em một Mod hợp với cách đánh, kèm chức năng Bluetooth mà không ai cần.', 'ミレニアム生のEXゲージ上昇量が増加。開始時、エンジニア部が戦い方に合ったModを1人に1つ取り付ける。誰も頼んでいないBluetooth機能付き。'),
		steps: [2, 4, 6, 8, 10],
		rows: [
			row(x('Tốc độ nạp năng lượng', 'EXゲージ上昇量'), UP, 15, 25, 30, 33, 55),
			row(x('Giáp Nanotech: giảm sát thương', 'ナノ装甲：被ダメージ'), DOWN, 10, 16, 18, 21, 36),
			row(x('Lõi Tản Nhiệt: tốc độ bắn', '冷却コア：攻撃速度'), UP, 14, 25, 30, 34, 60),
			row(x('Chip Dự Đoán: sức mạnh EX', '予測チップ：EXの威力'), UP, 18, 30, 36, 40, 75),
			row(x('Laser Avant-Garde', 'アバンギャルド君のレーザー'), EVERY, null, null, 6, 5, 4)
		],
		extras: [
			{ name: x('Mod nào cho ai', 'Modの対象'), text: x('Giáp Nanotech cho em cách đánh Phòng thủ, Xung kích. Lõi Tản Nhiệt cho Tấn công, Hỏa lực, Bắn tỉa. Chip Dự Đoán cho Hậu cần, Tình báo.', 'ナノ装甲は防衛・突撃タイプ、冷却コアは強襲・火力・狙撃タイプ、予測チップは支援・情報タイプの生徒へ。') },
			{ name: x('Đủ 6 em: Avant-Garde tham chiến', '6人：アバンギャルド君参戦'), text: x('Robot của Rio bắn laser quét dọc bàn, chọn đường trúng nhiều địch nhất và bỏ qua giáp.', 'リオのロボットが盤面を縦に貫くレーザーを発射。最も多くの敵に当たる列を狙い、防御力を無視する。') },
			{ name: x('Đủ 8 em: Bản sao lưu', '8人：バックアップ'), text: x('EX đầu tiên của mỗi em Millennium được tung lại lần nữa với 50% sức mạnh.', '各ミレニアム生の最初のEXが、威力50%でもう一度発動する。') },
			{ name: x('Đủ 10 em: Avant-Garde Mk.2', '10人：アバンギャルド君Mk.2'), text: x('Tia laser rộng gấp đôi.', 'レーザーの幅が2倍になる。') }
		]
	},
	{
		key: 'Trinity', kind: 'school', name: null, lead: 10059,
		motto: x('Tiệc trà và pháo binh', '紅茶と砲兵隊'),
		style: x('Thủ chắc, kéo dài trận', '堅守・持久戦'),
		lore: x('Nagisa vừa thưởng trà vừa gọi pháo kích, và chiếc bánh cuộn dọa nhét vào miệng Mika.', '紅茶を片手に砲撃を呼ぶナギサと、ミカの口に詰め込もうとしたロールケーキ。'),
		how: x('Học sinh Trinity có thêm giáp. Cứ 5 giây, Tiệc trà gọi một loạt pháo vào chỗ địch đứng đông nhất, rồi đem bánh cuộn hồi máu cho 2 đồng đội yếu nhất.', 'トリニティ生の防御力が上昇。5秒ごとにティーパーティーが敵の最も密集した場所を砲撃し、HPの低い味方2人にロールケーキを届けて回復する。'),
		steps: [2, 4, 6, 8, 10],
		rows: [
			row(x('Giáp', '防御力'), GAIN, 6, 14, 27, 33, 56),
			row(x('Pháo, theo sức bắn của trường', '砲撃（学園の攻撃力比）'), PART, 35, 75, 105, 112, 140),
			row(x('Bánh cuộn: hồi HP', 'ロールケーキ：HP回復'), PART, 3, 7, 11, 11, 15)
		],
		extras: [
			{ name: x('Đủ 6 em: Thánh ca', '6人：聖歌'), text: x('Khi em Trinity đầu tiên gục, những em Trinity còn lại hồi 20% HP.', '最初のトリニティ生が倒れた時、残りのトリニティ生のHPが20%回復。') },
			{ name: x('Đủ 8 em: Time On Target', '8人：Time On Target'), text: x('Loạt pháo làm địch choáng 0,7 giây.', '砲撃が命中した敵は0.7秒気絶する。') },
			{ name: x('Đủ 10 em: Tổng pháo kích', '10人：総砲撃'), text: x('Pháo phủ cả đội địch, cứ 4 giây một loạt.', '4秒ごとに敵全員を砲撃する。') }
		]
	},
	{
		key: 'Hyakkiyako', kind: 'school', name: null, lead: 10014,
		motto: x('Đêm hội trăm quỷ', '百鬼夜行の宴'),
		style: x('Tính vị trí đứng', '配置重視'),
		lore: x('Ngôi trường lúc nào cũng có lễ hội, và thuật thế thân mà CLB Nghiên cứu nhẫn thuật luyện mãi.', 'いつもお祭りでにぎわう学園と、忍術研究部が練習中の「身代わりの術」。'),
		how: x('Mỗi ván có những ô Đèn Lồng cố định trên nửa bàn. Ai đứng ở đó lúc vào trận được tăng HP và tốc độ bắn, học sinh Hyakkiyako hưởng gấp đôi. Địch bị học sinh Hyakkiyako hạ thì pháo hoa nổ ngay tại chỗ.', '自陣の決まったマスに提灯が灯る（場所はゲームごとに変わる）。開始時にその上にいる味方はHPと攻撃速度が上昇し、百鬼夜行の生徒は効果が2倍。百鬼夜行の生徒が敵を倒すと、その場で花火が炸裂する。'),
		steps: [2, 4, 6, 8, 10],
		rows: [
			row(x('Số ô Đèn Lồng', '提灯のマス数'), CELLS, 4, 5, 7, 9, 28),
			row(HP, UP, 4, 7, 10, 14, 25),
			row(RATE, UP, 4, 8, 11, 13, 24),
			row(x('Pháo hoa, theo sức bắn', '花火（攻撃力比）'), PART, 60, 100, 150, 190, 320)
		],
		extras: [
			{ name: x('Đủ 6 em: Thuật thế thân', '6人：身代わりの術'), text: x('Lần đầu xuống dưới 30% HP, học sinh Hyakkiyako để lại một khúc gỗ, biến mất 1,5 giây rồi lùi về sau 1 ô.', 'HPが初めて30%を下回ると丸太を残して1.5秒間姿を消し、1マス後ろに下がる。') },
			{ name: x('Đủ 10 em: Vạn đăng hội', '10人：万灯会'), text: x('Đèn Lồng sáng khắp nửa bàn của bạn.', '自陣のすべてのマスに提灯が灯る。') }
		]
	},
	{
		key: 'Exchange', kind: 'school', name: x('Liên Tuyến', '連絡線'), lead: 10117, color: '#7fd4e8',
		motto: x('Chuyến tàu liên trường', '学園をつなぐ列車'),
		style: x('Chọn toa cho hợp đội', '車両の組み合わせ'),
		lore: x('Tàu của Highlander, thợ lặn của Odyssey và những vị khách từ thế giới khác.', 'ハイランダーの列車、オデュッセイアの潜水士、そして異世界からの来客たち。'),
		how: x('Cứ vài giây, tàu chạy qua bàn và mở một toa, lần lượt từng toa. Toa nào chỉ có khi học sinh của toa đó đang ở trên bàn.', '数秒ごとに列車が通過し、車両が1両ずつ順番に効果を発揮する。盤面に担当の生徒がいる車両だけが連結される。'),
		steps: [3, 5, 7, 9],
		rows: [
			row(x('Tàu chạy', '列車の間隔'), EVERY, 5, 4, 3, 2),
			row(x('Toa Highlander, theo sức bắn', 'ハイランダー（攻撃力比）'), PART, 115, 200, 235, 330),
			row(x('Toa Odyssey: cả đội hồi HP', 'オデュッセイア：全員回復'), PART, 6, 14, 15, 22),
			row(x('Toa Khách mời, theo HP của địch', 'ゲスト（敵の最大HP比）'), PART, 15, 25, 28, 38)
		],
		extras: [
			{ name: x('Toa Highlander', 'ハイランダー車両'), text: x('Hikari, Nozomi, Aoba. Tàu lao ngang hàng có đông địch nhất, gây sát thương và choáng 0,8 giây.', 'ヒカリ、ノゾミ、アオバ。敵が最も多い列を列車が駆け抜け、ダメージと0.8秒の気絶を与える。') },
			{ name: x('Toa Odyssey', 'オデュッセイア車両'), text: x('Kokoro, Kotone. Hồi máu cho cả đội.', 'ココロ、コトネ。味方全員のHPを回復する。') },
			{ name: x('Toa Khách mời', 'ゲスト車両'), text: x('Misaka Mikoto, Shokuhou Misaki. Một phát Railgun vào địch còn nhiều máu nhất, bỏ qua giáp.', '御坂美琴、食蜂操祈。残りHPが最も多い敵に、防御力を無視する超電磁砲を放つ。') }
		]
	},
	{
		key: 'RedWinter', kind: 'school', name: null, lead: 10017,
		motto: x('Cách mạng!', '革命だ！'),
		style: x('Dồn sức cho một em', '1人を集中強化'),
		lore: x('Cherino mê pudding, liên tục bị lật đổ rồi lại lên làm Hội Trưởng.', 'プリンが大好きで、何度クーデターで倒されても会長に返り咲くチェリノ。'),
		how: x('Bạn phong một em Red Winter làm Hội Trưởng. Em đó mạnh vượt trội, và được dâng pudding hồi máu mỗi khi có em Red Winter tung EX. Hội Trưởng gục thì cách mạng nổ ra: em khác lên thay và hồi 25% HP.', 'レッドウィンター生1人を会長に任命する。会長は大幅に強化され、レッドウィンター生がEXを使うたびにプリンを献上されて回復する。会長が倒れると革命が起き、別の生徒が会長を継いでHPを25%回復する。'),
		steps: [2, 4, 6],
		rows: [
			row(x('HP và sát thương của Hội Trưởng', '会長のHPと与ダメージ'), UP, 20, 32, 54),
			row(x('Địch trúng đòn bắn chậm lại', '命中した敵の攻撃速度'), DOWN, null, 15, 25),
			row(x('Pudding: hồi HP', 'プリン：HP回復'), PART, 3, 5, 7),
			row(x('Trúng đủ 5 đòn thì đóng băng', '5回命中で凍結'), SECONDS, null, null, 1)
		]
	},
	{
		key: 'Abydos', kind: 'school', name: null, lead: 10005,
		motto: x('Khoản nợ khổng lồ', '莫大な借金'),
		style: x('Lội ngược dòng, gom quà', '逆転と報酬'),
		lore: x('Cả trường còn vài em, không ai bỏ ai, cùng gánh khoản nợ hơn 900 triệu yên.', '残った生徒はわずか数人。誰も見捨てず、9億円を超える借金を背負う学園。'),
		how: x('Mỗi khi một đồng đội gục, các em Abydos quyết tâm hơn: được 10 năng lượng, đánh mạnh và nhanh hơn, cộng dồn 3 lần. Mỗi địch do Abydos hạ trả 1 điểm nợ, thua trận được thêm 3 điểm. Trả xong một đợt thì nhận quà.', '味方が倒れるたびにアビドス生が奮い立つ。EXゲージが10上昇し、与ダメージと攻撃速度も上がる（最大3回）。敵を1人倒すごとに返済ポイント1、敗北時はさらに3を獲得し、1回分を返し終えるたびに報酬を受け取る。'),
		steps: [2, 4, 5],
		rows: [row(x('Sát thương mỗi khi đồng đội gục', '仲間が倒れるごとの与ダメージ'), UP, 8, 16, 18), row(x('Tốc độ bắn mỗi khi đồng đội gục', '仲間が倒れるごとの攻撃速度'), UP, 6, 12, 14)],
		extras: [
			{ name: x('Đủ 5 em: Không bỏ ai lại', '5人：誰も置いていかない'), text: x('Em Abydos cuối cùng còn trụ nhận khiên bằng 25% HP.', '最後に残ったアビドス生は最大HP25%のシールドを得る。') },
			{ name: x('Đợt nợ 1: đủ 12 điểm', '1回目：12ポイント'), text: x('Nhận Credit.', 'クレジットを獲得。') },
			{ name: x('Đợt nợ 2: đủ 30 điểm', '2回目：30ポイント'), text: x('Một học sinh giá 4 Credit xin vào đội.', '募集費用4クレジットの生徒が1人加入。') },
			{ name: x('Đợt nợ 3: đủ 55 điểm', '3回目：55ポイント'), text: x('Nhận Credit và một học sinh Abydos giá 5 Credit.', 'クレジットを獲得し、募集費用5クレジットのアビドス生が1人加入。') }
		]
	},
	{
		key: 'Shanhaijing', kind: 'school', name: null, lead: 10069,
		motto: x('Thực đơn hôm nay', '本日のお品書き'),
		style: x('Đổi cách chơi theo từng nhiệm vụ', '任務ごとに変化'),
		lore: x('Phố ẩm thực của Rumi, và những thứ Saya lén bỏ thêm vào.', 'ルミの営むグルメ街と、サヤがこっそり混ぜる怪しい薬。'),
		how: x('Mỗi nhiệm vụ, bếp Shanhaijing dọn một món cho cả đội, báo trước khi vào trận. Bếp gom nguyên liệu sau mỗi trận: thắng được 2, thua được 4. Đủ 12 thì trận sau mở Đại Tiệc, dọn cả ba món cùng lúc.', '任務ごとに料理が1品、味方全員にふるまわれる（戦闘前に発表）。戦闘後に食材が集まり、勝てば2、負ければ4。12集まると次の戦闘は大宴会になり、3品すべてが同時に出る。'),
		steps: [2, 3, 5],
		rows: [
			row(x('Mì cay: sát thương', '激辛麺：与ダメージ'), UP, 14, 22, 42),
			row(x('Trà thảo mộc: hồi HP mỗi giây', '薬草茶：毎秒HP回復'), PART, 1.3, 2.1, 4),
			row(x('Bánh bao hoàng kim: tốc độ bắn', '黄金饅頭：攻撃速度'), UP, 16, 25, 48)
		],
		extras: [{ name: x('Trà do Saya pha nên có tác dụng phụ', 'サヤ特製のお茶には副作用がある'), text: x('4 giây đầu cả đội chóng mặt, bắn chậm đi 20%.', '最初の4秒間は目が回り、味方全員の攻撃速度が20%下がる。') }]
	},
	{
		key: 'SRT', kind: 'school', name: null, lead: 10038,
		motto: x('Chỉ định mục tiêu', '目標指定'),
		style: x('Hạ từng địch một', '集中砲火'),
		lore: x('Tiểu đội RABBIT và FOX phối hợp theo lệnh. Miyu thì mờ nhạt tới mức đồng đội cũng quên mất.', '連携して動くRABBIT小隊とFOX小隊。存在感が薄すぎて味方にも忘れられるミユ。'),
		how: x('Cả tiểu đội đánh dấu địch nguy hiểm nhất trong tầm bắn, dồn hỏa lực vào đó và gây thêm sát thương. Hạ xong, mỗi em được nạp năng lượng rồi chuyển sang mục tiêu kế tiếp.', '射程内で最も危険な敵を目標に指定し、小隊全員で集中攻撃。目標への与ダメージも増える。倒すと全員のEXゲージが上昇し、次の目標へ移る。'),
		steps: [2, 4],
		rows: [row(x('Sát thương lên mục tiêu', '目標への与ダメージ'), UP, 32, 44), row(x('Năng lượng khi hạ mục tiêu', '目標撃破時のEXゲージ'), GAIN, 12, 17)],
		extras: [{ name: x('Đủ 4 em: Mờ nhạt như Miyu', '4人：ミユ並みの存在感'), text: x('2,5 giây đầu trận, địch không để ý tới các em SRT mà ngắm người khác.', '最初の2.5秒間、敵はSRT生の存在に気づかず、他の生徒を狙う。') }]
	},
	{
		key: 'Arius', kind: 'school', name: null, lead: 10048,
		motto: x('Tất cả chỉ là hư vô', '全ては虚しいもの'),
		style: x('Càng dồn ép càng đáng sợ', '追い込まれてから本領'),
		lore: x('Câu “Vanitas vanitatum”, và đội quân bóng ma Mimesis mà Arius điều khiển.', '「Vanitas vanitatum」の言葉と、アリウスが操る亡霊の軍勢ミメシス。'),
		how: x('Học sinh Arius hồi máu từ sát thương gây ra. Lần đầu xuống dưới nửa máu, em đó vào trạng thái Hư Vô trong 7 giây: xóa mọi hiệu ứng xấu, nhận khiên, bắn nhanh hơn và đòn đánh xuyên giáp.', 'アリウス生は与えたダメージの一部をHPとして吸収。HPが初めて半分を切ると7秒間「虚無」状態になり、弱体効果をすべて消してシールドを得、攻撃速度が上がり防御力を貫く。'),
		steps: [2, 4],
		rows: [row(x('Hồi HP từ sát thương gây ra', 'ダメージ吸収'), PART, 8, 10), row(x('Tốc độ bắn khi Hư Vô', '虚無時の攻撃速度'), UP, 20, 26), row(x('Xuyên giáp khi Hư Vô', '虚無時の防御力無視'), PART, 35, 45), row(x('Khiên khi Hư Vô', '虚無時のシールド'), OF_HP, 10, 12)],
		extras: [{ name: x('Đủ 4 em: Mimesis', '4人：ミメシス'), text: x('Địch bị Arius hạ sẽ đứng dậy, đánh cho phe bạn trong 6 giây với 35% sức mạnh.', 'アリウス生が倒した敵が立ち上がり、35%の強さで6秒間味方として戦う。') }]
	},
	{
		key: 'WildHunt', kind: 'school', name: null, lead: 10125,
		motto: x('Kiệt tác', '傑作'),
		style: x('Mở đường cho cả đội', '味方全員の火力を補助'),
		lore: x('Học viện nghệ thuật của Kivotos, nơi chiến trường cũng là khung tranh.', '戦場さえもキャンバスにする、キヴォトスの芸術学院。'),
		how: x('Học sinh Wild Hunt có cơ hội chí mạng, gây 170% sát thương. Mỗi đòn trúng vẽ một nét lên địch, giữ 6 giây, tối đa 5 nét. Càng nhiều nét, địch chịu càng nhiều sát thương từ cả đội.', 'ワイルドハント生の攻撃は一定確率で会心になり、ダメージが170%になる。命中するたびに敵に1筆描き込み（6秒間、最大5筆）、筆数が多いほど敵が味方全員から受けるダメージが増える。'),
		steps: [2, 4, 6],
		rows: [row(x('Cơ hội chí mạng', '会心率'), PART, 18, 28, 36), row(x('Địch chịu thêm, mỗi nét', '1筆ごとの被ダメージ'), UP, 2.5, 4.5, 6), row(x('Hoàn thành kiệt tác, theo HP địch', '傑作の完成（敵の最大HP比）'), PART, null, null, 6)],
		extras: [{ name: x('Đủ 6 em: Hoàn thành kiệt tác', '6人：傑作の完成'), text: x('Vẽ đủ 5 nét thì bức tranh nổ tung, gây sát thương bỏ qua giáp, rồi vẽ lại từ đầu.', '5筆そろうと作品が炸裂し、防御力を無視するダメージを与える。その後また最初から描き始める。') }]
	},
	{
		key: 'Valkyrie', kind: 'school', name: null, lead: 20023,
		motto: x('Lệnh bắt giữ', '逮捕状'),
		style: x('Ít người, dễ ghép kèm', '少人数で組み込みやすい'),
		lore: x('Trường cảnh sát của Kanna và Kirino. Còn Fubuki thì chỉ muốn vừa ăn donut vừa nghe radio.', 'カンナやキリノが通う警察学校。フブキはドーナツを食べながらラジオを聴いていたいだけ。'),
		how: x('Vừa vào trận đã còng tay địch có giá tuyển cao nhất: em đó không làm được gì cho tới khi hết giờ và bị giảm giáp cả trận. Địch bị còng mà gục thì phá án xong, học sinh Valkyrie nghỉ tay ăn donut hồi máu.', '戦闘開始と同時に募集費用の最も高い敵に手錠をかけ、しばらく行動不能にし、防御力も戦闘終了まで下げる。手錠をかけた敵が倒れると事件解決。ヴァルキューレ生はドーナツ休憩でHPを回復する。'),
		steps: [2, 3],
		rows: [row(x('Thời gian còng', '拘束時間'), SECONDS, 3.5, 4), row(x('Số địch bị còng', '拘束人数'), PLAIN, 1, 2), row(x('Giáp của địch bị còng', '拘束した敵の防御力'), DOWN, 40, 45), row(x('Donut: hồi HP', 'ドーナツ：HP回復'), PART, 20, 20)]
	},

	/* ---------- Khoa chiến đấu ---------- */
	{
		key: 'tank', kind: 'job', name: x('Phòng thủ', '防衛科'), lead: 13010, color: '#6fb6ff',
		motto: x('Vật che chắn', '遮蔽物'),
		style: x('Thủ chắc, chú ý vị trí', '堅守・配置重視'),
		lore: x('Ra trận là phải tìm chỗ nấp: các em luôn chiến đấu sau vật che chắn.', '戦場ではまず遮蔽物。生徒たちはいつも物陰に身を隠して戦う。'),
		how: x('Vừa vào giao chiến, mỗi em Phòng thủ dựng một vật che chắn ngay chỗ đứng. Nó hứng đạn thay cho em đó và mọi đồng đội đứng sát bên, tới khi vỡ.', '交戦を始めると、防衛科の生徒はその場に遮蔽物を設置する。壊れるまで、自分と隣にいる味方への攻撃を代わりに受け止める。'),
		steps: [2, 4, 6],
		rows: [row(x('Độ bền, theo HP của em dựng', '耐久力（設置者の最大HP比）'), PART, 18, 30, 33)],
		extras: [{ name: x('Đủ 6 em: Gia cố trận địa', '6人：陣地の補強'), text: x('Vật che chắn vỡ thì mỗi em dựng thêm được một cái nữa.', '遮蔽物が壊れても、1人1回まで新しく設置し直せる。') }]
	},
	{
		key: 'raider', kind: 'job', name: x('Xung kích', '突撃科'), lead: 10008, color: '#ff7d6b',
		motto: x('Xung phong!', '突撃！'),
		style: x('Lên trước, đánh giáp lá cà', '前線での接近戦'),
		lore: x('Những em luôn chạy lên đầu tiên, và những khẩu súng chỉ đáng sợ khi áp sát.', '真っ先に飛び出す生徒たちと、近づいてこそ真価を発揮する銃。'),
		how: x('Đầu trận, các em Xung kích lao thẳng tới địch gần nhất và nhận khiên trong 6 giây. Đứng sát địch thì bắn đau hơn; cách 2 ô thì chỉ được một nửa.', '開始直後、突撃科は最も近い敵の目の前へ飛び込み、6秒間シールドを得る。敵に密着しているほど与ダメージが上がり、2マス離れると半分になる。'),
		steps: [2, 3, 4],
		rows: [row(x('Khiên khi xung phong', '突撃時のシールド'), OF_HP, 11, 14, 18), row(x('Sát thương khi đứng sát địch', '密着時の与ダメージ'), UP, 14, 20, 28)],
		extras: [{ name: x('Đủ 4 em: Xông lên nữa!', '4人：もう一度突撃！'), text: x('Hạ được một địch thì lao tiếp tới địch gần nhất và nhận khiên mới.', '敵を倒すたびに次の敵へ突撃し、新しいシールドを得る。') }]
	},
	{
		key: 'assault', kind: 'job', name: x('Tấn công', '強襲科'), lead: 10010, color: '#ffc45e',
		motto: x('Xả hết băng đạn', '全弾発射'),
		style: x('Trận càng dài càng mạnh', '長期戦で加速'),
		lore: x('Mỗi em mang băng đạn riêng, bắn hết mới chịu thay.', '弾倉が空になるまで撃ち続けてから、リロード。'),
		how: x('Tấn công dồn dập: mỗi phát bắn làm phát sau nhanh hơn, cộng dồn 12 lần. Phát thứ 12 là phát cuối băng đạn, bắn ra cả loạt vào 4 địch gần nhất. Cứ thay băng là lặp lại.', '撃つほど勢いづき、1発ごとに攻撃速度が上昇（最大12回）。弾倉の最後となる12発目は、近くの敵4人への一斉射撃になる。リロード後も繰り返す。'),
		steps: [2, 4, 6],
		rows: [row(x('Tốc độ bắn mỗi phát', '1発ごとの攻撃速度'), UP, 2, 3.5, 6), row(x('Loạt cuối băng, theo sức bắn', '最後の一斉射撃（攻撃力比）'), PART, 60, 90, 180)]
	},
	{
		key: 'heavy', kind: 'job', name: x('Hỏa lực', '火力科'), lead: 10007, color: '#ff9a4d',
		motto: x('San phẳng', '一掃'),
		style: x('Dọn địch đứng tụm, phá khiên', '密集した敵とシールドを一掃'),
		lore: x('Súng máy, súng phóng lựu và ống phóng rốc két: nấp sau vật che chắn cũng vô ích.', '機関銃、グレネード、ロケットランチャー。遮蔽物に隠れても無駄。'),
		how: x('Đòn thường nổ lan sang những địch đứng kế bên mục tiêu. Khiên và vật che chắn vỡ nhanh hơn trước hỏa lực của các em.', '通常攻撃の爆発が、対象に隣接する敵も巻き込む。シールドと遮蔽物には、さらに大きなダメージを与える。'),
		steps: [2, 4, 6],
		rows: [row(x('Sát thương lan', '範囲ダメージ'), PART, 34, 50, 76), row(x('Lên khiên và vật che chắn', 'シールド・遮蔽物へのダメージ'), UP, 50, 75, 100)]
	},
	{
		key: 'sniper', kind: 'job', name: x('Bắn tỉa', '狙撃科'), lead: 10000, color: '#c58bff',
		motto: x('Một phát, một mạng', '一撃必殺'),
		style: x('Đứng xa, kết liễu', '遠距離からのとどめ'),
		lore: x('Nằm yên từ xa, chờ đúng một khoảnh khắc.', '遠くで息を潜め、一瞬の隙を待つ。'),
		how: x('Đứng càng xa bắn càng đau. Địch còn quá ít máu thì hạ luôn bằng phát đó.', '対象から離れているほど与ダメージが増加。HPがわずかになった敵は、その一発で仕留める。'),
		steps: [2, 4, 6],
		rows: [row(x('Sát thương mỗi ô khoảng cách', '1マスごとの与ダメージ'), UP, 2.5, 4, 4.5), row(x('Hạ ngay khi địch còn dưới', '即撃破するHP'), OF_HP, 6, 9, 10)],
		extras: [{ name: x('Đủ 6 em: Mục tiêu kế tiếp', '6人：次の標的'), text: x('Hạ được một địch thì lên đạn bắn ngay phát nữa vào địch yếu máu nhất, dù ở bất cứ đâu.', '敵を倒すと、どこにいてもHPの最も低い敵へ即座にもう1発撃ち込む。') }]
	},
	{
		key: 'support', kind: 'job', name: x('Hậu cần', '支援科'), lead: 26003, color: '#6fe0a8',
		motto: x('Thùng tiếp tế', '補給物資'),
		style: x('Tung kỹ năng liên tục', 'EX連発'),
		lore: x('Thanh Cost 10 ô mà Sensei luôn phải canh mỗi trận.', '先生が戦闘のたびに見守る、最大10のコストゲージ。'),
		how: x('Hậu cần nạp dần một thanh Cost chung cho cả đội; mỗi lần Hậu cần tung EX thì thêm 1 Cost. Đủ 10 Cost, một thùng tiếp tế rơi xuống cho em mạnh nhất: hồi máu và tung EX được ngay. Các em nhận luân phiên.', '支援科がチーム共有のコストを少しずつ溜め、EXを使うたびに1増える。10溜まると、最も強い味方に補給物資が届き、HPを回復してすぐにEXを使える。受け取る生徒は順番に替わる。'),
		steps: [2, 4, 6],
		rows: [row(x('Cost mỗi giây', '毎秒のコスト'), GAIN, 1.3, 2.2, 2.3), row(x('Thùng tiếp tế: hồi HP', '補給物資：HP回復'), PART, 15, 25, 32)],
		extras: [{ name: x('Đủ 6 em: Tiếp tế khẩn cấp', '6人：緊急補給'), text: x('Mỗi lần thả hai thùng, cho hai em khác nhau.', '一度に2つ投下され、別々の生徒に届く。') }]
	},
	{
		key: 'intel', kind: 'job', name: x('Tình báo', '情報科'), lead: 10052, color: '#5fe0e0',
		motto: x('Lộ điểm yếu', '弱点解析'),
		style: x('Mở đường cho cả đội', '味方の火力を補助'),
		lore: x('Biết trước loại giáp của địch thì trận nào cũng dễ.', '敵の防御タイプさえ分かれば、どんな戦いも有利になる。'),
		how: x('Cứ 6 giây, Tình báo quét những địch đang bị cả đội nhắm bắn nhiều nhất. Địch bị quét thì lộ hết điểm yếu trong vài giây: loại đạn nào bắn vào cũng khắc giáp. Trúng EX của Tình báo cũng bị quét như vậy.', '6秒ごとに、味方から最も狙われている敵をスキャンする。スキャンされた敵は数秒間弱点が丸見えになり、どの攻撃タイプでも「有効」になる。情報科のEXを受けた敵も同じようにスキャンされる。'),
		steps: [2, 3, 5],
		rows: [row(x('Số địch bị quét', 'スキャン人数'), PLAIN, 1, 2, 3), row(x('Lộ điểm yếu trong', '弱点が見える時間'), SECONDS, 2.5, 3, 4.5)]
	},

	/* ---------- Khoa trang phục ---------- */
	{
		key: 'swimsuit', kind: 'outfit', name: x('Đồ bơi', '水着科'), lead: 10045, color: '#4fc3ff',
		motto: x('Sóng lớn', 'ビッグウェーブ'),
		style: x('Phá đội hình địch', '敵陣の撹乱'),
		lore: x('Những mùa hè ở biển của Kivotos.', 'キヴォトスの夏と海。'),
		how: x('Sóng biển từ phía bạn liên tục tràn qua sân: gây sát thương, cuốn địch lùi 1 ô và làm chúng ướt sũng, bắn chậm đi trong 4 giây. Các em Đồ bơi được nước mát hồi máu.', '味方側から次々と波が押し寄せる。敵にダメージを与えて1マス押し流し、4秒間ずぶ濡れにして攻撃速度を下げる。水着科の生徒は波でHPを回復する。'),
		steps: [2, 4, 6],
		rows: [row(x('Cứ bao lâu một đợt sóng', '波の間隔'), EVERY, 9, 7, 6), row(x('Sát thương theo HP của địch', '敵の最大HPに対するダメージ'), PART, 2.5, 4, 5.5), row(x('Địch bị ướt: tốc độ bắn', 'ずぶ濡れの敵の攻撃速度'), DOWN, 10, 15, 20), row(x('Hồi HP cho Đồ bơi', '水着科のHP回復'), PART, 4, 5, 7)],
		extras: [{ name: x('Đủ 6 em: Sóng thần', '6人：大津波'), text: x('Mỗi đợt sóng cuốn trôi luôn khiên và vật che chắn của địch.', '波が敵のシールドと遮蔽物もまとめて押し流す。') }]
	},
	{
		key: 'battle', kind: 'outfit', name: x('Lâm chiến', '臨戦科'), lead: 10098, color: '#ff6f91',
		motto: x('Khai hỏa toàn phần', '全力戦闘'),
		style: x('Đánh nhanh, áp đảo', '速攻'),
		lore: x('Những bộ trang bị quyết chiến như của Aris, Toki và Hoshino.', 'アリス、トキ、ホシノたちの決戦装備。'),
		how: x('Sau 7 giây, hoặc ngay khi một đồng đội gục, các em vào trạng thái Lâm chiến tới hết trận: đánh mạnh hơn và không bị choáng.', '開始7秒後、または味方が倒れた瞬間に臨戦状態へ。戦闘終了まで与ダメージが増加し、気絶しなくなる。'),
		steps: [2, 3, 4],
		rows: [row(x('Sát thương khi Lâm chiến', '臨戦状態の与ダメージ'), UP, 24, 32, 34)],
		extras: [{ name: x('Đủ 4 em: Toàn vũ trang khai hỏa', '4人：全武装展開'), text: x('Vừa vào trạng thái Lâm chiến, tất cả các em cùng tung EX ngay lập tức.', '臨戦状態に入った瞬間、臨戦科の全員が一斉にEXを発動する。') }]
	},
	{
		key: 'dress', kind: 'outfit', name: x('Dạ hội', 'ドレス科'), lead: 10086, color: '#b48cff',
		motto: x('Bạn nhảy', 'ダンスパートナー'),
		style: x('Tính vị trí đứng', '配置重視'),
		lore: x('Buổi dạ tiệc của Gehenna.', 'ゲヘナのパーティー。'),
		how: x('Mỗi em Dạ hội mời một đồng đội đứng cạnh làm bạn nhảy. Cả hai bắn nhanh hơn và chia đôi sát thương nhận vào. Cứ 5 giây một điệu nhảy: cả đôi xoay một vòng và hồi máu. Mất bạn nhảy thì tới điệu sau mời bạn mới.', 'ドレス科は隣の味方1人をダンスに誘う。2人とも攻撃速度が上昇し、受けるダメージを半分ずつ分け合う。5秒ごとに1曲踊り、2人のHPが回復する。相手が倒れたら、次の曲で新しい相手を誘う。'),
		steps: [2, 3, 5],
		rows: [row(x('Tốc độ bắn của cả hai', '2人の攻撃速度'), UP, 8, 15, 25), row(x('Hồi HP mỗi điệu nhảy', '1曲ごとのHP回復'), PART, 2, 4, 6)]
	},
	{
		key: 'festive', kind: 'outfit', name: x('Lễ hội', '祝祭科'), lead: 10031, color: '#ff8a5c',
		motto: x('Bốc quẻ đầu năm', '新年のおみくじ'),
		style: x('Gom Credit và quà', 'クレジットと報酬'),
		lore: x('Các em đi lễ đền đầu năm và xin quẻ.', '初詣でおみくじを引く生徒たち。'),
		how: x('Cứ sau 3 trận có nhóm này trên bàn, bạn được bốc một quẻ. Mốc càng cao, quẻ càng dễ tốt.', 'この学科を盤面に置いて3戦するごとに、おみくじを1回引ける。人数が多いほど良いくじが出やすい。'),
		steps: [2, 3, 5],
		rows: [row(x('Vận may', '運勢'), LUCK, 1, 2, 3)],
		extras: [
			{ name: x('Đại cát', '大吉'), text: x('Một học sinh có giá tuyển cao.', '募集費用の高い生徒1人。') },
			{ name: x('Trung cát', '中吉'), text: x('8 Credit.', '8クレジット。') },
			{ name: x('Tiểu cát', '小吉'), text: x('3 vé tuyển lại, dùng thay Credit.', '再募集チケット3枚。') },
			{ name: x('Đại hung', '大凶'), text: x('Không được gì, nhưng quẻ sau chắc chắn từ Trung cát trở lên.', '何ももらえないが、次は必ず中吉以上になる。') }
		]
	},
	{
		key: 'stage', kind: 'outfit', name: x('Sân khấu', 'ステージ科'), lead: 10091, color: '#ff7ed0',
		motto: x('Buổi diễn', 'ライブ開演'),
		style: x('Tính vị trí, tung kỹ năng', '配置重視・EX連発'),
		lore: x('Ban nhạc của CLB Đồ ngọt sau giờ học và nhóm idol Trinity.', '放課後スイーツ部のバンドと、トリニティのアイドルたち。'),
		how: x('Bạn tự đặt một sân khấu lên bàn cờ. Ai đứng trên đó lúc vào trận được bắn nhanh hơn; mỗi lần một em Sân khấu tung EX, tất cả đang ở trên sân khấu được nạp năng lượng.', '盤面の好きな場所にステージを設置できる。開始時にその上にいる味方は攻撃速度が上昇し、ステージ科がEXを使うたびに、ステージ上の全員のEXゲージが上昇する。'),
		steps: [2, 3, 5],
		rows: [row(x('Độ rộng sân khấu', 'ステージの広さ'), CELLS, 2, 3, 4), row(RATE, UP, 24, 28, 42), row(x('Năng lượng mỗi lần EX', 'EXごとのゲージ'), GAIN, 7, 9, 12)]
	},
	{
		key: 'sport', kind: 'outfit', name: x('Thể thao', 'スポーツ科'), lead: 10053, color: '#8fe06a',
		motto: x('Chạy tiếp sức', 'バトンリレー'),
		style: x('Dồn sức cho từng em', '一人ずつ強化'),
		lore: x('Đại hội thể thao toàn Kivotos.', 'キヴォトス晄輪大祭。'),
		how: x('Một em cầm gậy tiếp sức và bắn nhanh hơn hẳn. Em đó tung EX hoặc gục thì gậy chuyền sang em Thể thao kế tiếp, mỗi lần chuyền mạnh thêm 10%.', '1人がバトンを持ち、攻撃速度が大きく上昇。EXを使うか倒れると次のスポーツ科へバトンが渡り、渡すたびに効果が10%強くなる。'),
		steps: [2, 3, 5],
		rows: [row(x('Tốc độ bắn khi cầm gậy', 'バトン保持者の攻撃速度'), UP, 38, 72, 130)],
		extras: [{ name: x('Đủ 5 em: Cả đội cùng chạy', '5人：全員リレー'), text: x('Gậy được chuyền cho cả đồng đội ngoài khoa, luôn tới tay em bắn mạnh nhất.', '学科外の味方にもバトンが渡るようになり、常に最も火力の高い生徒が受け取る。') }]
	},
	{
		key: 'service', kind: 'outfit', name: x('Phục vụ', '接客科'), lead: 10066, color: '#f2c98a',
		motto: x('Xin mời dùng ạ!', 'お待たせしました！'),
		style: x('Nuôi cả đội mạnh dần', '味方全員を少しずつ強化'),
		lore: x('Hầu gái, cô thỏ của C&C và các em đi làm thêm.', 'C&Cのメイドとバニー、アルバイトに励む生徒たち。'),
		how: x('Cứ 5 giây, mỗi em Phục vụ bưng một món ra cho đồng đội yếu máu nhất chưa có phần: hồi máu và nạp năng lượng. Mỗi lần được phục vụ, em đó bắn nhanh hơn tới hết trận, tối đa 5 lần.', '5秒ごとに、接客科の生徒がそれぞれHPの低い味方へ料理を運び、HPとEXゲージを回復する。もてなされるたびに攻撃速度が戦闘終了まで上がる（最大5回）。'),
		steps: [2, 3, 5],
		rows: [row(x('Mỗi món: hồi HP', '1皿ごとのHP回復'), PART, 6, 7, 8), row(x('Mỗi món: năng lượng', '1皿ごとのEXゲージ'), GAIN, 6, 7, 8), row(x('Mỗi lần được phục vụ: tốc độ bắn', 'もてなし1回ごとの攻撃速度'), UP, 4, 6, 8)],
		extras: [{ name: x('Đủ 5 em: Dọn dẹp gọn gàng', '5人：お掃除完了'), text: x('Cứ một địch bị hạ, một món nữa được bưng ra ngay.', '敵を1人倒すたびに、すぐに料理がもう1皿運ばれてくる。') }]
	},
	{
		key: 'daily', kind: 'outfit', name: x('Thường ngày', '日常科'), lead: 10111, color: '#ffa9b8',
		motto: x('Thân thiết', '絆ランク'),
		style: x('Tích lũy cho cuối ván', '終盤への積み重ね'),
		lore: x('Cấp Thân thiết với Sensei tăng dần khi ở bên nhau, đủ cao thì mở Memorial Lobby.', '一緒に過ごすほど上がる先生との絆ランク。上がりきるとメモリアルロビーが開く。'),
		how: x('Sau mỗi trận có mặt trên bàn, mỗi em Thường ngày nhận 1 trái tim. Trái tim giúp em đó mạnh hơn tới hết ván, tối đa 10 trái. Đủ 10 trái thì mở Memorial Lobby, EX của em đó mạnh hẳn lên.', '盤面にいた戦闘ごとに、日常科の生徒はそれぞれハートを1つ獲得。ハートの数だけゲーム終了まで強くなる（最大10個）。10個集まるとメモリアルロビーが開き、EXが大幅に強くなる。'),
		steps: [2, 3, 5],
		rows: [row(x('HP và sát thương mỗi trái tim', 'ハート1つごとのHPと与ダメージ'), UP, 2, 3.5, 5), row(x('Đủ 10 trái: sức mạnh EX', 'ハート10個：EXの威力'), UP, 20, 30, 50)]
	}
];
