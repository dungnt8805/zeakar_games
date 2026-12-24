# save-settings — Lưu chiến dịch và cài đặt

> Chủ: TL. Định dạng: `tech/DATA_SCHEMA.md` mục 3–5. Thời điểm lưu: `tech/ARCHITECTURE.md` mục 5. Màn hình: `screen_title`, `overlay_settings` của DS-UX. Làm: luồng 2 (`sys/save.js`, hai màn), luồng 1 (`core/storage.js`, `core/store.js`).

## 1. Mục đích

Đóng thẻ lúc nào cũng được, mở lại chơi tiếp, và tải lại không đổi được vận may. Người chơi không bao giờ phải bấm nút Lưu.

## 2. Luật

1. Một chiến dịch, một chỗ lưu. Cài đặt và kỷ lục nằm ở khoá riêng, sống qua chuyến mới.
2. Tự lưu sau mỗi hành động được nhận ở bến, khi nhổ neo (trạng thái **trước** khi nhổ neo), khi cập bến, và ngay khi kết truyện được quyết. Trên biển không có lần lưu nào khác.
3. Bản lưu nhổ neo có `voyageIndex` và `encounterImmune` **chưa đổi**, nên đi lại cùng tuyến ra cùng số ngày, cùng địch, cùng kết quả né.
4. Bản lưu lúc quyết kết truyện là trạng thái đã cập bến đích; mở lại ở bến đó, cảnh không phát lại.
5. Mở lại luôn vào `screen_title`. Có bản lưu tốt thì có Tiếp tục, vào `screen_port`.
6. Chuyến mới chỉ đè bản lưu cũ khi người chơi xác nhận thuyền trưởng.
7. `best` chỉ tăng, không vượt `BEST_CAP`, không ghi khi Gia Sản ≤ 0.
8. Cài đặt có hiệu lực ngay và ghi ngay, chỉ qua `Ctx.setSettings(patch)`: gộp, ghi, phát `settingsChanged` (`tech/ARCHITECTURE.md` mục 8.1). Luồng 1 làm; `overlay_settings` gọi.
9. Mọi lần đọc, ghi, và cả việc lấy `window.localStorage`, đều bọc `try/catch` trong `core/storage.js`. Không file nào khác chạm localStorage.
10. Không lưu được thì vẫn chơi được: dải báo `common.save_failed` một lần mỗi phiên; mỗi hành động sau vẫn thử ghi lại.
11. `?debug=1` dùng bộ nhớ trong, không chạm ba khoá thật.

## 3. Số liệu

| Cài đặt | Trường | Mặc định |
|---|---|---|
| Âm thanh | `sound` | `true` |
| Rung | `haptics` | `true`; ẩn khi không có `navigator.vibrate` |
| Giảm chuyển động | `reducedMotion` | `null` = theo hệ thống |
| Phím tắt | `shortcuts` | `true` |

Bản lưu dưới 20 KB. Phiên bản hiện tại 1. `BEST_CAP` = 10.000.000 (`balance/ECONOMY_TABLES.md` mục 9).

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| JSON hỏng, số âm, `NaN`, ID lạ, phiên bản lớn hơn | Tiêu đề hiện `shell.save_broken`, chỉ còn Chuyến mới. Chuỗi hỏng giữ nguyên tới khi có chuyến mới |
| Thiếu trường phụ, nhiệm vụ lạ | Tự sửa theo `DATA_SCHEMA` mục 5 |
| Cài đặt hỏng một trường | Chỉ trường đó về mặc định |
| Bộ nhớ đầy giữa chừng | Bản lưu cũ còn nguyên (một lần `setItem`), hiện dải báo |
| Hai thẻ cùng mở | Lần ghi sau thắng; không cảnh báo |
| Đăng nhập tài khoản khi đang chơi | Trang nạp lại iframe sau khi kéo bản lưu về; game về Tiêu đề |
| Mạng chậm hơn 2,5 giây lúc trang đang kéo bản lưu | Trang mở iframe trước. Nếu bản lưu về muộn, game đang chạy có thể ghi đè nó. Giới hạn sẵn có của trang, áp dụng cho mọi game; không sửa ở đây |
| Đóng thẻ giữa trận hoặc giữa hội thoại | Theo luật 3; thưởng đã ghi trước hội thoại nên không mất |

## 5. Tiêu chí nghiệm thu

1. 1.000 trạng thái ngẫu nhiên hợp lệ: `deserialize(serialize(s))` giống hệt `s`, kể cả mục `pressure` rất nhỏ; mỗi bản < 20 KB.
2. 200 chuỗi hỏng (cắt cụt, sai kiểu, ID lạ, phiên bản 99): không ném lỗi, trả `broken`.
3. Nhổ neo, tải lại ở mỗi `leg`, nhổ neo lại cùng tuyến: cùng số ngày, phí, địch, kết quả né.
4. Ngay sau `encounterResolved` với `win` hoặc `settled` trước trùm, bản lưu bằng đúng trạng thái sau khi xem hết và cập bến.
5. `localStorage` ném lỗi khi đọc thuộc tính: chơi qua 3 màn hình, `common.save_failed` hiện đúng một lần.
6. Bấm Chuyến mới rồi quay lại từ Chọn thuyền trưởng: bản lưu cũ còn.
7. `best` không giảm qua 200 chuyến của bot và không vượt trần; giá trị ghi ra khớp `parseBest` của trang.
8. Với `?debug=1`, chơi một vòng rồi so ba khoá thật: không đổi.
9. Đổi từng công tắc: có hiệu lực ngay, `settingsChanged` phát đúng một lần, tải lại còn nguyên; đặt lại đúng giá trị cũ thì không ghi, không phát.

## 6. Phụ thuộc

`ui-shell`, `voyage-map`, `sea-encounters`, `story-quests`, `trading-market` (Gia Sản), `audio-feedback`, `site-integration`.
