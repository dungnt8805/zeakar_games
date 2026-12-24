# site-integration — Đưa game lên trang

> Chủ: TL. Làm: **luồng 1, giai đoạn B**, sau khi G6 PASS. Mục này sửa file ngoài thư mục game. Đọc `AGENTS.md` ở gốc repo trước khi sửa.

## 1. Mục đích

Game có trang `/play/haggle-harbor/` ở 7 ngôn ngữ, có trong danh mục, đồng bộ lưu theo tài khoản, và Gia Sản lên bảng xếp hạng, không làm hỏng trang khác.

## 2. Luật

1. Trang nhúng `/playable/haggle-harbor/index.html?lang=<mã>` trong iframe có `sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"`. Không có `allow-modals`: cấm `alert`, `confirm`, `prompt`.
2. Không quảng cáo, SDK, gọi mạng hay liên kết ra ngoài trong game. Không khai báo `gameId`.
3. Đồng bộ lưu là việc của trang: mọi khoá localStorage bắt đầu bằng `milaan.haggleHarbor.` được tải lên. Vì vậy **không** đặt khoá debug hay khoá tạm dưới tiền tố đó.
4. Trang chặn điểm vượt trần chứ không cắt, nên game tự cắt ở `BEST_CAP`.
5. Trang nghe Esc trên `document` của iframe để thoát toàn khung; game bắt Esc ở `window`, pha bắt, theo `UI_COMPONENTS` mục 4.
6. Chỉ sửa các file ở mục 3, giữ kiểu thụt dòng và kiểu xuống dòng sẵn có của từng file.

## 3. Số liệu: các file phải sửa

| File | Thêm |
|---|---|
| `src/site/data/arcade.ts` | `game('haggle-harbor', 'Haggle Harbor', 'arcade')`, cạnh các mục `'arcade'` khác. `portraitOnly` tự là `false` |
| `src/site/data/leaderboards.ts` | `'haggle-harbor': best('milaan.haggleHarbor.best', 10_000_000)` |
| `src/site/i18n/messages.json` | `<ngôn ngữ>.arcade.games['haggle-harbor']` = `{tag, desc}` × 7 |
| `src/site/i18n/arcade-games.json` | `<ngôn ngữ>['haggle-harbor']` = `{intro, howTo[3], features[3]}` × 7 |
| `public/media/arcade/haggle-harbor.jpg` | 1200×630, JPEG ≤ 110 KB, chụp từ `draw.cover()` bằng Chrome headless |
| `package.json` | script `test:haggle` (TR-14) |
| `.github/workflows/ci.yml` | bước chạy `npm run test:haggle` sau bước `validate` |

Chữ gốc: `design/UI_COPY.md` mục 6. Tiếng Anh, tiếng Việt chép nguyên; năm ngôn ngữ còn lại dịch theo `localization`, tên thực thể theo `i18n/names.js`.

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Khách chưa đăng nhập | Lưu trên máy; đăng nhập sau thì trang tải lên |
| Mở thẳng `/playable/haggle-harbor/` | Chạy bình thường, `noindex` |
| Trang có thêm ngôn ngữ ngoài 7 mã | Game nhận mã lạ, dùng `en` |
| Khung iframe 318×478 hoặc 740×312 | Là khung kiểm chính thức |
| Game khác đã có trong repo mà chưa đăng ký | Không đụng tới |

## 5. Tiêu chí nghiệm thu

1. `npm ci`, rồi `npm run typecheck`, `lint`, `validate`, `build` đều thoát mã 0.
2. `npm run verify` in `All passed.` với bản chạy thật.
3. 7 trang chơi có iframe đúng, tiêu đề, 3 `howTo`, 3 `features`, ảnh bìa; game chạy được trong iframe của trang.
4. Esc khi có lớp phủ chỉ đóng lớp phủ; Esc ở Tiêu đề thoát toàn khung; nút ✕ của trang luôn thoát.
5. Đăng nhập, chơi, mở ở hồ sơ trình duyệt khác: chiến dịch, cài đặt, kỷ lục còn nguyên.
6. Điểm hợp lệ lên bảng; 10.000.001 không bao giờ được gửi.
7. `git diff --stat` ngoài thư mục game, `docs/`, `scripts/haggle-harbor/` chỉ có 7 file ở mục 3.

## 6. Phụ thuộc

`localization`, `save-settings`, `ui-shell`, `visual-style` (ảnh bìa), `trading-market` (`BEST_CAP`).
