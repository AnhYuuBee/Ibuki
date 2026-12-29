# Lối chơi: cấp Sensei, Credit, AP

Trạng thái: **đang chơi thử**, làm ngày 29/12/2026. Luật chép theo Đấu Trường Chân Lý (TFT) mùa 19, còn tên gọi lấy từ Blue Archive.

Xem ngay trong trò chơi: bấm vào ô "Sensei cấp" hoặc ô Credit, hoặc mục "Sổ chi tiêu của Yuuka" ở màn mở đầu. Muốn chỉnh số thì sửa một tệp duy nhất: `src/lib/core/chess/economy.ts`, bảng trong trò chơi tự đổi theo.

## Tên gọi

Tên mới chỉ thay cách gọi, không đổi luật. Câu mới viết thêm vào trò chơi thì dùng cột giữa.

| TFT | Cờ Kivotos | Tiếng Nhật | Vì sao hợp |
|---|---|---|---|
| Tộc - Hệ | Trường - Khoa | 学園と学科 | Đã chốt 26/12/2026 |
| Người chơi | Sensei | 先生 | Người chơi trong Blue Archive luôn là Sensei |
| Cấp độ | Cấp Sensei | 先生レベル | Tên thật trong game |
| Mua EXP | Viết báo cáo | レポート | Tập REPORT là vật phẩm cho EXP trong game |
| Vàng | Credit | クレジット | Tiền tệ thường ngày của game |
| Lợi tức | Doanh thu Cafe | カフェ収益 | Quán Cafe của Sensei cũng tự sinh Credit theo thời gian |
| Chuỗi thắng, chuỗi thua | Dấu của Arona | アロナのスタンプ | Vật phẩm có thật; Arona động viên cả lúc thắng lẫn lúc thua |
| Vàng cơ bản, vàng thắng trận | Kinh phí S.C.H.A.L.E, thù lao | 活動費、任務報酬 | |
| Máu người chơi | AP | AP | Game mô tả AP là trị số thể lực của Sensei |
| Vòng 3-2, chặng 3 | Nhiệm vụ 3-2, khu vực 3 | 任務3-2、エリア3 | Nhiệm vụ trong game cũng đánh số kiểu này |
| Chặng khởi động | Diễn tập | 演習 | |
| Cửa hàng, mua tướng | Tuyển sinh, tuyển học sinh | 生徒募集 | |
| Đổi tướng, lượt đổi miễn phí | Tuyển lại, vé tuyển lại | 再募集、再募集チケット | Vé tuyển sinh có thật |
| Bán tướng | Cho về trường | 学園に帰す | Học sinh thì không ai đem bán |
| Ghép ba lên sao | Khai mở thần bí | 神秘解放 | Tên thật của việc nâng sao |
| Hàng chờ | Phòng trực | 当番 | |
| Ra trận | Xuất kích | 出撃 | |

Hai em dẫn chuyện: **Arona** nói các câu nhắc hiện trên bàn, **Yuuka** giữ sổ chi tiêu và khuyên Sensei nên giữ hay tiêu Credit.

Giữ nguyên: Cờ Kivotos, ván, hạng, Striker, Special, EX, Cost. HP là của học sinh, AP là của Sensei. Giá của học sinh ghi bằng Credit để không lẫn với Cost của chiêu EX. Pyroxene (青輝石) để dành cho phần trang bị.

## Cấp Sensei

Xong mỗi nhiệm vụ nhận **2 EXP**. Viết một báo cáo tốn **4 Credit, được 4 EXP**. Cấp cao nhất là **10**.

| Cấp | EXP để lên cấp này | Striker | Special | Giá 1 | Giá 2 | Giá 3 | Giá 4 | Giá 5 |
|---|---|---|---|---|---|---|---|---|
| 2 | bắt đầu | 2 | – | 100% | – | – | – | – |
| 3 | 2 | 3 | – | 75% | 25% | – | – | – |
| 4 | 6 | 4 | 1 | 55% | 30% | 15% | – | – |
| 5 | 10 | 5 | 1 | 45% | 33% | 20% | 2% | – |
| 6 | 20 | 6 | 1 | 30% | 40% | 25% | 5% | – |
| 7 | 36 | 7 | 2 | 16% | 30% | 43% | 10% | 1% |
| 8 | 60 | 8 | 2 | 15% | 20% | 32% | 30% | 3% |
| 9 | 68 | 9 | 2 | 10% | 17% | 25% | 33% | 15% |
| 10 | 68 | 10 | 2 | 5% | 10% | 20% | 40% | 25% |

Từ cấp 2 lên cấp 10 cần 270 EXP.

## Credit nhận sau mỗi nhiệm vụ

| Khoản | Bao nhiêu |
|---|---|
| Kinh phí S.C.H.A.L.E | 2, 3, 4 Credit sau ba nhiệm vụ đầu, từ đó luôn là 5 |
| Doanh thu Cafe | Cứ 10 Credit đang giữ được 1 Credit, tối đa 5 khi giữ từ 50 Credit |
| Dấu của Arona | Thắng liền hoặc thua liền 3–4 trận: 1 Credit; 5 trận: 2 Credit; từ 6 trận: 3 Credit |
| Thù lao | Thắng trận được 1 Credit |

Doanh thu Cafe tính trên số Credit còn lại lúc đánh xong, trước khi cộng các khoản khác. Tuyển lại giá 2 Credit.

## Khu vực, nhiệm vụ và AP

Tên nhiệm vụ viết kiểu "3-2": khu vực 3, nhiệm vụ 2. Khu vực 1 có 3 nhiệm vụ, từ khu vực 2 mỗi khu vực có 7. Mỗi người có 100 AP.

| Khu vực | 1 | 2 | 3 | 4 | 5 | 6 | 7 | Từ 8 |
|---|---|---|---|---|---|---|---|---|
| AP mất khi thua | 0 | 2 | 6 | 7 | 10 | 12 | 17 | Hết |

Cộng thêm 1 AP cho mỗi Striker địch còn đứng, không kể sao. Special và những thứ được gọi ra không tính.

## Danh sách tuyển sinh chung

| Giá | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Số suất mỗi em | 30 | 25 | 18 | 10 | 9 |

## Luật khác TFT

| TFT | Cờ Kivotos | Vì sao |
|---|---|---|
| Bắt đầu cấp 1, lên cấp 2 ngay sau trận đầu | Bắt đầu cấp 2 với 5 Credit | Chưa có vòng quay nhận tướng đầu ván nên cho sẵn Credit để tuyển |
| Chặng 1 đánh quái | Ba trận diễn tập với đối thủ thật, không mất AP, chưa có dấu Arona | Chưa có quái |
| Vòng 4 mỗi chặng là vòng quay, vòng 7 là đánh quái | Cả bảy nhiệm vụ đều đấu với người | Chưa có hai loại vòng này, xem phần đề xuất |
| – | Hai chỗ Special ở cấp 4 và cấp 7 | Phần riêng của Blue Archive |

## Nhịp ván đo được

Cho máy tự chơi 200 ván ngày 29/12/2026:

- Một ván dài trung bình **30 nhiệm vụ**, phần lớn kết thúc từ 5-4 tới 6-2. Luật cũ chỉ khoảng 16.
- Mỗi trận khoảng 20 giây ở tốc độ thường, cả ván khoảng 10 phút xem đánh, chưa kể lúc tuyển và xếp học sinh.
- Cấp trung bình: 4 ở nhiệm vụ 2-3, 5 ở 2-7, 6 ở 3-4, 7 ở 4-5, 8 ở 5-5.
- Lúc rời ván, 25% ở cấp 6, 39% cấp 7, 30% cấp 8, 6% cấp 9. Máy chưa lên tới cấp 10 vì ván kết thúc trước đó.
- Các nhóm tích lũy qua nhiều nhiệm vụ vẫn cân: đội Abydos đứng hạng trung bình 3,9 trên 8.

Máy có ba nếp chơi: lên cấp theo lịch, lên cấp sớm, và ở lại cấp thấp để tuyển lại cho đủ sao.

## Đề xuất, chờ quyết

- **Thời khóa biểu** (スケジュール) thay vòng quay ở nhiệm vụ 4 mỗi khu vực: cả tám người chọn một học sinh, ai ít AP hơn được chọn trước.
- **Tổng lực chiến** (総力戦) thay vòng đánh quái ở nhiệm vụ 7 mỗi khu vực: đánh trùm của Blue Archive, nhận Credit và học sinh. Khi có trang bị thì rơi trang bị.
- **Chế độ nhanh**, khoảng 15 nhiệm vụ, cho người muốn chơi ngắn.

## Nguồn

Tra ngày 29/12/2026:

- EXP, tỉ lệ cửa hàng, kho tướng: [TFT Academy](https://tftacademy.com/tools/tables), [NoxuTFT](https://noxutft.com/tft-shop-odds), [TFT Analytics](https://tftanalytics.com/en/tools/xp).
- Vàng và chuỗi: [Wiki League of Legends](https://wiki.leagueoflegends.com/en-us/TFT:Gold), [NoxuTFT](https://noxutft.com/guide/economy).
- Máu mất theo chặng: [TFT Boost, bản 19.2b](https://tft-boost.net/tierlist/player-damage).
- Mô tả và biểu tượng của Credit, AP, tập báo cáo, vé tuyển sinh, dấu của Arona: dữ liệu tiếng Nhật của [SchaleDB](https://schaledb.com).
- Cấp Sensei, Cafe, khai mở thần bí: Game8 ([先生レベル](https://game8.jp/blue-archive/635782), [カフェ](https://game8.jp/blue-archive/645032), [神秘解放](https://game8.jp/blue-archive/642506)).

Có một chỗ các nguồn không khớp: NoxuTFT ghi chuỗi 2 trận đã được 1 vàng, Wiki ghi từ 3 trận. Ở đây theo Wiki. Máu ban đầu 100, 9 ghế hàng chờ và giá bán không có trong các trang trên, nên giữ như bản trước.
