# Sổ thiết kế Cờ Kivotos

Nơi ghi lại những gì đã thống nhất cho trò chơi, để không phải lục lại cuộc trò chuyện.

## Các phần

| Phần | Trạng thái | Tài liệu |
|---|---|---|
| Hiệu quả của 27 Trường - Khoa | Đang chơi thử, đủ 27 nhóm | Trang [/co/truong-khoa](http://localhost:5173/co/truong-khoa), nguyên tắc ở [truong-khoa.md](truong-khoa.md) |
| Xếp 286 học sinh: trường, khoa, giá | **Đã chốt** (đổi thêm khi cần) | Tab Giá tuyển của [trang trên](http://localhost:5173/co/truong-khoa?gia), danh sách kèm lý do ở [hoc-sinh.md](hoc-sinh.md) |
| Chiêu EX của từng học sinh | Đang chơi thử | Đủ 191 Striker và 93 Special dùng **Cost thật và hiệu quả EX thật** của chính mình. Cách quy đổi ở [chieu-ex.md](chieu-ex.md), số liệu ở `src/lib/core/chess/ex.json` |
| Khu Special | Đang chơi thử | Luật ở [chieu-ex.md](chieu-ex.md#khu-special) |
| Cấp Sensei, Credit, AP, nhiệm vụ | Đang chơi thử | Luật chép theo TFT mùa 19, tên gọi theo Blue Archive. Bảng tên và số liệu ở [loi-choi.md](loi-choi.md) |
| Sân đấu | Đang chơi thử | Ba sân chọn được: lớp học ngập nước trong Hộp Shittim, Cafe của Schale tông hồng và bãi biển của Ibuki (Đồ bơi), dựng bằng Blender. Ý nghĩa từng chỗ và cách dựng lại ở [san-dau.md](san-dau.md) |
| Hiệu ứng trận đấu | Đang chơi thử | Đạn theo loại súng thật của từng em, nổ, hồi máu, khiên, sóng biển, dựng bằng Blender. Bảng tra và cách dựng lại ở [hieu-ung.md](hieu-ung.md) |
| Âm thanh, trang bị, chơi online | Để sau | – |

Trạng thái đi theo thứ tự: chưa làm → đang chơi thử → **đã chốt**. Chỉ ghi "đã chốt" khi chủ dự án đồng ý.

## Đã chốt

| Ngày | Quyết định |
|---|---|
| 26/12/2026 | Gọi là **Trường - Khoa**, không gọi Tộc - Hệ. |
| 26/12/2026 | Chia hai phần **Striker** (trên bàn) và **Special** (ngoài bàn) như game gốc. |
| 26/12/2026 | Mỗi học sinh có hiệu quả kỹ năng **khác nhau**, dựa theo EX thật. |
| 26/12/2026 | Làm Trường - Khoa trước tiên. |
| 26/12/2026 | Học sinh Anniversary mặc định giá **5 vàng**. |
| 26/12/2026 | Có thêm Khoa theo trang phục (đồ bơi, lâm chiến, dạ hội…). |
| 27/12/2026 | Đổi giá 20 em để trường nào cũng có em 4–5 vàng và em rẻ mở đầu. Ngoài Anniversary, có thêm 5 em giá 5 vàng: Cherino, Shunling (Đồ bơi), Niko, Kanoe, Misaka Mikoto. Kanoe thay Saori; Saori về 4 vàng. |
| 27/12/2026 | Mốc của Abydos, Xung kích là 2 / 3 / 4; Valkyrie là 2 / 3. Shiroko*Terror tính là người khác với Shiroko; Shunling là dạng nhỏ của Shun nên tính chung một người. |
| 27/12/2026 | Gộp hai thẻ đồ bơi của Shun thành **một quân 5 vàng biến hình**: Shunling (dạng nhỏ) và Shun (dạng lớn). |
| 27/12/2026 | Gộp hai thẻ Hoshino (Lâm chiến) thành **một quân 5 vàng biến hình**: dạng đỡ đòn và dạng tấn công. Tính vào khoa Lâm chiến · Phòng thủ. |
| 27/12/2026 | Mỗi em có **1 trường và 1 khoa**: bản thường vào khoa chiến đấu, bản trang phục vào khoa trang phục (Seia là Trinity · Hậu cần, Seia (Đồ bơi) là Trinity · Đồ bơi). **50 em** có thêm khoa thứ hai, danh sách ở tab [Hai khoa](http://localhost:5173/co/truong-khoa?hai-khoa). |
| 27/12/2026 | Gộp Y tế vào Hậu cần, còn 7 khoa chiến đấu. Chuyển Marina, Reisa, Haruka, Kurumi, Ikumi, Manami sang Xung kích; Cherino, Hinata sang Hỏa lực; Reijo, Chihiro sang Tình báo. |
| 27/12/2026 | **Mỗi ván rút ngẫu nhiên** học sinh và nhóm: khoảng 58 Striker, 8 trong 12 trường, đủ 7 khoa chiến đấu, tối đa 4 trong 8 khoa trang phục. Khoa trang phục chỉ mở khi các trường đã mở có đủ người. |
| 27/12/2026 | Thiết kế lại hiệu quả của **12 trường** theo mẫu của chủ dự án. Bốn trường đông (Gehenna, Millennium, Trinity, Hyakkiyako) có mốc **2 / 4 / 6 / 8 / 10**. Nhóm Giao lưu đổi thành **Liên Tuyến**, mốc 3 / 5 / 7 / 9. |
| 27/12/2026 | Giữ **15 khoa** (7 chiến đấu, 8 trang phục) và làm lại toàn bộ hiệu quả: **hiệu quả phải gắn liền với tên khoa**, ví dụ Đồ bơi là sóng biển. |
| 27/12/2026 | Tung EX dùng **hoạt ảnh EX có sẵn trong mô hình của Nexon**, kèm đạo cụ. |
| 27/12/2026 | Khi tung chiêu, mỗi em dùng **đúng số Cost và đúng hiệu quả EX của em đó**. Thứ gì EX gọi ra mà trang wiki có mô hình 3D thì cũng đưa lên bàn cờ. |
| 29/12/2026 | **Khu Special**: hai chỗ ngoài bàn, mở ở cấp 4 và cấp 7, tuyển ở ô thứ sáu của khu tuyển sinh. Special **tính đủ cho Trường và Khoa**, không chiếm chỗ của Striker, không trúng đòn và chỉ tung EX. |
| 29/12/2026 | **Cấp độ, EXP và lợi tức chép theo TFT**, cấp cao nhất là 10. |
| 29/12/2026 | Giữ luật TFT nhưng **cách gọi và mô tả phải đậm chất Blue Archive**, như Tộc - Hệ đã thành Trường - Khoa. Bộ tên cụ thể đang dùng thử, xem [loi-choi.md](loi-choi.md#tên-gọi). |
| 29/12/2026 | Sân đấu phải **đẹp như sân của TFT**, không còn là các hình khối vẽ bằng code. |
| 29/12/2026 | Thêm sân thứ hai kiểu **quán cà phê tông hồng**, cũng có tương tác quanh sân. |
| 29/12/2026 | Thêm sân thứ ba **mang phong cách của Ibuki (Đồ bơi)** trên bãi biển; Ibuki chạy nhặt vỏ sò quanh sân. |
| 30/12/2026 | Hiệu ứng trận đấu làm lại bằng Blender cho chân thật: **mỗi học sinh có hiệu ứng đạn riêng theo khẩu súng của mình**; cháy nổ, hồi máu và các hiệu ứng khác cũng làm lại theo. |

## Đề xuất, chờ quyết

- **Thêm sân đấu** nữa theo từng trường, ví dụ sa mạc Abydos, lễ hội đèn lồng Hyakkiyako, tháp Millennium.
- **Thời khóa biểu**, **Tổng lực chiến** và **chế độ nhanh**: xem cuối [loi-choi.md](loi-choi.md).
- **Câu lạc bộ** làm lớp riêng: tạm gác, vì 27 nhóm đã nhiều.
- Trang bị, huy hiệu, Pyroxene trong mẫu của chủ dự án: để tới khi làm hệ thống trang bị.
- **Database**: chưa cần khi ván cờ còn lưu trong trình duyệt. Khi có tài khoản, xếp hạng hoặc chơi online thì dùng Cloudflare D1.
