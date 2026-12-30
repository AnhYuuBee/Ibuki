# Chiêu EX: đúng Cost, đúng hiệu quả của từng em

Trạng thái: **đang chơi thử**. 191 Striker làm ngày 27/12/2026, 93 Special làm ngày 29/12/2026.

**Đọc chiêu của một em ngay trong ván:** bấm nút "i" trên thẻ ở khu tuyển sinh, hoặc bấm vào em đó trên bàn. Số liệu gốc ở `src/lib/core/chess/ex.json`, lấy theo EX cấp 5 của trò chơi.

## Nguyên tắc

1. **Cost thật quyết định nhịp tung chiêu.** Em 2 Cost tung liên tục, em 7 Cost lâu mới tung nhưng rất đau. Thanh xanh dưới thanh máu chia vạch theo đúng số Cost.
2. **Hiệu quả thật quyết định chiêu làm gì.** Vùng trúng, số phát, khống chế, tăng giảm chỉ số, điều kiện riêng đều theo mô tả của chính em đó, không dùng mẫu chung.
3. **Phần trăm tăng giảm giữ nguyên số thật** ở 1 sao, lên 2 sao mạnh gấp 1,2 lần, 3 sao gấp 1,5 lần.
4. **Giá tiền vẫn phải đúng.** Em cùng giá thì mạnh ngang nhau, nên sát thương được chỉnh thêm từng em (xem phần Cân bằng).

## Đổi số thật sang bàn cờ

Một trận cờ dài chừng 20 giây, trận thật dài gấp nhiều lần, nên thời gian phải ngắn lại.

| Trong trò chơi | Trên bàn cờ |
|---|---|
| 1 Cost | 14 năng lượng. Mỗi phát bắn nạp 10, bị bắn trúng cũng nạp một ít |
| Cost lúc vào trận | Phòng thủ có sẵn 40%, Hậu cần 50%, các khoa khác 15%. Em từ 7 Cost có sẵn nhiều hơn, để kịp tung lần đầu trước khi trận kết thúc |
| Hiệu ứng kéo dài | Còn 1/4, ít nhất 3 giây, nhiều nhất 12 giây |
| Choáng, hoảng sợ, khiêu khích | Còn 1/3, từ 0,7 tới 2,4 giây |
| Bom và dấu ấn gom sát thương | Còn 1/4, từ 4 tới 7 giây |
| Tầm và bán kính | Đổi ra số ô, giữ đúng hình: tròn, quạt, đường thẳng, dải ngang, chữ thập |
| Tăng sát thương một loại đạn | Được một nửa, vì khắc hệ trên bàn đã có hệ số riêng; đạn khác loại hưởng một phần |
| Thời gian ra chiêu | Theo độ dài động tác thật, từ 1,1 tới 2,4 giây |

## Khu Special

- Hai chỗ ngoài bàn, mở ở **cấp 4** và **cấp 7**. Không tính vào số Striker được xếp.
- Tuyển ở **ô thứ sáu** của khu tuyển sinh, ô này chỉ có Special và mở cùng lúc với chỗ đầu tiên. Ba em giống nhau cũng được khai mở thần bí để lên sao.
- Mỗi ván có nhiều nhất 17 Special, rút theo các Trường - Khoa đang mở.
- **Không trúng đòn, không bắn thường**, chỉ tung EX. Năng lượng tự nạp đều theo thời gian, em ít Cost tung dày hơn. Thẻ của mỗi em ghi rõ bao lâu thì tung EX lần đầu và các lần sau.
- Striker của một bên gục hết thì bên đó thua, dù Special còn đứng.
- Một Special mạnh bằng khoảng **một nửa** Striker cùng giá, nên đủ hai Special thì bằng thêm một Striker.
- Xe và vật do Special gọi ra đứng trên bàn, có HP riêng và bị bắn hạ được.

## Những chiêu có luật riêng

| Học sinh | Trên bàn cờ |
|---|---|
| Iroha (Đồ bơi) | Gắn Vali lên địch. Sát thương của Iroha và một bạn đồng hành được cất vào Vali, hết giờ thì nổ. Địch gục sớm thì Vali lăn sang địch gần nhất. |
| Neru (Đồng phục) | Lần đầu 1 Cost để thách đấu, sau đó 4 Cost. Càng đấu lâu càng mạnh. |
| Toki | 2 Cost để mặc Abi-Eshuh, sau đó mỗi EX 5 Cost. Bắn 3 lần thì cởi giáp. |
| Aris (Lâm chiến) | Xen kẽ nạp pin và bắn Siêu tân tinh. Càng nhiều pin càng mạnh. |
| Mika (Đồ bơi) | Vào thế bắn, rồi tốn lần lượt 4, 4, 6, 6 Cost. |
| Kei | Đặt máy khuếch đại, hết giờ thì máy nã một phát theo tổng sát thương cả đội vừa gây. |
| Shunling (Đồ bơi), Hoshino (Lâm chiến) | Mỗi dạng một chiêu, một mức Cost. |

Special có luật riêng:

| Học sinh | Trên bàn cờ |
|---|---|
| Hatsune Miku, Izumi (Năm mới), Azusa (Đua xe) | Bước vào sân, đứng giữa đồng đội một lúc rồi quay ra. |
| Rana | Xe Koinu có mặt từ đầu trận. |
| Rio | Đồng đội được chọn tung EX hai lần. |
| Nagisa (Đồ bơi), Urara | Cho một đồng đội vay trước Cost để tung EX sớm, trả lại sau. |
| Ibuki (Đồ bơi) | Kết bạn với hai em bắn mạnh nhất, gom đủ 12 điểm thì mạnh lên. |
| Fuuka (Năm mới) | Giảm nửa Cost cho EX kế tiếp của em có EX mạnh nhất. |
| Kanna | Cất 50% sát thương cả đội gây lên một địch, hết giờ thì nổ. |

Chỗ khác với trò chơi gốc:

- Bốn em có EX chỉ tăng sát thương chí mạng (Fuuka (Năm mới), Nagisa (Đồ bơi), Koyuki (Đồ ngủ), Ibuki (Đồ bơi)) được cho **kèm tỉ lệ chí mạng**, từ 12% tới 30%. Trên bàn chưa có trang bị nên học sinh ít chí mạng, để nguyên thì chiêu gần như không có tác dụng.
- Hiệu ứng làm chậm bước chạy không có tác dụng, vì trên bàn học sinh ít di chuyển.
- Reisa (Phép thuật) chưa có phần giảm Cost cộng dồn.
- Niya và Makoto mạnh lên theo số địch trúng đòn. Trò chơi gốc cần 4 rồi 7 địch (Niya), 5 rồi 10 địch (Makoto); bàn cờ ít địch hơn nên hạ xuống 2 rồi 4, và 3 rồi 5.

## Mô hình 3D kèm chiêu

Lấy từ trang [Models](https://bluearchive.wiki/wiki/Models) của wiki.

| Học sinh | Thứ xuất hiện trên bàn |
|---|---|
| Hifumi | Búp bê Peroro, khiêu khích địch xung quanh |
| Umika | Bệ phóng pháo hoa |
| Rabu | Ba thành viên băng Helmet: súng săn, súng trường, súng ngắm |
| Toki | Bộ giáp Abi-Eshuh |
| Shiroko*Terror | Drone bay theo |
| Juri (Làm thêm) | Panchan chạy quanh địch |
| Kei | Máy khuếch đại |
| Iroha (Đồ bơi) | Chiếc Vali |
| Hifumi (Đồ bơi) | Xe tăng Crusader |
| Iroha | Xe tăng Toramaru |
| Cherino (Suối nước nóng) | Xe tăng Thanh Trừng số 1 |
| Sena | Xe cấp cứu số 11 |
| Akari (Năm mới) | Xe đẩy cơm trường |
| Himari (Lâm chiến) | Xe lăn dã ngoại |
| Ayane (Đồ bơi) | Trực thăng Amagumo |
| Utaha | Tháp pháo Rai-chan |
| Reisa (Phép thuật) | Thermite Pink |
| Rana | Xe Koinu |
| Nodoka (Suối nước nóng), Kikyou (Đồ bơi) | Chính em đó vào sân; Kikyou nằm võng |
| Mimori (Đồ bơi), Kirino (Đồ bơi) | Vật che chắn riêng của từng em |

Vật che chắn của Shizuko và Shimiko không có mô hình riêng trên wiki nên dùng bao cát chung.

Tám em có nhiều động tác EX thì diễn đúng động tác của từng bước, ví dụ Hina (Váy dạ hội) vào thế ngắm rồi mới bắn từng phát. Các em còn lại dùng một động tác EX có sẵn trong mô hình, kèm đạo cụ.

## Cân bằng

Nếu để nguyên số thật thì nhiều em rẻ mạnh hơn em đắt, vì trò chơi gốc không có giá tuyển. Vì vậy mỗi em có thêm hệ số riêng, ghi trong `ex.json`:

- `tune` nhân vào sức của chiêu, từ 0,75 tới 1,5. Có 57 em giữ nguyên, không chỉnh.
- `body` nhân vào HP và sức bắn, từ 0,65 tới 1,7.

Special cũng có hai số này nhưng khoảng rộng hơn, `tune` từ 0,48 tới 2,6 và `body` từ 0,48 tới 2,1. Vì Special không bắn nên `body` nhân vào tốc độ nạp năng lượng. Em nào chuyên tăng chỉ số thì chỉnh thêm thời gian kéo dài (`last`).

Bốn em có chiêu chỉ tăng chỉ số thì sát thương không giúp chỉnh được, nên chỉnh bằng thời gian kéo dài (`last`): Suzumi (Phép thuật) và Ibuki ngắn lại, Niko và Seia (Đồ bơi) dài thêm.

Cách đo: hai đội giống hệt nhau, chỉ khác một em cùng giá, đánh 150 trận mỗi em.

Ngày 30/12/2026, 28 em chuyển lên tuyến trên (xem [hoc-sinh.md](hoc-sinh.md#tuyến)) nên được đo lại, 240 trận mỗi em. 19 em phải đổi `body`; sau đó em nào cũng thắng 48–56% so với các em cùng giá.

Kết quả đo ngày 27/12/2026, tỉ lệ thắng của mỗi em so với em cùng giá:

| Nhìn theo | Tỉ lệ thắng |
|---|---|
| Từng em, thấp nhất tới cao nhất | 42% (Rio (Lâm chiến), Hikari, Kokona) tới 60% (Kei, Hare (Cắm trại)) |
| Trung bình mỗi khoa chiến đấu | 49–51% |
| Trung bình mỗi mức Cost | 49–53% |

Ngày 30/12/2026 đo và chỉnh lại 7 em vừa đổi giá (xem [truong-khoa.md](truong-khoa.md#em-nào-cũng-có-thể-được-rút)): cả bảy thắng 48–53% khi so với các em cùng giá mới.

EX chiếm khoảng 42% tổng sát thương, phần còn lại là bắn thường.

Special đo ngày 29/12/2026: 5 Striker kèm em đó và một Special cùng giá, gặp 6 Striker cùng giá, 300 trận mỗi em.

| Nhìn theo | Tỉ lệ thắng |
|---|---|
| Từng em, thấp nhất tới cao nhất | 40% (Kanna) tới 59% (Erina) |
| Trung bình mỗi mức giá | 49–51% |

Các em tiếp sức cho cả đội càng mạnh khi lên sao và khi đội đông, rõ nhất là Rio. Đây là chỗ cần để ý khi chơi thử.
