# Sân đấu

Có ba sân, đổi bằng nút bảng màu trên thanh nhiệm vụ hoặc trong bảng Cách chơi. Máy nhớ sân đã chọn.

| Sân | Cảnh | Nửa bàn Sensei / đối thủ |
|---|---|---|
| **Lớp học Hộp Shittim** | Lớp học ngập nước nơi Arona ở, trời chạng vạng | Xanh / hồng, đúng màu phe ta và phe địch trong Blue Archive |
| **Cafe của Schale** | Quán cà phê hồng, nắng chiều qua cửa sổ | Bàn cờ là chiếc bánh kem: vị dâu / vị sô-cô-la |
| **Bãi biển của Ibuki** | Bãi biển nắng trưa, Ibuki (Đồ bơi) chạy chơi quanh sân | Bàn cờ xây bằng cát: vị pudding của Sensei / vải chấm bi như chiếc nơ của Ibuki |

Cả ba sân dùng chung chỗ đứng: phù hiệu giữa bàn, chín chỗ phòng trực, bốn bục Special (chưa mở thì tối lại).

## Sân phản ứng với trận đấu

| Lúc | Hộp Shittim | Cafe | Bãi biển của Ibuki |
|---|---|---|---|
| Xuất kích | Sóng hồng lan từ bàn ra, xung quanh tối bớt để mắt dồn vào trận | như Shittim | như Shittim; Ibuki thỉnh thoảng dừng lại cổ vũ |
| Thắng | Sóng vàng, đèn rực lên, cánh anh đào bung hai bên | thêm trái tim | Pháo giấy, sao và tim; Ibuki nhảy mừng |
| Thua | Sóng xanh lạnh, đèn lần lượt tắt rồi sáng lại | như Shittim | Mây kéo qua che nắng một lúc, Ibuki an ủi Sensei |
| Chuỗi thắng / chuỗi thua | Halo quanh bàn ngả vàng / xanh lạnh, đậm nhất ở chuỗi 5 | Vòng tim quanh thảm ngả màu tương tự | Halo vương miện của Ibuki quanh bàn ngả màu tương tự |
| Lãi Credit | | Số tách bốc khói trên bàn trà bên phải là số Credit Cafe sẽ sinh ra | Số pudding trên khay bên phải |

## Chạm vào sân

| Chỗ chạm | Hộp Shittim | Cafe | Bãi biển của Ibuki |
|---|---|---|---|
| Đèn | Bật, tắt | Bật, tắt | |
| Đồ vật | Rung nhẹ | Rung như thạch, tim bay lên | Rung như thạch, sao bay lên |
| Mặt nước / mặt sàn | Gợn vòng | Trái tim loang ra, tim bay lên | Cát: lộ ra vỏ sò. Biển: sóng đánh một con vỏ sò vào bờ. Ibuki thấy là chạy tới nhặt |
| Quả bóng | | | Đá bóng bay đi |
| Ibuki | | | Em ấy cười, tim bay lên và nói chuyện với Sensei |

Ai tắt chuyển động trong máy thì thấy ảnh tĩnh; ở bãi biển Ibuki đứng yên giơ vỏ sò.

## Một ngày của Ibuki

Hoạt cảnh lấy từ mô hình Ibuki (Đồ bơi) trên wiki. Em ấy tự chọn việc để làm, không việc nào lặp hai lần liền:

| Việc | Diễn ra thế nào |
|---|---|
| Nhặt vỏ sò | Việc chính. Vỏ sò theo sóng trôi vào hoặc lộ ra trong cát, trên bãi luôn có vài con. Em ấy chạy tới, ngồi xuống nhặt, cất vào túi, đôi khi giơ lên khoe |
| Trang trí lâu đài cát | Nhặt được ba con thì đem về gắn quanh lâu đài. Đủ tám con thì nhảy mừng rồi lần sau bắt đầu bộ mới |
| Khoe bộ sưu tập | Trải khăn bày mấy con ốc đẹp nhất ra cho Sensei xem |
| Đá bóng, nghịch nước, ngắm cảnh | Chen vào giữa các lượt nhặt vỏ sò |

Em ấy để lại dấu chân trên cát, làm gợn nước khi lội xuống biển, và bị dù, lâu đài hay thành bàn che khuất đúng như thật. Các câu nói ở `LINES` trong `arena-ibuki.ts`, có tiếng Việt và tiếng Nhật.

## Cách làm

Máy quay của bàn cờ đứng yên, nên cảnh được Blender tính sáng sẵn thành ảnh, có bóng đổ và phản chiếu thật. Trình duyệt chỉ hiện ảnh rồi vẽ thêm hiệu ứng. Nhờ vậy máy dùng đồ họa tích hợp vẫn chạy mượt.

| Việc | Tệp |
|---|---|
| Danh sách sân, tên, màu; góc nhìn chung của ảnh và bàn cờ | `src/lib/client/arena.ts` |
| Hiệu ứng và chỗ chạm của từng sân | `src/lib/client/arena-gl.ts` |
| Bãi biển: sóng, vỏ sò, bóng, dấu chân, lối đi quanh bàn | `src/lib/client/arena-beach.ts` (số liệu), `arena-beach-gl.ts` (vẽ) |
| Ibuki: hoạt cảnh, câu nói, việc em ấy làm | `src/lib/client/arena-ibuki.ts`, mô hình `static/co/320060.glb` |
| Đặt sân vào trang, bảng chọn sân | `src/lib/components/chess/Arena.svelte`, `ArenaPicker.svelte` |
| Thắp sáng các ô khi kéo quân, sân khấu, đèn lồng | `src/lib/client/chess-stage.ts` |
| Khung dựng chung: máy quay, vật liệu, lưới ô | `scripts/san-dau/dung.py` |
| Cảnh, cách bày đồ và tranh của từng sân | `scripts/san-dau/shittim/`, `cafe/`, `ibuki/` |
| Chỉnh màu, xuất webp | `scripts/san-dau/hoan-thien.py` |
| Ảnh dùng trên trang | `static/san-dau/` |
| Vị trí đèn, tách nóng, khay pudding, đường bờ biển, do máy ghi ra | `src/lib/client/arena-spots.json` |

## Dựng lại ảnh

Cần Python 3.11 và các gói `bpy==4.5.18`, `opencv-python-headless`, `pillow`, `numpy`. Chạy trong `scripts/san-dau`:

```bash
python cafe/tranh.py                                    # vẽ phù hiệu, thực đơn, ô nắng
python dung.py cafe wide tam --scale 0.4 --samples 24   # xem thử một màn, một hai phút
python hoan-thien.py tam/cafe-wide.exr tam/cafe-wide.png
python tron-bo.py tam cafe                              # bản nét và mọi ảnh phụ, chừng một tiếng
python tron-bo.py tam cafe --phu                        # chỉ ảnh phụ
```

Đổi góc máy hoặc chỗ đứng trong `arena.ts` thì phải đổi `POSE` và `LAYOUT` trong `dung.py` theo rồi dựng lại, nếu không học sinh sẽ đứng lệch ô.

## Thêm một sân

1. Chép một thư mục cảnh có sẵn, sửa `canh.py`, `bay-wide.py`, `bay-tall.py` rồi dựng.
2. Khai báo sân trong `ARENAS` (`arena.ts`) và màu rìa trong `tron-bo.py`.
3. Viết phần `SCENE` và `RING` của sân trong `arena-gl.ts`.

Đổi cách bày biện của bãi biển thì sửa cả `GROUND` trong `arena-beach.ts`, kẻo Ibuki đi xuyên qua đồ vật. Đổi đường bờ thì hàm `sea` phải giống nhau ở ba nơi: `canh.py`, `arena-beach.ts` và `arena-beach-gl.ts`.

Ảnh nhỏ `ibuki.webp` trong bảng chọn sân chụp từ trang thật (có Ibuki đang đá bóng). `tron-bo.py` giữ nguyên ảnh này; muốn ảnh mới thì chụp lại rồi cắt về 640×343.
