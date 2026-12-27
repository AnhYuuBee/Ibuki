# Chiêu EX: đúng Cost, đúng hiệu quả của từng em

Trạng thái: **đang chơi thử**, làm ngày 27/12/2026 cho đủ 191 Striker. 93 Special sẽ dùng chung cách này khi có khu Special.

**Đọc chiêu của một em ngay trong ván:** bấm nút "i" trên thẻ ở cửa hàng, hoặc bấm vào quân trên bàn. Số liệu gốc ở `src/lib/core/chess/ex.json`, lấy theo EX cấp 5 của trò chơi.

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

Tám em có nhiều động tác EX thì diễn đúng động tác của từng bước, ví dụ Hina (Váy dạ hội) vào thế ngắm rồi mới bắn từng phát. Các em còn lại dùng một động tác EX có sẵn trong mô hình, kèm đạo cụ.

## Cân bằng

Nếu để nguyên số thật thì nhiều em rẻ mạnh hơn em đắt, vì trò chơi gốc không có giá vàng. Vì vậy mỗi em có thêm hệ số riêng, ghi trong `ex.json`:

- `tune` nhân vào sức của chiêu, từ 0,75 tới 1,5. Có 57 em giữ nguyên, không chỉnh.
- `body` nhân vào HP và sức bắn, từ 0,65 tới 1,7.

Bốn em có chiêu chỉ tăng chỉ số thì sát thương không giúp chỉnh được, nên chỉnh bằng thời gian kéo dài (`last`): Suzumi (Phép thuật) và Ibuki ngắn lại, Niko và Seia (Đồ bơi) dài thêm.

Cách đo: hai đội giống hệt nhau, chỉ khác một em cùng giá, đánh 150 trận mỗi em.

Kết quả đo ngày 27/12/2026, tỉ lệ thắng của mỗi em so với em cùng giá:

| Nhìn theo | Tỉ lệ thắng |
|---|---|
| Từng em, thấp nhất tới cao nhất | 42% (Rio (Lâm chiến), Hikari, Kokona) tới 60% (Kei, Hare (Cắm trại)) |
| Trung bình mỗi khoa chiến đấu | 49–51% |
| Trung bình mỗi mức Cost | 49–53% |

EX chiếm khoảng 42% tổng sát thương, phần còn lại là bắn thường.
