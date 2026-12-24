# TEST_STRATEGY: Haggle Harbor

> Chủ: QA lead. Gate dùng test: `qa/QUALITY_GATES.md`. `GAME/` = `public/playable/haggle-harbor/`.

## 1. Công cụ có sẵn (đã kiểm ngày 2026-12-23)

| Công cụ | Trạng thái | Dùng cho |
|---|---|---|
| Node 24.13.1 | Có; repo khai báo `engines: 24.x` và `"type": "module"` nên import thẳng được ES module trong `GAME/` | `node --test`, mô phỏng, kiểm tĩnh |
| Chrome 159 và Edge | Có. Đã thử điều khiển Chrome headless bằng `WebSocket` có sẵn của Node qua CDP, không cài gì: đặt khung 318×478 và 740×312, chụp ảnh, đọc cây trợ năng với `idle-bakery` đều chạy | Test giao diện, ảnh, hiệu năng, giả lập mạng và CPU |
| `cheerio`, `typescript` 5.9.3, `eslint` | Có, `node_modules` đã cài | `tsc` với `checkJs` và `strict` kiểm kiểu JSDoc ở G1, G3; `eslint` cho `T/`; còn lại ở G7 |
| Postgres | Có qua `npm run db:dev` (`embedded-postgres`) | `npm run verify` ở G7 |
| Web Audio trong Chrome headless | Có. Đã thử với một âm mẫu: `OfflineAudioContext` và `AnalyserNode` sau một lần bấm chuột qua CDP đều đo được tín hiệu | S9-3, G4-10 |
| `axe`, Playwright, Puppeteer, Lighthouse | Không có trong repo | Không thêm. Thay bằng CDP: cây trợ năng, đo kích thước, tính tương phản |
| Điện thoại thật, Safari, Firefox | Chưa xác nhận có | U-02, người dùng cần làm hoặc cung cấp thiết bị |

Hạn chế phải nhớ: CPU chậm 4 lần trên Chrome chỉ gần đúng với điện thoại tầm trung; Chromium không chứng minh được iOS Safari. Chrome headless có bề rộng cửa sổ tối thiểu, nên khung nhỏ phải đặt bằng `Emulation.setDeviceMetricsOverride`, không đặt bằng `--window-size`.

## 2. Tự động gì, tay gì

| Tầng | Nội dung | Cách |
|---|---|---|
| Luật (nhiều nhất, nhanh nhất) | Giá, gió, khế ước, thuyền, chạm trán, trận, nhiệm vụ, lưu, bất biến trên chuỗi ngẫu nhiên có seed | `node --test`, không trình duyệt |
| Dữ liệu và chữ | Đếm nội dung, ID theo GLOSSARY, 7 ngôn ngữ, khoá lưu, dung lượng, chữ viết cứng | `node --test` |
| Mô phỏng | Bot buôn, bot đánh, bot chơi trọn chiến dịch | `sim/run.mjs`, in seed để lặp lại |
| Giao diện | Khởi động, điều hướng, chơi trọn, khung × ngôn ngữ, bàn phím, lưu, trợ năng, khung hình | Chrome headless qua CDP |
| Âm thanh | Từng tiếng có tín hiệu, đúng mức, im khi tắt | `e2e/audio.mjs`. Chỉ chứng minh có tín hiệu; người vẫn phải nghe (U-03) |
| Trang web | Đăng ký, 7 trang, đồng bộ lưu | `site-check.mjs`, `npm run verify`, rồi thử tay |
| Tay | Cảm giác chơi, nghe tiếng, ảnh bìa, chất lượng dịch, nguyên bản và hình (so với `qa/reference/style-sheet.png`), điện thoại thật | Theo báo cáo mẫu, có ảnh hoặc video |

Không làm: so ảnh từng điểm ảnh, đo phần trăm bao phủ code, test riêng cho từng hàm phụ.

## 3. File test của QA

Test của dev và test của QA **không bao giờ chung file**. Dev chỉ viết trong `scripts/haggle-harbor/dev/`; mọi file khác ở đó là của QA (`tech/DEV_STREAMS.md` mục 2). Dấu ✓ là đã có, còn lại viết trước gate cần nó.

```
scripts/haggle-harbor/
  dev/                của dev, QA chỉ chạy
✓ gate.mjs            G0, G1, G2, regress; chạy các mục tự động của một gate hoặc "regress"; in bảng ID, PASS/FAIL
✓ doc-check.mjs       overrides | ids | keys | streams (G0, G1)
  site-check.mjs      đăng ký với trang (G7)
✓ lib/paths.mjs       đường dẫn, đọc file
✓ lib/cdp.mjs         máy chủ tĩnh + Chrome qua CDP, tắt đúng tiến trình đã mở
  lib/bots.mjs        bot buôn, bot đánh, bot chiến dịch
✓ unit/*.test.mjs     static, contract, store, i18n, keys; còn thiếu counts (G4)
  sim/run.mjs         G5
✓ e2e/smoke, nav      G2
  e2e/*.mjs           layout, keyboard, campaign (--captain, --ending), audio
```

- QA không sửa test của dev và ngược lại. QA vẫn chạy test của dev, nhưng chỉ là bằng chứng phụ. Mọi lệnh thoát mã khác 0 khi có mục hỏng.
- Chạy một phần: `node --test scripts/haggle-harbor/unit/*.test.mjs`.
- `eslint` quét thư mục này trong CI nên test cũng phải sạch lỗi lint. `tsconfig.json` không gồm `scripts/`.
- Vector cố định: `mulberry32(12345)` và 5 trận ở `balance/COMBAT_TABLES.md` mục 8. QA đã kiểm lại cả 5 bằng bản cài độc lập ngày 2026-12-23, khớp tuyệt đối.
- Test của G2 đã được thử hai chiều trong thư mục tạm: một bản Luồng 1 dùng xong bỏ qua hết, và 33/33 lỗi cài cố ý đều bị bắt. Bản tạm hiện tại của TL thì FAIL đúng như phải thế.

## 4. Yêu cầu gửi tech lead

Bắt buộc, trừ khi ghi "nên có". QA kiểm ở G1-06.

| ID | Cần gì | Để làm gì |
|---|---|---|
| TR-01 | Mọi module `sys/`, `data/`, `i18n/` import và chạy được trong Node khi không có `window`, `document`, `localStorage`, `AudioContext`. Âm thanh nằm ở `fx/audio.js` và import không có tác dụng phụ | Test luật không cần trình duyệt |
| TR-02 | Một cổng hành động duy nhất, dạng `dispatch(state, action)` trả về kết quả nhận/từ chối kèm lý do và danh sách sự kiện. Giao diện và bot dùng cùng cổng | Bot chơi đúng luật thật; so sự kiện |
| TR-03 | Trạng thái chiến dịch là JSON thuần, có `createCampaign({ captainId, seed })`, `serialize`, `deserialize`, `migrate`, `checkInvariants(state)` | Tiêm trạng thái, test lưu, test ngẫu nhiên |
| TR-04 | Mọi ngẫu nhiên của luật đi qua các luồng có seed ở `features/sea-encounters/design.md` mục 3; phần kinh tế cũng vậy. Cấm `Math.random`, `Date.now`, `performance.now` trong luật; phần trình diễn không đụng RNG của luật | Lặp lại được mọi lỗi |
| TR-05 | Trận chạy tay từng tick: `createBattle(config)`, `stepBattle(state, inputs)`, `config` nhận chỉ số, seed và khoang tuỳ ý, không đọc từ trạng thái toàn cục | 5 vector, hàng vạn trận trong vài giây |
| TR-06 | Hàm hỏi giá trị cho giao diện nằm trong luật: báo giá, tối đa mua được, số ngày, phí, `p` chạm trán, `pEvade`, mãi lộ, danh sách hành động hợp lệ | So số hiển thị với số thật; bot |
| TR-07 | Tham số `?debug=1` mở `window.__hh`: `ready` (Promise), `getState()`, `setState(json)`, `dispatch(action)`, `goTo(screenId)`, `openOverlay(id)`, `events` (nhật ký), `stepBattle(n)`, `audioLog`. Không có tham số thì đối tượng này không tồn tại | Mọi test giao diện |
| TR-08 | Ở chế độ debug, bản lưu và kỷ lục ghi vào khoá riêng (ví dụ `milaan.haggleHarbor.debug.*`) hoặc không ghi | Không làm bẩn bản lưu và bảng xếp hạng thật |
| TR-09 | Tham số dùng cùng debug: `seed=<uint32>`, `pseudo=1` (chữ tiếng Anh dài thêm 40%), `fx=0` (tắt trình diễn, giữ luật) | Lặp lại, kiểm tràn chữ, S9-1 |
| TR-10 | Phần tử gốc có `data-screen`, `data-overlay`, `data-phase`; nút hành động có `data-action`; giữ các neo `data-tut` của `design/UI_COMPONENTS.md` mục 3.13 | Bấm đúng nút, không phụ thuộc ngôn ngữ |
| TR-11 | Bộ lưu trữ được tiêm vào (có thể thay bằng bản giả hỏng, đầy, bị chặn) | S2-2, G2-07 |
| TR-12 | Một file xuất danh mục: ID màn hình, lớp phủ, tên sự kiện, tên hành động, khoá lưu, phiên bản lưu, danh sách module chữ | Kiểm hợp đồng và đếm |
| TR-13 | Luật làm tròn viết một chỗ và dùng chung, nêu rõ thứ tự phép tính (C-15 đã chốt: `Math.round(base * (1 + add))`, ví dụ 110 và 15% ra 126) | Số trên màn hình khớp số trong luật |
| TR-15 | Mỗi công thức tiếng chạy được trên một `AudioContext` hoặc `OfflineAudioContext` truyền vào; ở chế độ debug, `window.__hh` cho gắn `AnalyserNode` vào đầu ra chung | S9-3, G4-10 |
| TR-14 | Nên có: script `test:haggle` trong `package.json` và một bước trong `ci.yml` cho phần không cần trình duyệt | Chặn lỗi quay lại sau khi phát hành |
