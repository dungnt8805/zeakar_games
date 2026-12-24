# DEV_STREAMS: Haggle Harbor

> Chủ: TL. Mỗi mục 3.x là một bản giao việc tự đủ. Đường dẫn code tính từ `public/playable/haggle-harbor/`, tài liệu từ `docs/games/haggle-harbor/`. `T/` = `scripts/haggle-harbor/`.

## 1. Thứ tự chạy

1. **Luồng 1, giai đoạn A:** lõi và khung, tới khi G2 PASS.
2. **Luồng 2–10 cùng lúc.** Không luồng nào chờ luồng khác: hàm chưa làm đã có bản tạm đúng chữ ký.
3. **Luồng 1, giai đoạn B:** ghép, sửa lỗi ghép thuộc lõi, rồi đăng ký với trang (chỉ sau G6). Lỗi trong file của luồng nào trả về luồng đó.

## 2. Luật chung cho mọi luồng

Đọc trước: `tech/ARCHITECTURE.md`, `tech/DATA_SCHEMA.md`, `features/localization/design.md` mục 2, `design/UI_COMPONENTS.md`, `design/UI_TOKENS.md`, rồi JSDoc của các module mình dùng.

1. Chỉ sửa file của mình ở mục 4. Không thêm file mới; cần thì xin TL. Không commit.
2. Giữ nguyên tên và chữ ký đã xuất. Được thêm hàm nội bộ, và thêm hàm xuất chỉ dùng trong luồng mình. Cần đổi chữ ký, ID, sự kiện, hành động hay khoá chữ: dừng và báo TL.
3. Việc đầu tiên: điền file `data/` của mình từ bảng BA, vì luồng khác đọc số đó.
4. Việc cuối cùng ở mỗi file: xoá `export const STUB = true` và mọi import từ `core/stubs.js`.
5. **Test của dev** ở `T/dev/sN.test.mjs`, chạy bằng `node --test scripts/haggle-harbor/dev/sN.test.mjs`. **Mọi file khác trong `T/`** (`gate.mjs`, `doc-check.mjs`, `site-check.mjs`, `lib/`, `unit/`, `sim/`, `e2e/`) là của QA: chỉ chạy, không sửa. QA cũng không sửa `T/dev/`.
6. Test cần module của luồng khác: `test('…', { skip: mod.STUB }, …)`. Bị `skip` thì ghi rõ trong báo cáo; tiêu chí đó chuyển sang G4.
7. Dịch file chữ của mình đủ 7 ngôn ngữ.
8. Mọi luồng phải qua `Sn-C1` tới `Sn-C5` của `qa/QUALITY_GATES.md`; mục "Nghiệm thu" dưới đây chỉ ghi phần riêng. `Sn-C4` chỉ áp dụng cho luồng có màn hình.
9. Tài liệu mâu thuẫn hoặc thiếu: chọn cách ít bất ngờ nhất, ghi `[ASSUMPTION]` trong báo cáo, không sửa tài liệu.
10. **Nguyên bản.** Tự viết mọi dòng code, chữ, hình và tiếng. Không chép, không phỏng theo và không tra cứu nội dung của game khác: tên, câu chữ, hình, âm thanh, bản đồ, con số, mã nguồn. Không dán code có giấy phép từ nơi khác. Tài liệu trong `docs/games/haggle-harbor/` là nguồn duy nhất.
11. **Dung lượng:** trần nén gzip từng luồng ở ARCHITECTURE mục 10; lệnh ở `TEST_PLAN` mục 2 in phần đã dùng.
12. **Dọn chương trình mình mở:** chỉ dừng máy chủ, trình duyệt do chính mình bật, theo ID.

### 2.1 Làm màn hình một mình

```
node --input-type=module -e "import { serve, GAME_URL } from './scripts/haggle-harbor/lib/cdp.mjs'; const s = await serve(); console.log(s.origin + GAME_URL + '?debug=1&seed=1&lang=en&screen=screen_port')"
```

Chạy nền từ gốc repo; máy chủ phục vụ `public/` ở cổng trống và in địa chỉ. Đổi `screen=<id>`, thêm `&overlay=<id>`, `&pseudo=1`, `&fx=0` khi cần. Debug dùng bộ nhớ trong, không chạm bản lưu thật. Chụp và bấm tự động: `launch()` cùng file.

- `screen=` tự mở chiến dịch của `captain_mai`; bốn màn trên biển có sẵn một chuyến mẫu. `overlay_dialogue` mở cảnh `start` của `q_ch1_01`.
- Cần trạng thái khác: `s = structuredClone(__hh.getState())`, sửa, `__hh.setState(s)`. Các lệnh khác của `window.__hh`: đầu file `core/debug.js`.
- Hành động của luồng chưa xong trả `notReady` và hiện thông báo lỗi; bản tạm khác trả giá trị rỗng. Màn phải vẽ được với cả hai, không ném lỗi.
- `setState` và `screen=` đưa danh sách sự kiện rỗng vào `update`. Màn đọc sự kiện (`screen_voyage`, `screen_result`) phải vẽ được bản tối thiểu từ `state.voyage`; phần tính chữ và số từ sự kiện tách thành hàm thuần để test trong Node.

### 2.2 Mẫu chung của màn hình

`mount(el, ctx, params)` trả `{ update, focusTarget, destroy }`, có thể thêm `onKey(code, event)`, `onEscape()`, `pause()`, `resume()` (kiểu `ScreenInstance` trong `core/types.js`).

- `el` do router tạo sẵn, đã có `data-screen` hoặc `data-overlay`. Mỗi màn có đúng một `<h1>`, lớp phủ một `<h2>`. Dựng DOM trong `mount`, điền dữ liệu trong `update`; `update` chạy ngay sau `mount` và sau mỗi hành động.
- Điều khiển lấy từ `ui/widgets.js`: `h`, `svg`, `button`, `segment`, `tabs`, `stepper`, `toggle`, `meter`, `card`, `reasonText`, `reveal`, `announce`. Mỗi thành phần trả `{ el, set }`; đổi dữ liệu bằng `set`, không dựng lại, để giữ tiêu điểm. Không tự phát tiếng bấm; nút có tiếng riêng đặt `quiet: true`. Nút hai bước dùng `confirm`.
- Nút bị khoá: đưa thẳng `Reject` từ luật vào `blocked`. Không tự viết lại luật trong giao diện.
- Chuyển màn sau hành động là việc của router. Chỉ gọi `router.go` cho việc người chơi tự chuyển màn. Muốn diễn xong rồi mới chuyển: trả Promise từ `update`, dưới 4 giây.
- `onKey` nhận `event.code`, trả `true` khi đã xử lý; phím tắt bấm chính nút trên màn (`el.click()`). Khi tắt phím tắt, phím chữ và số không tới `onKey`.
- `destroy` gỡ mọi thứ gắn ngoài `el`: hàm dừng của `ctx.loop.start`, `ctx.bus.on`, nghe trên `window`, bộ hẹn giờ.
- Chuyển động: `fx.motion`, `fx.reduced()`; trong CSS viết dưới `:root:not([data-still])`. Màn thử ở cả năm khung `FRAMES` trong `lib/cdp.mjs`.

Báo cáo gồm: file đã sửa, kết quả từng tiêu chí kèm lệnh, dung lượng so với trần, giả định, việc còn chờ luồng khác.

## 3. Mười luồng

### 3.1 Luồng 1 — Lõi, khung, ghép nối

- **Mục tiêu A:** mở `index.html`, đi được qua 12 màn và 4 lớp phủ bản tạm; dispatch, kho, bus, router, phím, chữ, lưu, debug và thành phần dùng chung chạy thật.
- **Mục tiêu B:** cả game chơi được từ đầu tới cuối và có mặt trên trang.
- **Đọc thêm:** `features/{ui-shell,localization,site-integration,save-settings}`, `design/{UX_FLOWS,SCREEN_SPECS,GAME_FEEL}`, `qa/TEST_STRATEGY` mục 4.
- **Dùng:** `sys/save`, `sys/market.netWorth`, `ship.statsFor`, `initQuests`, `recordPort`, `fx/`, `draw`. Đều có bản tạm nên G2 không phải chờ.
- **Cấp:** `Ctx` cho mọi màn, `ui/widgets`, `createCampaign`, `dispatch`, `checkInvariants`, `window.__hh`.
- **Lưu ý:** các file khoá (ARCHITECTURE mục 2) đã xong, không sửa. `sys/save.js` còn tạm khi chạy G2 nên G2-07 chỉ cần dải báo hiện một lần. `checkInvariants` phải bắt đúng mọi dòng ở DATA_SCHEMA mục 4.
- **Cài đặt:** làm `createSettings` ở `core/store.js` và nối vào `Ctx.settings`, `Ctx.setSettings`; `Ctx.newSeed`; `store.saveOk` (ARCHITECTURE mục 8). `ui/widgets` là nơi duy nhất phát tiếng bấm và tiếng nút khoá (mục 8.2). `ui/notices` mở `overlay_tutorial`. Router gọi `update(state, events)` ngay sau khi mount.
- **Script của QA tìm nút** bằng neo `data-tut` (`dock-market`, `dock-guild`, `dock-shipyard`, `dock-ledger`, `dock-sail`, `wind`) và bằng nhãn tiếng Anh: nút tạm dừng trên thanh trạng thái có `aria-label` đúng bằng "Pause and Settings" (`name.overlay_settings`); nút đóng dải báo, nằm ngoài mọi `[data-overlay]`, có nhãn đúng bằng "Close" (`common.close`). Các neo và nhãn này phải có ngay từ giai đoạn A.
- **Việc của giai đoạn B**, làm đúng thứ tự. Việc 1–3 mở đường cho luồng 2, 4 nên giao trước:
  1. `i18n/common.js`: thêm `common.best_worth` đủ 7 ngôn ngữ (ARCHITECTURE mục 8.5). Cùng `market.none_owned` của luồng 3, tổng là 326; QA đổi số khoá trong `unit/i18n.test.mjs`.
  2. `ui/frame.js`: thêm `shownDay()` và bảng chọn ngày ở ARCHITECTURE mục 8.3 (G4-k1), kèm test: sau đổi pha giữa đường, dải gió ở `screen_encounter`, `screen_battle`, `screen_result` không lùi về ngày nhổ neo và M32 chỉ chạy một lần.
  3. `core/state.js`: xuất `isObject` để `sys/save.js` dùng chung.
  4. `core/state.js`: bỏ bảng nhiệm vụ mặc định trong `createCampaign`, chỉ còn `quests: initQuests()`. Sửa test đi kèm.
  5. `core/keys.js`: `press()` gọi `focus({ preventScroll: true })` trên nút trước khi `click()`, để lớp phủ và Sổ trả tiêu điểm về đúng nút. Phím P hiện mở `overlay_settings` thẳng qua router, không qua `press()`: cho nó bấm nút tạm dừng (`[data-action="settings"]`) khi thanh trạng thái đang hiện; ở `screen_captain_select` giữ cách mở cũ. Kèm test đóng bằng W, P và Escape.
  6. Sửa nhỏ ở vỏ:
     - `css/base.css`: đuôi chữ dòng hai của nhãn dock không bị cắt ở 740×312 và 740×360 (G2-m7).
     - `ui/frame.js` (`placeToasts()`) và `ui/notices.js`: thông báo nổi không che ô khoang hay phần nào của thanh trạng thái ở 480×480 và năm khung chuẩn; thử bằng thông báo đổi gió giữa hành trình.
     - `main.js`: đặt `data-still` cả khi `fx=0` (ARCHITECTURE mục 8.6).
  7. Xong: không còn ai import `core/stubs.js`; TL đã xoá file ấy và dòng sở hữu của nó.
  8. Ghép và G4, làm ngay khi G3 PASS cả 10 luồng. Lệnh chạy từ gốc repo, `T` = `scripts/haggle-harbor`. Lỗi thuộc file của luồng khác thì ghi cách tái hiện (`?debug=1&seed=…`, các bước) và trả về luồng đó, không tự sửa.
     1. **Cửa vào G4** (`qa/QUALITY_GATES.md` mục 6). S1-2 làm trước tiên: ở chợ thật, bấm một nút giao dịch 20 lần trong 1 giây; mỗi lần được nhận là một giao dịch hợp lệ, tiền và khoang không âm, tiêu điểm còn nguyên. Rồi kiểm: không file nào có `STUB` hay import `core/stubs.js`; `node T/gate.mjs regress` và `node --test "T/dev/*.test.mjs"` qua hết, **không test nào bị bỏ qua**.
     2. **Test từng bị bỏ qua**, phải chạy thật và qua: khoang quá tải bị `checkInvariants` bắt (G4-s1, luồng 3 và 7); bến chưa mở bị bắt (G4-s2, luồng 4); Sổ lúc bắt đầu chiến dịch (G4-s3, luồng 4); đi tiếp bản lưu (G4-s4, luồng 2); `save-settings` mục 5 tiêu chí 3, 4, 5, 7 (G4-s5, luồng 2, 5, 8). Trong `s1.test.mjs`, chỗ nào thay hành động bằng hàm giả thì đổi sang hành động thật nếu được.
     3. **Lỗi chuyển từ G3**, kiểm lại trên bản ghép: dải gió không lùi ngày (G4-k1), Lịch Gió Mùa giữa đường (G4-k2), tiêu điểm sau W và P (G4-k3), nhãn dock (G2-m7). Danh sách mới nhất: `qa/GATE_STATUS.md`, mục "Chuyển sang G4" và "Lỗi `minor` còn mở".
     4. **Khung với tên đã dịch:** `node T/e2e/layout.mjs --stream 1` (S1-C4), xem kỹ tiếng Nhật.
     5. **G4-01 tới G4-10** theo bảng của QA. Luồng 1 dễ dính nhất ở: tải lại tại tám chỗ (G4-03), thứ tự hàng đợi khế ước, bậc, nhiệm vụ, mở bến (G4-05), bấm nhanh, xoay khung, lớp phủ chồng nhau và ẩn thẻ (G4-08). `trust-contracts` tiêu chí 7 với chạm trán bật chạy ở G4 hoặc G5 (luồng 6).
     6. **QA phải giao trước**, vì chưa có trong repo: phép kiểm S1-2, `T/e2e/campaign.mjs` (G4-01), `T/unit/counts.test.mjs` (G4-06), bot chơi trọn chiến dịch (G4-02), phép đo âm thanh (G4-10). Trong lúc chờ, luồng 1 làm mục 1–4; S1-2 tự thử trước bằng test riêng trong `s1.test.mjs`.
  9. `index.html`: `<link rel="modulepreload">` cho mọi module mà `main.js` import tới, trực tiếp hay gián tiếp, trừ chính `main.js`. Làm khi việc 7 và 8 đã chốt danh sách file, trước G6. Test trong `s1.test.mjs` tự dò import tĩnh từ `main.js` rồi so với danh sách: thiếu hay thừa đều hỏng.
  10. Đăng ký với trang theo `features/site-integration`, **chỉ sau khi G6 PASS**.
- **Nghiệm thu:** A: G2-01..07, S1-1. B: S1-2 (cần chợ thật), toàn bộ G4; rồi `site-integration` mục 5 và G7.

### 3.2 Luồng 2 — Thời gian, lưu, vỏ ngoài

- **Mục tiêu:** lịch gió mùa và phiên chợ; đọc, ghi, nâng cấp bản lưu; Tiêu đề, Chọn thuyền trưởng, Cài đặt, Lịch Gió Mùa.
- **Đọc thêm:** `features/{save-settings,monsoon-almanac,captains}`, `balance/ECONOMY_TABLES` mục 4, `design/SCREEN_SPECS` các màn tương ứng.
- **Dùng:** `store.peekSave`, `continueSave`, `saveOk`, `dispatch`, `Ctx.newSeed`, `Ctx.settings`, `Ctx.setSettings`; `checkInvariants`; `CAPTAINS` (10); `openPorts` (4); `draw.face` (4).
- **Cấp:** `sys/calendar` cho 3, 4, 5, 6, 8; `sys/save` cho 1.
- **Lưu ý:** mọi công tắc ở `overlay_settings` chỉ gọi `Ctx.setSettings({ trường: giá trị })`; không tự ghi, không tự phát sự kiện. Dòng `shell.saved` lấy ngày từ `peekSave()`; `saveOk()` là `false` thì hiện `common.save_failed`.
- **Đường đi:** Đi tiếp: `store.continueSave()` trả `true` thì `router.go('screen_port')`. Chuyến mới: nút hai bước (`confirm`) khi đã có bản lưu, rồi `router.go('screen_captain_select')`. Chọn xong: `dispatch({ type: 'campaign.start', captainId, seed: ctx.newSeed() })`, router tự sang Bến. Về màn hình đầu: `store.close()` rồi `router.go('screen_title')`.
- **Làm trước:** `sys/calendar.js`.
- **Giai đoạn B**, sau khi luồng 1 giao: `overlay_almanac` đọc ngày bằng `shownDay()` (ARCHITECTURE mục 8.3), kèm test mở lịch giữa hành trình; `screen_title` dùng `common.best_worth` (mục 8.5); `sys/save.js` bỏ `isObject` riêng, import từ `core/state.js`.
- **Nghiệm thu:** S2-1, S2-2; `save-settings` mục 5.

### 3.3 Luồng 3 — Kinh tế và chợ

- **Mục tiêu:** giá, áp lực, giao dịch, khoang hàng, Gia Sản, `screen_market`, và bot buôn tham lam để kiểm số của BA-1.
- **Đọc thêm:** `features/trading-market`, `balance/ECONOMY_TABLES` mục 1–3, 9, 12, `design/SCREEN_SPECS` màn chợ.
- **Dùng:** `calendar`, `trust.tierAt`, `creditState`, `debtAfter` (6), `routes.voyageReserve` (5), `shipStats` (7), `isOpen` (4).
- **Cấp:** `sys/cargo` cho 5–8, 10; giá cho 4, 5, 6; `netWorth` cho 1.
- **Hướng dẫn:** đặt neo `market-row` (dòng đang chọn), `market-qty`, `market-action` và `data-good` trên phần tử gốc (ARCHITECTURE mục 8.3). `tutorialStep(state, 'screen_market')` là 2 thì chọn sẵn `fish_sauce`, chế độ Mua.
- **Làm trước:** `data/goods.js`, `sys/cargo.js`.
- **Bot:** `T/dev/s3-trade-bot.mjs` in các dòng "Dải cho test tự động ở M2" của ECONOMY_TABLES mục 12; chạy đủ ở G4, vì cần 2, 5, 6, 7. Bot của QA ở `T/lib/bots.mjs` là bản độc lập.
- **Dọn trùng** ở `screens/market.js`: bỏ `bestKnown` riêng, dùng `bestKnown` của `sys/ledger.js`; bỏ phần tự dựng `needTier`, vì `creditState().blocked` đã có sẵn. Khi luồng 1 đã thêm lý do `noneOwned`: đưa `reject('noneOwned')` vào nút Bán và bỏ dòng tự ghi đè chữ `.is-reason`.
- **Nghiệm thu:** S3-1 (6 vector giá), S3-2.

### 3.4 Luồng 4 — Hình, Bến, Sổ

- **Mục tiêu:** 92 hình SVG; `screen_port`, `screen_ledger`; mở bến, thẻ gợi ý, Sổ Gió.
- **Đọc thêm:** `features/{visual-style,port-services}`, `design/{ART_DIRECTION,ASSET_LIST}`, `qa/reference/style-sheet.png`.
- **Dùng:** `bidPrice` (3), `handOverBlock` (6), `objective`, `canReport`, `sceneLines` (10), `fairAt` (2), `hullWeak` (7).
- **Cấp:** `draw` và `scenery` cho mọi màn; `isOpen`, `openPorts` cho 3, 5, 6; `recordPort`, `onEvent` cho 1, 5.
- **Lưu ý:** neo `quest-card` ở thẻ nhiệm vụ. Sổ mở đè lên màn khác; nút đóng gọi `router.close('screen_ledger')`.
- **Làm trước:** `data/ports.js`, `sys/ports.js`, rồi `art/`: chép mã có sẵn trong ASSET_LIST. Chỉ `art/draw.js` được luồng khác import.
- **Giai đoạn B**, sau khi luồng 1 giao: `screen_ledger` dùng `common.best_worth` (ARCHITECTURE mục 8.5).
- **Nghiệm thu:** S4-1, S4-2; `art/` ≤ 45 KB.

### 3.5 Luồng 5 — Hải đồ và hành trình

- **Mục tiêu:** đồ thị tuyến, ngày và phí, nhổ neo, cập bến, `screen_sea_map`, `screen_voyage` có Bỏ qua.
- **Đọc thêm:** `features/voyage-map`, ARCHITECTURE mục 5, `balance/ECONOMY_TABLES` mục 5, `design/GAME_FEEL` phần hành trình.
- **Dùng:** `calendar` (2), `riskOf`, `rollEncounter` (8), `settleVisit`, `checkDebts`, `settleArrival` (6), `recordPort`, `cargoEstimate` (4), `shipStats` (7), `CAPTAINS` (10).
- **Cấp:** `neighbors`, `travelDays`, `tripQuote`, `voyageReserve`; bốn hành động `voyage.*`.
- **Lưu ý:** hành trình bị bỏ qua vẫn phải gọi `voyage.meet` nếu có địch ở phía trước.
- **Dải gió:** `screens/voyage.js` là nơi duy nhất gọi `showDay` của `ui/frame.js` và hiện thông báo tên pha khi gió đổi (ARCHITECTURE mục 8.3). Cách đếm ngày ở cùng mục.
- **Hướng dẫn:** đặt neo `map-port`, `map-depart` và `data-port` trên phần tử gốc. `tutorialStep(state, 'screen_sea_map')` là 4 thì neo `map-port` ở `lotus_float` khi bến ấy đi thẳng được; ngoài ra neo ở bến đang chọn.
- **Làm trước:** `data/routes.js`, `sys/routes.js`.
- **CSS:** `css/voyage.css`, năm bộ chọn lồng nhau bắt đầu bằng `path` và `canvas`: thêm `&` phía trước (ARCHITECTURE mục 9).
- **Nghiệm thu:** S5-1 (7 tuyến × 2 chiều × 3 pha × 3 thuyền), S5-2.

### 3.6 Luồng 6 — Chữ Tín, khế ước, tin đồn

- **Mục tiêu:** Chữ Tín từng bến, mua chịu và nợ, bảng khế ước, tin đồn, `screen_guild_hall`.
- **Đọc thêm:** `features/{trust-contracts,port-services}` (mục 5 là tin đồn), `balance/ECONOMY_TABLES` mục 7, 8.
- **Dùng:** `cargo` (3), `midPrice`, `bidPrice` (3), `travelDays`, `neighbors` (5), `calendar` (2), `openPorts` (4), `CAPTAINS`, `objective`, `deliverQuote`, `canReport` (10).
- **Cấp:** `tierAt`, `hasTier`, `addTrust`, `creditState`, `debtAfter` cho 3, 7, 10; `settleVisit`, `checkDebts`, `settleArrival` cho 5.
- **Làm trước:** `data/trust.js`, `sys/trust.js`.
- **Còn phải sửa:** `trustDelta` là số thật sự đổi (ARCHITECTURE mục 8.4), kèm test ở 0, 3 và 98 điểm.
- **Dọn trùng** ở `screens/guild_hall.js`: bỏ `stepText` riêng, import `stepText(ctx, step)` của `screens/port.js` (luồng 4 giữ nguyên hàm ấy).
- **CSS:** `css/guild.css`, viết `& h2` thay cho `h2` lồng trong luật khác (ARCHITECTURE mục 9).
- **Nghiệm thu:** S6-1 (gồm vector sinh khế ước), S6-2.

### 3.7 Luồng 7 — Thuyền, xưởng, bảng tên

- **Mục tiêu:** chỉ số thuyền, sửa, nâng cấp, đổi thuyền, `screen_shipyard`; 84 tên ở 7 ngôn ngữ.
- **Đọc thêm:** `features/ships-upgrades`, `balance/ECONOMY_TABLES` mục 6, GLOSSARY.
- **Dùng:** `hasTier` (6), `holdUsed` (3), `core/round.statInt`, `statReal`.
- **Cấp:** `shipStats`, `statsFor` cho gần như mọi luồng; tên thực thể cho mọi luồng dịch.
- **Làm trước:** `data/ships.js`, `statsFor`, `shipStats`, rồi `i18n/names.js`.
- **Nghiệm thu:** S7-1. Phần luật nhẹ hơn các luồng khác nên nhận thêm bảng tên.

### 3.8 Luồng 8 — Luật chạm trán và hải chiến

- **Mục tiêu:** rủi ro, mãi lộ, né, thả hàng, dàn xếp, chiến lợi phẩm, thua trận; mô phỏng trận; `screen_encounter`; đo cân bằng.
- **Đọc thêm:** `features/{sea-encounters,naval-combat}`, toàn bộ `balance/COMBAT_TABLES`.
- **Dùng:** `cargo` (3), `shipStats` (7), `phaseOf` (2), `stageOf`, `pactProgress` (10), `CAPTAINS` (10), `core/rng`.
- **Cấp:** `createBattle`, `startBattle`, `stepBattle`, `inputBlock` cho 9; `riskOf`, `rollEncounter` cho 5; `STAGES.t` cho 10.
- **Ghi trạng thái:** `battle.end` đặt `flags.seenHeavyHint` khi trận chạy lại có `heavySeen`; mọi hành động phát `encounterResolved` bật `encounterImmune` và ghi `landPortId`, `towed`, `turnedBack` (ARCHITECTURE mục 5). `losses`, `metRaider`, `bossMet`, `pactReady`, `ending` là của luồng 10: chỉ đọc.
- **Làm trước:** `data/enemies.js`, `data/skills.js`, `sys/battle.js`.
- **Bot:** `T/dev/s8-balance.mjs` chạy 3 bot đánh, in bảng thắng so với dải của BA-2 (PLAN mục 5).
- **Nghiệm thu:** S8-1 (5 vector), S8-2.

### 3.9 Luồng 9 — Trình diễn trận và âm thanh

- **Mục tiêu:** `screen_battle`, `screen_result`, cảnh canvas, 12 tiếng, rung, chuyển động dùng chung.
- **Đọc thêm:** `features/audio-feedback`, `design/{COMBAT_PRESENTATION,GAME_FEEL,AUDIO_DIRECTION}`, `features/naval-combat` mục 2, 6.
- **Dùng:** `sys/battle`, `battleConfig` (8), `draw`, `scenery` (4), `core/loop`, `core/bus`. Trước khi trận thật xong: đưa danh sách sự kiện dựng tay theo `BATTLE_EVENTS` vào `createBattleScene`.
- **Cấp:** `audio`, `fx` cho mọi màn; `startDirector` cho 1.
- **Lưu ý:** công thức chạy qua `renderSound(context, destination, …)`. `audio.init` đổi `Settings` thành `{ soundOn: sound, volume: 1 }` và tự gắn mở khoá. `fx/director` nghe `settingsChanged`, bỏ qua `actionRejected`; tiếng bấm nút là của `ui/widgets` (ARCHITECTURE mục 8.2). `screen_battle` đọc `flags.seenHeavyHint`, không ghi, và mở `overlay_settings` khi thẻ bị ẩn. `screen_result` lấy số từ `encounterResolved` trong lần `update` đầu; không có sự kiện thì hiện kết cục từ `voyage.encounter` (mục 2.1). Trận chạy bằng `ctx.loop.start`; `__hh.stepBattle(n)` đẩy cùng vòng lặp ấy, nên không dùng đồng hồ khác.
- **Còn phải sửa:** cảnh kết `win`, `lose` dùng đúng hàng từ kết quả xem trước (ARCHITECTURE mục 7), không lấy thẳng `lootGoods` hay `config.cargo`; dải bậc Chữ Tín có dòng quyền lợi khi lên bậc (GAME_FEEL mục 5.2), không thêm khoá chữ.
- **Nghiệm thu:** S9-1, S9-2, S9-3; `fx/` ≤ 30 KB nén gzip.

### 3.10 Luồng 10 — Cốt truyện và người chơi mới

- **Mục tiêu:** 6 nhiệm vụ, hai kết, Buôn Tự Do, hội thoại, 6 bước hướng dẫn, số của ba thuyền trưởng, 81 khoá truyện ở 7 ngôn ngữ (file dịch dài nhất).
- **Đọc thêm:** `features/{story-quests,onboarding-tutorial,captains}`, `narrative/DIALOGUE_SCRIPT`, ARCHITECTURE mục 5, 6.
- **Dùng:** `STAGES.t` (8), `addTrust`, `hasTier` (6), `removeCargo` (3), `h`, `svg` (1), `draw.face` (4).
- **Cấp:** `stageOf`, `pactProgress` cho 8; `objective`, `deliverQuote`, `canReport` cho 4, 6; trạng thái nhiệm vụ cho `isOpen` (4); `CAPTAINS` cho 2, 5, 6, 8.
- **Ghi trạng thái:** `quests.onEvent` là nơi duy nhất ghi `metRaider`, `bossMet`, `pactReady`, `losses`, `ending` (DATA_SCHEMA mục 7). `seenHeavyHint` là của luồng 8. `overlay_tutorial` do `ui/notices` mở, tự đóng khi `tutorialStep()` là `null`, nghe `screenChanged` và `overlayChanged`. Lựa chọn trên màn đổi mà không có sự kiện, nên lớp phủ tính lại neo ở khung hình kế sau mỗi lần bấm chuột hoặc phím trong game; `selected` lấy từ `data-good`, `data-port` (ARCHITECTURE mục 8.3). Tìm phần tử có neo là lần đọc DOM ngoài `el` duy nhất được phép.
- **Làm trước:** `data/captains.js`, `data/quests.js`.
- **Nghiệm thu:** S10-1 (36 và 38 câu), S10-2.

## 4. Quyền sở hữu file

Khối máy đọc; `T/doc-check.mjs streams` và lệnh ở `tech/TEST_PLAN.md` mục 2 dùng khối này. Ngoài các file dưới đây và file của QA, không ai được tạo file.

```ownership
S1: public/playable/haggle-harbor/index.html
S1: public/playable/haggle-harbor/main.js
S1: public/playable/haggle-harbor/core/ids.js
S1: public/playable/haggle-harbor/core/events.js
S1: public/playable/haggle-harbor/core/actions.js
S1: public/playable/haggle-harbor/core/types.js
S1: public/playable/haggle-harbor/core/rng.js
S1: public/playable/haggle-harbor/core/round.js
S1: public/playable/haggle-harbor/core/catalog.js
S1: public/playable/haggle-harbor/core/state.js
S1: public/playable/haggle-harbor/core/game.js
S1: public/playable/haggle-harbor/core/bus.js
S1: public/playable/haggle-harbor/core/storage.js
S1: public/playable/haggle-harbor/core/store.js
S1: public/playable/haggle-harbor/core/router.js
S1: public/playable/haggle-harbor/core/keys.js
S1: public/playable/haggle-harbor/core/i18n.js
S1: public/playable/haggle-harbor/core/loop.js
S1: public/playable/haggle-harbor/core/debug.js
S1: public/playable/haggle-harbor/ui/widgets.js
S1: public/playable/haggle-harbor/ui/frame.js
S1: public/playable/haggle-harbor/ui/notices.js
S1: public/playable/haggle-harbor/screens/index.js
S1: public/playable/haggle-harbor/i18n/index.js
S1: public/playable/haggle-harbor/i18n/common.js
S1: public/playable/haggle-harbor/css/base.css
S1: scripts/haggle-harbor/dev/s1.test.mjs
S1: src/site/data/arcade.ts
S1: src/site/data/leaderboards.ts
S1: src/site/i18n/messages.json
S1: src/site/i18n/arcade-games.json
S1: public/media/arcade/haggle-harbor.jpg
S1: package.json
S1: .github/workflows/ci.yml
S2: public/playable/haggle-harbor/sys/calendar.js
S2: public/playable/haggle-harbor/sys/save.js
S2: public/playable/haggle-harbor/data/calendar.js
S2: public/playable/haggle-harbor/screens/title.js
S2: public/playable/haggle-harbor/screens/captain_select.js
S2: public/playable/haggle-harbor/screens/settings.js
S2: public/playable/haggle-harbor/screens/almanac.js
S2: public/playable/haggle-harbor/css/shell.css
S2: public/playable/haggle-harbor/i18n/shell.js
S2: scripts/haggle-harbor/dev/s2.test.mjs
S3: public/playable/haggle-harbor/sys/market.js
S3: public/playable/haggle-harbor/sys/cargo.js
S3: public/playable/haggle-harbor/data/goods.js
S3: public/playable/haggle-harbor/screens/market.js
S3: public/playable/haggle-harbor/css/market.css
S3: public/playable/haggle-harbor/i18n/market.js
S3: scripts/haggle-harbor/dev/s3.test.mjs
S3: scripts/haggle-harbor/dev/s3-trade-bot.mjs
S4: public/playable/haggle-harbor/art/base.js
S4: public/playable/haggle-harbor/art/ships.js
S4: public/playable/haggle-harbor/art/faces.js
S4: public/playable/haggle-harbor/art/goods.js
S4: public/playable/haggle-harbor/art/ports.js
S4: public/playable/haggle-harbor/art/map.js
S4: public/playable/haggle-harbor/art/icons.js
S4: public/playable/haggle-harbor/art/draw.js
S4: public/playable/haggle-harbor/sys/ports.js
S4: public/playable/haggle-harbor/sys/ledger.js
S4: public/playable/haggle-harbor/data/ports.js
S4: public/playable/haggle-harbor/screens/port.js
S4: public/playable/haggle-harbor/screens/ledger.js
S4: public/playable/haggle-harbor/css/port.css
S4: public/playable/haggle-harbor/i18n/port.js
S4: scripts/haggle-harbor/dev/s4.test.mjs
S5: public/playable/haggle-harbor/sys/routes.js
S5: public/playable/haggle-harbor/sys/voyage.js
S5: public/playable/haggle-harbor/data/routes.js
S5: public/playable/haggle-harbor/screens/sea_map.js
S5: public/playable/haggle-harbor/screens/voyage.js
S5: public/playable/haggle-harbor/screens/voyage_scene.js
S5: public/playable/haggle-harbor/css/voyage.css
S5: public/playable/haggle-harbor/i18n/voyage.js
S5: scripts/haggle-harbor/dev/s5.test.mjs
S6: public/playable/haggle-harbor/sys/trust.js
S6: public/playable/haggle-harbor/sys/contracts.js
S6: public/playable/haggle-harbor/sys/rumors.js
S6: public/playable/haggle-harbor/data/trust.js
S6: public/playable/haggle-harbor/screens/guild_hall.js
S6: public/playable/haggle-harbor/css/guild.css
S6: public/playable/haggle-harbor/i18n/guild.js
S6: scripts/haggle-harbor/dev/s6.test.mjs
S7: public/playable/haggle-harbor/sys/ship.js
S7: public/playable/haggle-harbor/data/ships.js
S7: public/playable/haggle-harbor/screens/shipyard.js
S7: public/playable/haggle-harbor/css/shipyard.css
S7: public/playable/haggle-harbor/i18n/shipyard.js
S7: public/playable/haggle-harbor/i18n/names.js
S7: scripts/haggle-harbor/dev/s7.test.mjs
S8: public/playable/haggle-harbor/sys/encounter.js
S8: public/playable/haggle-harbor/sys/battle.js
S8: public/playable/haggle-harbor/data/enemies.js
S8: public/playable/haggle-harbor/data/skills.js
S8: public/playable/haggle-harbor/screens/encounter.js
S8: public/playable/haggle-harbor/css/encounter.css
S8: public/playable/haggle-harbor/i18n/encounter.js
S8: scripts/haggle-harbor/dev/s8.test.mjs
S8: scripts/haggle-harbor/dev/s8-balance.mjs
S9: public/playable/haggle-harbor/fx/audio.js
S9: public/playable/haggle-harbor/fx/fx.js
S9: public/playable/haggle-harbor/fx/director.js
S9: public/playable/haggle-harbor/fx/battle_scene.js
S9: public/playable/haggle-harbor/screens/battle.js
S9: public/playable/haggle-harbor/screens/result.js
S9: public/playable/haggle-harbor/css/battle.css
S9: public/playable/haggle-harbor/i18n/battle.js
S9: scripts/haggle-harbor/dev/s9.test.mjs
S10: public/playable/haggle-harbor/sys/quests.js
S10: public/playable/haggle-harbor/sys/tutorial.js
S10: public/playable/haggle-harbor/data/quests.js
S10: public/playable/haggle-harbor/data/captains.js
S10: public/playable/haggle-harbor/screens/dialogue.js
S10: public/playable/haggle-harbor/screens/tutorial.js
S10: public/playable/haggle-harbor/css/story.css
S10: public/playable/haggle-harbor/i18n/story.js
S10: scripts/haggle-harbor/dev/s10.test.mjs
```

## 5. Phủ tính năng, màn hình, lớp phủ

17 tính năng, 12 màn hình, 4 lớp phủ, mỗi mục một luồng chịu trách nhiệm chính.

```coverage
S1 covers: ui-shell localization site-integration
S2 covers: save-settings monsoon-almanac captains screen_title screen_captain_select overlay_almanac overlay_settings
S3 covers: trading-market screen_market
S4 covers: visual-style port-services screen_port screen_ledger
S5 covers: voyage-map screen_sea_map screen_voyage
S6 covers: trust-contracts screen_guild_hall
S7 covers: ships-upgrades screen_shipyard
S8 covers: sea-encounters naval-combat screen_encounter
S9 covers: audio-feedback screen_battle screen_result
S10 covers: story-quests onboarding-tutorial overlay_dialogue overlay_tutorial
```

Phần chia nhỏ: số của `captains` do luồng 10 điền; tin đồn của `port-services` do luồng 6 làm; phần chữ của `localization` do chủ từng file dịch.

## 6. Khác với đề xuất ở PLAN mục 8

| Việc | PLAN | Ở đây | Vì sao |
|---|---|---|---|
| `screen_captain_select` | 10 | 2 | Cùng khu vỏ ngoài; luồng 10 đã có file dịch dài nhất |
| `screen_encounter` | 9 | 8 | Màn này hiện đúng số của luật chạm trán; luồng 9 đã có cảnh trận và âm thanh |
| Âm thanh | `sys/audio.js` | `fx/audio.js` | TR-01 |
| `i18n/names.js` | chưa có | 7 | Dịch tên một lần |
| `data/ports.js` | 3 | 4 | Đi cùng luật mở bến |
| `data/contracts.js` | 6 | gộp vào `data/trust.js` | Cùng bảng theo bậc |
