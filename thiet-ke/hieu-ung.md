# Hiệu ứng trận đấu

Đạn, lửa, khói, nổ, hồi máu, khiên, sóng biển… đều dựng trong Blender rồi diễn lại trên bàn cờ. Nhìn đường đạn là đoán được em nào vừa bắn.

## Đạn của mỗi em khác nhau ở bốn chỗ

| Lớp | Lấy từ đâu |
|---|---|
| Kiểu bắn | Loại súng của em đó trong game, có 11 loại |
| Màu | Loại đạn: Nổ cam đỏ, Xuyên giáp vàng, Huyền bí xanh dương, Chấn động tím |
| Chỗ đạn bay ra và nhịp bắn | Đo trên chính mô hình 3D: đầu nòng ở đâu, súng giật lúc nào thì viên đạn bay ra lúc đó. Em cầm hai súng thì hai nòng thay nhau bắn |
| Dấu ấn riêng văng ra ở chỗ trúng đòn | Trang phục hoặc trường của em đó |

### 11 loại súng

| Súng | Trông thế nào |
|---|---|
| Súng ngắn (HG) | Chớp nhỏ, viên đạn mảnh |
| Tiểu liên (SMG) | Nhả liên tục, đạn ngắn và tản ra |
| Súng trường (AR) | Chớp hình sao, đạn dài và thẳng |
| Súng máy (MG) | Đạn to rực, vỏ đạn rơi như mưa, nòng bốc khói |
| Súng săn (SG) | Chớp xòe rộng, chùm đạn ghém tỏa hình quạt |
| Bắn tỉa (SR) | Lửa phụt hai bên nòng, vệt đạn dài còn lưu lại trên không |
| Phóng lựu (GL) | Quả lựu đạn bay vòng cầu, chạm đất thì nổ |
| Phóng tên lửa (RL) | Khói phụt cả phía sau, tên lửa kéo đuôi khói |
| Súng cối (MT) | Đạn vọt lên trời rồi rơi thẳng xuống |
| Pháo năng lượng (RG) | Tích điện rồi phóng một tia sáng |
| Phun lửa (FT) | Lưỡi lửa cuộn về phía trước |

Xe tăng có kiểu bắn riêng của pháo. Akane (súng gắn giảm thanh) gần như không thấy lửa. Vài em bắn tia sáng dù cầm loại súng khác, như Aris.

### Dấu ấn riêng

Xét theo thứ tự: nét riêng của em đó, rồi trang phục, rồi trường.

| Trang phục | Văng ra | | Trường | Văng ra |
|---|---|---|---|---|
| Đồ bơi | Giọt nước | | Gehenna | Tàn lửa |
| Dạ hội | Ánh lấp lánh | | Millennium | Ô lục giác sáng |
| Lễ hội | Pháo giấy | | Trinity | Lông vũ trắng |
| Sân khấu | Nốt nhạc | | Hyakkiyako | Cánh anh đào |
| Thể thao | Ngôi sao | | Red Winter | Bông tuyết |
| Phục vụ | Trái tim | | Abydos | Sỏi cát |
| | | | Shanhaijing | Lá trúc |
| | | | SRT | Ánh thép xanh |
| | | | Arius | Mảnh kính vỡ |
| | | | Wild Hunt | Vệt sơn nhiều màu |
| | | | Valkyrie | Sao xanh trắng |
| | | | Liên Tuyến | Vé tàu |

Nét riêng của từng em: đồ Giáng sinh ra tuyết, đồ Năm mới ra hoa, đồ phép thuật ra sao cầu vồng, Yuzu ra dấu chân mèo, Misaka Mikoto ra tia điện, hai bạn của tàu Odyssey ra bong bóng.

## Các hiệu ứng khác

| Nhóm | Hiệu ứng |
|---|---|
| Cháy nổ | Cầu lửa bung ra rồi nguội thành khói, vòng bụi lan sát đất, đá văng, vết cháy sém. Sáng rọi lên những em đứng gần |
| Hồi máu, cường hóa | Vòng phép dưới chân, dấu thập xanh bay lên; tăng sức thì mũi tên đi lên, giảm sức thì đi xuống |
| Khiên | Vòm kính lục giác bọc quanh người, vỡ thành mảnh |
| Trạng thái | Bốc cháy, trúng độc, đóng băng, lạnh, choáng, sợ, rối loạn, ướt… đều nhìn ra được mà không cần đọc biểu tượng |
| Chiêu EX | Mỗi hình dạng chiêu một kiểu: vùng tròn, đường thẳng, hình quạt, chữ thập, tia laser, đoàn tàu, thùng tiếp tế thả dù, đĩa bánh dâu của khoa Phục vụ, pháo hoa |
| Vùng để lại trên sân | Khói mù, biển lửa, khí độc, mặt băng, vùng hồi máu, mìn, bão |
| Khoa Đồ bơi | Con sóng cuộn có lòng sóng và bọt trắng, dâng lên ở mép sân đội mình rồi tràn qua cả bàn |
| Khoa Phòng thủ | Ụ bao cát, vỡ thì tung cát |

Ai tắt chuyển động trong máy thì các chớp sáng rọi cả bàn không còn nữa.

## Cách làm

Blender mô phỏng lửa và khói thật rồi chụp thành chuỗi ảnh. Trong ảnh không phải màu mà là số liệu: chỗ nào nóng, chỗ nào có nắng, chỗ nào đục. Lúc chơi mới pha màu, nên một vụ nổ dùng được cho cả bốn loại đạn. Tên lửa, lựu đạn, thùng hàng, con sóng… là vật thể 3D thật.

| Việc | Tệp |
|---|---|
| Bảng 11 loại súng, màu đạn, dấu ấn riêng: **muốn chỉnh thì sửa ở đây** | `src/lib/client/gun-fx.ts` |
| Diễn từng hiệu ứng | `src/lib/client/battle-fx.ts` |
| Vẽ hàng nghìn hạt trong một lượt | `src/lib/client/fx-sprites.ts` |
| Đầu nòng và nhịp giật của từng mô hình, do máy đo | `src/lib/client/muzzles.json`, đo bằng `scripts/do-nong-sung.mjs` |
| Mô phỏng lửa, khói, bụi | `scripts/hieu-ung/lua-khoi.py` |
| Món nhỏ: dấu thập, trái tim, lông vũ, vòm khiên, khối băng | `scripts/hieu-ung/mon.py` |
| Vệt sáng, vòng phép, vết cháy | `scripts/hieu-ung/sang.py` |
| Vật 3D: tên lửa, tàu, thùng, bao cát, con sóng | `scripts/hieu-ung/vat.py` |
| Ảnh và mô hình dùng trên trang, tổng 1,8 MB | `static/hieu-ung/` |

## Dựng lại

Lửa và khói cần **bản Blender 4.5 đầy đủ**; gói `bpy` cài bằng pip không có phần mô phỏng. Phần gộp ảnh cần Python với `opencv-python-headless`, `pillow`, `numpy`. `tam` là một thư mục tạm bất kỳ, ngoài kho mã.

```bash
blender -b --factory-startup -P scripts/hieu-ung/lua-khoi.py -- tam tat-ca    # lâu nhất; thay tat-ca bằng no-lon, no-nho, khoi, lua, bui để dựng một cảnh
blender -b --factory-startup -P scripts/hieu-ung/mon.py -- tam
python scripts/hieu-ung/dong-goi.py tam                                        # ra lua.webp, mon.webp và bảng kê vị trí

blender -b --factory-startup -P scripts/hieu-ung/vat.py -- tam/vat.glb tam/xem # vật 3D kèm ảnh xem thử
node scripts/hieu-ung/nen-vat.mjs tam/vat.glb                                  # ra vat.glb
```

Thêm học sinh mới thì chạy `node scripts/do-nong-sung.mjs` sau khi đóng gói mô hình, để đạn của em ấy bay ra đúng miệng súng.
