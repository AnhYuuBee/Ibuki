# Trường - Khoa: thiết kế hiệu quả

Trạng thái: **đang chơi thử**. Tên gọi "Trường - Khoa" đã chốt ngày 26/12/2026; hiệu quả của 12 trường (theo mẫu của chủ dự án) và 15 khoa làm lại ngày 27/12/2026.

**Đọc hiệu quả của từng nhóm ở trang web: [/co/truong-khoa](http://localhost:5173/co/truong-khoa)** (cần bật `npm run dev`). Trang đó có số liệu từng mốc, học sinh của nhóm và bảng giá.

Có 27 nhóm: 12 Trường, 7 Khoa chiến đấu, 8 Khoa trang phục. Mỗi em thuộc 1 trường và 1 khoa; riêng 52 em có thêm một khoa chiến đấu (danh sách và lý do ở `src/lib/core/chess/dual.json`, hoặc tab Hai khoa trên trang). Nội dung nằm ở `src/lib/core/chess/groups.ts`, muốn đổi chữ hay số thì sửa file đó. Tài liệu này chỉ giữ phần nguyên tắc và cách cân bằng.

## Nguyên tắc

1. **Đọc tên là đoán ra hiệu quả.** Trường thì lấy từ cốt truyện hoặc trò đùa quen thuộc của Blue Archive; khoa thì phải gắn liền với chính cái tên, ví dụ Đồ bơi là sóng biển. Không nhóm nào chỉ là cộng phần trăm.
2. **Ba loại nhóm có ba việc khác nhau.** Trường tạo lối chơi chính. Khoa chiến đấu đơn giản, dễ ghép kèm. Khoa trang phục là luật vui của các bản trang phục, và là khoa duy nhất của phần lớn các em ấy nên phải đủ mạnh để đứng một mình.
3. **Mốc cao nhất phải thấy được bằng mắt**: xe tăng nã pháo, sóng biển tràn qua, pháo hoa nổ.
4. **Mỗi nhóm nói gọn trong hai câu.** Dài hơn là quá phức tạp.
5. **Kinh tế thì dồn lại rồi nhận một lần**, không nhỏ giọt Credit mỗi nhiệm vụ.
6. **Không có nhóm nào tự lao vào hàng sau của địch**, vì người chơi không có cách chống. Xung kích chỉ lao tới địch gần nhất.

Điều 5 và 6 rút từ bài học của đội làm Đấu Trường Chân Lý (nguồn ở cuối).

## Mỗi kiểu chơi có chỗ của mình

| Bạn thích | Chọn |
|---|---|
| Đánh nhanh, áp đảo | Gehenna, Lâm chiến, Xung kích |
| Hạ từng địch một | SRT, Wild Hunt, Bắn tỉa, Tình báo |
| Thủ chắc, kéo dài | Trinity, Phòng thủ, Tấn công, Phục vụ |
| Tung kỹ năng liên tục | Millennium, Hậu cần, Sân khấu |
| Tích lũy cho cuối ván | Shanhaijing (nguyên liệu), Thường ngày |
| Gom Credit và quà | Abydos, Lễ hội |
| Tính vị trí đứng | Hyakkiyako (Đèn Lồng), Dạ hội, Sân khấu, Phòng thủ |
| Phá đội hình địch | Valkyrie, Arius, Đồ bơi, Hỏa lực |
| Dồn sức cho một em | Red Winter, Thể thao |
| Mỗi ván một kiểu | Hyakkiyako, Shanhaijing, Liên Tuyến |

## Học từ đâu

| Ở đây | Ý tưởng gần nhất trong Đấu Trường Chân Lý |
|---|---|
| Abydos: tích quỹ trả nợ | Heartsteel (mùa 10): tích tim, thua được nhiều hơn, tới hạn đổi quà |
| Sân khấu: đặt vùng trên bàn | K/DA và Disco (mùa 10), Beach Pop (mùa 19) |
| Dạ hội: chọn bạn nhảy đứng cạnh | Tango (mùa 19) |
| Arius: địch gục đứng dậy | Pentakill (mùa 19) |

Các ý còn lại đi từ chất liệu Blue Archive trước, nên không có bản gốc tương ứng.

Nguồn: [bảng hệ mùa 19](https://senseos.gg/guides/tft/set-19-traits/) (trang của người chơi, một phần là số liệu thử nghiệm), [hệ mùa 10](https://gameriv.com/new-traits-tft-set-10-remix-rumble/), [bài học mùa 8 của Riot](https://teamfighttactics.leagueoflegends.com/en-gb/news/dev/dev-teamfight-tactics-monsters-attack-learnings/), [bài học mùa 9 của Riot](https://teamfighttactics.leagueoflegends.com/en-gb/news/dev/dev-tft-runeterra-reforged-learnings).

## Chất liệu Blue Archive của 12 trường

| Trường | Lấy từ đâu |
|---|---|
| Gehenna | Những vụ nổ của CLB Phát triển suối nước nóng, xe tăng Toramaru của Iroha |
| Millennium | CLB Kỹ thuật món gì cũng gắn Bluetooth, robot Avant-Garde của Rio |
| Trinity | EX "Time On Target" của Nagisa (gọi pháo binh), bánh cuộn của Tiệc trà |
| Hyakkiyako | Lễ hội đèn lồng, pháo hoa, thuật thế thân mà Tsukuyo mê |
| Liên Tuyến | Tàu của Highlander, thợ lặn Odyssey, Railgun của Misaka Mikoto |
| Red Winter | Cherino mê pudding, và những cuộc cách mạng lật Hội Trưởng |
| Abydos | Khoản nợ khổng lồ, "không bỏ ai lại" |
| Shanhaijing | Phố ẩm thực của Rumi, thuốc lạ của Saya |
| SRT | Tiểu đội RABBIT, và Miyu mờ nhạt tới mức đồng đội cũng quên |
| Arius | "Vanitas vanitatum", đội quân Mimesis |
| Wild Hunt | Học viện nghệ thuật, chiến trường là khung tranh |
| Valkyrie | Trường cảnh sát; Fubuki vừa ăn donut vừa nghe radio |

## Chất liệu của 15 khoa

| Khoa | Tên khoa thành hiệu quả gì | Lấy từ đâu |
|---|---|---|
| Phòng thủ | Dựng bao cát che cho em đó và người đứng sát | Các em luôn chiến đấu sau vật che chắn |
| Xung kích | Đầu trận xung phong tới địch gần nhất, bắn sát thì đau hơn | Shotgun và súng tiểu liên chỉ mạnh khi áp sát |
| Tấn công | Bắn càng lúc càng nhanh, phát thứ 12 xả hết băng đạn | Băng đạn của game gốc |
| Hỏa lực | Đạn nổ lan, phá khiên và vật che chắn | Súng máy, súng phóng lựu, ống phóng rốc két |
| Bắn tỉa | Càng xa càng đau, hạ luôn địch yếu máu | Lối đánh của súng bắn tỉa |
| Hậu cần | Đầy 10 Cost thì thả thùng tiếp tế | Thanh Cost của game gốc |
| Tình báo | Quét địch, đạn nào bắn vào cũng khắc giáp | Hệ đạn và giáp của game gốc |
| Đồ bơi | Sóng biển cuốn lùi, địch ướt sũng bắn chậm, mốc 6 là Sóng thần | Các sự kiện mùa hè |
| Lâm chiến | Vào trạng thái lâm chiến, mốc 4 cả nhóm cùng tung EX | Trang bị quyết chiến của Aris, Toki, Hoshino |
| Dạ hội | Mời bạn nhảy, cứ 5 giây khiêu vũ một điệu | Dạ tiệc của Gehenna |
| Lễ hội | Bốc quẻ, có cả Đại hung | Đi lễ đền đầu năm |
| Sân khấu | Tự đặt sân khấu lên bàn | Ban nhạc và nhóm idol Trinity |
| Thể thao | Chuyền gậy tiếp sức | Đại hội thể thao toàn Kivotos |
| Phục vụ | Bưng món ra cho đồng đội | Hầu gái và cô thỏ của C&C, các em làm thêm |
| Thường ngày | Tích tim, đủ 10 thì mở Memorial Lobby | Cấp Thân thiết với Sensei |

Vật che chắn là điểm nối giữa các khoa: Phòng thủ dựng, Hỏa lực phá, Sóng thần của Đồ bơi cuốn trôi.

## Quy tắc chung

- Đủ số em ở một mốc thì hiệu quả được kích hoạt. Mốc cao thay cho mốc thấp, không cộng dồn hai mốc.
- Hai quân cùng một học sinh chỉ tính là một em.
- Special ở khu ngoài bàn cũng tính một em cho Trường và Khoa của mình. Muốn đủ mốc 10 thì phải có cả 8 Striker lẫn 2 Special của trường đó, sớm nhất là ở cấp 8.

## Rút học sinh cho mỗi ván

Mỗi ván mở 21 nhóm và khoảng 73 học sinh (57 Striker, 16 Special). **Số chỗ thì cố định, ai ngồi vào thì ngẫu nhiên.** Mốc càng cao càng thiếu người, như các hệ mốc 10 của Đấu Trường Chân Lý.

| Mốc cao nhất | Trường | Mỗi ván mở | Striker | Special | Muốn đạt mốc cao nhất |
|---|---|---|---|---|---|
| 10 | Gehenna, Millennium, Trinity, Hyakkiyako | 3 trong 4 | 8 | 2 | Phải đủ mặt cả 10 em |
| 9 | Liên Tuyến | 7 trong 8 trường còn lại | 7 | 2 | Phải đủ mặt cả 9 em |
| 5–6 | Red Winter, Wild Hunt, Abydos, Shanhaijing | như trên | 5–6 | 1 | Dư 1 em |
| 3–4 | SRT, Arius, Valkyrie | như trên | 3–4 | 1 | Dư 1 em |

Trường mốc 4–6 thỉnh thoảng nhường một chỗ Striker cho Special thứ hai.

- **Giá ngẫu nhiên.** Trường mốc 6 trở lên có đủ giá từ 1 tới 5, mỗi giá 1–3 Striker, giá 5 nhiều nhất 2 em. Trường nhỏ hơn không đủ người để trải hết, chỉ bảo đảm có em rẻ (1–2) và em đắt (4–5).
- **Tổng cả ván thì giữ chừng mực**, để cửa hàng ra quân đúng nhịp: 12–15 em giá 1, 11–14 em giá 2 và giá 3, 10–13 em giá 4, 8–10 em giá 5.
- **Khoa chiến đấu** mở đủ bảy khoa: mốc 6 thường có 7–9 Striker, mốc 4–5 có 4–8.
- **Khoa trang phục** mở bốn khoa. Đồ bơi ván nào cũng có vì có 50 em ở 8 trường. Ba khoa còn lại thay phiên, mỗi khoa chừng 4–5 Striker, thường phải nhờ thêm Special mới đủ mốc cuối.
- Một trường hầu như không dồn quá 3 em vào một khoa chiến đấu, hay quá 4 em vào một khoa trang phục.
- **Em nào hay gặp trong 20 ván gần nhất thì được nghỉ** nếu trường còn người thay. Ở trường mốc 10, trung bình chỉ 23% học sinh gặp lại ở ván kế tiếp.

### Em nào cũng có thể được rút

Đổi giá 7 em ngày 30/12/2026 để không còn em nào bị kẹt. Hai bản của cùng một người không vào chung một ván, nên nếu trường chỉ có một người giữ một mức giá bắt buộc thì các bản khác của người ấy không bao giờ được rút.

| Học sinh | Trường | Giá | Để làm gì |
|---|---|---|---|
| Chise (Đồ bơi) | Hyakkiyako | 4 → 5 | Thay phiên với Wakamo, nhờ vậy có Wakamo (Đồ bơi) |
| Anna | Red Winter | 4 → 5, thêm khoa Bắn tỉa | Thay phiên với Cherino, nhờ vậy có Cherino (Suối nước nóng) |
| Marina | Red Winter | 2 → 4 | Giữ giá 4 thay cho Anna |
| Kisaki (Đồ bơi) | Shanhaijing | 2 → 4 | Thay phiên với Shun và Shunling (Đồ bơi), nhờ vậy có Shun (Bé gái) |
| Neru | Millennium | 4 → 5 | Trước đó chỉ gặp ở 2% số ván |
| Tsurugi | Trinity | 4 → 5, thêm khoa Tấn công | Trước đó chỉ gặp ở 3% số ván |
| Kayoko | Gehenna | 1 → 2 | Trước đó chỉ gặp ở 2% số ván |

Đo 3.000 lần rút: cả 284 quân đều có mặt, hiếm nhất là Toki với 3% số ván. Chơi 10 ván thì gặp khoảng 236 em, 30 ván là 282 em, 50 ván là đủ 284 em. Lần sau đổi giá thì đo lại như vậy.

### Mốc cao khó tới đâu

Đo bằng máy chơi trọn ván ngày 30/12/2026, sau khi đổi giá 7 em ở trên: 100 ván cố gom một trường mốc 10 và 50–60 ván chơi bình thường.

| | Cách rút cũ | Cách rút này |
|---|---|---|
| Cố gom, đủ 10 em | 33% số ván | 1% |
| Cố gom, đủ 8 em | 89% | 64% |
| Chơi bình thường, đủ 8 em | 16% người chơi | 6% |
| Chơi bình thường, đủ 10 em | 2% | 0% |
| Số nhóm được kích hoạt ở nhiệm vụ 3-5 | 3,4 | 3,1 |

Muốn chỉnh thì sửa các con số ở đầu `src/lib/core/chess/draft.ts`.

## Cách cân bằng

**Cùng số em thì mạnh ngang nhau**, dù ở trường nào. Hiệu quả của mỗi mốc được quy về một thước chung: tương đương cả đội tăng bao nhiêu phần trăm HP và sát thương.

| Số em | Mục tiêu |
|---|---|
| 2 | khoảng 5% |
| 3 | khoảng 8% |
| 4 | khoảng 11% |
| 5 | khoảng 16% |
| 6 | khoảng 21% |
| 7 | khoảng 26% |
| 8 | khoảng 34% |
| 9 | khoảng 42% |
| 10 | từ 65%, vì phải dồn gần cả đội cho một trường |

Sau đó cho các trường đánh vòng tròn với nhau, 120 trận mỗi cặp. Kết quả đo ngày 27/12/2026:

| Số em | Tỉ lệ thắng, thấp nhất tới cao nhất |
|---|---|
| 2–3 | 45% (Wild Hunt, Abydos) tới 60% (Arius) |
| 4–5 | 38% (Shanhaijing) tới 52% (Arius); riêng Abydos 5 em là 93% |
| 6–7 | 34% (Wild Hunt) tới 62% (Red Winter); riêng Liên Tuyến 7 em là 79% |
| 8 | 34% (Gehenna) tới 59% (Trinity) |

Abydos 5 em và Liên Tuyến 7 em thắng nhiều là do người chứ không do hiệu quả: muốn đủ số đó thì gần như phải có cả mấy em giá 4–5 Credit của nhóm. Tắt hiệu quả đi, hai đội này vẫn thắng 78% và 71% khi gặp đội cùng giá.

### Mốc cao khi có Special

Đo ngày 29/12/2026: đội 9 Striker và 2 Special, đủ số em của trường, gặp đội cùng giá không có trường nào. 200 trận mỗi mốc.

| Trường | Đủ 6 em | Đủ 8 em | Đủ 10 em |
|---|---|---|---|
| Gehenna | 89% | 97% | 100%, trận dài 11 giây |
| Millennium | 94% | 100% | 100%, trận dài 11 giây |
| Trinity | 88% | 100% | 100%, trận dài 17 giây |
| Hyakkiyako | 94% | 100% | 100%, trận dài 13 giây |

Liên Tuyến thắng 92% khi đủ 7 em và 100% khi đủ 9 em. Mốc cuối gần như chắc thắng là có chủ ý, vì phải dồn gần cả đội cho một trường.

### Kết quả đo 15 khoa

Khoa đo theo cùng thước ở trên, vì khoa thường được ghép kèm trường chứ không đứng riêng cả đội.

| Số em | Tương đương cả đội tăng |
|---|---|
| 2 | 3–11% |
| 3 | 6–12% |
| 4 | 7–22% |
| 5 | 14–22% |
| 6 | 15–25% |

Thấp nhất là Phòng thủ và Sân khấu ở mốc 2, Hậu cần ở mốc 4. Cao nhất là Tình báo ở mốc 2, Lâm chiến ở mốc 4.

Chơi tự động 70 ván trọn vẹn: một trận thường kéo dài 19 giây, hòa 0,1%. Đội có một khoa ở mốc đầu thắng 49–77% số trận, ở mốc hai thắng 44–86%, tùy khoa. Trội nhất là Lễ hội, Xung kích và Thường ngày; yếu nhất là Bắn tỉa. Đây là chỗ cần để ý khi chơi thử.

Nhóm tích lũy hoặc cho quà (Abydos, Shanhaijing, Lễ hội, Thường ngày) không đo được bằng từng trận, phải đo bằng thứ hạng cuối ván.

## Còn phải quyết

- Lớp **Câu lạc bộ**: tạm gác, vì 27 nhóm đã nhiều.

## Đang có gì trong game

Đủ 27 nhóm. Số liệu ở `src/lib/core/chess/groups.ts`; hiệu quả trong trận ở `battle.ts`, phần tích lũy qua các vòng ở `game.ts`, cách rút nhóm cho mỗi ván ở `draft.ts`. Trong ván xem ở Sổ tay Trường - Khoa (biểu tượng quyển sách).
