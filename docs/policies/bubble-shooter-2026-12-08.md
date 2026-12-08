# Cập nhật privacy Bubble Shooter — 08/12/2026

Yêu cầu chủ dự án: cập nhật policy để dùng chung link cho bản iOS trên App Store (app Apple ID 6844432858, bundle `dev.lamian.games.bubbleshooter`). Không đổi URL, giữ nguyên các câu cũ về Android.

- URL: https://lamian.dev/bubble-shooter-privacy.html (bản tiếng Anh, file đơn `public/bubble-shooter-privacy.html`, không nằm trong pipeline dịch 7 ngôn ngữ).
- Ngày hiệu lực mới: `2026-12-08`. Bản trước: [archive/bubble-shooter-privacy-2026-11-16.html](archive/bubble-shooter-privacy-2026-11-16.html) (SHA-256 `1016013398468ed23de47711e0b571815f8e45cabf4552d65661a5fc7a2592b5`).

## Nội dung bổ sung

1. Ứng dụng có trên Android (Google Play) và iOS (Apple App Store); khác biệt theo nền tảng được nêu riêng.
2. Firebase Crashlytics (game đã dùng từ trước nhưng policy cũ chưa nêu): báo cáo crash/lỗi gồm lỗi, stack trace, màn hình đang dùng, thiết bị, hệ điều hành, phiên bản app, ID cài đặt; lưu tối đa 90 ngày.
3. Dữ liệu analytics/crash gắn với ID thiết bị hoặc lượt cài đặt, không gắn với tên hay liên hệ — thay câu “được tổng hợp, không dùng để nhận diện” cho khớp nhãn App Privacy “Data Linked to You” đã publish trên App Store Connect.
4. iOS: IDFA chỉ được truy cập khi người dùng cho phép qua App Tracking Transparency; không có quyền thì quảng cáo vẫn hiển thị không dùng IDFA (khớp khai báo “không tracking” trên App Store Connect).
5. Nhắc thông báo nhắc nhở chỉ được lên lịch trên máy, không gửi dữ liệu.
6. Mục App stores: Google Play và App Store xử lý tải/đánh giá theo policy riêng, kèm link policy của Apple.

Bản iOS chưa được build ở thời điểm này (chưa có preset iOS, AdMob iOS tắt, chưa có Firebase iOS). Khi tích hợp thật trên iOS cần đối chiếu lại policy và App Privacy.
