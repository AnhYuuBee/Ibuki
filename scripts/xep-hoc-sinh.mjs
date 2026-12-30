/**
 * Xếp học sinh vào Trường - Khoa và đặt giá cho Cờ Kivotos.
 *
 *   npm run xep-hoc-sinh
 *
 * Em nào chưa có trong src/lib/core/chess/students.json thì được xếp theo quy tắc bên dưới;
 * em đã có thì giữ nguyên, nên cứ sửa tay trong file đó. Sau đó tài liệu thiet-ke/hoc-sinh.md được viết lại.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => JSON.parse(readFileSync(at(path), 'utf8'));
const DATA = 'src/lib/infrastructure/data/';
const OUT = 'src/lib/core/chess/students.json';

const { students } = read(DATA + 'schaledb-snapshot.json');
const glossary = read(DATA + 'vi/glossary.json');
const known = new Map(existsSync(at(OUT)) ? read(OUT).map((it) => [it.id, it]) : []);

/* ---------- Tên gọi ---------- */

const JOBS = { tank: 'Phòng thủ', raider: 'Xung kích', assault: 'Tấn công', heavy: 'Hỏa lực', sniper: 'Bắn tỉa', support: 'Hậu cần', intel: 'Tình báo' };
/** Trường ít người gộp chung thành nhóm Liên Tuyến. */
const EXCHANGE = ['Highlander', 'Odyssey', 'Tokiwadai', 'Sakugawa', 'ETC'];
const SCHOOLS = ['Gehenna', 'Millennium', 'Trinity', 'Hyakkiyako', 'RedWinter', 'Abydos', 'Shanhaijing', 'SRT', 'Arius', 'WildHunt', 'Valkyrie', 'Exchange'];
const schoolName = (key) => (key === 'Exchange' ? 'Liên Tuyến' : glossary.School[key]);
const OUTFITS = {
	swimsuit: { name: 'Đồ bơi', from: ['水着'] },
	battle: { name: 'Lâm chiến', from: ['臨戦'] },
	dress: { name: 'Dạ hội', from: ['ドレス'] },
	festive: { name: 'Lễ hội', from: ['正月', 'クリスマス', 'チーパオ'] },
	stage: { name: 'Sân khấu', from: ['バンド', 'アイドル', 'マジカル'] },
	sport: { name: 'Thể thao', from: ['体操服', '応援団', 'ライディング', 'レーシング'] },
	service: { name: 'Phục vụ', from: ['メイド', 'バニーガール', 'アルバイト', 'ガイド'] },
	daily: { name: 'Thường ngày', from: ['制服', '私服', 'パジャマ', 'キャンプ', '温泉'] }
};

/* ---------- Quy tắc ---------- */

const ANNIVERSARY = 3;
const UNIQUE = 1;
/** Gương mặt chủ lực của trường, quy tắc chung xếp hơi thấp nên nâng lên 4 Credit. */
const LEADS = new Set([10005, 10008, 10013, 10048, 10017, 10000, 10119, 10011]);
const LEAD_NOTE = 'Chủ lực của trường';
/**
 * Giá chỉnh lại để trường nào cũng có em rẻ mở đầu và em giá 4–5 Credit làm chủ lực,
 * vì quy tắc chung chỉ nhìn từng em nên có trường toàn em đắt, có trường toàn em rẻ.
 */
const TUNED = new Map([
	[10017, 5], [10144, 5], [10139, 5], [10126, 5], [10079, 5], // Cherino, Shunling (Đồ bơi), Niko, Kanoe, Misaka Mikoto
	[10125, 4], [10137, 4], // Eri, Konoka
	[10096, 3], [10118, 3], // Kanna (Đồ bơi), Nozomi
	[10042, 2], [10136, 2], [10120, 2], // Atsuko, Eimi (Lâm chiến), Natsu (Ban nhạc)
	[10041, 1], [10050, 1], [10070, 1], [10127, 1], [10128, 1], // Misaki, Kokona, Mina, Miyo, Fuyu
	[10141, 1], [10030, 1], [10114, 1], // Haruka (Váy dạ hội), Chinatsu (Suối nước nóng), Juri (Làm thêm)
	// 30/12/2026: để mỗi ván em nào cũng có thể được rút, xem draft.ts
	[10047, 5], [10151, 5], [10008, 5], [10013, 5], // Chise (Đồ bơi), Anna, Neru, Tsurugi
	[10037, 4], [10145, 4], [13005, 2] // Marina, Kisaki (Đồ bơi), Kayoko
]);
const TUNED_NOTE = 'Chỉnh cho đủ mức giá';
/** Tính "một người" khác với tên trong hồ sơ: Shiroko*Terror là một Shiroko khác, còn Shunling là dạng nhỏ của Shun. Giống PERSON trong groups.ts. */
const PERSON = { 10100: 'Shiroko*Terror', 10011: 'Shun', 10025: 'Shun', 10143: 'Shun', 10144: 'Shun' };

const exOf = (s) => s.Skills.Ex;
const isSpecial = (s) => s.SquadType === 'Support';
const outfitJa = (s) => /[（(](.+?)[）)]/.exec(s.NameJp)?.[1] ?? '';
const outfitOf = (s) => Object.keys(OUTFITS).find((key) => OUTFITS[key].from.some((it) => outfitJa(s).startsWith(it))) ?? null;

function costOf(s) {
	if (s.IsLimited === ANNIVERSARY) return 5;
	if (TUNED.has(s.Id)) return TUNED.get(s.Id);
	if (LEADS.has(s.Id)) return 4;
	if (s.StarGrade < 3) return 1;
	if (s.IsLimited === UNIQUE) return 4;
	const ex = exOf(s).Cost.at(-1);
	return ex >= 6 ? 4 : ex >= 4 ? 3 : 2;
}
function whyOf(s) {
	if (s.IsLimited === ANNIVERSARY) return 'Anniversary';
	if (TUNED.has(s.Id)) return TUNED_NOTE;
	if (LEADS.has(s.Id)) return LEAD_NOTE;
	if (s.StarGrade < 3) return `${s.StarGrade}★`;
	if (s.IsLimited === UNIQUE) return '3★ giới hạn';
	return `3★, EX ${exOf(s).Cost.at(-1)} Cost`;
}
function jobOf(s) {
	if (JOB_FIXED.has(s.Id)) return JOB_FIXED.get(s.Id);
	if (s.TacticRole === 'Healer') return 'support';
	const text = exOf(s).Desc;
	// Hỗ trợ mà chiêu nhắm vào địch là Tình báo, nhắm vào đồng đội là Hậu cần
	const assist = /敵/.test(text) ? 'intel' : 'support';
	if (s.TacticRole === 'Vehicle') {
		if (text.includes('治癒力')) return 'support';
		if (text.includes('最大HP')) return text.includes('味方') ? assist : 'tank';
		return 'heavy';
	}
	if (s.TacticRole === 'Tanker') return 'tank';
	if (s.TacticRole === 'Supporter') return assist;
	if (s.WeaponType === 'SR') return 'sniper';
	// Special không đứng trên bàn nên xét theo kiểu chiêu: đánh cả vùng hay một mục tiêu
	if (isSpecial(s)) return /範囲|召喚/.test(text) ? 'heavy' : 'assault';
	if (['MG', 'GL', 'RL', 'MT', 'FT', 'RG'].includes(s.WeaponType)) return 'heavy';
	return s.Position === 'Front' ? 'raider' : 'assault';
}

/** Khoa chỉnh lại sau khi đọc kỹ năng từng em; quy tắc ở jobOf chỉ nhìn vai trò và loại súng. */
const JOB_FIXED = new Map([
	[10017, 'heavy'], [10036, 'heavy'], // Cherino, Hinata: EX nã cả vùng
	[10104, 'intel'], [20013, 'intel'], [10148, 'intel'], // Reijo, Chihiro, Iroha (Đồ bơi): làm yếu hoặc đánh dấu địch
	// Đứng tuyến đầu nhưng EX là đòn tấn công: Marina, Reisa, Haruka, Kurumi, Ikumi, Manami
	[10037, 'raider'], [10068, 'raider'], [16000, 'raider'], [10140, 'raider'], [10156, 'raider'], [10154, 'raider']
]);
/**
 * Tuyến hợp với từng Striker, theo chỗ đứng thật trong trò chơi: Front ở tuyến trên, Back ở tuyến dưới.
 * Em chỗ giữa (Middle) thì lên tuyến trên nếu bắn gần bằng súng lục và tự đánh, hoặc nếu EX quét hình quạt tầm ngắn;
 * còn lại, gồm cả các em chỉ hồi máu hay tăng sức cho đồng đội, ở tuyến dưới.
 */
const SHORT_RANGE = 550;
const EX_OPS = new Map(read('src/lib/core/chess/ex.json').map((it) => [it.id, it.ops]));
function lineOf(s, job) {
	if (s.Position !== 'Middle') return s.Position === 'Front' ? 'front' : 'back';
	const fan = EX_OPS.get(s.Id)?.some((op) => op.area === 'fan');
	return fan || (s.Range <= SHORT_RANGE && job !== 'support') ? 'front' : 'back';
}
/** Những em có hai khoa, kèm lý do. */
const DUAL = new Map(read('src/lib/core/chess/dual.json').map((it) => [it.id, it]));

/** Hai dạng của một quân biến hình: thẻ bên trái nhập vào thẻ bên phải. Giống SHIFTERS trong groups.ts. */
const MERGED = new Map([[10143, 10144], [10099, 10098]]);
const FORM = new Map([...MERGED].map(([from, into]) => [into, from]));

/* ---------- Dữ liệu ---------- */

const latin = (s) => s.Name.replace(/\s*[（(].*$/, '');
const fullName = (s) => {
	const ja = outfitJa(s);
	const label = ja && (glossary.Variant[ja] ?? glossary.Variant[Object.keys(glossary.Variant).find((it) => ja.startsWith(it))] ?? ja);
	const form = s.PathName === 'hoshino_battle_dealer' ? ', tấn công' : '';
	return label ? `${latin(s)} (${label}${form})` : latin(s);
};
/** Bản thường: khoa chiến đấu. Bản trang phục: khoa trang phục. Riêng các em trong DUAL có thêm một khoa chiến đấu. */
const khoaOf = (s) => [outfitOf(s) ?? jobOf(s), DUAL.get(s.Id)?.khoa].filter(Boolean);
const rows = students.filter((s) => !MERGED.has(s.Id)).map((s) => {
	const { id, name, squad, school, job, line, ...rest } = known.get(s.Id) ?? {
		id: s.Id,
		name: fullName(s),
		squad: isSpecial(s) ? 'special' : 'striker',
		school: EXCHANGE.includes(s.School) ? 'Exchange' : s.School,
		job: jobOf(s),
		khoa: khoaOf(s),
		cost: costOf(s),
		...(FORM.has(s.Id) && { form: FORM.get(s.Id) })
	};
	return { id, name, squad, school, job, ...(squad === 'striker' && { line: line ?? lineOf(s, job) }), ...rest };
});
rows.sort((a, b) => SCHOOLS.indexOf(a.school) - SCHOOLS.indexOf(b.school) || b.squad.localeCompare(a.squad) || b.cost - a.cost || a.id - b.id);
writeFileSync(at(OUT), `[\n${rows.map((it) => `\t${JSON.stringify(it).replace(/":/g, '": ').replace(/,"/g, ', "').replace('{', '{ ').replace(/}$/, ' }')}`).join(',\n')}\n]\n`);

/* ---------- Tài liệu ---------- */

const byId = new Map(students.map((s) => [s.Id, s]));
const count = (test) => rows.filter(test).length;
const table = (head, body) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...body.map((it) => `| ${it.join(' | ')} |`)].join('\n');
const COSTS = [1, 2, 3, 4, 5];
const khoaName = (key) => JOBS[key] ?? OUTFITS[key].name;
const isStriker = (it) => it.squad === 'striker';
const LINES = { front: 'Trên', back: 'Dưới' };
const inLine = (line, cost) => count((it) => it.line === line && (!cost || it.cost === cost));
const why = (it) => {
	const s = byId.get(it.id);
	return it.cost === costOf(s) ? whyOf(s) : 'Chỉnh tay';
};
const people = (list) => new Set(list.map(({ id }) => PERSON[id] ?? byId.get(id).FamilyNameJp + byId.get(id).PersonalNameJp)).size;
const summary = (label, test) => {
	const list = rows.filter(test);
	return [label, list.length, list.filter(isStriker).length, list.filter((it) => !isStriker(it)).length, people(list)];
};

const doc = `# Xếp 286 học sinh

Trạng thái: **đã chốt**, đổi thêm khi cần. File này do \`npm run xep-hoc-sinh\` viết ra từ \`src/lib/core/chess/students.json\`; muốn đổi thì sửa file JSON đó rồi chạy lại lệnh, đừng sửa trực tiếp ở đây.

Dữ liệu gốc lấy từ SchaleDB. Bluearchive.wiki chặn đọc tự động nên chưa đối chiếu được từng em với Wiki.

## Mỗi em có gì

- Một **Trường**.
- Một **Khoa**: bản thường thuộc khoa chiến đấu, bản trang phục thuộc khoa trang phục. Ví dụ Seia là Trinity · Hậu cần, còn Seia (Đồ bơi) là Trinity · Đồ bơi.
- Riêng **${DUAL.size} em** có thêm một khoa chiến đấu nữa, vì kỹ năng thật của các em ấy có hai vai rõ ràng. Mọi em giá 5 Credit đều có hai khoa.
- Máu, sức bắn và tầm bắn theo **cách đánh** (mục \`job\` trong file JSON), kể cả khi bản trang phục không thuộc khoa chiến đấu đó.
- Striker nào cũng có một **tuyến** hợp nhất (mục \`line\`): tuyến trên hoặc tuyến dưới.
- Một **giá** từ 1 đến 5 Credit.

## Quy tắc giá

| Giá | Ai | Striker | Special |
|---|---|---|---|
| 5 | Học sinh Anniversary và nửa năm Anniversary, cùng ${[...TUNED.values()].filter((it) => it === 5).length} em chỉnh riêng ở dưới | ${count((it) => it.cost === 5 && isStriker(it))} | ${count((it) => it.cost === 5 && !isStriker(it))} |
| 4 | 3★ giới hạn, 3★ có chiêu EX từ 6 Cost, và gương mặt chủ lực | ${count((it) => it.cost === 4 && isStriker(it))} | ${count((it) => it.cost === 4 && !isStriker(it))} |
| 3 | 3★ có chiêu EX 4–5 Cost | ${count((it) => it.cost === 3 && isStriker(it))} | ${count((it) => it.cost === 3 && !isStriker(it))} |
| 2 | 3★ có chiêu EX tối đa 3 Cost | ${count((it) => it.cost === 2 && isStriker(it))} | ${count((it) => it.cost === 2 && !isStriker(it))} |
| 1 | 1★ và 2★ | ${count((it) => it.cost === 1 && isStriker(it))} | ${count((it) => it.cost === 1 && !isStriker(it))} |

Chủ lực được nâng lên 4 Credit: ${[...LEADS].filter((id) => !TUNED.has(id)).map((id) => latin(byId.get(id))).join(', ')}.

Riêng ${TUNED.size} em sau được chỉnh khác quy tắc, để trường nào cũng có em rẻ mở đầu, có em giá 4–5 Credit làm chủ lực, và ván nào cũng có thể rút trúng bất kỳ em nào:

${COSTS.toReversed().map((cost) => `- **${cost} Credit:** ${[...TUNED].filter(([, it]) => it === cost).map(([id]) => fullName(byId.get(id))).join(', ')}.`).join('\n')}

Shiroko*Terror được tính là người khác với Shiroko. Shunling là dạng nhỏ của Shun nên tính chung một người.

Quân biến hình: ${[...MERGED].map(([from, into]) => `**${fullName(byId.get(into))}** gộp cả thẻ ${fullName(byId.get(from))}`).join('; ')}. Vì vậy ${students.length} học sinh thành ${rows.length} quân.

## Tuyến

Tuyến trên là hai hàng sát đối thủ, tuyến dưới là hai hàng phía sau. Special đứng ngoài bàn nên không có tuyến.

${table(['Giá', 'Tuyến trên', 'Tuyến dưới'], [...COSTS.map((cost) => [`${cost} Credit`, inLine('front', cost), inLine('back', cost)]), ['Tất cả', inLine('front'), inLine('back')]])}

Cách xếp dựa theo chỗ đứng thật (Position) trong Blue Archive:

- **Front** ở tuyến trên, **Back** ở tuyến dưới.
- **Middle** thì xét thêm: em bắn gần (tầm ${SHORT_RANGE}, thường là súng lục) và tự đánh, hoặc em có EX quét hình quạt, thì lên tuyến trên. Còn lại ở tuyến dưới, gồm cả các em chỉ hồi máu hay tăng sức cho đồng đội.

Những em tuyến trên mà không thuộc cách đánh Phòng thủ hay Xung kích: ${rows.filter((it) => it.line === 'front' && !['tank', 'raider'].includes(it.job)).map((it) => it.name).join(', ')}. Các em này có thêm 30% HP và 12 giáp, đổi lại tầm bắn còn 3 ô.

## Trường

"Số người" gộp các bản trang phục của cùng một em.

${table(['Trường', 'Số thẻ', 'Striker', 'Special', 'Số người'], SCHOOLS.map((key) => summary(schoolName(key), (it) => it.school === key)))}

Nhóm **Liên Tuyến** gồm Highlander, Odyssey và các em khách mời (Misaka Mikoto, Shokuhou Misaki, Saten Ruiko, Hatsune Miku), vì từng trường riêng lẻ quá ít người.

## Khoa chiến đấu

${table(['Khoa', 'Số thẻ', 'Striker', 'Special', 'Số người'], Object.entries(JOBS).map(([key, name]) => summary(name, (it) => it.khoa.includes(key))))}

**Hậu cần** hồi máu và tăng sức mạnh cho đồng đội. **Tình báo** làm yếu và khống chế địch.

## Khoa trang phục

${table(['Khoa', 'Gồm các bản', 'Số thẻ', 'Striker', 'Special', 'Số người'], Object.entries(OUTFITS).map(([key, { name, from }]) => {
	const [label, ...rest] = summary(name, (it) => it.khoa.includes(key));
	return [label, from.map((it) => glossary.Variant[it]).join(', '), ...rest];
}))}

## ${DUAL.size} học sinh có hai khoa

${table(['Giá', 'Học sinh', 'Trường', 'Hai khoa', 'Vì sao'], rows.filter((it) => DUAL.has(it.id)).sort((a, b) => b.cost - a.cost).map((it) => [it.cost, it.name, schoolName(it.school), it.khoa.map(khoaName).join(' · '), DUAL.get(it.id).why.vi]))}

## Danh sách

${SCHOOLS.map((key) => {
	const list = rows.filter((it) => it.school === key);
	const part = (title, test) => {
		const some = list.filter(test);
		if (!some.length) return '';
		return `**${title}: ${some.length} thẻ**\n\n${table(['Giá', 'Học sinh', 'Khoa', 'Cách đánh', ...(some[0].line ? ['Tuyến'] : []), 'Vì sao giá này'], some.map((it) => {
			const own = byId.get(it.id).School;
			const from = key === 'Exchange' ? ` · ${own === 'ETC' ? 'khách mời' : glossary.School[own]}` : '';
			return [it.cost, it.name + from, it.khoa.map(khoaName).join(' · '), JOBS[it.job], ...(it.line ? [LINES[it.line]] : []), why(it)];
		}))}\n`;
	};
	return `### ${schoolName(key)}\n\n${part('Striker', isStriker)}\n${part('Special', (it) => !isStriker(it))}`;
}).join('\n')}`;
writeFileSync(at('thiet-ke/hoc-sinh.md'), doc.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');
console.log(`${rows.length} quân, từ ${students.length} học sinh.`);
