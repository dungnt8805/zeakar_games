# QUALITY_GATES: Haggle Harbor

> Chủ: QA lead. Đường dẫn tài liệu tính từ `docs/games/haggle-harbor/`; code game ở `public/playable/haggle-harbor/` (gọi tắt là `GAME/`); test ở `scripts/haggle-harbor/` (gọi tắt là `T/`). Cách chạy, công cụ, yêu cầu hỗ trợ kiểm thử: `qa/TEST_STRATEGY.md`. Bảng trạng thái: `qa/GATE_STATUS.md`.
> Ảnh chuẩn để so hình và nguyên bản: `qa/reference/style-sheet.png` (chụp từ `qa/reference/style-sheet.html`).
> Phần tự động của G0, G1, G2 đã có: `node T/gate.mjs <G0|G1|G2|regress>`. Test của G3 trở đi QA viết trước khi chấm từng luồng. Mục không có lệnh trong bảng vẫn phải kiểm bằng tay.

## 1. Luật chung

1. **Chỉ PASS hoặc FAIL.** Còn một lỗi `blocker` hoặc `major` mở là FAIL. Không có "đạt có điều kiện".
2. **Mục kiểm chưa chạy, không chạy được hoặc thiếu bằng chứng tính là FAIL**, kể cả mục mức `minor`. PENDING chỉ có nghĩa là gate chưa bắt đầu.
3. Lỗi `minor` không chặn gate nhưng phải ghi vào báo cáo kèm người nhận. Mọi `minor` phải được sửa hoặc được điều phối viên chấp nhận bằng văn bản trước khi G7 PASS.
4. Gate chạy theo thứ tự. Gate sau chỉ bắt đầu khi gate trước PASS. Riêng G3 chấm từng luồng độc lập; G3 PASS khi cả 10 luồng PASS.
5. QA không sửa code sản phẩm, không hạ ngưỡng để qua gate. Đổi ngưỡng cần điều phối viên quyết và ghi lý do trong file này.
6. Test do dev viết là bằng chứng phụ. Kết luận dựa trên lệnh QA tự chạy trên commit ghi trong báo cáo.
7. Khi tài liệu mâu thuẫn: quyết định cuối của điều phối viên > hợp đồng của TL trong `tech/` > thứ tự ưu tiên ở đầu `PLAN.md`. Riêng chạm trán: luật của BA-2 thắng màn hình của DS-UX.

| Mức | Nghĩa |
|---|---|
| `blocker` | Treo, mất lưu, bế tắc, không chơi tiếp được, vướng bản quyền, làm hỏng trang web |
| `major` | Sai luật, sai số, thiếu tính năng MVP, không dùng được ở một khung, ngôn ngữ hoặc cách điều khiển bắt buộc |
| `minor` | Lệch trình bày, không ảnh hưởng luật hay khả năng dùng |

### Vòng xử lý FAIL

1. QA ghi báo cáo theo `qa/REPORT_TEMPLATE.md`: ID mục, bước lặp lại, kết quả thật và mong đợi, mức, người nhận.
2. Trả về **chủ sở hữu file** gây lỗi. Không rõ chủ hoặc lỗi nằm ở chỗ ghép: trả về TL.
3. Chủ sửa xong, QA chạy lại **các mục đã FAIL** cộng **hồi quy**: `node T/gate.mjs regress` (mọi unit test, G2-01 đến G2-05, và các mục tự động của mọi gate đã PASS).
4. Hồi quy làm gate cũ hỏng thì gate đó trở lại FAIL.
5. Cùng một gate (hoặc một luồng ở G3) FAIL **3 lần**: dừng vòng lặp, chuyển điều phối viên kèm ba báo cáo và một đề xuất: đổi chủ, đổi thiết kế, hay cắt phạm vi theo `PLAN.md` mục 10. Âm thanh, bảng xếp hạng và hai kết thúc của `q_ch2_03` không được cắt.

### Việc còn mở cho người dùng

AI không tự làm được ba việc này. Chúng được theo dõi ở `qa/GATE_STATUS.md`, nhắc lại trong **mọi** báo cáo gate, và **không bao giờ được ghi là PASS** khi chưa có người làm.

| ID | Việc | Gate chịu ảnh hưởng |
|---|---|---|
| U-01 | Tra nhãn hiệu "Haggle Harbor". Mới chỉ tìm trùng tên trên web, chưa thấy game nào cùng tên | G7-11 |
| U-02 | Chơi thử trên điện thoại thật và một trình duyệt không phải Chromium | G6-12, G7-11 |
| U-03 | Nghe đủ 12 tiếng bằng tai, cả trên loa điện thoại. Máy chỉ chứng minh có tín hiệu, không chứng minh nghe hay | G7-11 |

Một mục chỉ đóng khi có kết quả thật hoặc người dùng chấp nhận rủi ro bằng văn bản. Trường hợp sau ghi "chấp nhận rủi ro", không ghi PASS.

## 2. G0: Nhất quán thiết kế

**Điều kiện vào:** BA-1 báo xong; tài liệu đã chuyển vào `docs/games/haggle-harbor/`. **Chạy thử:** `qa/reports/G0-dry-run.md`.

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G0-01 | Đếm file bằng `find features -name design.md` và đối chiếu `PLAN.md` mục 7. Phần `tech/` kiểm ở G1 | Đủ 14 `design.md` của BA và DS, đủ mọi file `balance/`, `design/`, `narrative/`. Ba `design.md` của TL kiểm ở G1-01 | blocker | Chủ file |
| G0-02 | Quyết định cuối đã vào tài liệu nguồn. `node T/doc-check.mjs overrides` tìm tựa cũ, slug cũ, tiền tố cũ, `{gameTitle}`, tên Chương 1 cũ | 0 kết quả, trừ dòng ghi lịch sử đánh dấu rõ. "Sổ Gió Mùa" chỉ còn chỉ cuốn sổ trong truyện, nếu PM giữ tên đó | major | PM, chủ file |
| G0-03 | `node T/doc-check.mjs ids`: mọi ID `snake_case` trong tài liệu đều có trong `GLOSSARY.md` hoặc trong danh sách tên kỹ thuật TL chốt; bảng đếm mục 15 khớp nội dung | 0 ID lạ, 0 lệch số | major | PM |
| G0-04 | `node T/doc-check.mjs keys`: khoá chữ được nhắc đều có định nghĩa; tổng khoá; độ dài; chỗ điền khớp hai ngôn ngữ | 0 khoá thiếu; tổng ≤ 345; thoại ≤ 120 ký tự tiếng Anh; 0 chỗ điền lệch | major | DS-UX, BA |
| G0-05 | Rà chéo từng cặp luật và màn hình: mọi hành động của người chơi trong tài liệu BA có nút và trạng thái trong `design/SCREEN_SPECS.md`, và ngược lại | 0 hành động thiếu chỗ bấm; 0 nút không có luật | blocker | DS-UX, BA |
| G0-06 | Số của BA-1 thay được mục "giả định" trong `balance/COMBAT_TABLES.md` mục 1; BA-2 đã đối chiếu theo cách ghi ở đó | Mỗi con số chỉ có một nguồn; 5 vector ở mục 8 của file đó vẫn chạy đúng với bộ số cố định | major | BA-1, BA-2 |
| G0-07 | Danh sách mâu thuẫn mới nhất trong `qa/reports/` | Mọi mâu thuẫn `blocker`/`major` có quyết định ghi trong tài liệu nguồn hoặc `tech/` | major | TL |
| G0-08 | **Nguyên bản, phần nội dung.** Đọc toàn bộ tên, thoại, mô tả màn hình, hướng mỹ thuật và công thức âm thanh. Xem `qa/reference/style-sheet.png`. Không tra nội dung game khác để so. Tựa: đọc ghi chép tìm trùng tên trên web của PM | 0 tên, nhân vật, câu, bố cục hay giai điệu được ghi là phỏng theo game khác; có ghi chép kết quả tìm tựa trên web. Nhãn hiệu là U-01: ghi "chưa tra", không tính là đạt | blocker | PM |

## 3. G1: Kiến trúc và hợp đồng

**Điều kiện vào:** G0 PASS; TL báo xong `tech/` và khung file rỗng.

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G1-01 | Đủ `tech/ARCHITECTURE.md`, `DATA_SCHEMA.md`, `DEV_STREAMS.md`, `TEST_PLAN.md` và `design.md` của `save-settings`, `localization`, `site-integration` | Đủ 7 file, không còn chỗ ghi "để sau" ở hợp đồng chung | blocker | TL |
| G1-02 | `node T/doc-check.mjs streams`: mỗi file code có đúng một luồng sở hữu; mỗi tính năng MVP, màn hình, lớp phủ có đúng một luồng làm | 0 file trùng chủ; 17/17 tính năng, 12/12 màn hình, 4/4 lớp phủ có chủ | blocker | TL |
| G1-03 | Bảng sự kiện và hành động chung: một quy ước tên, đủ payload, đủ nơi phát và nơi nghe; ánh xạ kết cục trận của BA-2 sang trình diễn | Mọi sự kiện trong `design/GAME_FEEL.md` mục 3, `design/COMBAT_PRESENTATION.md` mục 2, `features/story-quests/design.md` mục 8, `features/naval-combat/design.md` mục 6 có đúng một tên cuối hoặc bị bỏ có lý do | blocker | TL |
| G1-04 | `node --test T/unit/contract.test.mjs`: import mọi module `sys/`, `data/`, `i18n/` trong Node khi không có `window`, `document`, `localStorage` | 0 lỗi import; 0 lần dùng `Math.random`, `Date.now`, `performance` trong module luật | blocker | TL |
| G1-05 | Lược đồ lưu có số phiên bản, hàm nâng cấp, giá trị mặc định, thời điểm lưu, và luật khôi phục khi đóng thẻ trên biển | Viết đủ; nêu rõ `voyageIndex` và `encounterImmune` được lưu trước hay sau khi tăng | major | TL |
| G1-06 | Từng dòng trong `qa/TEST_STRATEGY.md` mục 4 | Mọi yêu cầu bắt buộc được đáp ứng hoặc có phương án thay thế QA đồng ý | major | TL |
| G1-07 | Ngân sách dung lượng: tổng ≤ 300 KB sau gzip (mức 6, nén từng file rồi cộng) và ≤ 750 KB chưa nén. Phần từng luồng sau gzip, KB: S1 60, S2 17, S3 17, S4 40, S5 25, S6 18, S7 18, S8 21, S9 42, S10 39; riêng `fx/` ≤ 30. Điều phối viên quyết ngày 2026-12-23, sau khi code đã vượt mức 600 KB cũ, vì trang gửi file đã nén; không framework, không bước build, không gọi mạng | Có bảng chia và cách đo | major | TL |

## 4. G2: Khung lõi

**Điều kiện vào:** G1 PASS; luồng 1 báo xong. Chín luồng còn lại chỉ bắt đầu ghép sau G2.

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G2-01 | `node T/e2e/smoke.mjs`: mở `index.html?lang=en` trên Chrome headless ở 5 khung kiểm | `ready` trong 5 giây; 0 lỗi console, 0 ngoại lệ, 0 yêu cầu 404 | blocker | Luồng 1 |
| G2-02 | Cùng lệnh, chạy trong trang có iframe dùng đúng `sandbox` của `src/site/data/arcade.ts` | Chạy như G2-01; không gọi `alert`, `confirm`, `prompt`; trước lần bấm đầu tiêu điểm không nhảy vào iframe, trang chứa không cuộn | blocker | Luồng 1 |
| G2-03 | `node T/e2e/nav.mjs`: đi qua đủ 12 màn hình và 4 lớp phủ (bản tạm được phép), mở và đóng, quay lại | Mọi ID mở được; đóng lớp phủ trả tiêu điểm về nút đã mở | blocker | Luồng 1 |
| G2-04 | `node --test T/unit/store.test.mjs`: kho trạng thái từ chối hành động sai; sự kiện tới đúng nơi nghe; một nơi nghe ném lỗi không làm hỏng nơi khác | 100% qua | blocker | Luồng 1 |
| G2-05 | `node --test T/unit/static.test.mjs`: không file `.png .jpg .webp .svg .woff* .mp3 .ogg .wav`; không URL ngoài trừ không gian tên SVG; không `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`; mọi khoá lưu bắt đầu bằng `milaan.haggleHarbor.`; `index.html` có `noindex` và `viewport-fit=cover` | 0 vi phạm | blocker | Chủ file |
| G2-06 | `?lang=` lần lượt 7 mã và một mã lạ | `document.documentElement.lang` đúng (`zh` thành `zh-Hans`); mã lạ dùng `en` | major | Luồng 1 |
| G2-07 | Chặn `localStorage` (getter ném lỗi) rồi chơi qua 3 màn hình | Không treo, hiện `common.save_failed` đúng một lần | major | Luồng 1, 2 |

`gate.mjs G2` chạy thêm S1-1 và S1-C4 (khung chung ở 5 khung, 7 ngôn ngữ và chữ dài thêm 40%). Lỗi ở hai mục này cũng chặn G2.

## 5. G3: Từng luồng dev

**Điều kiện vào mỗi luồng:** G2 PASS; luồng báo xong; `git diff --name-only` chỉ có file của luồng đó.
Phân luồng theo `tech/DEV_STREAMS.md` (bản chốt). Khác với đề xuất cũ: `screen_captain_select` ở luồng 2, `data/ports.js` ở luồng 4, số liệu khế ước trong `data/trust.js` ở luồng 6, `i18n/names.js` ở luồng 7, `screen_encounter` ở luồng 8, âm thanh ở `fx/audio.js` luồng 9.

- Test của dev chỉ nằm ở `T/dev/sN.test.mjs`. Mọi file khác trong `T/` là của QA.
- Test bị `skip` vì cần luồng khác thì ghi tên vào báo cáo và **chuyển sang G4**, không tính là đạt.
- Luồng 1 chấm hai lần: giai đoạn A gồm G2 và S1-1; giai đoạn B gồm S1-2, chạy lúc vào G4 vì cần chợ thật.
- Cây làm việc chưa commit thì `git diff` không thấy file mới. Khi đó Sn-C1 so mã băm: `sha256sum -c docs/games/haggle-harbor/qa/reports/evidence/G2-baseline.sha256` từ gốc repo; mốc được ghi lại sau mỗi gate PASS.

### 5.1 Mục chung cho mọi luồng (`Sn` là số luồng, ví dụ `S3-C1`)

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức |
|---|---|---|---|
| Sn-C1 | `git diff --name-only <gốc>` so với `tech/DEV_STREAMS.md` | 0 file ngoài quyền sở hữu | major |
| Sn-C2 | `node --test T/unit/*.test.mjs` và G2-01, G2-05 | 100% qua | blocker |
| Sn-C3 | Tiêu chí nghiệm thu kiểm được trong `design.md` của các tính năng thuộc luồng; mỗi tiêu chí một dòng bằng chứng | 100% đạt, trừ tiêu chí cần ghép luồng khác thì ghi rõ chuyển sang G4–G6 | major |
| Sn-C4 | Chỉ luồng có màn hình. Màn hình của luồng ở 318×478 và 1280×720, tiếng Anh và tiếng Việt: `node T/e2e/layout.mjs --stream n` | `scrollWidth ≤ innerWidth`; nút chính thấy được; vùng bấm ≥ 44×44 | major |
| Sn-C5 | Module của luồng đã bỏ `STUB` và không còn import `core/stubs.js`. Chữ hiển thị đều lấy từ khoá; file chữ của luồng đủ 7 ngôn ngữ (`node --test T/unit/i18n.test.mjs`) | 0 chữ viết cứng, 0 khoá thiếu hoặc trống | major |

### 5.2 Mục riêng

| ID | Luồng | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức |
|---|---|---|---|---|
| S1-1 | 1 Lõi | Phím theo `design/UI_COMPONENTS.md` mục 4: 1–5 dock; trong trận 1–3 thế trận, 4–6 chiêu, J thả hàng; Esc đúng 4 trường hợp | 100% đúng, dùng `event.code`; tắt được phím một ký tự | major |
| S1-2 | 1 Lõi, giai đoạn B | Chạy lúc vào G4. Bấm một nút giao dịch 20 lần trong 1 giây | Mỗi lần được nhận là một giao dịch hợp lệ; tiền và khoang không âm; không mất tiêu điểm | blocker |
| S2-1 | 2 Thời gian, lưu | Unit: 3 pha xoay đúng thứ tự và độ dài của BA-1 qua 200 ngày | Khớp bảng 100% | blocker |
| S2-2 | 2 Thời gian, lưu | Lưu rồi nạp ở 1.000 trạng thái ngẫu nhiên; bản lưu phiên bản cũ; JSON hỏng; thiếu trường; ID lạ | Nạp lại giống hệt; bản hỏng hiện `shell.save_broken`, không ném lỗi; bản lưu ≤ 20 KB | blocker |
| S2-3 | 2 Thời gian, lưu | `screen_captain_select` và `overlay_settings`: chọn đủ 3 thuyền trưởng bằng chuột và phím; đổi từng cài đặt rồi tải lại trang | Đúng số của `data/captains.js`; cài đặt có hiệu lực ngay, ghi ngay và còn sau khi tải lại | major |
| S3-1 | 3 Kinh tế, chợ | Unit: giá và trượt giá khớp ví dụ của BA-1; số trên nút bằng số bị trừ hoặc cộng | 100% khớp | blocker |
| S3-2 | 3 Kinh tế, chợ | 10.000 chuỗi mua bán ngẫu nhiên; mua rồi bán ngay tại chỗ | Tiền ≥ 0, 0 ≤ khoang ≤ sức chứa, số nguyên; mua–bán tại chỗ không bao giờ có lãi | blocker |
| S4-1 | 4 Hình, bến | Script: mọi ID thực thể trong GLOSSARY vẽ ra SVG hợp lệ, không `undefined`/`NaN`; ID lạ trả bản vẽ tạm | Đủ 92 hình của `design/ASSET_LIST.md`; 0 ném lỗi; thư viện ≤ 45 KB; đặt cạnh `qa/reference/style-sheet.png` không khác về hình dáng và màu | major |
| S4-2 | 4 Hình, bến | Sổ: giá, ngày ghi, giá cũ, bến chưa ghé khớp trạng thái; thẻ gợi ý ở Bến đúng thứ tự ưu tiên | 100% khớp trên 8 trạng thái mẫu | major |
| S5-1 | 5 Hải đồ, hành trình | Unit: số ngày và phí của 7 tuyến × 2 chiều × 3 pha, và chuyến vắt qua lúc đổi pha | Khớp bảng BA-1; số hiện trên Hải đồ bằng số bị trừ | blocker |
| S5-2 | 5 Hải đồ, hành trình | Bỏ qua hành trình ở mọi thời điểm sau 250 ms; ẩn thẻ giữa chừng | Kết quả giống xem hết; không bỏ qua mất chạm trán | blocker |
| S6-1 | 6 Chữ Tín, khế ước | Unit: 4 mẫu khế ước, mỗi mẫu nhận, xong, trễ hạn; đúng ngày hạn và trễ 1 ngày; mua chịu, trả, trễ nợ | Tiền, Chữ Tín, bậc đúng bảng; không thưởng hai lần | blocker |
| S6-2 | 6 Chữ Tín, khế ước | 0 đồng, khoang trống, ở từng bến đã mở, cả 3 pha | Luôn có Ký Gửi nhận được và nhổ neo được | blocker |
| S7-1 | 7 Thuyền, xưởng | Unit: 3 thuyền × 12 bước nâng cấp; sửa một phần; đổi thuyền khi khoang đang nhiều hàng | Khớp bảng BA-1, một quy tắc làm tròn duy nhất; nâng cấp giữ nguyên khi đổi | major |
| S7-2 | 7 Thuyền, xưởng | `i18n/names.js`: 84 tên × 7 ngôn ngữ, đối chiếu `GLOSSARY.md` | 84/84, tên tiếng Anh và tiếng Việt trùng `GLOSSARY.md` | major |
| S8-1 | 8 Luật chạm trán, trận | `mulberry32(12345)` và 5 vector ở `balance/COMBAT_TABLES.md` mục 8 | Khớp tuyệt đối | blocker |
| S8-2 | 8 Luật chạm trán, trận | `features/sea-encounters/design.md` mục 9 (1–11) và `features/naval-combat/design.md` mục 8 (1–9), trừ tỉ lệ thắng (G5) | 100% đạt | blocker |
| S8-3 | 8 Luật chạm trán, trận | `screen_encounter`: mọi trạng thái ở `design/SCREEN_SPECS.md` mục 9, gồm trận trùm và Thương Lượng trả bằng hàng | Số trên nút bằng `encounterQuote` và bằng số bị trừ; 3 lựa chọn và Thả Hàng bấm được bằng chuột và phím | blocker |
| S9-1 | 9 Trình diễn, âm thanh | Cùng seed và lệnh, chạy không trình diễn, đủ trình diễn, giảm chuyển động | Danh sách sự kiện và trạng thái cuối giống hệt | blocker |
| S9-2 | 9 Trình diễn, âm thanh | Đúng 12 công thức tiếng; phát đúng tình huống ở `design/AUDIO_DIRECTION.md` mục 3 (đọc nhật ký gọi `audio.play`); tắt tiếng thì không tạo `AudioContext` | 12/12 tiếng có ít nhất một nơi phát thật; 0 lỗi khi thiếu Web Audio | major |
| S9-3 | 9 Trình diễn, âm thanh | **Có tiếng thật, không chỉ có lời gọi.** `node T/e2e/audio.mjs`: dựng từng công thức bằng `OfflineAudioContext` trong Chrome và đo đỉnh, RMS; rồi bấm chuột thật trong game, đo đầu ra chung bằng `AnalyserNode`; lặp lại khi tắt tiếng và khi âm lượng 0 | 12/12 tiếng có đỉnh từ −20 tới dưới 0 dBFS, lệch bảng đo ở `design/AUDIO_DIRECTION.md` mục 4 ≤ 3 dB; sau lần bấm đầu `AudioContext` là `running` và đầu ra khác 0; tắt tiếng hoặc âm lượng 0 thì đầu ra bằng 0. Người vẫn phải nghe: U-03 | major |
| S10-1 | 10 Cốt truyện | `features/story-quests/design.md` mục 9. Unit: 6 nhiệm vụ × 3 thuyền trưởng × 2 kết thúc (`win`, `settled`) bằng chuỗi sự kiện giả; tải lại ở mọi trạng thái | Kết thúc ở `free_trade`; luôn đúng một nhiệm vụ `active` hoặc `ready`; 36 câu ở lối đánh, 38 câu ở lối dàn xếp, mỗi câu phát một lần; hai lối thưởng như nhau | blocker |
| S10-2 | 10 Cốt truyện | Hàm tính bước hướng dẫn với 7 tình huống ở `features/onboarding-tutorial/design.md` mục 4; Bỏ qua ở từng bước | 100% đúng; không hiện lại sau tải trang | major |

## 6. G4: Ghép nối và chơi trọn

**Điều kiện vào:** G3 PASS cả 10 luồng; S1-2 PASS; không module nào còn xuất `STUB`, không file nào import `core/stubs.js`; mọi test từng bị `skip` đã chạy và qua.

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G4-01 | `node T/e2e/campaign.mjs --captain <id> --ending <fight\|pact>`: chơi từ Tiêu đề tới Buôn Tự Do **bằng cách bấm giao diện thật**, không dùng `setState` | 6/6 lượt (3 thuyền trưởng × 2 kết thúc) tới cảnh kết rồi Buôn Tự Do; 0 lỗi console | blocker | TL |
| G4-02 | Unit: bot chơi trọn chiến dịch qua cổng hành động chung, 300 seed × 3 thuyền trưởng × 2 kết thúc, có thua và cạn tiền | 0 bế tắc, 0 ngoại lệ, 0 trạng thái sai bất biến | blocker | TL |
| G4-03 | Tải lại trang ở: Chợ, Hành trình, Chạm trán, giữa trận, Kết quả, giữa hội thoại, ngay sau `win` với trùm, ngay sau `settled` | Khôi phục đúng luật G1-05; không mất và không nhân đôi tiền, hàng, thưởng | blocker | Luồng 2, TL |
| G4-04 | Thua trận thường, thua trùm, dàn xếp với trùm, quay đầu trước trùm, Rút Lui, hết giờ, địch bỏ chạy | Bến đến, tiền, hàng, thân đúng `features/sea-encounters/design.md` mục 5–7; hàng niêm phong không đổi | blocker | Luồng 8, 9 |
| G4-05 | Giao xong khế ước làm lên bậc đúng lúc trả nhiệm vụ và mở bến | Hàng đợi đúng thứ tự TL chốt; mỗi thông báo hiện một lần | major | TL |
| G4-06 | Bộ đếm nội dung: `node --test T/unit/counts.test.mjs` | Khớp 100% `GLOSSARY.md` mục 15 | major | Chủ dữ liệu |
| G4-07 | Người mới (hoặc QA chưa đọc hướng dẫn thao tác) chơi 5 phút đầu, ghi màn hình | Mua lần đầu < 1 phút; bán có lãi < 2 phút, tính theo người chơi đọc đủ để đi tiếp (thời gian đọc hết mọi chữ thì ghi lại, không chặn gate); không phải hỏi "làm gì tiếp". **Làm theo lời khuyên của chính game** (bến chọn sẵn trên Hải đồ, thẻ gợi ý, câu gợi ý trong trận) **không bao giờ làm mất khế ước đã nhận**, và không khoá mất cách mà lời khuyên cần. Phần tự động: `node T/sim/advice.mjs` và `T/unit/advice.test.mjs`, 0 lỗi; không thay được người thử | major | DS-UX, TL |
| G4-08 | Chơi khám phá 30 phút, tập trung bấm nhanh, xoay khung, mở lớp phủ chồng nhau, ẩn thẻ | 0 lỗi `blocker`/`major` mới | blocker | Chủ file |
| G4-09 | **Nguyên bản, phần sản phẩm.** Đối chiếu mọi tên hiển thị với `GLOSSARY.md`, thoại với `narrative/DIALOGUE_SCRIPT.md`, hình với `design/ASSET_LIST.md` và `qa/reference/style-sheet.png`, tiếng với `design/AUDIO_DIRECTION.md`; tìm trong `GAME/` tên game tham khảo và hãng của nó | Mọi thứ truy được về tài liệu của dự án; 0 lần nhắc game hoặc hãng khác; 0 mã, hình, tiếng chép từ ngoài | blocker | TL, PM |
| G4-10 | Trong các lượt G4-01, ghi đỉnh đầu ra âm thanh chung quanh mỗi lần phát | Cả 12 tiếng đều được phát trong lúc chơi thật và có tín hiệu khác 0. Người vẫn phải nghe: U-03 | major | Luồng 9 |

## 7. G5: Cân bằng trên code thật

**Điều kiện vào:** G4 PASS. Dùng module thật trong `GAME/`, không dùng bản mô phỏng riêng của BA. Lệnh: `node T/sim/run.mjs <tên>`; mỗi lần in seed, số mẫu và kết quả.

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G5-01 | Bot buôn tham lam, 200 chuyến × 200 seed | Tiền và khoang không âm, 0 bế tắc; đồng/ngày của bot tham lam, trung bình các seed, trong dải ở `balance/ECONOMY_TABLES.md` mục 10: `ch1` 18–38, `ch2` 60–125, `free_trade` 170–270. **Dải tạm** (điều phối viên quyết 2026-12-23): suy từ bot của BA-1, chưa đo trên code thật; lần chạy G5 đầu tiên phải xác nhận hoặc đề nghị BA-1 chỉnh, có ghi lý do | blocker | BA-1 |
| G5-02 | Bot lặp một tuyến, cho từng tuyến trong 7 tuyến | Lãi trung bình 10 chuyến cuối thấp hơn 10 chuyến đầu; thấp hơn bot đổi tuyến | major | BA-1 |
| G5-03 | Tìm vòng tiền không rủi ro: mua bán tại chỗ, mua chịu, đổi thuyền qua lại, sửa, khế ước | Không vòng nào có lãi mà không tốn ngày hoặc rủi ro | blocker | BA-1 |
| G5-04 | 20 chuyến đầu của bot tốt nhất, 200 seed | Tuyến lãi nhất đổi ≥ 3 lần ở ≥ 80% seed | major | BA-1 |
| G5-05 | Tỉ lệ thắng và thời gian trận: 1.000 trận mỗi thuyền trưởng mỗi cặp, bot "vừa tay" | Đúng bảng "Dải cho test tự động" ở `balance/COMBAT_TABLES.md` mục 9, gồm bot thụ động, chênh lệch của Khôi và trung vị 12–38 giây (Ghe Cướp Rạn 17,5 giây là đã duyệt); không trận nào quá 450 tick | major | BA-2 |
| G5-06 | Bot giữ một thế trận so với bot đổi thế, ở các cặp của bảng "Một thế trận có trội không" trong `balance/COMBAT_TABLES.md` mục 9 | Đổi thế thắng nhiều hơn mọi thế cố định | major | BA-2 |
| G5-07 | Tần suất chạm trán 20.000 lần mỗi tuyến × pha | Lệch công thức ≤ 1 điểm phần trăm | major | Luồng 8 |
| G5-08 | Nhịp chiến dịch của bot vừa tay: số chuyến và thời gian ước tính, quy đổi 1,2 phút mỗi chuyến như `balance/ECONOMY_TABLES.md` mục 11 | Trung vị Chương 1 khoảng 8–12 phút, cả chiến dịch khoảng 25–40 phút khi đi thẳng theo truyện, sai số cho phép 25%; tiền thưởng mỗi nhiệm vụ ≤ 5 × `T` tham chiếu của chương (80 / 250 / 600), **không** đo bằng lãi thật của bot (điều phối viên quyết 2026-12-23) | major | BA-1, BA-2 |
| G5-09 | **Không kết thúc nào là ngõ cụt.** 300 seed × 3 thuyền trưởng, từ `q_ch2_03` `active`: (a) chỉ đánh; (b) chỉ dàn xếp; (c) thua trùm 5 lần rồi dàn xếp; (d) đủ 5 bến `trust_regular` rồi vẫn đánh; (e) đủ 5 bến rồi để một bến tụt bậc; (f) bắt đầu với 0 đồng, khoang trống, Chữ Tín thấp nhất có thể | 100% lượt tới `free_trade` trong 120 chuyến; tiền thưởng và Chữ Tín thưởng của hai lối bằng nhau; ở (e) lối dàn xếp vẫn mở. In phân bố số chuyến của từng lối | blocker | BA-1, BA-2 |

## 8. G6: Ngôn ngữ, tiếp cận, hiệu năng, co giãn

**Điều kiện vào:** G5 PASS. Năm khung: **318×478, 360×640, 740×312, 740×360, 1280×720**. Bảy ngôn ngữ: `en vi zh fr th ja ko`.

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G6-01 | `node --test T/unit/i18n.test.mjs`: tập khoá, khoá trống, chỗ điền, tổng khoá | 7 ngôn ngữ cùng tập khoá; ≤ 345; tựa luôn là "Haggle Harbor" | blocker | Chủ file chữ |
| G6-02 | Chất lượng dịch: QA đọc toàn bộ tiếng Việt; với 5 ngôn ngữ còn lại, một phiên AI độc lập dịch ngược sang tiếng Anh rồi so nghĩa từng khoá | 0 sai nghĩa ở nút, số, điều kiện, cảnh báo; tên thực thể nhất quán. Báo cáo ghi rõ chưa có người bản ngữ duyệt | major | Chủ file chữ |
| G6-03 | `node T/e2e/layout.mjs --all`: 16 màn hình và lớp phủ × 5 khung × 7 ngôn ngữ, cộng chữ tiếng Anh dài thêm 40% | 0 tràn ngang, 0 chữ bị cắt ngoài ba chỗ được phép, 0 nút bị che | major | Chủ màn hình |
| G6-04 | Cùng lệnh: đo mọi phần tử bấm được | ≥ 44×44 px, cách nhau ≥ 4 px, chữ ≥ 13 px | major | Chủ màn hình |
| G6-05 | `node T/e2e/keyboard.mjs`: mua, đi, bán, một khế ước, một trận, chỉ bằng bàn phím; rồi tắt phím tắt và làm lại bằng Tab/Enter | Làm được hết; luôn thấy viền tiêu điểm; không kẹt tiêu điểm | major | Luồng 1 |
| G6-06 | Cây trợ năng qua CDP trên 16 màn hình và lớp phủ | Mọi nút có tên; một `<h1>` mỗi màn hình; lớp phủ là `dialog`; phần dưới `inert` | major | Chủ màn hình |
| G6-07 | Tính lại tương phản từ CSS thật, 3 pha gió | Chữ ≥ 4,5:1; viền và tiêu điểm ≥ 3:1; mọi nghĩa bằng màu có hình hoặc chữ | major | DS-ART, luồng 1 |
| G6-08 | `prefers-reduced-motion` và công tắc trong game | Không dịch chuyển, rung, hạt, lặp vô hạn; vẫn chơi trọn vòng | major | Luồng 9 |
| G6-09 | Dung lượng `GAME/`; tải lạnh qua HTTP/2 (như nginx của trang), có nén, giả lập 4 Mbps, độ trễ 100 ms, CPU chậm 4 lần | ≤ 300 KB sau gzip và ≤ 750 KB chưa nén (xem G1-07; ngưỡng thời gian giữ nguyên, QA tự đo); bấm được trong ≤ 2 giây | major | TL |
| G6-10 | Trận 45 giây ở 360×640, CPU chậm 4 lần, `dpr` 2 | Trung vị ≥ 55 khung/giây; 95% khung ≤ 20 ms; sau 20 trận bộ nhớ tăng < 10 MB sau khi thu gom | major | Luồng 9 |
| G6-11 | Ẩn thẻ giữa trận 30 giây | Tick, tiếng, `requestAnimationFrame` dừng; quay lại thấy `overlay_settings` | blocker | Luồng 9 |
| G6-12 | Chạm thử trên ít nhất một điện thoại thật và một trình duyệt không phải Chromium | Chơi được một vòng buôn và một trận, có tiếng. Đây là U-02: chưa có người làm thì mục này FAIL, cho tới khi người dùng chấp nhận rủi ro bằng văn bản | major | TL |

## 9. G7: Lên trang và phát hành

**Điều kiện vào:** G6 PASS; đã đăng ký game vào trang. Máy kiểm phải chạy `npm ci` trước.
Trang đòi các điều sau (đọc từ `scripts/verify.ts`, `.github/workflows/ci.yml`, `src/app/[lang]/(site)/play/[game]/page.tsx`, `src/site/lib/player-client.ts`).

| ID | Kiểm gì, cách kiểm | Ngưỡng đạt | Mức | Trả về |
|---|---|---|---|---|
| G7-01 | Các bước của CI: `npm run typecheck`, `npm run lint`, `npm run validate`, `npm run build` | Mã thoát 0 cả bốn; 0 lỗi mới so với `master`. ESLint bỏ qua `public/` nhưng có quét `scripts/` | blocker | Luồng 1, TL |
| G7-02 | `npm run db:dev`, `npm run db:players`, `npm run db:seed`, `npm run start`, rồi `npm run verify -- http://localhost:3000` | In `All passed.` | blocker | Luồng 1, TL |
| G7-03 | `node T/site-check.mjs`: `arcade.ts` có `game('haggle-harbor', 'Haggle Harbor', 'arcade')`; `messages.json` có `arcade.games['haggle-harbor']` (`tag`, `desc`) ở 7 ngôn ngữ; `arcade-games.json` có `intro`, đúng 3 `howTo`, đúng 3 `features` ở 7 ngôn ngữ | Đủ; chữ khớp số thật trong game (5 bến, 10 hàng, phím 1–6…); không còn `{gameTitle}` | blocker | Luồng 1 |
| G7-04 | Trang `/play/haggle-harbor/` và 6 bản ngôn ngữ: iframe `/playable/haggle-harbor/index.html?lang=<mã>`, dữ liệu `VideoGame`, canonical, hreflang, có trong sitemap, `llms.txt`, `llms-full.txt` | 7/7 trang đạt (phần lớn do G7-02 kiểm); game chạy trong iframe của trang thật | blocker | Luồng 1 |
| G7-05 | Ảnh bìa `public/media/arcade/haggle-harbor.jpg` | JPEG 1200×630, ≤ 110 KB, dựng từ hình của game, tựa đúng, nhìn rõ ở cỡ thẻ | major | DS-ART, luồng 4 |
| G7-06 | Toàn khung trên trang thật: Esc khi có lớp phủ chỉ đóng lớp phủ; Esc ở Tiêu đề thoát toàn khung; nút ✕ của trang luôn thoát | 100% đúng | major | Luồng 1 |
| G7-07 | Đăng nhập, chơi, mở ở hồ sơ trình duyệt khác | Chiến dịch, cài đặt, kỷ lục khôi phục đúng; gói lưu `/api/saves/haggle-harbor` trả 200, dưới 64 KB | blocker | Luồng 2 |
| G7-08 | Bảng xếp hạng Gia Sản (bắt buộc): `leaderboards.ts` có `'haggle-harbor': best('milaan.haggleHarbor.best', 10_000_000)`. Thử trong game với Gia Sản 1, 9.999.999, 10.000.000 và 10.000.001; gửi thẳng điểm vượt trần tới trang | Game ghi `min(net_worth, 10.000.000)` là số nguyên dương, không giảm; điểm hợp lệ lên bảng; điểm vượt trần gửi thẳng bị trang từ chối | major | Luồng 1, BA-1 |
| G7-09 | Bản phát hành: không `?debug` thì `window.__hh` không tồn tại; 0 `console.log`; `?debug=1` không ghi khoá lưu và kỷ lục thật | 0 vi phạm | major | TL |
| G7-10 | Trang khác không hỏng: `git diff --stat master` ngoài `GAME/`, `docs/`, `T/`; mở 3 game cũ bất kỳ | Chỉ có các file đăng ký dự kiến; 3 game cũ chạy bình thường | blocker | TL |
| G7-11 | Sổ lỗi và việc còn mở cho người dùng | 0 `blocker`, 0 `major`; mọi `minor` đã sửa hoặc được chấp nhận bằng văn bản; U-01, U-02, U-03 có kết quả thật hoặc người dùng chấp nhận rủi ro bằng văn bản | blocker | Điều phối viên |
