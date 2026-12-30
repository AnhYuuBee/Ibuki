# Chiến đấu: nhiệm vụ, quái và boss

Trạng thái: **đang chơi thử**, làm ngày 30/12/2026 theo bảng nhiệm vụ của chủ dự án.

Muốn chỉnh độ khó, cách rút quái hay quà rơi thì sửa `src/lib/core/chess/campaign.ts`. Quái và các phe ở `mobs.ts` cùng thư mục, boss và tuyệt kỹ ở `bosses.ts`, thanh Choáng và thanh ATG ở `raid.ts`.

## Lịch của một ván

Bốn khu vực, tổng cộng 33 nhiệm vụ.

| Nhiệm vụ | Khu vực 1 | Khu vực 2 và 3 | Khu vực 4 |
|---|---|---|---|
| 1 | Quái nhỏ | Rút thẻ | Rút thẻ |
| 2, 3, 4 | Quái nhỏ (2 và 3) | Đấu đối thủ | Đấu đối thủ |
| 5 | – | Điểm thưởng, rồi đấu đối thủ | Điểm thưởng, rồi đấu đối thủ |
| 6, 7 | – | Đấu đối thủ | Đấu đối thủ |
| 8 | – | Chiêu mộ | Chiêu mộ |
| 9 | – | Quái trung | **Quái lớn** |
| 10 | – | Boss | Boss |

- Tám người đều đánh cùng đội quái và cùng con boss trong một nhiệm vụ. Quái và boss của cả ván được rút ngay lúc vào ván, bấm vào ảnh boss trên thanh vòng đấu là xem trước được tuyệt kỹ.
- Rút thẻ và Chiêu mộ không có trận đấu, nhưng vẫn nhận Credit và EXP như mọi nhiệm vụ.
- Ván dừng khi Sensei cạn AP, khi chỉ còn một người, hoặc sau nhiệm vụ 4-10. Đi hết 4-10 thì xếp hạng theo AP còn lại.

## Biết trước sắp gặp ai

Quyết định của chủ dự án ngày 30/12/2026: thanh ở đầu màn hình **mô tả vòng đấu**, làm thành **một dải mỏng** gồm số nhiệm vụ và 10 ô nhiệm vụ của khu vực (khu vực 1 có 3). Tên người đang gặp và ô "Tiếp theo" đã bỏ vì chiếm quá nhiều chỗ; ai sắp gặp thì nhìn ảnh trong ô kế bên, muốn biết thêm thì mở mô tả của ô đó.

- Quái và boss biết từ đầu ván. Cặp đấu với đối thủ thì **bốc trước một trận**: vừa vào trận này là đã biết trận đấu người kế tiếp gặp ai.
- Người đã hẹn mà bị loại thì bốc lại; những cặp còn đủ hai người giữ nguyên. Thử 24 ván, 377 trận: 365 trận gặp đúng người đã báo, 11 trận đổi vì người đó vừa bị loại, 1 trận đổi vì phải bốc lại cặp lẻ.
- Khi bốc thì tránh người đã gặp ở ba trận gần nhất, càng gần càng tránh. Trong 24 ván thử, lúc còn đủ tám người thì không lần nào gặp lại một người trong vòng hai trận.
- Rê chuột hoặc bấm vào một ô thì hiện mô tả nhiệm vụ đó: đối thủ cấp mấy, còn bao nhiêu AP, đang kích hoạt Trường - Khoa nào, đội hình gồm những ai; quái có mấy con, giữ mấy hộp quà; thua thì mất bao nhiêu AP.
- Ô đã đánh xong hiện ảnh người đã gặp, viền vàng là thắng, viền xanh là thua.

## Báo cáo sau trận

Bảng kết quả gồm: thắng, thua hay hòa; mỗi bên còn đứng mấy em và trận kéo dài bao lâu; em nổi bật nhất (MVP) cùng ba thành tích Sát thương, Đỡ đòn, Hồi HP; Credit nhận được theo từng khoản; AP, cấp, hạng và chuỗi thắng thua; hộp quà nhặt được; quà từ Trường - Khoa; ai vừa bị loại; và nhiệm vụ kế tiếp gặp ai.

Bảng tự đóng sau 10 giây, có quà thì 13 giây. Đang rê chuột vào bảng thì ngừng đếm.

## Chọn quà

| | Khu vực 2 | Khu vực 3 | Khu vực 4 |
|---|---|---|---|
| **Rút thẻ**: chọn 1 trong 3 | 9–10 Credit, 10 EXP, 5 vé tuyển lại hoặc học sinh giá 3 | 17–18 Credit, 18 EXP, 9 vé hoặc học sinh giá 4 | 27–30 Credit, 28 EXP, 15 vé hoặc học sinh giá 5 |
| **Điểm thưởng**: chọn 1 trong 5 | 5–6 Credit, 6 EXP, 3 vé, 6 AP, thêm một bản của em đang có | 9–10 Credit, 10 EXP, 5 vé, 8 AP, thêm một bản | 15–16 Credit, 15 EXP, 8 vé, 10 AP, thêm một bản |
| **Chiêu mộ**: chọn 1 trong 5 học sinh | Giá 1, 2, 2, 3, 3 | Giá 3, 3, 3, 4, 4 | Giá 4, 4, 4, 5, 5 |

Năm em ở Chiêu mộ đều cùng Trường hoặc Khoa với đội đang ra sân; giá nào hết em phù hợp thì mới lấy em ngoài.

**Tạm thời**: Rút thẻ và Điểm thưởng đang phát Credit, EXP, vé và học sinh. Khi làm thẻ hiệu ứng thì thay `CARDS`, khi làm trang bị thì thay `BONUS`, cả hai trong `campaign.ts`.

## Quà rơi

Mỗi con quái ghi trong đội hình giữ một hộp quà, hạ được con nào thì rơi hộp của con đó. Boss giữ ba hộp và nhả dần theo HP, nên chưa hạ được vẫn có quà.

| Nhiệm vụ | Hộp 1 | Hộp 2 | Hộp 3 |
|---|---|---|---|
| 1-1 | Học sinh giá 1, hoặc 2 Credit | | |
| 1-2 | 2–3 Credit hoặc 1 vé | Học sinh giá 1–2 | |
| 1-3 | Học sinh giá 2–3 | 2–4 Credit, 2 vé hoặc 4 EXP | |
| 2-9 | Học sinh giá 3 hoặc một bản của em đang có | 5–7 Credit, 3 vé hoặc 6 EXP | 2–3 Credit |
| 2-10 | 5–7 Credit hoặc 6 EXP | Học sinh giá 3–4 | Một bản của em đang có |
| 3-9 | Học sinh giá 4 hoặc một bản của em đang có | 7–10 Credit, 5 vé hoặc 8 EXP | 3–4 Credit |
| 3-10 | 8–10 Credit hoặc 10 EXP | Học sinh giá 4–5 | Một bản của em đang có |
| 4-9 | Học sinh giá 5 hoặc một bản của em đang có | 12–15 Credit hoặc 8 vé | 5–6 Credit |

Nhiệm vụ 4-10 là trận cuối nên không rơi quà. Phòng trực hết chỗ thì học sinh rơi ra được đổi thành Credit.

## Rút quái và boss cho mỗi ván

Quyết định của chủ dự án ngày 30/12/2026: **mỗi ván gặp quái khác nhau, không có bộ nào trùng cả**, giống cách rút học sinh.

1. Sáu nhiệm vụ đánh quái gặp **sáu phe khác nhau** trong 15 phe. Ba khu vực gặp **ba boss khác nhau** trong 12 boss.
2. **Phe và boss của ván liền trước chắc chắn không trở lại ở ván sau.** Còn lại thì càng vắng mặt lâu càng dễ được gọi; trang nhớ 20 ván gần nhất.
3. Trong một phe, loại quân, số quân và chỗ đứng cũng rút ngẫu nhiên: con áp sát đứng trước, con bắn xa đứng sau, và chọn cách dàn quân thoáng nhất.
4. Boss nào cũng có thể gặp ở bất kỳ khu vực nào. HP và sức tấn công tính theo khu vực.
5. **Rút trúng con nào thì nhiệm vụ vẫn khó như nhau.** Mỗi nhiệm vụ có tổng sức chịu đòn và tổng sức bắn cố định, chia cho những con được rút. Hai con thì mỗi con khỏe, năm con thì mỗi con yếu hơn.

Đã thử rút 2.000 ván liên tiếp: không bộ nào trùng, không có hai ván liền nhau nào chung một phe hay một boss.

| Nhiệm vụ | Đội quái |
|---|---|
| 1-1, 1-2, 1-3 | 2, 3 và 3–4 quái nhỏ |
| 2-9 | 1 quái trung và 3–4 quái nhỏ |
| 3-9 | 1–2 quái trung và 4 quái nhỏ |
| 4-9 | 1 quái lớn, có khi kèm 1 quái trung, và 4–5 quái nhỏ |

## Các phe quái

81 loại quái, đều dùng mô hình, động tác và tên gốc của Blue Archive.

| Phe | Quái nhỏ | Quái trung | Quái lớn |
|---|---|---|---|
| Bầy Sweeper | Sweeper, Sweeper cải tiến, Neon Xanh, Neon Đỏ, Neon Vàng | Cá sấu máy | |
| PMC Kaiser | Automata AR, khiên, RL; drone Vulcan, tên lửa | Xe tăng quân dụng, Power Loader | Crusader |
| Robot Decagrammaton | Automata AR, khiên, RL; drone Vulcan, tên lửa | Goliath, xe tăng railgun | Kether Type.C, Kether Type.V |
| Hội Mũ Bảo Hiểm | Thành viên AR, SG, SR; Automata | Đội trưởng xung kích, xe tăng nhẹ | Xe tăng hạng nặng |
| Chợ Đen | Automata AR, khiên, RL; drone Vulcan, tên lửa | Xe tăng railgun | Trực thăng Apache |
| Sukeban và băng mô tô | Sukeban SMG, SR, MG; băng mô tô SG | Trùm băng mô tô | |
| AMAS mất kiểm soát | AMAS AR, SMG, Vulcan | Avant-Garde-kun | Track Crusher |
| Đội tuần tra Valkyrie | Học sinh AR, SG cầm khiên, SR | Xe bọc thép | |
| Hội Thánh Justina | Tín đồ AR, SMG, SR | Barbara | Ambrosius |
| Công viên Slumpia | Robot thỏ, Nero, Nero ban ngày | Robot gấu | |
| Yêu quái Hyakkiyako | Daruma, đèn lồng, ô giấy | | Katashiro Vô Diện |
| Chimi Ichiza | SG, MG, RL | Mặt nạ Hannya | |
| Đội cận vệ Red Winter | AR, GL, SMG | Tiểu đội trưởng | |
| Kaitenger | Đỏ, Hồng, Vàng, Xanh Lá, Đen, mỗi người chỉ có một | | KAITEN FX Mk.1 |
| Kẻ bảo vệ vô danh | Type.F, Type.M | Type.B | |

Mỗi phe có dấu ấn riêng khi bắn trúng, ví dụ cận vệ Red Winter văng bông tuyết, Valkyrie văng ngôi sao. Học sinh thua thì rút lui, chỉ robot và yêu quái mới nổ tung.

## Boss

Mười hai con đều có mô hình 3D và động tác gốc của game.

| Boss | Làm nó choáng bằng cách |
|---|---|
| Perorodzilla | Hạ Peroro Minion nó gọi ra |
| KAITEN FX Mk.0 | Phá Khiên đĩa ULTRA trong 8 giây |
| Goz | Dồn sát thương EX; khi nó tung chiêu cuối thì chỉ vòng xanh là an toàn |
| Chesed | Hạ hết lính Automata để vỏ mở ra |
| Hod | Khống chế; Tháp Xâm Nhập còn đứng thì nó đỡ bớt sát thương |
| Hieronymus | Hồi máu cho đội |
| Binah | Dồn sát thương EX; đừng xếp nhiều em nối đuôi nhau |
| Gregorius | Hạ ca đoàn |
| Geburah | Khống chế và EX |
| Shiro | Để học sinh Phòng thủ đỡ quả bom lăn, bom dội ngược lại |
| Kuro | Khống chế và EX; nó nhắm em mạnh nhất để làm rã rời |
| Kurokage | Hạ các hóa thân nó gọi ra; đừng dồn cả đội một chỗ |

Luật chung:

- Trận boss dài tối đa **50 giây**. Hết giờ mà boss còn đứng là thua.
- Sàn đỏ lên là chỗ sắp trúng đòn, đầy màu thì nổ. Tên tuyệt kỹ hiện dưới thanh boss.
- **Thanh Choáng** đầy thì boss gục 5,5 giây và nhận thêm sát thương. Mỗi lần choáng xong, lần sau khó hơn.
- **Thanh ATG** đầy thì boss tung chiêu cuối. Trung bình mỗi trận có một lần. Làm nó choáng thì thanh này tụt mất hơn một nửa.
- Còn dưới nửa HP thì boss **nổi giận**: đánh mạnh thêm 15%, ra đòn dày hơn.

## AP mất khi thua

| Khu vực | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Thua đối thủ | – | 3 | 7 | 12 |
| Thua quái | 0 | 2 | 4 | 6 |
| Boss còn nguyên HP | – | 14 | 28 | 50 |

Thua đối thủ hoặc quái thì cộng thêm 1 cho mỗi địch còn đứng. Với boss thì nhân với phần HP nó còn lại, ví dụ Chesed còn 25% HP thì mất 7 AP.

## Độ khó đo được

Cho máy tự chơi ngày 30/12/2026, sau khi học sinh được chia tuyến: 48 ván, mỗi đội đánh thử một phe quái ở từng nhiệm vụ và đủ 12 boss, tổng cộng hơn 13.000 trận:

| Nhiệm vụ | Tỉ lệ thắng | Từ con khó nhất tới con dễ nhất | Trận dài |
|---|---|---|---|
| Quái nhỏ 1-1 tới 1-3 | 99–100% | Như nhau | 10–18 giây |
| Quái trung 2-9 | 93% | 81–100% | 27–31 giây |
| Boss khu vực 2 | 69% | 64–73% | 30–36 giây |
| Quái trung 3-9 | 93% | 84–100% | 28–32 giây |
| Boss khu vực 3 | 68% | 63–73% | 29–35 giây |
| Quái lớn 4-9 | 89% | 77–96% | 29–32 giây |
| Boss khu vực 4 | 68% | 63–75% | 32–37 giây |

Kết quả boss khu vực 4 còn tùy đội máy rút được: lần đo trước, khi HP và sức tấn công của boss cao hơn 2%, chỉ thắng 56%.

Máy xếp đội khá đơn giản, không đọc trước tuyệt kỹ của boss, nên người chơi có thể thắng nhiều hơn mức này.
