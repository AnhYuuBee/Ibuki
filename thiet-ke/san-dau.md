# Sân đấu

Có hai sân, đổi bằng nút bảng màu trên thanh nhiệm vụ hoặc trong bảng Cách chơi. Máy nhớ sân đã chọn.

| Sân | Cảnh | Nửa bàn Sensei / đối thủ |
|---|---|---|
| **Lớp học Hộp Shittim** | Lớp học ngập nước nơi Arona ở, trời chạng vạng | Xanh / hồng, đúng màu phe ta và phe địch trong Blue Archive |
| **Cafe của Schale** | Quán cà phê hồng, nắng chiều qua cửa sổ | Bàn cờ là chiếc bánh kem: vị dâu / vị sô-cô-la |

Cả hai sân dùng chung chỗ đứng: phù hiệu giữa bàn, chín chỗ phòng trực, bốn bục Special (chưa mở thì tối lại).

## Sân phản ứng với trận đấu

| Lúc | Hộp Shittim | Cafe |
|---|---|---|
| Xuất kích | Sóng hồng lan từ bàn ra, xung quanh tối bớt để mắt dồn vào trận | như bên |
| Thắng | Sóng vàng, đèn rực lên, cánh anh đào bung hai bên | thêm trái tim |
| Thua | Sóng xanh lạnh, đèn lần lượt tắt rồi sáng lại | như bên |
| Chuỗi thắng / chuỗi thua | Halo quanh bàn ngả vàng / xanh lạnh, đậm nhất ở chuỗi 5 | Vòng tim quanh thảm ngả màu tương tự |
| Lãi Credit | | Số tách bốc khói trên bàn trà bên phải là số Credit Cafe sẽ sinh ra |

## Chạm vào sân

| Chỗ chạm | Hộp Shittim | Cafe |
|---|---|---|
| Đèn | Bật, tắt | Bật, tắt |
| Đồ vật | Rung nhẹ | Rung như thạch, tim bay lên |
| Mặt nước / mặt sàn | Gợn vòng | Trái tim loang ra, tim bay lên |

Ai tắt chuyển động trong máy thì thấy ảnh tĩnh.

## Cách làm

Máy quay của bàn cờ đứng yên, nên cảnh được Blender tính sáng sẵn thành ảnh, có bóng đổ và phản chiếu thật. Trình duyệt chỉ hiện ảnh rồi vẽ thêm hiệu ứng. Nhờ vậy máy dùng đồ họa tích hợp vẫn chạy mượt.

| Việc | Tệp |
|---|---|
| Danh sách sân, tên, màu; góc nhìn chung của ảnh và bàn cờ | `src/lib/client/arena.ts` |
| Hiệu ứng và chỗ chạm của từng sân | `src/lib/client/arena-gl.ts` |
| Đặt sân vào trang, bảng chọn sân | `src/lib/components/chess/Arena.svelte`, `ArenaPicker.svelte` |
| Thắp sáng các ô khi kéo quân, sân khấu, đèn lồng | `src/lib/client/chess-stage.ts` |
| Khung dựng chung: máy quay, vật liệu, lưới ô | `scripts/san-dau/dung.py` |
| Cảnh, cách bày đồ và tranh của từng sân | `scripts/san-dau/shittim/`, `scripts/san-dau/cafe/` |
| Chỉnh màu, xuất webp | `scripts/san-dau/hoan-thien.py` |
| Ảnh dùng trên trang | `static/san-dau/` |
| Vị trí đèn và tách nóng, do máy ghi ra | `src/lib/client/arena-spots.json` |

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
