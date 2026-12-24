# onboarding-tutorial — Hướng dẫn người chơi mới

> Chủ: BA-2. Chữ: `narrative/DIALOGUE_SCRIPT.md` mục 6. Hình thức hiển thị `overlay_tutorial`: DS-UX.

## 1. Mục đích

Đưa người mới qua một chuyến buôn có lời trong dưới 2 phút, bằng thao tác thật trên màn hình thật. Không có màn hình giảng giải.

## 2. Luật

1. Đúng 6 bước, chạy trong `q_ch1_01`. Bắt đầu ngay sau câu thoại `l2`.
2. Mỗi bước gồm một câu và một phần tử được làm nổi. Hướng dẫn **không khoá** các nút khác và không che phần tử được làm nổi.
3. Bước hoàn thành nhờ **sự kiện trong game**, không nhờ bấm "tiếp". Người chơi tự làm trước thì bước đó tự qua.
4. Nút Bỏ qua (`common.skip`) luôn hiện: tắt hẳn hướng dẫn, `tutorialStep = "off"`. Nhiệm vụ không bị ảnh hưởng, mục tiêu vẫn hiện ở thẻ "Việc cần làm".
5. Khi hướng dẫn đang chạy, không có chạm trán ngẫu nhiên (luật chung của `sea-encounters`: chưa xong `q_ch1_02` thì không có).
6. Hướng dẫn chỉ chạy một lần cho mỗi chiến dịch. Chiến dịch mới chạy lại từ đầu.

## 3. Sáu bước

`tutorialStep` là 1–6 hoặc `"off"`, lưu trong bản lưu.

| Bước | Khoá | Hiện khi | Làm nổi | Xong khi |
|---|---|---|---|---|
| 1 | `story.tut.1` | Ở `screen_port` của `lantern_wharf`, chưa có hàng | Mục `market` | Vào `screen_market` |
| 2 | `story.tut.2` | Ở `screen_market` của `lantern_wharf` | Dòng `fish_sauce`; sau khi chọn thì làm nổi nút Mua, số lượng đặt sẵn = tối đa mua được (đã chừa phí). Mua 1 hoặc 2 đơn vị thì lỗ sau phí | Khoang có ≥ 1 đơn vị hàng bất kỳ |
| 3 | `story.tut.3` | Khoang có hàng, đang ở `lantern_wharf` | Nút ra khơi | Vào `screen_sea_map` |
| 4 | `story.tut.4` | Ở `screen_sea_map` | Bến `lotus_float`; sau khi chọn thì nút Nhổ neo | Cập bến `lotus_float` |
| 5 | `story.tut.5` | Ở `lotus_float`, khoang có hàng | Mục `market`, rồi nút Bán | Bán ≥ 1 đơn vị hàng tại `lotus_float` |
| 6 | `story.tut.6` | `q_ch1_01` ở trạng thái `ready` | Mục `guild_hall` | Vào `screen_guild_hall`; hướng dẫn chuyển `"off"` |

**Cách tính bước.** Sau mỗi sự kiện và mỗi lần đổi màn hình, tính lại bước từ trạng thái game thay vì chỉ tăng biến đếm. Lấy dòng khớp đầu tiên:

1. `q_ch1_01` là `done` → `"off"`.
2. `q_ch1_01` là `ready` → 6.
3. Đang ở `lotus_float` và khoang có hàng → 5.
4. Khoang có hàng → 4 nếu đang ở `screen_sea_map`, ngược lại 3.
5. Khoang trống → 2 nếu đang ở `screen_market`, ngược lại 1.

Khung hướng dẫn chỉ hiện khi phần tử được làm nổi có trên màn hình hiện tại; nếu không có thì ẩn, không đẩy người chơi đi đâu.

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Mua hàng khác thay vì `fish_sauce` | Chấp nhận, qua bước 3 |
| Bán lại hết hàng ở `lantern_wharf` | Tính lại: về bước 1 hoặc 2 |
| Đi `salt_dune` thay vì `lotus_float` | Bước 3/4 vẫn trỏ tới `lotus_float`. Ở `salt_dune` người chơi buôn tự do |
| Tới `lotus_float` với khoang trống | Bước 1 không có phần tử ở bến khác `lantern_wharf`: làm nổi `market` ở bến hiện tại; mua rồi bán ngay tại `lotus_float` vẫn tính là xong bước 5 |
| Hết tiền trước khi có hàng | Lưới an toàn Ký Gửi của `trust-contracts`. Hướng dẫn không xử lý riêng |
| Tải lại trang giữa chừng | Tính lại bước từ trạng thái đã lưu |
| Mở Sổ, cài đặt, lịch gió | Ẩn khung hướng dẫn, đóng ra thì hiện lại |

## 5. Dạy phần còn lại không cần thêm bước

- **Khế ước**: mục tiêu của `q_ch1_02` (2 khế ước).
- **Chạm trán**: gặp địch đầu tiên theo kịch bản là `reef_raider` đã yếu đi, ngay sau câu thoại "talk, dodge or fight".
- **Hải chiến**: trận chưa chạy đồng hồ tới khi người chơi chọn thế trận; mỗi nút có câu mô tả. Lần đầu tiên trong chiến dịch địch bắt đầu nạp phát nặng, trận tự dừng và hiện `story.hint.heavy`, nhưng chỉ khi Rút Lui bấm được trong lúc địch còn nạp (đang khoá thì đợi hết khoá, không kịp thì đợi phát nặng sau, kể cả ở trận sau); chọn một thế trận không bị khoá, bấm vào câu nhắc, hoặc bắn `skill_golden_shot` nếu có và đã sẵn sàng thì chạy tiếp. Cờ lưu: `seenHeavyHint`.
- **Mua chịu, Phiên Chợ Lớn, nâng cấp**: tự mô tả ở màn hình của chúng.

## 6. Yêu cầu với kinh tế (BA-1)

Đã đạt theo mô phỏng của BA-1 (`ECONOMY_TABLES.md` mục 12: lãi 3 đến 65 với 3 đến 18 đơn vị). Giữ làm điều kiện khi ai đổi giá: ngày 1, `phase_south_wind`, vốn khởi đầu, `reed_skiff`: mua `fish_sauce` ở `lantern_wharf` rồi bán ở `lotus_float` phải có lời **sau phí đi biển** với mọi số lượng từ 3 đơn vị tới lượng tối đa mua được.

## 7. Tiêu chí nghiệm thu

1. Người chơi chỉ bấm vào phần tử được làm nổi sẽ tới bước 6 và trả `q_ch1_01` trong tối đa 20 lần bấm.
2. Bấm Bỏ qua ở bất kỳ bước nào: khung không hiện lại sau khi tải lại trang; `q_ch1_01` vẫn hoàn thành được.
3. Kiểm hàm tính bước với đủ 7 tình huống ở mục 4.
4. Hướng dẫn chưa bao giờ chặn sự kiện bấm của phần tử ngoài vùng nổi.
5. Ở 360×640, khung hướng dẫn không che phần tử được làm nổi trong cả 7 ngôn ngữ.

## 8. Phụ thuộc

`story-quests`, `trading-market`, `voyage-map`, `sea-encounters`, `naval-combat`, `ui-shell`, `save-settings`.
