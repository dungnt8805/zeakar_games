# Cập nhật privacy Aster Strike — 08/12/2026

Yêu cầu chủ dự án: cập nhật policy để dùng chung link cho bản iOS trên App Store (app Apple ID 6844327600). Không đổi URL, không đổi nội dung Android.

- URL gốc: https://game.lamian.dev/aster-privacy-policy.html (đang chuyển 301 sang `https://lamian.dev/...`).
- Ngày hiệu lực mới: `2026-12-08`. Cập nhật đồng thời 7 ngôn ngữ.
- Bản trước: [archive/aster-privacy-policy-2026-10-30.html](archive/aster-privacy-policy-2026-10-30.html); SHA trước/sau trong `docs/ui-review/legacy-policy-manifest.json`.

## Nội dung bổ sung (chỉ thêm, không sửa câu cũ)

1. Ứng dụng có trên Android (Google Play) và iOS (Apple App Store); khác biệt theo nền tảng được nêu riêng.
2. iOS không có Google Play Games nên Friends dùng tài khoản ẩn danh; nếu có Game Center (thành tựu) thì dùng đăng nhập Game Center trên máy, Apple xử lý theo policy của Apple.
3. Mua hàng iOS qua App Store do Apple xử lý; nếu có, dịch vụ xác minh xử lý mã giao dịch/sản phẩm App Store, trạng thái, hoàn tiền; không nhận thông tin thẻ từ Apple.
4. iOS: IDFA chỉ được truy cập khi người dùng cho phép qua App Tracking Transparency; đổi được trong cài đặt; không có quyền thì quảng cáo vẫn có thể hiển thị không dùng IDFA.
5. Bên thứ ba: thêm Apple App Store và Game Center (https://www.apple.com/legal/privacy/).

Các câu viết theo điều kiện (“nếu có”) vì ở thời điểm này bản iOS chưa nhúng AdMob, Firebase, StoreKit, Game Center (`galaxy-shooter/docs/test-reports/2026-12-08_ios_first_build.md`); Friends trên iOS dùng `HttpSocialBackend` với tài khoản ẩn danh (`scripts/core/friend_service.gd`). Khi tích hợp thật trên iOS cần đối chiếu lại và khai App Privacy trên App Store Connect khớp với policy.

## Xác minh

`npm run sync:policies` sinh đủ 49 tài liệu; `npm run verify` đạt (hash, archive, 7 URL, 78 ảnh, 7 ngôn ngữ). Verifier kiểm thêm cho Aster: ngày 2026-12-08, “App Store”, “Game Center”, “App Tracking Transparency”, “IDFA” và link policy Apple ở mọi ngôn ngữ. Bản dịch do Claude chuẩn bị, chưa có người bản ngữ duyệt.

## Bổ sung cùng ngày: sao lưu iCloud

Game iOS lưu tiến độ vào iCloud Key-Value của người chơi (`galaxy-shooter/docs/CLOUD_SAVE_SPEC.md` § iOS). Thêm một đoạn vào mục Local storage (7 ngôn ngữ): khi đăng nhập iCloud, tiến độ được sao lưu vào iCloud qua bộ nhớ khóa-giá trị của Apple để khôi phục trên thiết bị; Apple lưu theo Apple ID, nhà phát triển không nhận; quản lý trong cài đặt iCloud. Ngày hiệu lực giữ 2026-12-08; bản đã đăng buổi sáng lưu ở [archive/aster-privacy-policy-2026-12-08a.html](archive/aster-privacy-policy-2026-12-08a.html), revision ghi trong manifest. Verifier kiểm thêm chữ “iCloud” ở mọi ngôn ngữ.

## Bổ sung cùng ngày: tuổi tối thiểu 13

App Store tự xếp Aster Strike 13+ (12+ ở Việt Nam, Brazil, Hàn Quốc) trong khi mục Children ghi 16. Chủ dự án chọn sửa policy cho khớp: hai câu trong mục Children đổi “under 16 years” thành “under 13 years”, giữ vế “hoặc độ tuổi cao hơn theo pháp luật áp dụng” (ví dụ tuổi đồng ý số ở EU tới 16). Câu cũ dùng chung với policy Blokito, Grill Pop, Mochi Tiles nên không sửa; câu mới thêm vào `privacy-source.json` (index 139, 140) và dịch 6 ngôn ngữ chỉ thay số tuổi. Bản trước lưu ở [archive/aster-privacy-policy-2026-12-08b.html](archive/aster-privacy-policy-2026-12-08b.html); ngày hiệu lực giữ 2026-12-08. Verifier kiểm Aster không còn “under 16 years”. Cấu hình quảng cáo trong game vốn đã là “không hướng tới trẻ em” nên không cần đổi.
