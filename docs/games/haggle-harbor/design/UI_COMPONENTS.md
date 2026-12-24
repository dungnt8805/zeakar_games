# UI_COMPONENTS — Haggle Harbor

> Chủ: DS-UX. Khung bố cục, thành phần dùng chung, trạng thái, phím, tiêu điểm. Từng màn hình: `SCREEN_SPECS.md`. Luồng: `UX_FLOWS.md`. Chữ: `UI_COPY.md`. Màu chỉ gọi bằng tên token; giá trị ở `UI_TOKENS.md` (DS-ART). Thời lượng chuyển động ở `GAME_FEEL.md` (DS-FEEL). Tên lớp CSS là tên đề xuất, TL được đổi. Khung dây ghi nhãn tiếng Anh, là bản gốc; số trong khung dây chỉ minh hoạ.

## 1. Bốn chế độ bố cục

Năm khung kiểm: 318×478, 360×640, 740×312, 740×360 và 1280×720. Hai khung nhỏ nhất là khung thật trong trang: trang đặt đệm 20 px mỗi bên và chừa chiều cao, nên điện thoại 360×640 chỉ cho iframe khoảng **318×478**; toàn khung (immersive) mất 48 px cho thanh thoát, điện thoại ngang còn khoảng **740×312** (đọc từ `src/site/styles/arcade.css`). Cả năm khung đều phải chơi được.

| Chế độ | Điều kiện CSS | Khung kiểm |
|---|---|---|
| `tall` | mặc định | 360×640 |
| `tall-compact` | `(max-aspect-ratio: 5/4) and (max-height: 559px)` | 318×478 |
| `wide` | `(min-aspect-ratio: 5/4)` | 1280×720, 1184×520 |
| `wide-compact` | `(min-aspect-ratio: 5/4) and (max-height: 419px)` | 740×360, 740×312 |

Tỉ lệ đúng 5:4 thuộc `wide` (khai báo sau nên thắng). Dưới 300 px rộng hoặc 300 px cao: khối gốc cho cuộn, không thu nhỏ thêm.

### 1.1 Lưới gốc

Khối gốc `position: fixed; inset: 0; display: grid; gap: 4px`, đệm mỗi cạnh `max(8px, env(safe-area-inset-*))`. Trang không cuộn; chỉ vùng nội dung cuộn dọc, có `overscroll-behavior: contain`. Không bao giờ cuộn ngang.

```
tall                        wide
┌──────────────────┐        ┌────────────────────────────────┐
│ status      44   │        │ status (có dải gió)       44   │
│ wind        44   │        ├──────┬──────────────┬──────────┤
├──────────────────┤        │ dock │ scene        │ panel    │
│ content     1fr  │        │ dọc  │ minmax(0,1fr)│          │
│ (scene trên,     │        │      │              │          │
│  panel dưới)     │        │      │              │          │
├──────────────────┤        │      │              │          │
│ dock        56   │        │      │              │          │
└──────────────────┘        └──────┴──────────────┴──────────┘
```

| | `tall` | `tall-compact` | `wide` | `wide-compact` |
|---|---|---|---|---|
| Thanh trạng thái | 44 | 44, chứa cả gió | 48, chứa cả gió | 44, chứa cả gió |
| Dải gió riêng | 44 | không | không | không |
| Dock | ngang, 56 | ngang, 48 | dọc, rộng 88 | dọc, rộng tối thiểu 96, biểu tượng cạnh chữ, mục cao 44 |
| Cột `panel` | toàn chiều rộng | toàn chiều rộng | `clamp(320px, 34%, 440px)` | 300 |
| `<h1>` màn hình | hiện, 28 | chỉ cho trình đọc | hiện, 32 | chỉ cho trình đọc |
| Phần nội dung còn lại | 640 → 464 cao | 478 → 362 | 520 → 452 | 312 → 248 |

Nội dung chế độ cao rộng hơn 640 px (máy tính bảng dọc): giới hạn 640, căn giữa. Ở `wide` khi khung rộng hơn 1320 px: giới hạn 1320, căn giữa.

Màn hình không có dock (tiêu đề, chọn thuyền trưởng, hành trình, chạm trán, hải chiến, kết quả) lấy luôn chỗ của dock.

### 1.2 Lớp chồng

Từ dưới lên: màn hình (0) → Sổ khi mở đè (10) → `overlay_tutorial` (20) → `overlay_dialogue` (30) → `overlay_almanac` (40) → `overlay_settings` (50) → thông báo nổi (60). Lớp che từ 30 trở lên đặt `inert` cho mọi thứ bên dưới; hướng dẫn thì không.

## 2. Quy tắc chung

**Vùng chạm.** Tối thiểu 44×44 px CSS cho mọi thứ bấm được, kể cả đầu cột trong Sổ và bến trên Hải đồ. Hai vùng chạm cách nhau ít nhất 4 px. Ngoại lệ (điều phối chấp nhận 2026-12-24): các dòng liền nhau trong một danh sách chọn, mỗi dòng cao từ 52 px, chỉ cách nhau một vạch 1 px; chọn nhầm dòng không tốn gì. Cũng áp dụng cho các dòng công tắc ở Cài đặt và Tạm dừng, cao từ 48 px (44 px vùng chạm cộng 4 px khe); bấm nhầm thì bấm lại một lần là trả về như cũ. Hình có thể nhỏ hơn, phần đệm bù vào.

**Chữ.** Cỡ nền 15; phụ 13 (nhỏ nhất được phép); số quan trọng 18; `<h1>` 20; riêng tựa game ở `screen_title` theo `clamp(1.75rem, 11cqi, 3rem)`. Dòng cao 1,35; riêng `:lang(th)` 1,6. Dùng `rem` để phóng chữ trình duyệt có tác dụng. Số dùng `font-variant-numeric: tabular-nums`. Không `text-transform: uppercase`, không in nghiêng.

**Chữ dài hơn 40%.** Không đặt `height` cố định cho phần tử có chữ, chỉ `min-height`. Không `white-space: nowrap` trừ số, giá và dải gió gọn. Con của flex và grid có `min-width: 0`; chữ `overflow-wrap: anywhere`. Nút xuống tối đa 2 dòng và cao thêm; vùng cuộn hấp thu phần cao thêm. Dấu ba chấm chỉ được dùng ở: nhãn dock quá 2 dòng, dải gió gọn, nhãn bến trên Hải đồ quá 2 dòng; cả ba đều có nhãn đọc đầy đủ.

**Không chỉ dùng màu.** Lãi có dấu `+`, lỗ có dấu `−`; mức giá có chữ; pha gió có hình và chữ; mục đang chọn có viền dày và dấu tích.

**Màu.** Nền `--bg`, `--bg2`; thẻ `--panel`; thẻ đang chọn hoặc rê chuột `--panel-hi`; đường kẻ `--line`; chữ `--text`; chữ phụ `--muted`; nút chính nền `--accent`, cạnh dưới `--accent-dark`, chữ `--bg2`; lãi `--good`; lỗ, thiếu, nguy hiểm `--bad`; cảnh báo `--warn`; phông `--font`. Yêu cầu tương phản gửi DS-ART: `--text` và `--muted` trên `--panel` từ 4,5:1; `--bg2` trên `--accent` từ 4,5:1; `--good`, `--bad`, `--warn` làm chữ trên `--panel` từ 4,5:1; viền tiêu điểm `--accent` trên `--panel` và `--bg` từ 3:1.

**Khoá mà vẫn giải thích.** Nút chưa dùng được giữ `aria-disabled="true"` (không dùng `disabled`), vẫn nhận tiêu điểm, có dòng lý do ngay cạnh, nối bằng `aria-describedby`. Bấm vào không làm gì ngoài việc đọc lại lý do ở vùng `aria-live`. Chỉ báo **một** lý do, theo thứ tự: chưa mở → bậc Chữ Tín → khoang → tiền.

**Không hộp thoại trình duyệt.** Sandbox của iframe không có `allow-modals`, nên `alert`, `confirm`, `prompt` không chạy. Dùng nút hai bước (mục 3.4).

## 3. Thành phần

Trạng thái chung cho mọi thứ bấm được:

| Trạng thái | Thể hiện |
|---|---|
| Thường | Như mô tả từng thành phần |
| Rê chuột | Nền `--panel-hi`, chỉ trong `@media (hover: hover)`; không có thông tin nào chỉ hiện khi rê |
| Nhấn | Dịch xuống 2 px, mất cạnh dưới |
| Tiêu điểm | `:focus-visible` viền 3 px `--accent`, cách 2 px; trên nền `--accent` viền dùng `--text` |
| Chọn | Viền 2 px `--accent`, dấu tích, `aria-pressed`, `aria-checked` hoặc `aria-selected` tuỳ vai trò |
| Khoá | Chữ `--muted`, nền `--panel`, không cạnh dưới, hình ổ khoá nếu do chưa mở; giữ độ đục 1 để đọc được |

Giao dịch xử lý ngay trong bộ nhớ nên không có trạng thái chờ. Nút chính không nhận lần bấm thứ hai trước khi giao diện vẽ lại xong lần đầu.

### 3.1 Thanh trạng thái `StatusBar`

`<header>`. Từ trái sang phải:

1. **Nút trái 44×44**: hình bến, nhãn `common.back_to_port`. Ở `screen_port` thành nút trơ hiển thị hình bến hiện tại (`aria-hidden`, không nhận tiêu điểm).
2. **Tiền**: biểu tượng và số. Từ 1 000 000 trở lên dùng `Intl.NumberFormat(lang, {notation:'compact', maximumFractionDigits:1})`, nhãn đọc giữ số đầy đủ. Chỉ để xem.
3. **Khoang**: hình khoang, `số/số`, thanh mảnh 4 px, nhãn đọc `common.hold`. Đầy: viền `--warn`.
4. **Dải gió** (chỉ ở `wide`, `wide-compact`; bản gọn ở `tall-compact`).
5. **Nút tạm dừng 44×44**, nhãn `name.overlay_settings`.

`tall-compact` (rộng 302 bên trong): nút trái 44 · tiền chồng trên khoang, `1fr` · gió gọn 104 · tạm dừng 44, khe 6.

Số tiền đổi thì `aria-live="polite"` **không** đọc ở đây; thông báo nổi đã đọc kết quả giao dịch.

### 3.2 Dải gió `WindStrip`

Là một nút; bấm mở `overlay_almanac`. Luôn hiện ở mọi màn hình chơi, kể cả Hành trình, Chạm trán, Hải chiến và Kết quả.

```
tall, một hàng 44 px:                         gọn 104×44, hai dòng:
┌────────────────────────────────────────┐    ┌──────────────┐
│ Day 12 · [icon] South Wind ▮▮▮▮▯▯▯     │    │[icon] 3 days │
│                  North Wind in 3 days ›│    │→ North Wind  │
└────────────────────────────────────────┘    └──────────────┘
```

- Hàng trên: `common.day`, hình và tên pha hiện tại, vạch tiến độ (mỗi ngày một vạch; trên 10 ngày thì dùng một thanh liền). Hàng dưới: `common.wind_next`.
- Khi pha kế tiếp tới trong 1 ngày: hàng dưới đổi sang chữ `--warn` và có hình cờ gió. Không nhấp nháy.
- Trong Hành trình dải này tự cập nhật theo ngày. Trong Hải chiến nó không bấm được (`aria-disabled`).

### 3.3 Dock

`<nav>` gồm 5 nút, mỗi nút có hình 24 px và nhãn 13 px tối đa 2 dòng; mục đang mở có `aria-current="page"`, viền trên (ngang) hoặc viền trái (dọc) 3 px `--accent`.

| Phím | Nhãn | Mở |
|---|---|---|
| 1 | `name.market` | `screen_market` |
| 2 | `name.guild_hall` | `screen_guild_hall` |
| 3 | `name.shipyard` | `screen_shipyard` |
| 4 | `name.ledger` | `screen_ledger` |
| 5 | `common.set_sail` | `screen_sea_map`; nền `--accent` |

Dấu tròn 10 px ở góc hình khi có việc: Hội Quán (báo xong được nhiệm vụ, nộp được hàng nhiệm vụ hoặc khế ước ở bến này), Xưởng (thân dưới `HULL_WEAK` của BA-1). Dấu có nghĩa thì nhãn đọc thêm `port.next_task` hoặc `port.hull_low`. Không đếm số, không dấu ở Chợ.

Chiều rộng 318: 5 mục × 57 px + 4 khe × 4 px.

### 3.4 Nút

- **Chính** (`primary`): cao tối thiểu 48, nền `--accent`. Mỗi màn hình tối đa một nút chính hiện cùng lúc, không tính mục 5 của dock.
- **Phụ**: cao 44, nền `--panel`, viền `--line`.
- **Chữ**: cao 44, không nền, chỉ cho Bỏ qua, Đóng.
- **Hình**: 44×44, luôn có `aria-label`.
- **Hai bước**: lần bấm đầu đổi nhãn thành `common.confirm_again`, viền `--warn`, hiện dòng giải thích hệ quả, đọc qua `aria-live`. Bấm lần hai mới làm. Trở về bước đầu khi nút mất tiêu điểm, khi nhấn Esc hoặc khi bấm chỗ khác; **không** dùng hẹn giờ. Chỉ dùng cho: Chuyến mới khi đã có bản lưu; Đổi thuyền; bán hoặc nộp hàng đã hứa cho nơi khác; nhận khế ước không giữ nổi cùng những cái đang có.

### 3.5 Nhóm chọn một `Segment`

`role="radiogroup"`, các mục chia đều, cao 44. Mũi tên trái phải đổi mục; Tab chỉ dừng ở mục đang chọn. Dùng cho Mua/Bán, thế trận, chọn thuyền trưởng.

### 3.6 Tab

`role="tablist"`, cao 44, mũi tên trái phải chuyển và mở ngay. Dùng ở Sổ (4 tab) và Xưởng (2 tab). Đổi tab giữ vị trí cuộn riêng của từng tab trong lúc màn hình còn mở.

### 3.7 Bộ chọn số lượng `Stepper`

```
[ − ] [  12  ] [ + ] [ Half ] [  Max  ]
 44      1fr     44     ≥52      ≥60      cao 44, khe 4
```

- Nhãn đọc hai nút: `common.less`, `common.more`.
- Ô số là `role="spinbutton"`, nhãn `common.quantity`, có `aria-valuemin/max/now`. **Không** dùng `<input>` để bàn phím ảo không bật lên.
- Bấm giữ − hoặc + thì lặp, nhanh dần (nhịp do DS-FEEL). Khi đang ở ô số: ← → ±1, PageUp/PageDown ±10, Home về 1, End lên tối đa, gõ chữ số để nhập, Backspace xoá một chữ số. Phím số lúc này không chuyển dock.
- `common.half` là một nửa của tối đa, làm tròn lên. `common.max` là số lớn nhất làm được thật, do luật của BA-1 trả về; giao diện không tự tính.
- Tối đa bằng 0: ô hiện 0, cả nhóm khoá, hiện lý do.

### 3.8 Dòng hàng `GoodRow`

```
                                Buy    Sell      tiêu đề cột, dính trên
┌──────────────────────────────────────────┐
│ [icon] Kiln Salt      [2]     13     11  │  cao ≥ 52
│  32px  Own 10 · paid 9        Cheap  +2  │
└──────────────────────────────────────────┘
```

- Bến **mua vào** cả 10 hàng nhưng chỉ **bán ra** một số (`balance/ECONOMY_TABLES.md` mục 3), và giá mua khác giá bán. Vì vậy có hai cột số, tiêu đề `market.buy` và `market.sell`, mỗi cột tối thiểu 48. Hàng bến không bán: cột Buy ghi "—", chữ `--muted`.
- `role="option"` trong `role="listbox"`. Dòng 1: tên (tối đa 2 dòng), hình khoang kèm số chỗ mỗi đơn vị khi lớn hơn 1 (nhãn đọc `name.hold`), hai giá 18 px. Dòng 2 trái: `market.held` nếu có hàng, không thì `market.local` nếu là sản vật, không thì trống. Dòng 2 phải: mức giá, và lãi mỗi đơn vị nếu bán ngay (chỉ khi đang có hàng).
- Mức giá `market.cheap|fair|dear` theo `LEVEL_CHEAP`, `LEVEL_DEAR` của BA-1, kèm hình mũi tên xuống, vạch ngang, mũi tên lên.
- Nhóm hàng đang được cầu ở Phiên Chợ Lớn: hình đèn lồng trước tên, nhãn đọc `name.great_fair`.
- Có hàng niêm phong (hàng khế ước giao sẵn): thêm dòng `market.reserved` với hình ổ khoá.

### 3.9 Khay giao dịch `TradeTray`

Xem `SCREEN_SPECS.md` mục 4. Luôn nằm cố định ở đáy vùng nội dung (cao) hoặc cột phải (rộng), không trôi theo danh sách.

### 3.10 Thẻ `Card`

Nền `--panel`, bo 12, đệm 12, khe 8. Gồm: hàng đầu (hình 32–40, tên), 1–3 dòng thông tin loại L, hàng nút. Thẻ không bấm được cả khối; chỉ nút trong thẻ bấm được. Mỗi thẻ là `<article>` có `<h3>`.

### 3.11 Thước `Meter`

`role="meter"`, cao 10, có số bên cạnh. Dùng cho thân thuyền, Chữ Tín, thoát trận. Thân dưới ngưỡng yếu: màu `--bad` và hình vết nứt. Cấp nâng cấp dùng 3 ô vuông 12 px, ô đầy có dấu tích.

### 3.12 Thông báo

| Loại | Khi nào | Vị trí | Hành vi |
|---|---|---|---|
| Nổi `Toast` | Kết quả một hành động | Ngay dưới thanh trạng thái, giữa | `role="status"`; một cái một lúc, cái mới thay cái cũ; không chặn bấm; tự mất theo `GAME_FEEL.md` |
| Dải báo `Banner` | Việc còn hiệu lực: không lưu được, lỡ hẹn, Buôn Tự Do mở | Ô nổi ngay dưới thanh trạng thái | Có nút Đóng 44; ở lại tới khi đóng; tối đa 2, cũ nhất nhường |
| Dải báo tạm | Xong việc, bến mở | Cùng ô nổi | Có nút Đóng 44; tự mất sau 6 giây nhìn thấy, hoặc khi đổi màn nếu đã thấy từ 1 giây; trỏ vào hoặc có tiêu điểm thì giữ |
| Dải tự mất | Lên bậc, tụt bậc Chữ Tín (`GAME_FEEL.md` mục 5.2) | Cùng ô nổi | Bấm vào thì đóng, không làm gì khác; đổi màn khi đã hiện khoảng 1 giây thì kết thúc |
| Dòng lý do | Nút khoá | Cạnh nút | Luôn hiện, chữ `--warn` và hình |

**Không đẩy bố cục.** Không gì tự hiện hay tự mất được làm nội dung dịch đi. Dải báo và dải tự mất nằm đè, không chiếm chỗ, và không bao giờ che nút chính, khay giao dịch hay dock.

### 3.13 Bong bóng hướng dẫn `CoachBubble`

Rộng tối đa 300, đệm 12, có mũi nhọn chỉ vào mục tiêu; mục tiêu được viền 3 px `--accent`. Tự đặt trên hoặc dưới mục tiêu, bên nào rộng hơn; không che mục tiêu và không che nút chính. Mục tiêu nằm ngoài vùng cuộn thì cuộn tới trước. Không tìm thấy mục tiêu: bong bóng đứng giữa đáy, không mũi nhọn, không lỗi.

Neo cố định, gắn bằng thuộc tính `data-tut`:

| Neo | Phần tử |
|---|---|
| `dock-market`, `dock-guild`, `dock-shipyard`, `dock-ledger`, `dock-sail` | 5 nút dock |
| `wind` | Dải gió |
| `coins`, `hold` | Tiền, khoang |
| `market-row` | Dòng hàng đang chọn. Riêng bước 2 của hướng dẫn: luôn là dòng `fish_sauce`, kể cả khi đang chọn món khác, vì chữ nói về món ấy. Sau một lần mua hay bán, neo ở dòng vừa giao dịch khoảng nửa giây để hiệu ứng xuất phát đúng chỗ |
| `market-qty`, `market-action` | Bộ chọn số lượng, nút Mua hoặc Bán |
| `map-port`, `map-depart` | Bến đang được gợi ý, nút Nhổ neo |
| `quest-card` | Thẻ nhiệm vụ ở Bến |

Ánh xạ 6 bước ở `features/onboarding-tutorial/design.md`: bước 1 và 5 `dock-market` (rồi `market-action` khi đã vào Chợ), bước 2 `market-row` rồi `market-action`, bước 3 `dock-sail`, bước 4 `map-port` rồi `map-depart`, bước 6 `dock-guild`.

## 4. Bàn phím

So phím bằng `event.code` cho chữ số (`Digit1`, `Numpad1`…) và chữ cái (`KeyP`…), để bàn phím Pháp và bộ gõ Việt, Thái, Nhật, Hàn dùng được. Bỏ qua khi có Ctrl, Meta, Alt hoặc `event.isComposing`.

| Phím | Ở đâu | Việc |
|---|---|---|
| Tab, Shift+Tab | Mọi nơi | Đi giữa các nhóm |
| Enter, Space | Nút | Bấm |
| Mũi tên | Danh sách, nhóm chọn một, tab, Hải đồ | Đi trong nhóm |
| 1–5 | Màn hình có dock | Mở mục dock |
| 1–3 | `screen_encounter` | Ba lựa chọn |
| 1–3 | `screen_battle` | Ba thế trận |
| 4–6 | `screen_battle` | Ba chiêu, đúng thứ tự trên màn hình |
| J | `screen_encounter`, `screen_battle` | `jettison` |
| F | `screen_battle` | Bật, tắt `battle.speed_up` |
| L | Màn hình có dock | Mở hoặc đóng Sổ |
| W | Mọi màn hình có dải gió, trừ trận | Mở hoặc đóng Lịch Gió Mùa |
| P | Mọi nơi trừ tiêu đề | Mở hoặc đóng `overlay_settings` |
| Esc | Mọi nơi | Xem dưới |

Trong trận: 1–3 thế trận, 4–6 chiêu, J thả hàng, F tăng tốc.

**Esc và trang chứa.** Trang nghe `keydown` Esc ngay trên `document` của iframe để thoát chế độ toàn khung. Nếu game không chặn, một lần Esc vừa đóng lớp phủ vừa thu nhỏ khung. Vì vậy game nghe Esc ở `window`, pha bắt (capture):

1. Có thứ để đóng (nút đang ở bước hai, lớp phủ, khay Thả Hàng, Sổ): đóng, gọi `preventDefault()` và `stopPropagation()`.
2. Ở màn hình dịch vụ hoặc Hải đồ: về `screen_port`, chặn như trên.
3. Ở Bến, Hành trình, Chạm trán, Hải chiến: mở `overlay_settings`, chặn như trên.
4. Ở Tiêu đề (không có gì mở): **không** chặn; trang tự thoát toàn khung.

Người chơi vẫn thoát được toàn khung bằng nút ✕ của trang.

Phím tắt một chữ số hoặc chữ cái tắt được trong `overlay_settings` (WCAG 2.1.4). Khi tắt: chỉ còn Tab, Enter, Space, mũi tên và Esc. Phím chữ số chỉ hiện gợi ý trên nút sau khi người chơi đã dùng bàn phím ít nhất một lần.

## 5. Tiêu điểm

- Lúc vừa tải, game **không** tự lấy tiêu điểm, để không giật trang chứa. Sau thao tác đầu tiên trong iframe thì áp dụng các luật dưới.
- Mở màn hình: tiêu điểm vào phần tử ghi ở mục "Tiêu điểm đầu" của `SCREEN_SPECS.md`; đọc tên màn hình qua `<h1>`. Luôn gọi `focus({ preventScroll: true })` rồi tự cuộn trong vùng nội dung.
- Lớp phủ và Sổ: nhớ phần tử đã mở nó, đóng thì trả tiêu điểm về đó; phần tử ấy không còn thì về `<h1>`.
- Lớp phủ có `role="dialog"`, `aria-modal="true"`, phần dưới `inert`. Riêng hướng dẫn không giữ tiêu điểm: bong bóng là `role="status"`, nút của nó nằm ngay sau mục tiêu theo thứ tự Tab.
- Vẽ lại sau giao dịch không được làm mất tiêu điểm: cập nhật phần tử tại chỗ, không dựng lại cả danh sách.
- Thứ tự Tab: thanh trạng thái → dải báo → nội dung → dock. Ở bố cục rộng thứ tự DOM giữ nguyên, chỉ đổi chỗ bằng `grid-area`.

## 6. Hình: ô chứa và kích thước

DS-ART quyết hình; đây là chỗ đặt. Hình trang trí có `aria-hidden="true"`.

| Ô | Kích thước hiển thị | Màn hình |
|---|---|---|
| Hàng hoá | 32; trong Sổ 24 | Chợ, Hội Quán, Thả Hàng, Sổ |
| Cảnh bến | Cao: rộng hết × 140 (gọn 96). Rộng: lấp cột trái, `object-fit` kiểu phủ | `screen_port` |
| Dấu bến nhỏ | 28 | Hải đồ, đầu cột Sổ, nút trái thanh trạng thái |
| Hải đồ | Lấp ô, tỉ lệ gốc 4:3, phần thừa là biển | `screen_sea_map` |
| Thuyền | 96×64; trong thẻ đổi thuyền 72×48 | Xưởng, Chạm trán |
| Chân dung | 72 trong hội thoại, 96 khi chọn thuyền trưởng | Hội thoại, Chọn thuyền trưởng |
| Pha gió | 20 trong dải gió, 40 trong Lịch | Mọi nơi |
| Huy hiệu phe | 20 | Bến, thẻ địch |
| Hình nhỏ giao diện | 24: khoang, tạm dừng, đóng, ổ khoá, tích, mũi tên giá, cảnh báo, bến, 5 mục dock | Mọi nơi |
