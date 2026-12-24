# Âm thanh và phản hồi (`audio-feedback`)

> Chủ: DS-FEEL · Trạng thái đề xuất: `designed`. Đường dẫn tính từ thư mục tài liệu của Haggle Harbor.
> Đặc tả chi tiết: `design/GAME_FEEL.md` (chuyển động, hành trình), `design/AUDIO_DIRECTION.md` (12 tiếng, mã tổng hợp, rung), `design/COMBAT_PRESENTATION.md` (chạm trán, hải chiến).

## 1. Mục đích

Mỗi thao tác được trả lời ngay để người chơi biết việc đã xong, tốt hay xấu tới đâu. Thứ tự ưu tiên: **lãi**, **Chữ Tín**, chuyến đi, rồi mới tới trận đánh. Người chơi phải nghe và thấy được chênh lệch giữa một chuyến tính khéo và một chuyến tầm thường.

## 2. Luật

1. Phản hồi bắt đầu trong khung hình kế tiếp sau thao tác; trạng thái game đổi trước, hiệu ứng theo sau và không bao giờ chặn thao tác.
2. Trình diễn chỉ đọc sự kiện. Tắt toàn bộ trình diễn thì kết quả game không đổi.
3. Mọi thông tin quan trọng có ít nhất hai kênh, trong đó một kênh là chữ hoặc hình.
4. Tối đa 12 tiếng, tổng hợp bằng Web Audio, không file, không giai điệu, không nhạc nền.
5. Ba công tắc độc lập trong `overlay_settings`: âm thanh, rung, giảm chuyển động.
6. Hành trình và mọi đoạn trình diễn dài hơn 600 ms đều bỏ qua được; riêng thông tin gây hệ quả (có chạm trán, Né Tránh hụt) phải hiện đủ thời gian tối thiểu.
7. Phản hồi tiêu cực (lỗ, giảm Chữ Tín, `lose`) rõ nhưng dịu: không rung khung thêm, không màn đỏ.
8. Không gì nháy quá 2 lần/giây; không nháy toàn màn.

## 3. Số liệu

### Hành động và phản hồi

| Hành động | Hình | Tiếng | Rung |
|---|---|---|---|
| Bấm nút | M10, M11 | `sfx_tap` | |
| Mua | M20–M23 | `sfx_buy` | |
| Bán | Ghi Lãi, GAME_FEEL 5.1 | `sfx_sell` theo 5 bậc | `great` trở lên |
| Chữ Tín tăng | GAME_FEEL 5.2 | `sfx_trust` ngắn | |
| Lên bậc Chữ Tín | Đóng Dấu, GAME_FEEL 5.2 | `sfx_trust` đầy đủ | có |
| Khế ước xong | M15 rồi hàng đợi 5.4 | `sfx_trust` lớp dấu | |
| Nhổ neo, cập bến | GAME_FEEL 6 | `sfx_cast_off`, `sfx_dock` | |
| Bắn, trúng | COMBAT_PRESENTATION 4 | `sfx_cannon`, `sfx_hit` | trúng nặng |
| Đổi thế trận, chiêu | COMBAT_PRESENTATION 5, 6 | `sfx_tap`, `sfx_skill` | |
| Thả Hàng | COMBAT_PRESENTATION 8 | `sfx_dock` | |
| Năm kết cục trận | COMBAT_PRESENTATION 10 | `sfx_win`, `sfx_lose`, `sfx_cast_off` | `win`, `lose` |
| Dàn Xếp với trùm | COMBAT_PRESENTATION 11 | `sfx_trust` rồi `sfx_win` | có |
| Trả mãi lộ | COMBAT_PRESENTATION 7 | `sfx_buy` | |
| Bị từ chối | M12 | `sfx_deny` | |

12 ID tiếng (đã có trong GLOSSARY): `sfx_tap`, `sfx_buy`, `sfx_sell`, `sfx_trust`, `sfx_cast_off`, `sfx_dock`, `sfx_cannon`, `sfx_hit`, `sfx_skill`, `sfx_win`, `sfx_lose`, `sfx_deny`.

### Cài đặt cần lưu (trong khoá cài đặt ở GLOSSARY mục 1; tên trường theo `tech/DATA_SCHEMA.md` mục 5)

| Ý nghĩa | Kiểu | Mặc định |
|---|---|---|
| Âm thanh, `sound` | boolean | `true` |
| Rung, `haptics` | boolean | `true`; ẩn công tắc khi không có `navigator.vibrate` |
| Giảm chuyển động, `reducedMotion` | `null` \| boolean | `null` = theo hệ thống |

### Giới hạn

Tối đa 8 tiếng cùng lúc; 80 hạt canvas; 12 phần tử hiệu ứng DOM; rung khung lệch 6 px; vẽ canvas ≤ 6 ms/khung; mã `fx/*.js` (gồm `fx/audio.js`) không quá 40 KB chưa nén **[ASSUMPTION]**.

### Giao diện lập trình cho các luồng khác

Luồng 9 sở hữu `fx/*.js` (gồm `fx/audio.js`), nhưng luồng 2–7 và 10 đều dùng. Để không ai chờ ai, đã có bản rỗng của các hàm sau; chữ ký theo JSDoc trong `fx/audio.js` và `fx/fx.js`:

| Hàm | Việc |
|---|---|
| `audio.play(id, steps)` | phát tiếng; trả `true`/`false`; không bao giờ ném lỗi |
| `fx.countTo(el, value, ms, format)` | nhảy số có gộp (M20) |
| `fx.motion(el, motionId)` | chạy một dòng của bảng M, tự chọn biến thể GCĐ; trả `{ finish, cancel, done }` |
| `fx.celebrate(kind, payload)` | diễn **một** việc của hàng đợi GAME_FEEL 5.4; `ui/notices.js` giữ thứ tự |
| `fx.vibrate(pattern)` | rung theo AUDIO_DIRECTION mục 7 |
| `fx.reduced()` | trạng thái GCĐ hiện tại |

Luồng chức năng chỉ phát sự kiện ở GAME_FEEL mục 3; luồng 9 nghe và diễn. Riêng cảnh hành trình do luồng 5 vẽ theo GAME_FEEL mục 6 và gọi `audio.play`.

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Chưa có thao tác nào | không tạo `AudioContext`, không tiếng, không lỗi |
| Không có Web Audio, `vibrate` hoặc WAAPI | bỏ kênh đó, giá trị cuối vẫn hiện |
| Bật 2x giữa trận | hiệu ứng đang chạy tiếp tục từ chỗ cũ với tốc độ mới; tiếng không đổi cao độ |
| Bấm bán dồn dập | gộp theo GAME_FEEL 5.1; không quá 8 xu, không chồng tiếng |
| Hoà vốn hoặc không rõ giá vốn (hàng nhận từ khế ước, thưởng) | bậc `small`, không hiện lãi giả |
| Rời màn giữa lúc lên bậc Chữ Tín | giữ lại, diễn ở màn hợp lệ kế tiếp |
| Ẩn thẻ giữa hành trình hoặc trận | dừng đồng hồ, treo âm thanh, trở lại đi tiếp từ chỗ cũ, không phát bù |
| Đổi giảm chuyển động giữa chừng | hiệu ứng đang chạy về giá trị cuối, hiệu ứng sau dùng biến thể mới |
| Đổi kích thước hoặc xoay máy giữa trận | tính lại `u`, đặt thuyền đúng x của thế hiện tại, bỏ hạt đang bay |
| Máy yếu | tự giảm chất lượng theo GAME_FEEL 7 |
| Trễ tiến độ | âm thanh **không** nằm trong danh sách được cắt; đủ 12 tiếng là điều kiện của M4 |

## 5. Tiêu chí nghiệm thu

1. Có đủ hình và tiếng cho: mua, bán, nhổ neo, cập bến, bắn, trúng đạn, thắng, thua, lên bậc Chữ Tín (PLAN M4).
2. Bảng công thức có đúng 12 khoá; không file âm thanh nào trong thư mục game.
3. Bán cùng món với năm mức lãi khác nhau: người nghe không nhìn màn hình xếp đúng thứ tự `loss` < `good` < `superb`.
4. Tắt tiếng: tải lại trang, chơi một chuyến, `AudioContext` không được tạo. Bật lại: tiếng có ngay ở lần bấm kế tiếp.
5. Bấm bán 20 lần trong 3 giây: tiền cuối đúng, không quá 8 xu và 8 tiếng, mọi phần tử về `scale 1`.
6. Bật giảm chuyển động: không dịch chuyển, rung, hạt hay lặp vô hạn ở cả 12 màn hình; mọi thông tin vẫn hiện; vòng chơi không kẹt.
7. Hành trình 1 ngày dài 2400 ms, không chuyến nào quá 4200 ms; bấm `common.skip` một lần đưa tới bến trong 250 ms và không làm mất chạm trán; thao tác trong 250 ms đầu của Hành trình, Chạm trán, Kết quả bị bỏ qua.
8. Mô phỏng trận cho cùng kết quả dù có hay không trình diễn (COMBAT_PRESENTATION 13.1), ở cả 1x và 2x.
9. Trận trên điện thoại tầm trung: trung vị 60 khung/giây, 95% khung dưới 20 ms.
10. Ẩn thẻ: tiếng ngừng trong 200 ms, không `requestAnimationFrame` nào còn chạy.

## 6. Phụ thuộc

`trading-market` (giá vốn và lãi khi bán), `trust-contracts` (tiến độ và bậc), `voyage-map`, `monsoon-almanac` (gió theo từng ngày), `ships-upgrades`, `port-services`, `sea-encounters`, `naval-combat` (sự kiện trận), `story-quests`, `ui-shell` (chỗ đặt `Toast`, `Banner`, công tắc), `visual-style` (hình thuyền tách được thân, buồm, cờ để động riêng), `save-settings` (ba trường cài đặt).
