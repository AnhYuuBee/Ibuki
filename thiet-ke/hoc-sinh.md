# Xếp 286 học sinh

Trạng thái: **đã chốt**, đổi thêm khi cần. File này do `npm run xep-hoc-sinh` viết ra từ `src/lib/core/chess/students.json`; muốn đổi thì sửa file JSON đó rồi chạy lại lệnh, đừng sửa trực tiếp ở đây.

Dữ liệu gốc lấy từ SchaleDB. Bluearchive.wiki chặn đọc tự động nên chưa đối chiếu được từng em với Wiki.

## Mỗi em có gì

- Một **Trường**.
- Một **Khoa**: bản thường thuộc khoa chiến đấu, bản trang phục thuộc khoa trang phục. Ví dụ Seia là Trinity · Hậu cần, còn Seia (Đồ bơi) là Trinity · Đồ bơi.
- Riêng **52 em** có thêm một khoa chiến đấu nữa, vì kỹ năng thật của các em ấy có hai vai rõ ràng. Mọi em giá 5 Credit đều có hai khoa.
- Máu, sức bắn và tầm bắn theo **cách đánh** (mục `job` trong file JSON), kể cả khi bản trang phục không thuộc khoa chiến đấu đó.
- Striker nào cũng có một **tuyến** hợp nhất (mục `line`): tuyến trên hoặc tuyến dưới.
- Một **giá** từ 1 đến 5 Credit.

## Quy tắc giá

| Giá | Ai | Striker | Special |
|---|---|---|---|
| 5 | Học sinh Anniversary và nửa năm Anniversary, cùng 9 em chỉnh riêng ở dưới | 21 | 3 |
| 4 | 3★ giới hạn, 3★ có chiêu EX từ 6 Cost, và gương mặt chủ lực | 52 | 19 |
| 3 | 3★ có chiêu EX 4–5 Cost | 39 | 22 |
| 2 | 3★ có chiêu EX tối đa 3 Cost | 36 | 22 |
| 1 | 1★ và 2★ | 43 | 27 |

Chủ lực được nâng lên 4 Credit: Hoshino, Saori, Aru, Nagusa, Shun.

Riêng 27 em sau được chỉnh khác quy tắc, để trường nào cũng có em rẻ mở đầu, có em giá 4–5 Credit làm chủ lực, và ván nào cũng có thể rút trúng bất kỳ em nào:

- **5 Credit:** Cherino, Shunling (Đồ bơi), Niko, Kanoe, Misaka Mikoto, Chise (Đồ bơi), Anna, Neru, Tsurugi.
- **4 Credit:** Eri, Konoka, Marina, Kisaki (Đồ bơi).
- **3 Credit:** Kanna (Đồ bơi), Nozomi.
- **2 Credit:** Atsuko, Eimi (Lâm chiến), Natsu (Ban nhạc), Kayoko.
- **1 Credit:** Misaki, Kokona, Mina, Miyo, Fuyu, Haruka (Váy dạ hội), Chinatsu (Suối nước nóng), Juri (Làm thêm).

Shiroko*Terror được tính là người khác với Shiroko. Shunling là dạng nhỏ của Shun nên tính chung một người.

Quân biến hình: **Shunling (Đồ bơi)** gộp cả thẻ Shun (Đồ bơi); **Hoshino (Lâm chiến)** gộp cả thẻ Hoshino (Lâm chiến, tấn công). Vì vậy 286 học sinh thành 284 quân.

## Tuyến

Tuyến trên là hai hàng sát đối thủ, tuyến dưới là hai hàng phía sau. Special đứng ngoài bàn nên không có tuyến.

| Giá | Tuyến trên | Tuyến dưới |
|---|---|---|
| 1 Credit | 17 | 26 |
| 2 Credit | 14 | 22 |
| 3 Credit | 14 | 25 |
| 4 Credit | 15 | 37 |
| 5 Credit | 11 | 10 |
| Tất cả | 71 | 120 |

Cách xếp dựa theo chỗ đứng thật (Position) trong Blue Archive:

- **Front** ở tuyến trên, **Back** ở tuyến dưới.
- **Middle** thì xét thêm: em bắn gần (tầm 550, thường là súng lục) và tự đánh, hoặc em có EX quét hình quạt, thì lên tuyến trên. Còn lại ở tuyến dưới, gồm cả các em chỉ hồi máu hay tăng sức cho đồng đội.

Những em tuyến trên mà không thuộc cách đánh Phòng thủ hay Xung kích: Megu, Kasumi, Kayoko (Váy dạ hội), Kayoko, Kotama (Cắm trại), Rio (Lâm chiến), Noa (Đồ ngủ), Noa, Akane, Momoi, Toki (Lâm chiến), Hanako (Đồ bơi), Ichika, Natsu (Ban nhạc), Cherino, Meru, Hoshino (Đồ bơi), Kisaki (Đồ bơi), Rumi, Mina, Niko, Moe (Đồ bơi), Saori (Đồ bơi), Fuyu, Kanna (Đồ bơi), Kirino, Shokuhou Misaki, Nozomi. Các em này có thêm 30% HP và 12 giáp, đổi lại tầm bắn còn 3 ô.

## Trường

"Số người" gộp các bản trang phục của cùng một em.

| Trường | Số thẻ | Striker | Special | Số người |
|---|---|---|---|---|
| Gehenna | 52 | 34 | 18 | 25 |
| Millennium | 56 | 38 | 18 | 26 |
| Trinity | 57 | 39 | 18 | 28 |
| Hyakkiyako | 30 | 21 | 9 | 17 |
| Red Winter | 18 | 9 | 9 | 13 |
| Abydos | 14 | 9 | 5 | 6 |
| Shanhaijing | 11 | 8 | 3 | 7 |
| SRT | 11 | 8 | 3 | 7 |
| Arius | 10 | 7 | 3 | 5 |
| Wild Hunt | 9 | 7 | 2 | 9 |
| Valkyrie | 7 | 4 | 3 | 4 |
| Liên Tuyến | 9 | 7 | 2 | 9 |

Nhóm **Liên Tuyến** gồm Highlander, Odyssey và các em khách mời (Misaka Mikoto, Shokuhou Misaki, Saten Ruiko, Hatsune Miku), vì từng trường riêng lẻ quá ít người.

## Khoa chiến đấu

| Khoa | Số thẻ | Striker | Special | Số người |
|---|---|---|---|---|
| Phòng thủ | 20 | 20 | 0 | 16 |
| Xung kích | 19 | 19 | 0 | 16 |
| Tấn công | 29 | 26 | 3 | 29 |
| Hỏa lực | 37 | 25 | 12 | 36 |
| Bắn tỉa | 23 | 19 | 4 | 20 |
| Hậu cần | 49 | 23 | 26 | 44 |
| Tình báo | 30 | 19 | 11 | 29 |

**Hậu cần** hồi máu và tăng sức mạnh cho đồng đội. **Tình báo** làm yếu và khống chế địch.

## Khoa trang phục

| Khoa | Gồm các bản | Số thẻ | Striker | Special | Số người |
|---|---|---|---|---|---|
| Đồ bơi | Đồ bơi | 50 | 30 | 20 | 50 |
| Lâm chiến | Lâm chiến | 7 | 5 | 2 | 7 |
| Dạ hội | Váy dạ hội | 9 | 7 | 2 | 9 |
| Lễ hội | Năm mới, Giáng sinh, Sườn xám | 14 | 7 | 7 | 14 |
| Sân khấu | Ban nhạc, Thần tượng, Phép thuật | 10 | 9 | 1 | 10 |
| Thể thao | Đồ thể dục, Đội cổ vũ, Đạp xe, Đua xe | 10 | 8 | 2 | 10 |
| Phục vụ | Hầu gái, Bunny Girl, Làm thêm, Hướng dẫn viên | 13 | 8 | 5 | 13 |
| Thường ngày | Đồng phục, Thường phục, Đồ ngủ, Cắm trại, Suối nước nóng | 16 | 8 | 8 | 16 |

## 52 học sinh có hai khoa

| Giá | Học sinh | Trường | Hai khoa | Vì sao |
|---|---|---|---|---|
| 5 | Hina (Váy dạ hội) | Gehenna | Dạ hội · Hỏa lực | Đứng yên một chỗ, xả súng máy hạng nặng suốt 10 giây. |
| 5 | Iroha (Đồ bơi) | Gehenna | Đồ bơi · Tình báo | Đánh dấu một địch, tích lại sát thương đồng đội gây lên địch đó. |
| 5 | Ibuki (Đồ bơi) | Gehenna | Đồ bơi · Hậu cần | Chọn 2 người bạn rồi tăng sức cho họ suốt trận. |
| 5 | Neru | Millennium | Xung kích · Tấn công | Nổi giận thì né giỏi hơn và EX gây gấp đôi sát thương lên một địch. |
| 5 | Neru (Đồng phục) | Millennium | Thường ngày · Xung kích | Thách đấu tay đôi với một địch, đánh địch đó đau hơn. |
| 5 | Aris (Lâm chiến) | Millennium | Lâm chiến · Tấn công | Hết đạn là nạp lại ngay và bắn thêm một phát. |
| 5 | Kei | Millennium | Hậu cần · Hỏa lực | Thiết bị khuếch đại tăng sức cho đồng đội, tắt đi thì bắn ra toàn bộ sức đã tích. |
| 5 | Rio | Millennium | Hậu cần · Tình báo | Nhân đôi thẻ EX của đồng đội và giảm giáp địch. |
| 5 | Tsurugi | Trinity | Xung kích · Tấn công | Tung EX là nạp lại đạn ngay, rồi xả cả băng đạn thành hình quạt. |
| 5 | Mika | Trinity | Xung kích · Hỏa lực | Bắn đủ nhịp thì gọi thiên thạch rơi xuống. |
| 5 | Hanako (Đồ bơi) | Trinity | Đồ bơi · Tấn công | Còn nước trong bình thì tung EX liên tiếp. |
| 5 | Mika (Đồ bơi) | Trinity | Đồ bơi · Xung kích | Vẫn đánh ở tuyến đầu và tự tăng sát thương theo từng đợt. |
| 5 | Nagisa (Đồ bơi) | Trinity | Đồ bơi · Hậu cần | Tăng mạnh sát thương chí mạng cho một đồng đội. |
| 5 | Wakamo | Hyakkiyako | Bắn tỉa · Tình báo | Đánh dấu một địch, gom sát thương cả đội gây ra rồi cho nổ một lần. |
| 5 | Chise (Đồ bơi) | Hyakkiyako | Đồ bơi · Tình báo | Bắn lựu đạn làm choáng 3 địch liên tiếp. |
| 5 | Cherino | Red Winter | Hỏa lực · Tình báo | Nã pháo cả vùng, và chỉ điểm địch nguy hiểm để cả đội cùng bắn. |
| 5 | Anna | Red Winter | Tấn công · Bắn tỉa | Dồn cả phát EX vào đúng một địch, đủ 4 Huân chương thì chắc chắn chí mạng. |
| 5 | Hoshino (Đồ bơi) | Abydos | Đồ bơi · Hậu cần | Tăng tấn công cho mọi đồng đội đứng quanh mình. |
| 5 | Hoshino (Lâm chiến) | Abydos | Lâm chiến · Phòng thủ | Mở trận dựng khiên đỡ đòn, khiên hết thì đổi sang dạng tấn công. |
| 5 | Shiroko*Terror | Abydos | Tấn công · Hỏa lực | Gọi drone cùng dội hỏa lực. |
| 5 | Shunling (Đồ bơi) | Shanhaijing | Đồ bơi · Bắn tỉa | EX là một phát bắn rất mạnh vào đúng một địch. |
| 5 | Niko | SRT | Hậu cần · Xung kích | Đứng tuyến đầu, vừa tăng sức EX cho đồng đội vừa thiêu đốt 3 địch. |
| 5 | Kanoe | Wild Hunt | Phòng thủ · Tình báo | Tự hồi máu để đứng chắn, và làm cả nhóm địch dễ dính chí mạng. |
| 5 | Misaka Mikoto | Liên Tuyến | Tấn công · Hỏa lực | Pháo điện từ xuyên thẳng cả hàng địch. |
| 4 | Aru | Gehenna | Bắn tỉa · Hỏa lực | Viên đạn nổ lan ra cả vùng quanh mục tiêu. |
| 4 | Aru (Năm mới) | Gehenna | Lễ hội · Bắn tỉa | Bắn quả cầu lông nảy từ địch này sang địch khác. |
| 4 | Ako (Váy dạ hội) | Gehenna | Dạ hội · Hậu cần | Tăng tỉ lệ và sát thương chí mạng cho cả nhóm. |
| 4 | Neru (Bunny Girl) | Millennium | Phục vụ · Phòng thủ | Lao tới chỗ cần và dựng khiên cho mình. |
| 4 | Yuuka (Đồ thể dục) | Millennium | Thể thao · Phòng thủ | Dựng khiên cho mình và 3 đồng đội quanh lá cờ. |
| 4 | Kotama (Cắm trại) | Millennium | Thường ngày · Tình báo | Làm một địch rối loạn, không điều khiển được. |
| 4 | Himari (Lâm chiến) | Millennium | Lâm chiến · Hậu cần | Lái xe lăn dã chiến ra hồi máu liên tục cho đồng đội. |
| 4 | Mari (Thần tượng) | Trinity | Sân khấu · Hậu cần | Hồi máu cho đồng đội, phần dư thành máu cộng thêm. |
| 4 | Nagisa | Trinity | Hỏa lực · Hậu cần | Nã pháo cả vùng, rồi hồi máu cho đồng đội, em Trinity được hồi nhiều hơn. |
| 4 | Marina (Sườn xám) | Red Winter | Lễ hội · Xung kích | Hạ độc một địch rồi bắn nhanh hơn vào địch trúng độc. |
| 4 | Hoshino | Abydos | Phòng thủ · Xung kích | EX quét hình quạt và đẩy lùi địch, không chỉ đứng đỡ đòn. |
| 4 | Kurumi | SRT | Xung kích · Phòng thủ | Dựng khiên chiến thuật rồi vừa đỡ vừa bắn. |
| 4 | Saori | Arius | Tấn công · Bắn tỉa | Mỗi phát EX nhắm đúng một mục tiêu và chắc chắn chí mạng. |
| 4 | Konoka | Valkyrie | Phòng thủ · Xung kích | EX quét hình quạt, càng bị bắn càng hồi máu. |
| 3 | Maki | Millennium | Hỏa lực · Tình báo | Phun sơn đánh dấu địch và làm giảm giáp. |
| 3 | Kikyou | Hyakkiyako | Tình báo · Hậu cần | Vừa giảm giáp địch, vừa tăng sức mạnh cho đồng đội quanh mình. |
| 3 | Tsukuyo (Váy dạ hội) | Hyakkiyako | Dạ hội · Phòng thủ | Tự tạo vật che chắn rồi đứng chặn ở đó. |
| 3 | Niya | Hyakkiyako | Hỏa lực · Tình báo | Nã pháo cả vùng, địch trong vùng bị giảm giáp. |
| 2 | Kotori (Đội cổ vũ) | Millennium | Thể thao · Hỏa lực | Xả súng máy hình quạt, đẩy lùi địch. |
| 2 | Himari | Millennium | Hậu cần · Tình báo | Tăng tấn công cho đồng đội, làm địch khó né đòn. |
| 2 | Atsuko | Arius | Phòng thủ · Hậu cần | Đứng trước nhưng hồi máu cho đồng đội xung quanh, thả khói giúp cả nhóm né đòn. |
| 2 | Hiyori | Arius | Tình báo · Bắn tỉa | Một viên đạn bắn thẳng, trúng ai thì người đó mất giáp. |
| 2 | Kanna | Valkyrie | Tấn công · Tình báo | Truy nã một địch: gom sát thương cả đội gây ra rồi cho nổ, kèm giảm giáp. |
| 1 | Toki (Lâm chiến) | Millennium | Lâm chiến · Tình báo | EX nhắm vào địch thì gây choáng, nhắm vào bạn thì hồi máu. |
| 1 | Kotama | Millennium | Hậu cần · Tình báo | Chuyên nghe lén: tăng tấn công cho đồng đội, giảm tấn công của địch. |
| 1 | Mine (Thần tượng) | Trinity | Sân khấu · Phòng thủ | Dựng sân khấu ở tuyến đầu và làm yếu đòn của địch. |
| 1 | Rabu | Trinity | Xung kích · Hậu cần | Gọi hội Mũ Bảo Hiểm tới và tăng tấn công cho đồng đội. |
| 1 | Fuyu | Wild Hunt | Tình báo · Hậu cần | Giảm giáp địch và giúp đồng đội bắn nhanh hơn. |

## Danh sách

### Gehenna

**Striker: 34 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Hina (Váy dạ hội) | Dạ hội · Hỏa lực | Hỏa lực | Dưới | Anniversary |
| 5 | Iroha (Đồ bơi) | Đồ bơi · Tình báo | Tình báo | Dưới | Anniversary |
| 4 | Aru | Bắn tỉa · Hỏa lực | Bắn tỉa | Dưới | Chủ lực của trường |
| 4 | Hina | Hỏa lực | Hỏa lực | Dưới | 3★, EX 7 Cost |
| 4 | Hina (Đồ bơi) | Đồ bơi | Hỏa lực | Dưới | 3★ giới hạn |
| 4 | Iori (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 3★ giới hạn |
| 4 | Aru (Năm mới) | Lễ hội · Bắn tỉa | Bắn tỉa | Dưới | 3★ giới hạn |
| 4 | Mutsuki (Năm mới) | Lễ hội | Hỏa lực | Dưới | 3★ giới hạn |
| 4 | Haruna (Năm mới) | Lễ hội | Bắn tỉa | Dưới | 3★ giới hạn |
| 4 | Ako (Váy dạ hội) | Dạ hội · Hậu cần | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Chiaki | Tấn công | Tấn công | Dưới | 3★, EX 6 Cost |
| 4 | Makoto (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 3★ giới hạn |
| 4 | Satsuki (Đồ bơi) | Đồ bơi | Hậu cần | Dưới | 3★ giới hạn |
| 3 | Megu | Hỏa lực | Hỏa lực | Trên | 3★, EX 5 Cost |
| 3 | Kasumi | Tấn công | Tấn công | Trên | 3★, EX 4 Cost |
| 3 | Kayoko (Váy dạ hội) | Dạ hội | Tấn công | Trên | 3★, EX 5 Cost |
| 3 | Kirara | Tấn công | Tấn công | Dưới | 3★, EX 4 Cost |
| 3 | Sena (Thường phục) | Thường ngày | Hậu cần | Dưới | 3★, EX 5 Cost |
| 2 | Haruna | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 3 Cost |
| 2 | Iori | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 3 Cost |
| 2 | Izumi | Hỏa lực | Hỏa lực | Dưới | 3★, EX 3 Cost |
| 2 | Kayoko (Năm mới) | Lễ hội | Hậu cần | Dưới | 3★, EX 2 Cost |
| 2 | Aru (Váy dạ hội) | Dạ hội | Hậu cần | Dưới | 3★, EX 3 Cost |
| 2 | Kayoko | Tình báo | Tình báo | Trên | Chỉnh cho đủ mức giá |
| 1 | Chinatsu (Suối nước nóng) | Thường ngày | Hậu cần | Dưới | Chỉnh cho đủ mức giá |
| 1 | Juri (Làm thêm) | Phục vụ | Phòng thủ | Trên | Chỉnh cho đủ mức giá |
| 1 | Haruka (Váy dạ hội) | Dạ hội | Xung kích | Trên | Chỉnh cho đủ mức giá |
| 1 | Akari | Tấn công | Tấn công | Dưới | 2★ |
| 1 | Mutsuki | Hỏa lực | Hỏa lực | Dưới | 2★ |
| 1 | Junko | Tấn công | Tấn công | Dưới | 2★ |
| 1 | Haruka | Xung kích | Xung kích | Trên | 1★ |
| 1 | Izumi (Đồ bơi) | Đồ bơi | Tình báo | Dưới | 1★ |
| 1 | Junko (Năm mới) | Lễ hội | Tấn công | Dưới | 1★ |
| 1 | Ibuki | Hậu cần | Hậu cần | Dưới | 1★ |

**Special: 18 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 5 | Ibuki (Đồ bơi) | Đồ bơi · Hậu cần | Hậu cần | Anniversary |
| 4 | Iroha | Hỏa lực | Hỏa lực | 3★, EX 6 Cost |
| 4 | Fuuka (Năm mới) | Lễ hội | Hậu cần | 3★ giới hạn |
| 4 | Makoto | Bắn tỉa | Bắn tỉa | 3★ giới hạn |
| 4 | Mutsuki (Váy dạ hội) | Dạ hội | Tấn công | 3★, EX 6 Cost |
| 3 | Sena | Hậu cần | Hậu cần | 3★, EX 4 Cost |
| 3 | Haruka (Năm mới) | Lễ hội | Tình báo | 3★, EX 4 Cost |
| 3 | Akari (Năm mới) | Lễ hội | Phòng thủ | 3★, EX 5 Cost |
| 3 | Izumi (Năm mới) | Lễ hội | Hậu cần | 3★, EX 5 Cost |
| 2 | Ako | Hậu cần | Hậu cần | 3★, EX 3 Cost |
| 2 | Haruna (Đồ thể dục) | Thể thao | Hậu cần | 3★, EX 3 Cost |
| 2 | Satsuki | Tấn công | Tấn công | 3★, EX 3 Cost |
| 2 | Erika | Hậu cần | Hậu cần | 3★, EX 3 Cost |
| 2 | Kasumi (Đồ bơi) | Đồ bơi | Tình báo | 3★, EX 3 Cost |
| 1 | Fuuka | Hậu cần | Hậu cần | 2★ |
| 1 | Chinatsu | Hậu cần | Hậu cần | 1★ |
| 1 | Juri | Tình báo | Tình báo | 1★ |
| 1 | Chiaki (Đồ bơi) | Đồ bơi | Tấn công | 1★ |

### Millennium

**Striker: 38 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Neru | Xung kích · Tấn công | Xung kích | Trên | Chỉnh cho đủ mức giá |
| 5 | Neru (Đồng phục) | Thường ngày · Xung kích | Xung kích | Trên | Anniversary |
| 5 | Aris (Lâm chiến) | Lâm chiến · Tấn công | Tấn công | Dưới | Anniversary |
| 5 | Kei | Hậu cần · Hỏa lực | Hậu cần | Dưới | Anniversary |
| 4 | Aris | Hỏa lực | Hỏa lực | Dưới | 3★, EX 6 Cost |
| 4 | Neru (Bunny Girl) | Phục vụ · Phòng thủ | Phòng thủ | Trên | 3★ giới hạn |
| 4 | Karin (Bunny Girl) | Phục vụ | Bắn tỉa | Dưới | 3★ giới hạn |
| 4 | Yuuka (Đồ thể dục) | Thể thao · Phòng thủ | Phòng thủ | Trên | 3★ giới hạn |
| 4 | Toki | Tấn công | Tấn công | Dưới | 3★ giới hạn |
| 4 | Kotama (Cắm trại) | Thường ngày · Tình báo | Tình báo | Trên | 3★, EX 6 Cost |
| 4 | Asuna (Đồng phục) | Thường ngày | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Rio (Lâm chiến) | Lâm chiến | Tấn công | Trên | 3★ giới hạn |
| 3 | Eimi | Phòng thủ | Phòng thủ | Trên | 3★, EX 4 Cost |
| 3 | Maki | Hỏa lực · Tình báo | Hỏa lực | Dưới | 3★, EX 5 Cost |
| 3 | Yuzu | Hỏa lực | Hỏa lực | Dưới | 3★, EX 4 Cost |
| 3 | Asuna (Bunny Girl) | Phục vụ | Tình báo | Dưới | 3★, EX 5 Cost |
| 3 | Utaha (Đội cổ vũ) | Thể thao | Xung kích | Trên | 3★, EX 5 Cost |
| 3 | Koyuki | Hỏa lực | Hỏa lực | Dưới | 3★, EX 4 Cost |
| 3 | Aris (Hầu gái) | Phục vụ | Hỏa lực | Dưới | 3★, EX 4 Cost |
| 3 | Momoi (Hầu gái) | Phục vụ | Tấn công | Dưới | 3★, EX 4 Cost |
| 3 | Midori (Hầu gái) | Phục vụ | Bắn tỉa | Dưới | 3★, EX 5 Cost |
| 3 | Noa (Đồ ngủ) | Thường ngày | Tấn công | Trên | 3★, EX 5 Cost |
| 3 | Rei | Hỏa lực | Hỏa lực | Dưới | 3★, EX 4 Cost |
| 2 | Sumire | Xung kích | Xung kích | Trên | 3★, EX 3 Cost |
| 2 | Midori | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 3 Cost |
| 2 | Noa | Tình báo | Tình báo | Trên | 3★, EX 3 Cost |
| 2 | Toki (Bunny Girl) | Phục vụ | Tấn công | Dưới | 3★, EX 2 Cost |
| 2 | Kotori (Đội cổ vũ) | Thể thao · Hỏa lực | Hỏa lực | Dưới | 3★, EX 3 Cost |
| 2 | Hare (Cắm trại) | Thường ngày | Hậu cần | Dưới | 3★, EX 2 Cost |
| 2 | Yuuka (Đồ ngủ) | Thường ngày | Phòng thủ | Trên | 3★, EX 2 Cost |
| 2 | Eimi (Lâm chiến) | Lâm chiến | Bắn tỉa | Dưới | Chỉnh cho đủ mức giá |
| 1 | Akane | Tình báo | Tình báo | Trên | 2★ |
| 1 | Yuuka | Phòng thủ | Phòng thủ | Trên | 2★ |
| 1 | Momoi | Tấn công | Tấn công | Trên | 2★ |
| 1 | Asuna | Tấn công | Tấn công | Dưới | 1★ |
| 1 | Kotori | Hậu cần | Hậu cần | Dưới | 1★ |
| 1 | Hibiki (Đội cổ vũ) | Thể thao | Hỏa lực | Dưới | 1★ |
| 1 | Toki (Lâm chiến) | Lâm chiến · Tình báo | Tình báo | Trên | 1★ |

**Special: 18 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 5 | Rio | Hậu cần · Tình báo | Hậu cần | Anniversary |
| 4 | Himari (Lâm chiến) | Lâm chiến · Hậu cần | Hậu cần | 3★ giới hạn |
| 3 | Hibiki | Hỏa lực | Hỏa lực | 3★, EX 4 Cost |
| 3 | Karin | Bắn tỉa | Bắn tỉa | 3★, EX 4 Cost |
| 3 | Eimi (Đồ bơi) | Đồ bơi | Hậu cần | 3★, EX 4 Cost |
| 3 | Maki (Cắm trại) | Thường ngày | Tấn công | 3★, EX 4 Cost |
| 3 | Yuzu (Lâm chiến) | Lâm chiến | Hậu cần | 3★, EX 4 Cost |
| 3 | Akane (Đồng phục) | Thường ngày | Tấn công | 3★, EX 4 Cost |
| 2 | Chihiro | Tình báo | Tình báo | 3★, EX 3 Cost |
| 2 | Akane (Bunny Girl) | Phục vụ | Hỏa lực | 3★, EX 3 Cost |
| 2 | Himari | Hậu cần · Tình báo | Hậu cần | 3★, EX 3 Cost |
| 2 | Sumire (Làm thêm) | Phục vụ | Tình báo | 3★, EX 3 Cost |
| 2 | Koyuki (Đồ ngủ) | Thường ngày | Hậu cần | 3★, EX 3 Cost |
| 1 | Hare | Tình báo | Tình báo | 2★ |
| 1 | Utaha | Hỏa lực | Hỏa lực | 2★ |
| 1 | Kotama | Hậu cần · Tình báo | Hậu cần | 1★ |
| 1 | Yuzu (Hầu gái) | Phục vụ | Hỏa lực | 1★ |
| 1 | Karin (Đồng phục) | Thường ngày | Bắn tỉa | 1★ |

### Trinity

**Striker: 39 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Tsurugi | Xung kích · Tấn công | Xung kích | Trên | Chỉnh cho đủ mức giá |
| 5 | Mika | Xung kích · Hỏa lực | Xung kích | Trên | Anniversary |
| 5 | Hanako (Đồ bơi) | Đồ bơi · Tấn công | Tấn công | Trên | Anniversary |
| 5 | Mika (Đồ bơi) | Đồ bơi · Xung kích | Xung kích | Trên | Anniversary |
| 4 | Azusa (Đồ bơi) | Đồ bơi | Tấn công | Dưới | 3★ giới hạn |
| 4 | Hinata | Hỏa lực | Hỏa lực | Dưới | 3★, EX 6 Cost |
| 4 | Mari (Đồ thể dục) | Thể thao | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Ui (Đồ bơi) | Đồ bơi | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Ichika | Tấn công | Tấn công | Trên | 3★, EX 6 Cost |
| 4 | Kazusa (Ban nhạc) | Sân khấu | Hỏa lực | Dưới | 3★ giới hạn |
| 4 | Yoshimi (Ban nhạc) | Sân khấu | Tấn công | Dưới | 3★ giới hạn |
| 4 | Mari (Thần tượng) | Sân khấu · Hậu cần | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Sakurako (Thần tượng) | Sân khấu | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Seia | Hậu cần | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Seia (Đồ bơi) | Đồ bơi | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Hasumi (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 3★ giới hạn |
| 4 | Suzumi (Phép thuật) | Sân khấu | Hậu cần | Dưới | 3★ giới hạn |
| 4 | Hifumi (Đua xe) | Thể thao | Tấn công | Dưới | 3★ giới hạn |
| 3 | Hifumi | Tình báo | Tình báo | Dưới | 3★, EX 5 Cost |
| 3 | Azusa | Tấn công | Tấn công | Dưới | 3★, EX 5 Cost |
| 3 | Kazusa | Hỏa lực | Hỏa lực | Dưới | 3★, EX 4 Cost |
| 3 | Serina (Giáng sinh) | Lễ hội | Hậu cần | Dưới | 3★, EX 4 Cost |
| 3 | Mine | Phòng thủ | Phòng thủ | Trên | 3★, EX 4 Cost |
| 3 | Sakurako | Tấn công | Tấn công | Dưới | 3★, EX 4 Cost |
| 3 | Shimiko (Phép thuật) | Sân khấu | Tấn công | Dưới | 3★, EX 4 Cost |
| 3 | Ikumi | Xung kích | Xung kích | Trên | 3★, EX 4 Cost |
| 2 | Koharu | Hậu cần | Hậu cần | Dưới | 3★, EX 3 Cost |
| 2 | Natsu | Phòng thủ | Phòng thủ | Trên | 3★, EX 3 Cost |
| 2 | Ui | Hậu cần | Hậu cần | Dưới | 3★, EX 3 Cost |
| 2 | Reisa | Xung kích | Xung kích | Trên | 3★, EX 3 Cost |
| 2 | Natsu (Ban nhạc) | Sân khấu | Hậu cần | Trên | Chỉnh cho đủ mức giá |
| 1 | Hasumi | Bắn tỉa | Bắn tỉa | Dưới | 2★ |
| 1 | Suzumi | Tình báo | Tình báo | Dưới | 1★ |
| 1 | Tsurugi (Đồ bơi) | Đồ bơi | Xung kích | Trên | 1★ |
| 1 | Hasumi (Đồ thể dục) | Thể thao | Bắn tỉa | Dưới | 1★ |
| 1 | Koharu (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 1★ |
| 1 | Airi (Ban nhạc) | Sân khấu | Xung kích | Trên | 1★ |
| 1 | Mine (Thần tượng) | Sân khấu · Phòng thủ | Phòng thủ | Trên | 1★ |
| 1 | Rabu | Xung kích · Hậu cần | Xung kích | Trên | 1★ |

**Special: 18 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 5 | Nagisa (Đồ bơi) | Đồ bơi · Hậu cần | Hậu cần | Anniversary |
| 4 | Mashiro (Đồ bơi) | Đồ bơi | Bắn tỉa | 3★ giới hạn |
| 4 | Hifumi (Đồ bơi) | Đồ bơi | Hỏa lực | 3★, EX 10 Cost |
| 4 | Nagisa | Hỏa lực · Hậu cần | Hỏa lực | 3★ giới hạn |
| 4 | Hinata (Đồ bơi) | Đồ bơi | Hỏa lực | 3★ giới hạn |
| 4 | Reisa (Phép thuật) | Sân khấu | Hậu cần | 3★ giới hạn |
| 4 | Azusa (Đua xe) | Thể thao | Hậu cần | 3★ giới hạn |
| 4 | Mami | Tấn công | Tấn công | 3★, EX 6 Cost |
| 3 | Hanae (Giáng sinh) | Lễ hội | Hậu cần | 3★, EX 5 Cost |
| 2 | Mashiro | Bắn tỉa | Bắn tỉa | 3★, EX 3 Cost |
| 1 | Airi | Tình báo | Tình báo | 2★ |
| 1 | Hanae | Hậu cần | Hậu cần | 2★ |
| 1 | Hanako | Hậu cần | Hậu cần | 2★ |
| 1 | Mari | Hậu cần | Hậu cần | 2★ |
| 1 | Serina | Hậu cần | Hậu cần | 1★ |
| 1 | Shimiko | Hậu cần | Hậu cần | 1★ |
| 1 | Yoshimi | Hỏa lực | Hỏa lực | 1★ |
| 1 | Ichika (Đồ bơi) | Đồ bơi | Tình báo | 1★ |

### Hyakkiyako

**Striker: 21 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Wakamo | Bắn tỉa · Tình báo | Bắn tỉa | Dưới | Anniversary |
| 5 | Chise (Đồ bơi) | Đồ bơi · Tình báo | Tình báo | Dưới | Chỉnh cho đủ mức giá |
| 4 | Izuna (Đồ bơi) | Đồ bơi | Xung kích | Trên | 3★ giới hạn |
| 4 | Yukari | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 7 Cost |
| 4 | Nagusa | Bắn tỉa | Bắn tỉa | Dưới | Chủ lực của trường |
| 4 | Yukari (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 3★, EX 6 Cost |
| 3 | Wakamo (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 3★, EX 5 Cost |
| 3 | Kaho | Tấn công | Tấn công | Dưới | 3★, EX 5 Cost |
| 3 | Kikyou | Tình báo · Hậu cần | Tình báo | Dưới | 3★, EX 5 Cost |
| 3 | Tsukuyo (Váy dạ hội) | Dạ hội · Phòng thủ | Phòng thủ | Trên | 3★, EX 4 Cost |
| 2 | Izuna | Xung kích | Xung kích | Trên | 3★, EX 3 Cost |
| 2 | Mimori | Hậu cần | Hậu cần | Dưới | 3★, EX 3 Cost |
| 2 | Tsukuyo | Phòng thủ | Phòng thủ | Trên | 3★, EX 3 Cost |
| 2 | Renge | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 3 Cost |
| 2 | Umika | Tấn công | Tấn công | Dưới | 3★, EX 3 Cost |
| 2 | Nagusa (Đồ bơi) | Đồ bơi | Hậu cần | Dưới | 3★, EX 3 Cost |
| 1 | Chise | Hỏa lực | Hỏa lực | Dưới | 2★ |
| 1 | Tsubaki | Phòng thủ | Phòng thủ | Trên | 2★ |
| 1 | Renge (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 2★ |
| 1 | Pina | Hỏa lực | Hỏa lực | Dưới | 1★ |
| 1 | Michiru | Xung kích | Xung kích | Trên | 1★ |

**Special: 9 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 4 | Tsubaki (Hướng dẫn viên) | Phục vụ | Hậu cần | 3★, EX 6 Cost |
| 4 | Pina (Hướng dẫn viên) | Phục vụ | Tấn công | 3★, EX 6 Cost |
| 3 | Kaede | Hậu cần | Hậu cần | 3★, EX 4 Cost |
| 3 | Niya | Hỏa lực · Tình báo | Hỏa lực | 3★, EX 4 Cost |
| 3 | Kikyou (Đồ bơi) | Đồ bơi | Hậu cần | 3★, EX 4 Cost |
| 2 | Mimori (Đồ bơi) | Đồ bơi | Hậu cần | 3★, EX 3 Cost |
| 2 | Michiru (Váy dạ hội) | Dạ hội | Hậu cần | 3★, EX 2 Cost |
| 1 | Shizuko | Hậu cần | Hậu cần | 2★ |
| 1 | Shizuko (Đồ bơi) | Đồ bơi | Hậu cần | 1★ |

### Red Winter

**Striker: 9 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Cherino | Hỏa lực · Tình báo | Hỏa lực | Trên | Chỉnh cho đủ mức giá |
| 5 | Anna | Tấn công · Bắn tỉa | Tấn công | Dưới | Chỉnh cho đủ mức giá |
| 4 | Marina | Xung kích | Xung kích | Trên | Chỉnh cho đủ mức giá |
| 4 | Marina (Sườn xám) | Lễ hội · Xung kích | Xung kích | Trên | 3★, EX 6 Cost |
| 3 | Shigure | Hỏa lực | Hỏa lực | Dưới | 3★, EX 5 Cost |
| 3 | Meru | Tấn công | Tấn công | Trên | 3★, EX 5 Cost |
| 2 | Takane | Hậu cần | Hậu cần | Dưới | 3★, EX 2 Cost |
| 1 | Momiji | Hỏa lực | Hỏa lực | Dưới | 2★ |
| 1 | Tomoe | Hậu cần | Hậu cần | Dưới | 1★ |

**Special: 9 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 4 | Cherino (Suối nước nóng) | Thường ngày | Hỏa lực | 3★, EX 6 Cost |
| 3 | Nodoka (Suối nước nóng) | Thường ngày | Hậu cần | 3★, EX 4 Cost |
| 3 | Minori | Hỏa lực | Hỏa lực | 3★, EX 4 Cost |
| 3 | Shigure (Suối nước nóng) | Thường ngày | Hậu cần | 3★, EX 5 Cost |
| 3 | Yakumo | Tình báo | Tình báo | 3★, EX 4 Cost |
| 2 | Tomoe (Sườn xám) | Lễ hội | Tình báo | 3★, EX 3 Cost |
| 2 | Erina | Hậu cần | Hậu cần | 3★, EX 3 Cost |
| 1 | Nodoka | Hậu cần | Hậu cần | 1★ |
| 1 | Rana | Hỏa lực | Hỏa lực | 1★ |

### Abydos

**Striker: 9 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Hoshino (Đồ bơi) | Đồ bơi · Hậu cần | Hậu cần | Trên | Anniversary |
| 5 | Hoshino (Lâm chiến) | Lâm chiến · Phòng thủ | Phòng thủ | Trên | Anniversary |
| 5 | Shiroko*Terror | Tấn công · Hỏa lực | Tấn công | Dưới | Anniversary |
| 4 | Hoshino | Phòng thủ · Xung kích | Phòng thủ | Trên | Chủ lực của trường |
| 4 | Nonomi (Đồ bơi) | Đồ bơi | Hỏa lực | Dưới | 3★, EX 6 Cost |
| 3 | Shiroko (Đạp xe) | Thể thao | Tấn công | Dưới | 3★, EX 4 Cost |
| 2 | Shiroko | Tấn công | Tấn công | Dưới | 3★, EX 2 Cost |
| 1 | Nonomi | Hỏa lực | Hỏa lực | Dưới | 2★ |
| 1 | Serika | Tấn công | Tấn công | Dưới | 2★ |

**Special: 5 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 4 | Serika (Đồ bơi) | Đồ bơi | Hỏa lực | 3★, EX 6 Cost |
| 2 | Serika (Năm mới) | Lễ hội | Tình báo | 3★, EX 3 Cost |
| 2 | Shiroko (Đồ bơi) | Đồ bơi | Tấn công | 3★, EX 3 Cost |
| 1 | Ayane | Hậu cần | Hậu cần | 2★ |
| 1 | Ayane (Đồ bơi) | Đồ bơi | Hỏa lực | 1★ |

### Shanhaijing

**Striker: 8 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Shunling (Đồ bơi) | Đồ bơi · Bắn tỉa | Bắn tỉa | Dưới | Chỉnh cho đủ mức giá |
| 4 | Shun | Bắn tỉa | Bắn tỉa | Dưới | Chủ lực của trường |
| 4 | Kisaki (Đồ bơi) | Đồ bơi | Hậu cần | Trên | Chỉnh cho đủ mức giá |
| 3 | Shun (Bé gái) | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 5 Cost |
| 3 | Rumi | Hậu cần | Hậu cần | Trên | 3★, EX 4 Cost |
| 2 | Reijo | Tình báo | Tình báo | Dưới | 3★, EX 3 Cost |
| 1 | Kokona | Hậu cần | Hậu cần | Dưới | Chỉnh cho đủ mức giá |
| 1 | Mina | Tình báo | Tình báo | Trên | Chỉnh cho đủ mức giá |

**Special: 3 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 4 | Saya | Hỏa lực | Hỏa lực | 3★, EX 6 Cost |
| 3 | Saya (Thường phục) | Thường ngày | Hỏa lực | 3★, EX 5 Cost |
| 2 | Kisaki | Hậu cần | Hậu cần | 3★, EX 3 Cost |

### SRT

**Striker: 8 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Niko | Hậu cần · Xung kích | Hậu cần | Trên | Chỉnh cho đủ mức giá |
| 4 | Moe (Đồ bơi) | Đồ bơi | Tấn công | Trên | 3★, EX 6 Cost |
| 4 | Kurumi | Xung kích · Phòng thủ | Xung kích | Trên | 3★ giới hạn |
| 3 | Saki (Đồ bơi) | Đồ bơi | Tình báo | Dưới | 3★, EX 4 Cost |
| 2 | Miyako | Phòng thủ | Phòng thủ | Trên | 3★, EX 3 Cost |
| 2 | Miyu | Bắn tỉa | Bắn tỉa | Dưới | 3★, EX 3 Cost |
| 2 | Miyako (Đồ bơi) | Đồ bơi | Phòng thủ | Trên | 3★, EX 2 Cost |
| 1 | Otogi | Bắn tỉa | Bắn tỉa | Dưới | 1★ |

**Special: 3 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 3 | Saki | Hỏa lực | Hỏa lực | 3★, EX 4 Cost |
| 3 | Moe | Hỏa lực | Hỏa lực | 3★, EX 4 Cost |
| 1 | Miyu (Đồ bơi) | Đồ bơi | Bắn tỉa | 1★ |

### Arius

**Striker: 7 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 4 | Saori | Tấn công · Bắn tỉa | Tấn công | Dưới | Chủ lực của trường |
| 4 | Saori (Đồ bơi) | Đồ bơi | Tấn công | Trên | 3★ giới hạn |
| 4 | Hiyori (Đồ bơi) | Đồ bơi | Bắn tỉa | Dưới | 3★ giới hạn |
| 3 | Saori (Váy dạ hội) | Dạ hội | Tấn công | Dưới | 3★, EX 4 Cost |
| 3 | Subaru | Tấn công | Tấn công | Dưới | 3★, EX 4 Cost |
| 2 | Atsuko | Phòng thủ · Hậu cần | Phòng thủ | Trên | Chỉnh cho đủ mức giá |
| 1 | Misaki | Hỏa lực | Hỏa lực | Dưới | Chỉnh cho đủ mức giá |

**Special: 3 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 4 | Misaki (Đồ bơi) | Đồ bơi | Hỏa lực | 3★, EX 6 Cost |
| 2 | Hiyori | Tình báo · Bắn tỉa | Tình báo | 3★, EX 3 Cost |
| 1 | Atsuko (Đồ bơi) | Đồ bơi | Hậu cần | 1★ |

### Wild Hunt

**Striker: 7 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Kanoe | Phòng thủ · Tình báo | Phòng thủ | Trên | Chỉnh cho đủ mức giá |
| 4 | Eri | Bắn tỉa | Bắn tỉa | Dưới | Chỉnh cho đủ mức giá |
| 3 | Manami | Xung kích | Xung kích | Trên | 3★, EX 4 Cost |
| 2 | Rena | Hậu cần | Hậu cần | Dưới | 3★, EX 3 Cost |
| 2 | Tsumugi | Phòng thủ | Phòng thủ | Trên | 3★, EX 3 Cost |
| 1 | Miyo | Hậu cần | Hậu cần | Dưới | Chỉnh cho đủ mức giá |
| 1 | Fuyu | Tình báo · Hậu cần | Tình báo | Trên | Chỉnh cho đủ mức giá |

**Special: 2 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 2 | Ritsu | Hậu cần | Hậu cần | 3★, EX 3 Cost |
| 2 | Urara | Hậu cần | Hậu cần | 3★, EX 2 Cost |

### Valkyrie

**Striker: 4 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 4 | Konoka | Phòng thủ · Xung kích | Phòng thủ | Trên | Chỉnh cho đủ mức giá |
| 3 | Kanna (Đồ bơi) | Đồ bơi | Tình báo | Trên | Chỉnh cho đủ mức giá |
| 1 | Kirino | Tình báo | Tình báo | Trên | 2★ |
| 1 | Fubuki | Bắn tỉa | Bắn tỉa | Dưới | 1★ |

**Special: 3 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 3 | Fubuki (Đồ bơi) | Đồ bơi | Bắn tỉa | 3★, EX 4 Cost |
| 2 | Kanna | Tấn công · Tình báo | Tấn công | 3★, EX 3 Cost |
| 1 | Kirino (Đồ bơi) | Đồ bơi | Hậu cần | 1★ |

### Liên Tuyến

**Striker: 7 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Tuyến | Vì sao giá này |
|---|---|---|---|---|---|
| 5 | Misaka Mikoto · Tokiwadai | Tấn công · Hỏa lực | Tấn công | Dưới | Chỉnh cho đủ mức giá |
| 4 | Shokuhou Misaki · Tokiwadai | Tình báo | Tình báo | Trên | 3★ giới hạn |
| 4 | Hikari · Highlander | Hậu cần | Hậu cần | Dưới | 3★ giới hạn |
| 3 | Nozomi · Highlander | Tấn công | Tấn công | Trên | Chỉnh cho đủ mức giá |
| 2 | Kokoro · Odyssey | Hậu cần | Hậu cần | Dưới | 3★, EX 2 Cost |
| 2 | Kotone · Odyssey | Phòng thủ | Phòng thủ | Trên | 3★, EX 2 Cost |
| 1 | Aoba · Highlander | Phòng thủ | Phòng thủ | Trên | 1★ |

**Special: 2 thẻ**

| Giá | Học sinh | Khoa | Cách đánh | Vì sao giá này |
|---|---|---|---|---|
| 4 | Hatsune Miku · khách mời | Hậu cần | Hậu cần | 3★ giới hạn |
| 1 | Saten Ruiko · Sakugawa | Hỏa lực | Hỏa lực | 1★ |
