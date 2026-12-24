# SCREEN_SPECS — Haggle Harbor

> Chủ: DS-UX. 12 màn hình và 4 lớp phủ. Bố cục gốc, thành phần, trạng thái chung, phím, tiêu điểm: `UI_COMPONENTS.md`. Chuyển cảnh: `UX_FLOWS.md`. Chữ: `UI_COPY.md`.

Cách đọc:

- Khung dây "cao" vẽ cho 360×640, "rộng" vẽ cho 1280×720. Nhãn trong khung là tiếng Anh, bản gốc; mọi ô phải chứa được chữ dài gấp 1,4 lần. Giá, thân thuyền, ngày trong khung là ví dụ; số thật thuộc BA-1 và BA-2.
- `[status]`, `[wind]`, `[dock]` là các thanh chung, không vẽ lại. Ở bố cục rộng dải gió nằm trong `[status]`.
- Kích thước là px CSS, luôn là tối thiểu; phần tử được cao thêm khi chữ dài.
- "Tải": dữ liệu nằm sẵn trong bộ nhớ nên chỉ có trạng thái tải lúc khởi động (mục 1). Các màn hình khác không có. "Lỗi" chung: hành động bị từ chối → thông báo nổi `common.action_failed` và vẽ lại từ trạng thái thật.
- Dải báo và dải lên bậc ở mọi màn nằm đè ngay dưới thanh trạng thái, không chiếm chỗ, không che nút chính, khay giao dịch hay dock (`UI_COMPONENTS.md` mục 3.12).
- Nút khoá, thứ tự lý do, nút hai bước: `UI_COMPONENTS.md` mục 2 và 3.4.

---

## 1. `screen_title` — Tiêu đề

**Mục đích.** Vào chơi bằng một lần bấm. Người cũ thấy ngay chỗ đang chơi dở.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────┬──────────────────────┐
│                       [set]│     │                           │                [set] │
│                            │     │                           │    Haggle Harbor     │
│       Haggle Harbor        │     │   cảnh biển, ghe cói,     │ Read the wind, keep… │
│   Read the wind, keep…     │     │   hải đăng                │                      │
│                            │     │                           │  ┌────────────────┐  │
│   [cảnh biển, ghe cói]     │     │                           │  │    Continue    │  │
│                            │     │                           │  │ Salt Dune·Day 24│ │
│  ┌──────────────────────┐  │     │                           │  └────────────────┘  │
│  │       Continue       │  │     │                           │  [   New voyage   ]  │
│  │  Salt Dune · Day 24  │  │     │                           │  Net Worth: 4,820    │
│  └──────────────────────┘  │     │                           │                      │
│  [      New voyage      ]  │     └───────────────────────────┴──────────────────────┘
│     Net Worth: 4,820       │
└────────────────────────────┘
```

**Thành phần.** `<h1>` tựa `name.game_title`, chữ thật, `clamp(1.75rem, 11cqi, 3rem)`, đậm 800, tối đa 2 dòng; vùng chứa đặt `container-type: inline-size`. Dấu hiệu `draw.logo()` 180–240 px đặt trên tựa ở khung cao, bên trái tựa ở khung rộng, `aria-hidden` (`ART_DIRECTION.md` mục 6). `shell.tagline`. Nút chính 56 cao: `common.continue` kèm dòng tên bến và `common.day`. Nút phụ `shell.new_game`. Dòng `name.net_worth` và kỷ lục, chỉ khi lớn hơn 0. Nút cài đặt 44×44 góc phải trên.

| Trạng thái | Hiển thị |
|---|---|
| Khởi động | Nền và `common.loading` ở giữa, `role="status"`. Không thanh phần trăm |
| Lỗi tải | `common.load_error` và nút chính `common.retry` (nạp lại trang). Chữ 7 ngôn ngữ của hai khoá này nằm sẵn trong `index.html` |
| Chưa có bản lưu | Chỉ một nút, `shell.new_game`, thành nút chính |
| Có bản lưu | Như khung dây |
| Bấm New voyage khi có bản lưu | Bước hai: `common.confirm_again`, dưới nút hiện `shell.new_game_warn` |
| Bản lưu hỏng | `shell.save_broken` màu `--warn` thay nút Continue; New voyage thành nút chính, không cần bước hai |
| Không lưu được | Không báo ở đây; báo ở Bến |

**Nhập, tiêu điểm.** Tab: nút chính → nút phụ → cài đặt. Tiêu điểm đầu: nút chính, nhưng **không** gọi `focus()` khi mới tải. Esc không bị chặn khi không có gì để đóng.

**Đi tới.** `screen_port`, `screen_captain_select`, `overlay_settings`.

---

## 2. `screen_captain_select` — Chọn thuyền trưởng

**Mục đích.** Chọn một trong ba trong vài giây; đã chọn sẵn để ai vội thì bấm luôn.

```
cao                                rộng
┌────────────────────────────┐     ┌─────────────────────────────────────────────────┐
│ [‹]  Captain Select        │     │ [‹]  Captain Select                             │
│ ┌────────┐┌───────┐┌──────┐│     │ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ │
│ │ [mặt]  ││ [mặt] ││[mặt] ││     │ │   [mặt]     │ │   [mặt]     │ │   [mặt]     │ │
│ │ ✓ Mai  ││ Khoi  ││Granny││     │ │  ✓ Mai      │ │   Khoi      │ │ Granny Sau  │ │
│ └────────┘└───────┘└──────┘│     │ │ Strength    │ │ Strength    │ │ Strength    │ │
│ ┌────────────────────────┐ │     │ │ …           │ │ …           │ │ …           │ │
│ │ Mai                    │ │     │ │ Signature   │ │ Signature   │ │ Signature   │ │
│ │ Strength               │ │     │ │ Smoke Veil  │ │ Golden Shot │ │ Borrow …    │ │
│ │ [câu của BA-2]         │ │     │ └─────────────┘ └─────────────┘ └─────────────┘ │
│ │ Signature skill        │ │     │              [    Sail with Mai    ]            │
│ │ Smoke Veil: [mô tả]    │ │     └─────────────────────────────────────────────────┘
│ └────────────────────────┘ │
│ [     Sail with Mai      ] │
└────────────────────────────┘
```

**Thành phần.** `<h1>` `name.screen_captain_select`. Nhóm chọn một gồm 3 thẻ chân dung (cao: mỗi thẻ rộng một phần ba, cao 128; gọn 92). Thẻ chi tiết: tên, `story.strength` và câu sở trường, `story.signature`, tên và mô tả chiêu. Nút chính `story.begin` dính đáy. `wide-compact`: chân dung ở cột trái xếp ngang, chi tiết và nút ở cột phải.

**Trạng thái.** Mặc định chọn `captain_mai`. Không có trạng thái trống, khoá hay thiếu tiền. Đang chọn: viền, dấu tích.

**Nhập, tiêu điểm.** Mũi tên đổi người, chi tiết đổi theo và được đọc (`aria-live="polite"`). Enter ở thẻ chuyển tiêu điểm sang nút chính. Tab: nút trái → nhóm thẻ → nút chính. Tiêu điểm đầu: thẻ đang chọn. Esc: về Tiêu đề.

**Đi tới.** `screen_port` kèm `overlay_dialogue`; `screen_title`.

---

## 3. `screen_port` — Bến cảng

**Mục đích.** Trả lời "vừa tới đây thì nên làm gì". Không phải bảng tin: tối đa 4 thẻ, xếp theo độ gấp.

```
cao                                rộng
┌────────────────────────────┐     ┌──────────────────────────────────────────────────┐
│ [status]                   │     │ [status + wind]                                  │
│ [wind]                     │     ├──────┬─────────────────────────┬─────────────────┤
│ ┌────────────────────────┐ │     │      │                         │ Salt Dune       │
│ │  cảnh bến, 140 cao     │ │     │ dock │                         │ [huy hiệu] Silver…│
│ │ Salt Dune              │ │     │      │     cảnh bến            │ Regular ▮▮▮▯    │
│ └────────────────────────┘ │     │      │     lấp cột             │ 12 more to Trade…│
│ [hh] Silver Net Guild      │     │      │                         │ ┌─────────────┐ │
│ Regular ▮▮▮▯ 12 more to …  │     │      │                         │ │ thẻ 1       │ │
│ ┌────────────────────────┐ │     │      │                         │ ├─────────────┤ │
│ │ [gạo] Sticky Rice sells│ │     │      │                         │ │ thẻ 2       │ │
│ │ here: Profit 84     [›]│ │     │      │                         │ ├─────────────┤ │
│ ├────────────────────────┤ │     │      │                         │ │ thẻ 3       │ │
│ │ Next task           [›]│ │     │      │                         │ └─────────────┘ │
│ │ [mục tiêu của BA-2]    │ │     └──────┴─────────────────────────┴─────────────────┘
│ └────────────────────────┘ │
│ [dock]                     │
└────────────────────────────┘
```

**Thành phần.** `<h1>` tên bến, đặt trên cảnh với nền chữ `--panel`. Dòng phe `name.<phe>`. Thước Chữ Tín: tên bậc, thước, `port.trust_left`. Danh sách thẻ; mỗi thẻ có hình, chữ và nút hình `›` 44×44 mà nhãn đọc là tên đích.

Thứ tự thẻ, lấy 4 thẻ đầu có điều kiện đúng:

| # | Điều kiện | Chữ | Nút tới |
|---|---|---|---|
| 1 | Nộp được hàng ở đây (Thu Mua hoặc nhiệm vụ), hoặc có nợ của bến này | `guild.cargo_to`, mục tiêu của BA-2, hoặc `common.debt` | Hội Quán |
| 2 | Có hàng bán ra lãi ở đây | `port.sell_here` cho món lãi nhiều nhất, chỉ tính phần mà nhiệm vụ và khế ước đã nhận không cần (`spareUnits`) | Chợ, chọn sẵn món ấy |
| 3 | Có nhiệm vụ | `port.next_task` và mục tiêu của BA-2 | Nơi làm bước chưa xong đầu tiên: Hội Quán nếu nộp hoặc báo được ở đây, Chợ nếu mua hoặc bán ở đây, không thì Hải đồ đã chọn bến đích; bước `trust` và nhiệm vụ cuối mở Sổ, tab `ledger.journey`. Neo `quest-card` |
| 4 | Bến đang có Phiên Chợ Lớn | `shell.fair` | Chợ |
| 5 | Thân dưới `HULL_WEAK` | `port.hull_low` | Xưởng |

| Trạng thái | Hiển thị |
|---|---|
| Vừa cập bến | Dải báo và hội thoại theo thứ tự ở `UX_FLOWS.md` mục 3.1 |
| Không có thẻ nào (Buôn Tự Do, khoang trống) | Một thẻ: `voyage.pick`, nút tới Hải đồ |
| Bậc cao nhất | Thước đầy, bỏ dòng `port.trust_left` |
| Bến mới mở | Dải báo `port.opened` |
| Xong nhiệm vụ, xong chiến dịch | Dải báo `story.quest_done`; sau khi trả `q_ch2_03` là `story.free_trade`, dù kết bằng lối nào |
| Lỡ hẹn, nợ trễ | Dải báo `guild.missed` |
| Không lưu được | Dải báo `common.save_failed`, một lần mỗi phiên |

**Nhập, tiêu điểm.** Tab: cài đặt → gió → dải báo → các nút thẻ → dock. Tiêu điểm đầu: `<h1>` (`tabindex="-1"`) để trình đọc đọc tên bến; phím Tab kế tiếp vào thẻ đầu. Esc: `overlay_settings`.

**Đi tới.** 5 mục dock, đích của thẻ.

---

## 4. `screen_market` — Chợ Bến

**Mục đích.** Thấy hàng nào rẻ, hàng nào lãi, rồi mua bán trong 1–3 lần bấm.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status]                   │     │ [status + wind]                                   │
│ [wind]                     │     ├──────┬────────────────────────┬───────────────────┤
│ Market · Salt Dune Buy Sell│     │      │ Market · Salt Dune     │ Fragrant Sticky R…│
│┌──────────────────────────┐│     │      │               Buy Sell │ (  Buy  )[ ✓Sell ]│
││[i] Sticky Rice     —   15││     │ dock │┌──────────────────────┐│                   │
││    Own 10·paid 11 Fair +4││     │      ││[i] Sticky Rice — 15  ││ [−][ 10 ][+]      │
│├──────────────────────────┤│     │      ││  Own 10 · … Fair +4  ││ [ Half ][  Max  ] │
││[i] Kiln Salt [2]  13   11││     │      │├──────────────────────┤│                   │
││    Made here       Cheap ││     │      ││[i] Kiln Salt [2] 13 11││ Profit 36        │
│├──────────────────────────┤│     │      ││  Made here     Cheap ││ Price moves 15→14 │
││[i] Pearls         96   84││     │      │├──────────────────────┤│ Left 402·hold 8/20│
││    Made here       Cheap ││     │      ││  …                   ││                   │
│└───────── cuộn ───────────┘│     │      ││  đủ 10 dòng, cuộn    ││                   │
│┌──────────────────────────┐│     │      ││                      ││                   │
││ ( Buy ) [ ✓ Sell ]       ││     │      ││                      ││                   │
││ [−][  10  ][+][Half][Max]││     │      ││                      ││[ Sell 10 · 146 ]  │
││ Profit 36 · Price moves… ││     │      │└──────────────────────┘│                   │
││ Left 402 · hold 8/20     ││     └──────┴────────────────────────┴───────────────────┘
││ [    Sell 10 · 146     ] ││
│└──────────────────────────┘│
│ [dock]                     │
└────────────────────────────┘
```

### Danh sách hàng

`role="listbox"`, dòng theo `UI_COMPONENTS.md` mục 3.8. Thứ tự tính **một lần khi mở màn hình** và không nhảy trong lúc mua bán: hàng đang có (lãi nhiều nhất trước) → hàng bến có bán, sản vật trước → còn lại theo thứ tự GLOSSARY. Không có bộ lọc, không tiêu đề nhóm.

### Chọn sẵn khi mở

0. Đang có `overlay_tutorial` bước 2: `fish_sauce`, chế độ Mua.
1. Đến từ thẻ ở Bến hoặc từ Sổ: món được chỉ định.
2. Không thì hàng dư bán ra lãi nhiều nhất → chế độ Bán. Kế đó món nhiệm vụ, rồi khế ước gần hạn nhất, còn thiếu và mua được ở đây → chế độ Mua với số còn thiếu. Thứ tự đầy đủ: `tech/ARCHITECTURE.md` mục 8.10.
3. Không thì hàng rẻ nhất bến có bán → chế độ Mua. Riêng khi thiếu tiền mua cả món ấy mà khoang còn hàng dư: món bán lỗ ít nhất → chế độ Bán.

Khi chọn dòng khác: đang có hàng và giá bán cao hơn vốn, hoặc bến không bán hàng ấy, thì sang Bán; ngược lại sang Mua. Người chơi đổi tay thì giữ lựa chọn cho tới khi chọn dòng khác.

### Khay giao dịch

Cao khoảng 200, dính đáy vùng nội dung; nút chính luôn ở đúng một chỗ dù chọn hàng nào.

| Hàng trong khay | Nội dung |
|---|---|
| 1 | Nhóm `market.buy` / `market.sell`. Bản rộng có thêm tên hàng ở trên; bản cao thì tên nằm trong nhãn đọc của khay vì dòng đang chọn đã sáng |
| 2 | Bộ chọn số lượng. Đặt sẵn: Bán = số mà nhiệm vụ và khế ước không cần, ít nhất 1; bán lỗ thì chỉ vừa đủ tới phí đi biển, đã đủ phí thì 1; Mua = số còn thiếu cho nhiệm vụ và mọi khế ước còn kịp, trong giới hạn tiền và khoang, không thiếu gì thì 1; riêng bước 2 của hướng dẫn = tối đa. Mua xong một lượt thì về 1, để bấm nhanh lần hai không mua cả loạt |
| 3 | **Bán:** `{result}` (lãi hoặc lỗ so với vốn bình quân, `--good` hoặc `--bad`). **Mua:** `market.best_known`, giá cao nhất đã thấy ở bến khác theo Sổ; chưa có thì để trống |
| 4 | `market.slide` khi giá trượt trong lượt này; `market.after` |
| 5 | Nút chính `market.buy_n` hoặc `market.sell_n`, tổng tiền đã tính trượt giá |

Hàng 3 và 4 mỗi hàng tối đa 2 dòng; ở `tall-compact` `market.slide` nằm chung hàng 3. Khay cao quá nửa vùng nội dung (chữ phóng to) thì cả vùng nội dung cuộn chung, khay thôi dính đáy.

**Mua chịu.** Chỉ khi bến cho phép và đang ở Mua: công tắc `market.credit` cao 44, nằm giữa hàng 4 và 5. Bật: dòng dưới đổi thành `common.debt` với số sẽ nợ và hạn; "tối đa" tính theo hạn mức nợ. Bến này còn nợ từ lần ghé trước, hoặc có nợ quá hạn ở bất kỳ đâu: khoá, `market.credit_blocked`. Chưa đủ bậc: ẩn hẳn công tắc, trừ khi không đủ tiền mua 1 đơn vị, lúc đó hiện khoá kèm `common.need_trust`.

| Trạng thái | Hiển thị |
|---|---|
| Khoang trống | Mục Bán khoá; danh sách không có dòng `market.held` |
| Bến không bán hàng này | Mục Mua khoá, `market.not_sold`. Chưa có hàng thì cả khay chỉ còn lý do ấy và giá bán vẫn đọc được trong dòng; riêng khi vừa bán hết thì theo dòng "Bán hết" bên dưới |
| Khoang đầy | Ở Mua: tối đa 0, nút khoá, `market.hold_full` |
| Không đủ tiền mua 1 | Nút khoá, `market.need_reserve` với số thiếu và số chừa lại; không phải chừa thì `common.need_coins`. Mua tiền mặt luôn chừa lại phí cho chuyến kế (`trading-market` mục 3.4), nên có thể khoá khi vẫn còn ít tiền |
| Nhiệm vụ hoặc khế ước cần món này | Bên Bán hiện `market.needed` cho nhiệm vụ, `market.promised` cho khế ước. Cần cả hai thì hiện cả hai; khay không đủ chỗ thì chỉ hiện dòng nhiệm vụ. Màu `--warn` khi số đang chọn lấn vào phần cần. Vẫn bán được. Không còn phần dư thì khay mở ở bên Mua. Bên Mua hiện cùng các dòng ấy, không màu, khi số đang có còn thiếu; cần cả hai thì so với tổng của nhiệm vụ và khế ước, và giữ cả hai dòng tới khi đủ tổng; lúc đó ẩn `market.best_known`. Số lượng mua bắt đầu ở số còn thiếu (bảng Khay giao dịch). Bên Bán ghi khế ước sẽ thiếu hàng nếu bán số đang chọn |
| Bán quá phần dư | Nút hai bước: lần đầu đổi thành `common.confirm_again`, trình đọc đọc kèm dòng cần hàng; lần hai mới bán |
| Món nhiệm vụ hoặc khế ước còn thiếu | Hình nhỏ nhiệm vụ hoặc khế ước ở góc hình hàng trong danh sách, kèm chữ trong nhãn đọc; cỡ dòng không đổi |
| Nhiều khế ước cùng cần một món | `market.promised` ghi khế ước còn thiếu gần hạn nhất; số chọn sẵn khi Mua tính đủ mọi khế ước |
| Bán lỗ | Nút vẫn bấm được, hàng 3 là `market.loss` màu `--bad`. Không hỏi lại |
| Chỉ có hàng niêm phong | Dòng hiện `market.reserved`; không tính vào số bán được; Bán khoá nếu không còn gì khác |
| Phiên Chợ Lớn | Dòng `shell.fair` ngay dưới `<h1>`; hàng thuộc nhóm có hình đèn lồng |
| Mua xong | Thông báo `market.bought`; số lượng về 1; dòng và khay cập nhật tại chỗ |
| Bán hết | Thông báo `market.sold`; giữ dòng đang chọn, **không** tự nhảy sang món khác. Khay ở lại bên Bán, nút chính khoá với `market.none_owned` và vẫn giữ tiêu điểm, cho tới khi người chơi chọn bên Mua hoặc món khác; bấm tiếp không mua lại |

**Nhập, tiêu điểm.** Trong danh sách: ↑ ↓ đổi dòng và chọn ngay; Enter chuyển sang ô số khi Mua, sang nút chính khi Bán. Ở ô số Enter sang nút chính. Tiêu điểm đầu: nút chính nếu món chọn sẵn đang Bán, không thì dòng đang chọn. Sau giao dịch tiêu điểm ở lại nút chính; nút vừa bị khoá vẫn giữ tiêu điểm. Tab: danh sách (một điểm dừng) → Mua/Bán → − → số → + → Half → Max → mua chịu → nút chính. Neo: `market-row`, `market-qty`, `market-action`.

**Đi tới.** Dock; Esc về Bến.

---

## 5. `screen_shipyard` — Xưởng Thuyền

**Mục đích.** Sửa ngay bằng một nút; thấy nâng cấp nào làm chỉ số nào tăng bao nhiêu; so thuyền trước khi đổi.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status]                   │     │ [status + wind]                                   │
│ [wind]                     │     ├──────┬──────────────────────┬─────────────────────┤
│ Shipyard                   │     │      │ Shipyard             │ [✓Upgrades][ Ships ]│
│ [thuyền] Reed Skiff        │     │      │                      │ ┌─────────────────┐ │
│ Hull ▮▮▮▮▯▯ 42/60          │     │ dock │   [thuyền lớn]       │ │ Sails           │ │
│ [    Repair 18 · 36      ] │     │      │   Reed Skiff         │ │ ■■□ Level 2/3   │ │
│ [ ✓Upgrades ][   Ships   ] │     │      │                      │ │ Speed 12 → 14   │ │
│ ┌────────────────────────┐ │     │      │   Hull ▮▮▮▮▯▯ 42/60  │ │ [Upgrade · 220] │ │
│ │ Sails   ■■□ Level 2/3  │ │     │      │   Speed 12           │ ├─────────────────┤ │
│ │ Speed 12 → 14          │ │     │      │   Hold 20            │ │ Cannons …       │ │
│ │ [   Upgrade · 220    ] │ │     │      │   Firepower 6        │ └───── cuộn ──────┘ │
│ ├────────────────────────┤ │     │      │  [ Repair 18 · 36 ]  │                     │
│ │ Cannons  … cuộn        │ │     └──────┴──────────────────────┴─────────────────────┘
│ └────────────────────────┘ │
│ [dock]                     │
└────────────────────────────┘

Thẻ trong tab Ships:
┌────────────────────────────────────┐
│ [72×48] Whale Barge                │
│ Hull      ▲ 120  (+60)             │
│ Speed     ▼   8  (−4)              │
│ Hold      ▲  48  (+28)             │
│ Firepower ▲  10  (+4)              │
│ Trade-in included. Upgrades carry… │
│ [          Swap · 1,450          ] │
└────────────────────────────────────┘
```

**Thành phần.** Khối thuyền: hình, tên, thước thân, nút sửa. Hai tab: `shipyard.upgrades` với 4 thẻ theo thứ tự GLOSSARY; `shipyard.ships` với 3 thẻ, thuyền đang dùng đứng đầu. Thẻ nâng cấp: `name.upg_*`, 3 ô cấp, `shipyard.level`, chỉ số trước → sau, `shipyard.upgrade`. Số chênh ở thẻ thuyền có dấu và mũi tên, đã tính nâng cấp hiện có; gồm cả `shipyard.upkeep` cũ → mới, tăng thì màu `--bad`. Nút `shipyard.swap`, dưới nó là `shipyard.trade_in`. Nút đổi có hai bước; nếu đổi xong không trả nổi phí của chuyến nào (luật nhổ neo của Hải đồ) thì bước hai kèm `voyage.no_upkeep`.

Nút `shipyard.repair`: `{n}` là số điểm thân sửa được. Đủ tiền thì là phần còn thiếu; không đủ thì là số tối đa mua được với số tiền đang có. Đây là nút phụ, và thành nút chính khi thân dưới `HULL_WEAK`; các nút nâng và đổi là nút phụ.

| Trạng thái | Hiển thị |
|---|---|
| Thân đầy | Nút sửa thay bằng dòng `shipyard.sound_hull` có dấu tích |
| Không đủ tiền sửa 1 điểm | Nút khoá, `common.need_coins` |
| Nâng cấp thiếu bậc | Hình ổ khoá, `common.need_trust` |
| Nâng cấp thiếu tiền | `common.need_coins`; giá vẫn hiện trên nút |
| Cấp 3 | Bỏ nút, `shipyard.maxed` có dấu tích |
| Thuyền đang dùng | `shipyard.yours`, không nút |
| Đổi được trả lại tiền | `shipyard.swap_back` |
| Hàng nhiều hơn khoang mới | Khoá, `shipyard.too_much_cargo` |
| Thiếu tiền đổi | Khoá, `common.need_coins`. Đổi thuyền không cần bậc |
| Bấm đổi | Nút hai bước. Xong: thẻ đổi chỗ, tiêu điểm về tên thuyền mới |

**Nhập, tiêu điểm.** Tiêu điểm đầu: nút sửa nếu sửa được, không thì tab đang mở. Tab: sửa → tab → các nút thẻ. Sau khi nâng: tiêu điểm ở lại nút (hoặc `<h3>` của thẻ khi đạt cấp 3), thông báo nổi đọc `name.upg_*` và `shipyard.level`.

**Đi tới.** Dock; Esc về Bến.

---

## 6. `screen_guild_hall` — Hội Quán

**Mục đích.** Nhận lời hứa vừa sức, trả lời hứa đúng hạn, nghe tin.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status]                   │     │ [status + wind]                                   │
│ [wind]                     │     ├──────┬──────────────────────┬─────────────────────┤
│ Guild Hall                 │     │      │ Guild Hall           │ Contracts           │
│ Regular ▮▮▮▯ 12 more to …  │     │      │ Regular ▮▮▮▯         │ ┌─────────────────┐ │
│ ┌ Next task ─────────────┐ │     │ dock │ ┌ Next task ───────┐ │ │ Delivery        │ │
│ │ Twenty Years Late      │ │     │      │ │ ✓ Sail to Blue K…│ │ │ 10 Kiln Salt →… │ │
│ │ ✓ Sail to Blue Kiln    │ │     │      │ │ Bring 6 Sedge M… │ │ │                 │ │
│ │ Bring 6 Sedge Mats 1/6 │ │     │      │ │ 1/6 [Hand over 5]│ │ │                 │ │
│ │ [     Hand over 5    ] │ │     │      │ └──────────────────┘ │ │ Due day 21 · …  │ │
│ └────────────────────────┘ │     │      │ Active               │ │ Reward 120 · …  │ │
│ Owe 180 · due day 20       │     │      │ ┌──────────────────┐ │ │ [    Accept   ] │ │
│ [    Pay debt · 180      ] │     │      │ │ Procurement …    │ │ ├─────────────────┤ │
│ Active                     │     │      │ │ [ Hand over 8  ] │ │ │ Consignment …   │ │
│ ┌ Procurement ───────────┐ │     │      │ └──────────────────┘ │ └───── cuộn ──────┘ │
│ │ 8 Pearls → Lantern …   │ │     │      │ Owe 180 · due day 20 │ Rumours             │
│ │ Due day 18 · 4 days …  │ │     │      │ [  Pay debt · 180  ] │ "[tin mới nhất]"    │
│ │ [     Hand over 8    ] │ │     │      │                      │ [  Hear a rumour  ] │
│ └────────────────────────┘ │     └──────┴──────────────────────┴─────────────────────┘
│ Contracts                  │
│ ┌ Delivery ──────────────┐ │
│ │ … [      Accept      ] │ │
│ └────────────────────────┘ │
│ Rumours  [Hear a rumour]   │
│ [dock]                     │
└────────────────────────────┘
```

**Thành phần.** Một cột cuộn, không tab, thứ tự khu cố định: nhiệm vụ → nợ của bến này → `guild.active` → `guild.contracts` → `ledger.rumors`. Khu không có gì thì ẩn, trừ `guild.contracts` và tin đồn. Khu `guild.active` chỉ liệt kê khế ước Thu Mua của **bến này**, loại duy nhất phải bấm nộp. Giao Hàng, Hàng Gấp, Ký Gửi tự giao khi cập bến đích, không có nút; đủ bộ nằm ở Sổ.

**Thẻ nhiệm vụ truyện.** Luôn hiện khi còn nhiệm vụ, ở mọi bến. **Không có nút nhận**: nhiệm vụ kế tự bắt đầu (`story-quests` mục 2); `guild.accept` chỉ dành cho khế ước. Gồm: `port.next_task`, tên nhiệm vụ, mọi bước theo `story.step.*` với dấu tích hoặc tiến độ `số/số` do giao diện vẽ cạnh câu (`story.step.contract` nhận `{qty}` như `deliver` và `trust`), và đúng một nút theo trạng thái:

| Trạng thái | Nút | Lý do, ghi chú |
|---|---|---|
| **Nộp được**: bước `deliver` chưa đủ, đúng bến, khoang có hàng ấy không niêm phong | `guild.hand_over_n`, `{qty}` = min(còn thiếu, đang có). Nút chính | Nộp từng phần được. Bấm: hàng rời khoang, tiến độ tăng tại chỗ, thông báo nổi ghi mục tiêu và tiến độ mới. Không trả tiền |
| **Thiếu hàng**: đúng bến, khoang không có hàng ấy (hoặc chỉ có hàng niêm phong) | `guild.hand_over` khoá | `guild.missing` với số còn thiếu |
| **Sai bến**: bước `deliver` ở bến khác | `guild.hand_over` khoá | `guild.wrong_port`; cạnh đó là nút phụ `name.screen_sea_map`, mở Hải đồ với bến ấy |
| Bước khác (mua, bán, đi, khế ước, Chữ Tín, trận) | Không nút | Riêng nhiệm vụ cuối có nút phụ `name.ledger` mở tab `ledger.journey` |
| Mọi bước xong, đúng bến trả | `guild.report`. Nút chính | Bấm: thứ tự ở `UX_FLOWS.md` mục 3.2 |
| Mọi bước xong, sai bến trả | Không nút báo | Mục tiêu `story.step.turnin`, nút phụ `name.screen_sea_map` |
| Hết truyện (`free_trade`) | Thẻ ẩn | |

Nhiều bước `deliver` nộp được cùng lúc thì lấy bước đầu. Lần nộp cuối làm mọi bước xong tại đúng bến trả: nút đổi ngay thành `guild.report`, tiêu điểm giữ nguyên trên nút, và nút bỏ qua lần bấm đang giữ để không báo xong do bấm đúp.

Thẻ khế ước: tên mẫu `name.contract_*`, `guild.cargo_to`, ở thẻ chưa nhận thêm `guild.supplied` (hàng giao sẵn) hoặc `guild.you_buy` (Thu Mua), `guild.due`, `guild.reward`, nút. Thẻ nợ: `common.debt` và nút `guild.pay_debt`. Khu tin đồn: tin mới nhất và nút `guild.listen`. Loại `contract_rush` có viền `--warn` và hình cờ gió. Nút trên thẻ là nút phụ; nút chính duy nhất là việc làm được ngay đầu tiên (`guild.report` hoặc `guild.hand_over_n`).

| Trạng thái | Hiển thị |
|---|---|
| Đang giữ đủ khế ước | Mọi nút nhận khoá, `guild.slots_full` |
| Không đủ chỗ cho hàng giao sẵn | `guild.need_space` |
| Khế ước niêm phong mà thuyền hiện tại đi thẳng không kịp | Không có trên bảng |
| Nhận khế ước mà không lộ trình nào giữ được cùng những cái đang có | Thẻ thêm `voyage.late` cho khế ước phải bỏ; nút Nhận hai bước |
| Nộp hàng mà nhiệm vụ hoặc khế ước khác còn kịp đang cần | Nút hai bước: lần đầu đổi thành `common.confirm_again`, lần hai mới nộp |
| Thu Mua nộp được | `guild.hand_over_n` với đủ số lượng, một lần |
| Khế ước thu mua chưa đủ hàng | Nút `guild.hand_over` khoá, `guild.missing` |
| Còn 1 ngày tới hạn | `guild.due` màu `--warn` có hình cảnh báo |
| Trả xong | Thông báo `guild.kept`; thẻ biến mất; tiêu điểm sang nút kế tiếp, hết thì về `<h1>` |
| Không có khế ước mới | `guild.none` |
| Ký Gửi hiện theo luật BA-1 | Thẻ `contract_consign` riêng, đứng đầu danh sách; ngoài lúc ấy không hiện |
| Nợ, không đủ tiền trả | Khoá, `common.need_coins` |
| Nghe tin | Tin hiện ngay trên nút (`aria-live`) và vào Sổ |
| Đã nghe tin lần ghé này | Nút khoá, `guild.no_news` |

**Nhập, tiêu điểm.** Tiêu điểm đầu: nút chính nếu có, không thì `<h1>`. Tab theo thứ tự khu; ở bản rộng đọc hết cột trái rồi cột phải.

**Đi tới.** `overlay_dialogue`; dock; Esc về Bến.

---

## 7. `screen_sea_map` — Hải đồ

**Mục đích.** Chọn bến kế tiếp bằng ba thứ: mấy ngày, tốn bao nhiêu, bán được gì ở đó.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status]                   │     │ [status + wind]                                   │
│ [wind]                     │     ├──────┬──────────────────────┬─────────────────────┤
│ ┌────────────────────────┐ │     │      │        N  ↑ gió      │ Blue Kiln           │
│ │ (Blue Kiln)  (Agar Bay)│ │     │      │ (Blue Kiln) (Agar Bay)│ Tailwind·Risk: Low │
│ │  ╲2         🔒         │ │     │ dock │    ╲           ┆     │                     │
│ │    ╲       ┆           │ │     │      │     ╲2 days    ┆     │ Arrive day 14 ·     │
│ │     (Lantern Wharf)    │ │     │      │      ╲        ┆      │ upkeep 24           │
│ │     ╱   You are here   │ │     │      │    (Lantern Wharf)   │ Wind turns on the … │
│ │   ╱1          ╲2       │ │     │      │     ╱          ╲     │ Cargo at Ledger     │
│ │ (Lotus Float)(Salt Dune)│ │    │      │ (Lotus Float)(Salt D.)│ prices: Profit 96  │
│ └────────────────────────┘ │     │      │                      │                     │
│ Blue Kiln                  │     │      │                      │                     │
│ [Tailwind] [Risk: Low]     │     │      │                      │ [ Cast off · 2 days]│
│ Arrive day 14 · upkeep 24  │     └──────┴──────────────────────┴─────────────────────┘
│ Estimated trip profit, …   │
│ [   Cast off · 2 days    ] │
│ [dock]                     │
└────────────────────────────┘
```

**Thành phần.** `<h1>` `name.screen_sea_map` chỉ cho trình đọc. Bản đồ: SVG biển và 7 tuyến; 5 bến là nút HTML 44×44 đặt theo phần trăm, tên bến bên dưới. Trên mỗi tuyến đi thẳng được có số ngày của pha hiện tại. Mũi tên gió ở góc. Ở `wide-compact` và `tall-compact` bản đồ cao ít nhất 176.

Tâm nút bến mặc định theo phần trăm ô bản đồ, DS-ART chỉnh được miễn hai nút không gần nhau dưới 60 px ở ô 302×176:

| Bến | x | y |
|---|---|---|
| `blue_kiln` | 22 | 16 |
| `agar_bay` | 78 | 16 |
| `lantern_wharf` | 50 | 48 |
| `lotus_float` | 22 | 80 |
| `salt_dune` | 78 | 80 |

Chi tiết: tên bến; chip gió (`voyage.tailwind|headwind|crosswind`, có mũi tên) và `voyage.risk`; `voyage.trip`; `voyage.reward` khi chuyến này giao được khế ước ở bến ấy; `voyage.cargo` là **lãi cả chuyến** ước theo giá Sổ, đã cộng tiền khế ước và trừ phí, số có dấu, xanh hay đỏ theo số ấy, không tính hàng nhiệm vụ cần, chỉ tính hàng đã có giá ở bến ấy, không có gì để tính thì ẩn; `voyage.wind_turns` khi gió đổi trước ngày đến; nút chính `voyage.depart`. Số ngày là số thật, chốt lúc nhổ neo; gió đổi dọc đường không làm nó thay đổi.

**Chọn sẵn khi mở.** Bến đích của thẻ vừa bấm → bến của nhiệm vụ hiện tại nếu đi thẳng được → không chọn. Bến ấy nhường khi chuyến đi làm giảm số khế ước còn giữ được; luật chọn bến thay ở `tech/ARCHITECTURE.md` mục 8.10. Bước hướng dẫn 4 không đổi.

| Trạng thái | Hiển thị |
|---|---|
| Chưa chọn | Khu chi tiết chỉ có `voyage.pick`, không nút |
| Bến đang đậu | Hình thuyền, `voyage.here`; bấm vào hiện tên và `voyage.here`, không nút |
| Không có tuyến thẳng | Chọn được; `voyage.via` với bến trung gian theo luật `voyage-map` mục 2; nút khoá; hai chặng được tô nét đứt |
| Bến chưa mở | Hình ổ khoá, tuyến nét đứt `--muted`; chi tiết `common.locked` và, nếu BA-1 có câu điều kiện dạng bậc, `common.need_trust` |
| Không đủ phí, còn hàng của mình | Nút khoá, `voyage.no_upkeep` |
| Không đủ phí, không còn hàng của mình | Vẫn đi được; phí ghi trong `voyage.trip` bằng số tiền đang có (`voyage-map` mục 3) |
| Tuyến có trùm (`q_ch2_03`, `salt_dune__agar_bay`) | Tuyến tô `--bad` có hình cờ `black_wave_band`; chi tiết thêm dòng `encounter.sighted` với tên trùm; `voyage.risk` là `common.high`. Không bước xác nhận thêm |
| Chuyến này làm trễ hoặc làm rơi khế ước (ba trường hợp ở `tech/ARCHITECTURE.md` mục 8.10) | Dưới `voyage.trip` thêm `voyage.late` màu `--warn` cho mỗi khế ước trễ |
| Bến đang hoặc sẽ có Phiên Chợ Lớn đúng ngày đến | `shell.fair` có hình đèn lồng |

**Nhập, tiêu điểm.** Các bến là một nhóm: mũi tên nhảy tới bến gần nhất theo hướng ấy, chọn ngay; Enter ở bến chuyển sang nút chính. Bấm đúp không có ý nghĩa riêng. Tiêu điểm đầu: bến chọn sẵn, không thì bến đang đậu. Tab: nhóm bến → nút chính. Khu chi tiết là `aria-live="polite"`. Neo: `map-port`, `map-depart`.

**Đi tới.** `screen_voyage`; Esc về Bến.

---

## 8. `screen_voyage` — Hành trình

**Mục đích.** Cho thấy ngày trôi và gió đổi trong vài giây. Không có quyết định nào ở đây.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status, không nút trái]   │     │ [status + wind]                                   │
│ [wind, chạy theo ngày]     │     ├───────────────────────────────────────────────────┤
│ Sailing to Blue Kiln       │     │ Sailing to Blue Kiln                              │
│ ┌────────────────────────┐ │     │ ┌───────────────────────────────────────────────┐ │
│ │                        │ │     │ │                                               │ │
│ │   canvas: thuyền, sóng │ │     │ │        canvas hết chiều rộng                  │ │
│ │                        │ │     │ │                                               │ │
│ └────────────────────────┘ │     │ └───────────────────────────────────────────────┘ │
│ (bến đi) ●──●──○──○ (đến)  │     │ (bến đi) ●────●────○────○ (đến)      [ Skip ]     │
│ Day 13                     │     └───────────────────────────────────────────────────┘
│ [          Skip          ] │
└────────────────────────────┘
```

**Thành phần.** `<h1>` `voyage.heading`; canvas (`aria-hidden`); vạch ngày; `common.day`; nút phụ `common.skip`, bấm một lần là nhảy thẳng tới điểm dừng kế tiếp (chạm trán hoặc cập bến), theo `GAME_FEEL.md` mục 6.4. Không phải công tắc. Bản cao: canvas lấp phần thừa. Không có cột phải.

**Trạng thái.** Đang đi; dừng vì có lớp phủ; gió đổi pha (dải gió đổi, thông báo nổi đọc tên pha); gặp thuyền → tự chuyển; đến nơi → tự chuyển. Giảm chuyển động: canvas đứng yên, vạch ngày nhảy từng ngày. Không có thiếu tiền: phí đã trừ một lần lúc nhổ neo. Skip không bao giờ bỏ qua chính chạm trán. 250 ms đầu bỏ qua mọi thao tác.

**Nhập, tiêu điểm.** Tiêu điểm đầu: nút Skip. Chạm vào cảnh, Enter, Space cũng là Skip. `role="status"` đọc đầu và cuối hành trình, không đọc từng ngày. Esc: `overlay_settings`.

**Đi tới.** `screen_encounter`, `screen_port`.

---

## 9. `screen_encounter` — Chạm trán

**Mục đích.** Chọn một trong ba ngả, biết trước cái giá và cơ hội. Không giới hạn thời gian. Luật: `features/sea-encounters/design.md`.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status, không nút trái]   │     │ [status + wind]                                   │
│ [wind]                     │     ├─────────────────────────────┬─────────────────────┤
│ Reef Raider blocks the way │     │ Reef Raider blocks the way  │ 1 Parley            │
│ ┌────────────────────────┐ │     │                             │   Costs 40          │
│ │  [thuyền địch]  "câu   │ │     │     [thuyền địch lớn]       ├─────────────────────┤
│ │  Black Wave Band chào" │ │     │     Black Wave Band         │ 2 Evade             │
│ │  Threat: Low           │ │     │     Threat: Low             │   55% chance        │
│ └────────────────────────┘ │     │     "câu chào"              ├─────────────────────┤
│ Hull ▮▮▮▮▯ 42/60           │     │ Hull ▮▮▮▮▯ 42/60            │ 3 Fight             │
│ [1 Parley        Costs 40] │     │ Hold ▮▮▮▮▮ 18/20            │   Threat: Low       │
│ [2 Evade       55% chance] │     │                             ├─────────────────────┤
│ [3 Fight      Threat: Low] │     │                             │ [Jettison]          │
│ [ Jettison ]    Hold 18/20 │     └─────────────────────────────┴─────────────────────┘
└────────────────────────────┘

Khay Thả Hàng (thay chỗ ba nút):    Gặp trùm, nhóm nút (cả hai bố cục):
┌────────────────────────────┐     ┌────────────────────────────────┐
│ Jettison               [✕] │     │ [1 Settle by trade          ]  │
│ [i] Kiln Salt  10 [−][4][+]│     │    Reach Regular at 5 ports 4/5│
│ [i] Pearls      2 [−][0][+]│     │ [2 Evade  Turn back to Salt D.]│
│ [khoá] Contract cargo: 6   │     │ [3 Fight          Threat: High]│
│ Evade: 55% → 68% chance    │     │ [ Jettison ]  No need to drop… │
│ [         Drop 4         ] │     └────────────────────────────────┘
└────────────────────────────┘
```

**Thành phần.** `<h1>` `encounter.sighted`; hình và phe địch; `encounter.strength`; câu chào `story.hail.<enemy_id>` của BA-2 trong bong bóng cạnh hình địch, tối đa 3 dòng (ở `tall-compact` hình địch thu lại để nhường chỗ). Trùm không có câu chào: cảnh `boss_intro` thay việc đó, nên không vẽ bong bóng. Ba nút lớn cao 56, mỗi nút có tên và dòng phụ. Không nút nào là nút chính, để không thiên về một ngả. Nút phụ `name.jettison`. Thân thuyền của mình hiện ở cả hai bố cục.

**Dòng phụ của ba nút.**

| Nút | Dòng phụ |
|---|---|
| 1 Parley | `encounter.toll`. **Luôn bấm được, luôn thành công**, không có phần trăm. Thiếu tiền: `encounter.toll_cargo` (`{n}` = tiền đang có, `{qty}` = tổng đơn vị hàng sẽ mất) và một hàng nhỏ hình hàng kèm số từng món, tối đa 3 món rồi `+số`; nhãn đọc liệt kê đủ. Không tiền, không hàng: `encounter.toll` với 0 |
| 2 Evade | `encounter.chance`, làm tròn xuống như luật. Đang chọn số để thả thì số này đổi theo |
| 3 Fight | `encounter.strength` |

**Khay Thả Hàng.** Liệt kê hàng thả được theo thứ tự của luật (rẻ nhất trên mỗi chỗ trước), mỗi dòng 48 có − số +. Hàng niêm phong không có nút, chỉ một dòng `market.reserved` với ổ khoá ở cuối. Dòng xem trước cập nhật cơ hội Evade. Nút chính `encounter.drop`, một lần bấm. Thả xong đóng khay, giá Parley và cơ hội Evade cập nhật; mở lại thả tiếp được, không giới hạn số lần.

| Trạng thái | Hiển thị |
|---|---|
| Khoang trống, hoặc chỉ còn hàng niêm phong | Nút Jettison khoá tại chỗ, `encounter.nothing_to_drop` |
| Chưa chọn số để thả | Nút Drop khoá, hiện số 0 |
| Parley xong, Evade được | `encounter.passed` thay ba nút, `role="status"`, rồi tự về Hành trình; bấm bất kỳ đâu để đi ngay |
| Evade hụt | Thước thân giảm theo luật, `encounter.failed`, rồi tự vào Hải chiến. Không chọn lại |
| Địch theo kịch bản không phải trùm | Như thường, đủ ba ngả |

**Gặp trùm `black_wave_flagship`** (`q_ch2_03`). Vẫn ba nút, cùng chỗ, cùng phím; không thêm lựa chọn thứ tư:

| Nút | Khi gặp trùm |
|---|---|
| 1 | Thương Lượng nhường chỗ cho Dàn Xếp: `encounter.settle`. Dòng phụ `story.step.trust` với `trust_regular` và 5, kèm tiến độ `n/5`. **Đủ** (`pactReady`): bấm được, dấu tích, `5/5`, không tốn tiền hay hàng; đã đủ một lần thì giữ mở dù Chữ Tín tụt sau đó. **Chưa đủ**: khoá, lý do chính là dòng phụ ấy |
| 2 | Evade luôn được, dòng phụ `encounter.turn_back` với bến xuất phát, không hiện phần trăm. Về `screen_port` |
| 3 | Fight, như thường |
| Jettison | Khoá, `encounter.no_drop` |

Bấm Dàn Xếp: lưu ngay, `COMBAT_PRESENTATION.md` mục 11 diễn, rồi `overlay_dialogue` với cảnh `pact` nối `ending`, rồi thuyền đi tiếp tới bến đích. `settled` không có trận và không có `screen_result`. Bấm đúp chỉ tính một lần. Gặp lại trùm sau khi thua: bỏ cảnh `boss_intro`, vào thẳng màn này.

**Nhập, tiêu điểm.** Phím 1–3 bấm thẳng; J mở khay; trong khay Esc đóng. Bỏ qua mọi thao tác trong 250 ms đầu. Tiêu điểm đầu: `<h1>`. Tab: 1 → 2 → 3 → Jettison. Ngoài khay, Esc: `overlay_settings`; không thoát được chạm trán.

**Đi tới.** `screen_voyage`, `screen_battle`; với trùm thêm `screen_port` và `overlay_dialogue`.

---

## 10. `screen_battle` — Hải chiến

**Mục đích.** Đọc được ai đang thắng trong một cái liếc; đổi thế trận và bấm chiêu bằng ngón cái mà không che trận.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status, không nút trái]   │     │ [status + wind]                                   │
│ [wind]                     │     ├───────────────────────────────┬───────────────────┤
│ ┌────────────────────────┐ │     │ Reed Skiff   31 s  Reef Raider│ Stance            │
│ │ Reed Skiff  31 s  Reef…│ │     │ ▮▮▮▮▮▯ 48/60      ▮▮▯▯▯▯ 14/40│ [1 Close In     ] │
│ │ ▮▮▮▮▮▯ 48/60  ▮▮▯ 14/40│ │     │                               │ [2 ✓Hold Range  ] │
│ │                        │ │     │                               │ [3 Withdraw     ] │
│ │        canvas          │ │     │           canvas              │ Escape 0% ▯▯▯▯▯▯  │
│ │                        │ │     │                               │ Skills            │
│ └────────────────────────┘ │     │                               │ [4 Massed Volley] │
│ [1 Close In][2✓Hold ][3 Wi]│     │                               │ [5 Quick Patch 6s]│
│ Escape 0% ▯▯ [Speed][Jetti]│     │                               │ [6 Golden Shot  ] │
│ [4 Volley ][5 Patch][6 Gol]│     │                               │ [Speed up][Jett…] │
└────────────────────────────┘     └───────────────────────────────┴───────────────────┘
```

**Thành phần.** Lớp thông tin là HTML phủ mép trên canvas: tên và thước thân hai bên, đồng hồ `battle.seconds` ở giữa. Nhóm chọn một `battle.stance`, 3 nút cao 56. Nhóm `battle.skills`, 3 nút cao 64, thứ tự: `skill_volley`, `skill_quick_patch`, chiêu riêng. Thước `battle.escape`. Nút phụ `name.jettison`. Công tắc `battle.speed_up` (`aria-pressed`, dấu tích khi bật, mặc định tắt, nhớ trong phiên): chạy mô phỏng nhanh gấp đôi, không đổi luật hay kết cục.

**Ý định của địch.** Ngay dưới thước thân địch, luôn chừa sẵn chỗ cao 24: khi `charging` là hình pháo, `battle.charging` và thanh đếm ngược màu `--warn`; khi `exposed` là hình khiên vỡ, `battle.exposed` và thanh đếm ngược màu `--good`; lúc thường để trống.

- Bản cao: ba nút chia đều chiều ngang, nhãn tối đa 2 dòng; hàng chiêu ở dưới cùng, gần ngón cái nhất. Canvas lấp phần thừa, ít nhất 200 cao ở khung 318×478.
- `wide-compact`: cột phải xếp thế trận 3 cột một hàng và chiêu 3 cột một hàng như bản cao.
- Nút chiêu đang hồi: lớp phủ quét, số giây lớn, `aria-disabled`. Sẵn sàng: viền `--accent`.
- Nút không đổi chỗ, không đổi kích thước trong trận.
- Mô tả thế trận `story.stance.*` và chiêu `story.skill.*`: hiện thường trực dưới tên ở `wide`; và ở khung cao từ 700 px. Ở các khung khác: trước trận, ba mô tả thế trận (tên in đậm, rồi mô tả) nằm đúng chỗ hàng công cụ và hàng chiêu, hai hàng ấy ẩn mà vẫn giữ chỗ; mô tả chiêu hiện lần đầu dùng chiêu ấy từ lúc mở trang, lâu bằng một `Toast`, đổi thế trận không làm nó mất; bị câu nhắc, chiêu khác, tạm dừng hay hết trận cắt ngang thì lần dùng sau hiện lại; nhưng nằm trên mặt nước dưới thân tàu (cùng chỗ dòng "chọn thế trận") để không che tàu.

| Trạng thái | Hiển thị |
|---|---|
| Trước trận | Canvas đứng yên, `battle.start` nằm sát đáy canvas, trên mặt nước, không che thuyền; đồng hồ chưa chạy; chiêu khoá. Chọn thế trận nào thì bắt đầu với thế ấy |
| Đang đánh | Như khung dây |
| Câu nhắc đầu tiên | `story.hint.heavy`: trận dừng, câu nhắc phủ giữa canvas trên nền `--panel`, 3 nút thế trận được viền; chọn một thế trận hoặc bấm câu nhắc (là một nút, nhận tiêu điểm) thì chạy tiếp. Chiêu và Thả Hàng khoá, trừ `skill_golden_shot` khi đã sẵn sàng: bấm là chạy tiếp và bắn ngay. Thế trận đang khoá thì bấm không có tác dụng. Chỉ mở khi Rút Lui bấm được và địch còn đang nạp: còn khoá thì trận chạy tiếp tới lúc hết khoá, không kịp thì đợi phát nặng sau. Một lần mỗi chiến dịch |
| Đang Rút Lui | Thước thoát tăng, màu `--accent`; Giữ Tầm thì đứng yên, Áp Mạn thì giảm |
| Vừa đổi thế trận | Hai nút kia mờ và có thanh chờ ngắn trong lúc khoá đổi thế; bấm vào bị bỏ qua |
| Thả Hàng | **Một lần mỗi trận**: bấm là thả đúng một mẻ, luật tự lấy hàng rẻ nhất trên mỗi chỗ, không đụng hàng niêm phong; không mở khay. Thông báo `encounter.drop` |
| Thả Hàng khoá | Nút đứng yên, một lý do theo thứ tự: trận trùm `encounter.no_drop` → đã thả `battle.used` → không có gì để thả `encounter.nothing_to_drop` → chưa ở thế Rút Lui `common.need_trust` với `{tier}` = `name.stance_withdraw` |
| Trận trùm | Rút Lui vẫn dùng được. Thoát hoặc hết giờ nghĩa là quay đầu; khi đang Rút Lui, dưới thước thoát hiện `encounter.turn_back` |
| Tạm dừng | `overlay_settings`; đóng thì chạy tiếp |
| Hết trận | Khoá mọi nút, DS-FEEL diễn kết cục, rồi tự sang Kết quả |

**Nhập, tiêu điểm.** Phím 1–3, 4–6, J, F bấm thẳng, không cần tiêu điểm. Tiêu điểm đầu: thế trận `stance_range`, chưa chọn; trong nhóm này trước trận mũi tên chỉ đi, Enter mới chọn. Trình đọc: vùng `aria-live="polite"` đọc khi thân một bên qua mốc 75, 50, 25%, khi địch nạp phát nặng hoặc sơ hở, và khi chiêu sẵn sàng; không đọc từng phát bắn.

**Đi tới.** `screen_result`.

---

## 11. `screen_result` — Kết quả trận

**Mục đích.** Nói rõ được gì, mất gì, và câu tiếp theo luôn là đi tiếp.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status, không nút trái]   │     │ [status + wind]                                   │
│ [wind]                     │     ├─────────────────────────────┬─────────────────────┤
│       [cảnh kết cục]       │     │                             │ Victory             │
│          Victory           │     │       [cảnh kết cục]        │ Gained              │
│ Gained                     │     │                             │  [xu] +85           │
│  [xu] +85                  │     │                             │  [i] 3 Pearls       │
│  [i] 3 Pearls              │     │                             │  Hold full, 2 left… │
│  Hold full, 2 left behind  │     │                             │ Hull ▮▮▮▯▯ 31/60    │
│ Hull ▮▮▮▯▯ 31/60           │     │                             │                     │
│ [        Continue        ] │     │                             │ [     Continue    ] │
└────────────────────────────┘     └─────────────────────────────┴─────────────────────┘
```

| Kết cục | `<h1>` | Nội dung |
|---|---|---|
| `win` | `result.won` | `result.gained`: tiền; thêm hàng khi thắng ở thế Áp Mạn. Khoang đầy: `result.left_behind` |
| `rout` | `result.won` | `result.gained`: chỉ một dòng tiền, không dòng hàng; ngay dưới là `story.hint.rout`, tối đa 3 dòng, có trong thứ tự đọc |
| `escape`, `timeout` | `encounter.passed` | `result.lost`: hàng đã thả, nếu có |
| `escape`, `timeout` với trùm | `encounter.passed` | Thêm dòng `encounter.turn_back` với bến xuất phát |
| `win` với trùm | `result.won` | Không chiến lợi phẩm (thưởng nằm ở nhiệm vụ), chỉ thước thân. Continue mở cảnh `boss_win` nối `ending` |
| `lose` | `name.towed_home` | `result.lost`: tiền, hàng; `result.towed_note`. Thua trùm không mất gì: ẩn khu `result.lost`. Tông ấm, không màu đỏ phủ màn hình |

`settled` không đi qua màn hình này. Hàng niêm phong không bao giờ bị mất nên không có dòng nào về khế ước.

**Thành phần.** Danh sách mỗi dòng 32, cuộn nếu dài; khu không có gì thì ẩn; thước thân; nút chính `common.continue` dính đáy. Kỷ lục Gia Sản không hiện ở đây.

**Nhập, tiêu điểm.** Tiêu điểm đầu: `<h1>`; Tab kế tiếp là Continue. Phím 1–6 và Enter còn dư từ trận đánh bị bỏ qua cho tới khi người chơi nhả phím. Esc: `overlay_settings`.

**Đi tới.** `screen_voyage`; `screen_port` khi thua hoặc quay đầu trước trùm; `overlay_dialogue` rồi `screen_voyage` khi thắng trùm.

---

## 12. `screen_ledger` — Sổ

**Mục đích.** Trí nhớ của người chơi. Trang giá trả lời "mua gì, bán đâu" mà không cần giấy bút.

```
cao, tab Prices                    rộng: hai trang sổ
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ [status]                   │     │ [status + wind]                                   │
│ [wind]                     │     ├──────┬────────────────────────┬───────────────────┤
│ Ledger                 [✕] │     │      │[✓Prices][Rumours]      │ Ledger        [✕] │
│[✓Prices][Rum…][Prom…][Jour]│     │      │[Promises][Journey]     │                   │
│┌───────┬────┬───┬───┬───┬─┐│     │ dock │┌───────┬───┬───┬───┬──┐│ Kiln Salt         │
││       │[b1]│[b2│[b3│[b4│b5││    │      ││       │b1 │b2 │b3 │… ││                   │
││       │D12 │D9 │D11│D3 │— ││    │      ││       │D12│D9 │D11│  ││ Cheapest:         │
│├───────┼────┼───┼───┼───┼─┤│     │      │├───────┼───┼───┼───┼──┤│  Salt Dune 8      │
││[i]Rice│14• │9▼•│ 15│17▲│  ││    │      ││ …     │   │   │   │  ││ Highest:          │
││[i]Salt│19• │20▲│11▼│   │  ││    │      ││ 10 dòng│  │   │   │  ││  Blue Kiln 19     │
││ … 10 dòng, cuộn          ││     │      │└───────┴───┴───┴───┴──┘│  Noted on day 3   │
│└──────────────────────────┘│     │      │                        │  Old price        │
│ Cheapest: Lotus Float 9    │     └──────┴────────────────────────┴───────────────────┘
│ Highest: Blue Kiln 17      │
│ [dock]                     │
└────────────────────────────┘
```

**Khung chung.** `<h1>` `name.ledger`; nút đóng 44×44; 4 tab; nhớ tab cuối trong phiên. Mở đè nên dock vẫn dùng được, mục Sổ sáng.

### Tab `ledger.prices`

- `<table>` thật: cột đầu 96 (hình 24 và tên, 2 dòng), 5 cột bến chia đều (tối thiểu 40 rộng ở khung 318). Hàng tiêu đề dính trên, cao 48: dấu bến và ngày ghi rút gọn (chỉ số ngày; nhãn đọc `name.<bến>`, `ledger.noted`). Dòng cao 44. Cột bến đang đậu có nền `--panel-hi`.
- Mỗi ô một giá: giá bến **mua vào** một đơn vị, đúng số mà Sổ lưu (`port-services` mục 4). Thấp nhất trong dòng có ▼, cao nhất có ▲ và chữ đậm. Chỉ một bến có giá thì không đánh dấu.
- Bến **có bán** hàng ấy (dữ liệu cố định của BA-1, chỉ tính hàng đã mở) có chấm tròn sau giá, nhãn đọc `market.buy`. Chấm và ▲ cùng dòng chính là câu "mua đâu, bán đâu".
- Giá ghi **trước khi pha gió hiện tại bắt đầu** là giá cũ: chữ `--muted`, gạch chân chấm; nhãn đọc `ledger.old`. Vẫn được tính ▲▼.
- Giá đến từ tin đồn (nếu mẫu tin của BA-1 có nêu giá): hình dấu ngoặc kép nhỏ, nhãn đọc `ledger.rumors`.
- Bấm một ô hoặc tên hàng chọn cả dòng; khu chi tiết (dưới bảng ở bản cao, trang phải ở bản rộng) hiện tên hàng, `ledger.low`, `ledger.high`, và với ô được bấm: tên bến, giá, `ledger.noted`, `ledger.old`. Bấm đầu cột: tên bến và ngày ghi. Nếu hàng ấy có ở chợ đang đậu, có nút `name.market` mở Chợ với món đó.
- Giá ở bến đang đậu luôn là giá hiện tại.

### Tab `ledger.rumors`

Danh sách thẻ mỏng: câu tin theo mẫu, `ledger.noted`; mới nhất trước. Tin hết hạn theo luật BA-1 thì bỏ. Bấm không làm gì, trừ nút `name.screen_sea_map` nếu tin nêu một bến đã mở: Hải đồ mở với bến ấy.

### Tab `ledger.promises`

Khế ước và nợ trộn chung, hạn gần nhất trước. Dòng khế ước: `name.contract_*`, `guild.cargo_to`, `guild.due`, `guild.missing` nếu còn thiếu hàng; nút tới Hải đồ. Dòng nợ: tên bến, `common.debt`. Còn 1 ngày: `--warn`; quá hạn: `--bad`.

### Tab `ledger.journey`

Từ trên xuống: Gia Sản (`name.net_worth`, số, kỷ lục); nhiệm vụ hiện tại và mục tiêu; hai chương với 6 nhiệm vụ, `ledger.done` có dấu tích, việc chưa tới chỉ ghi `common.locked` (không lộ tên); Chữ Tín 5 bến (thước và tên bậc). Xong chiến dịch: `name.free_trade` thay cho nhiệm vụ.

**Hai lối kết của `q_ch2_03`.** Khi nhiệm vụ này đang `active`, khối nhiệm vụ hiện tại đổi thành:

```
┌ The Last Debt ─────────────────────────┐
│ Two ways to settle this                │
│ ┌──────────────────┐ ┌────────────────┐│
│ │[pháo]            │ │[cán cân]       ││
│ │ Find and beat    │ │ Settle by trade││
│ │ the Black Wave…  │ │ Reach Regular… ││
│ │ Hull 143/143     │ │ ■■■■□ 4/5      ││
│ │ Cannons ■■□      │ │ ✓ Lantern Wharf││
│ │                  │ │ ✓ Lotus Float  ││
│ │                  │ │ ✓ Salt Dune    ││
│ │                  │ │ ✓ Blue Kiln    ││
│ │                  │ │   Agar Bay 6…  ││
│ └──────────────────┘ └────────────────┘│
│ [ Sea Map ]                            │
└────────────────────────────────────────┘
```

- `ledger.two_ways`, rồi hai thẻ ngang hàng, cùng cỡ, không thẻ nào được tô nổi hơn. Ở cột hẹp dưới 340 px hai thẻ xếp dọc.
- Lối đánh: `story.step.defeat`, thân thuyền và cấp pháo hiện có, để người chơi tự lượng sức. Không ghi "đủ" hay "thiếu".
- Lối thương nhân: `encounter.settle`, `story.step.trust` với `trust_regular` và 5, tiến độ `n/5`, và từng bến với dấu tích hoặc `port.trust_left`. Khi `pactReady` đã bật: dấu tích ở đầu thẻ, `5/5`, cả 5 bến đều có dấu tích và không hiện `port.trust_left`, kể cả khi một bến đã tụt bậc.
- Cả hai đều kết thúc ở cùng một chỗ gặp, nên chỉ có một nút phụ `name.screen_sea_map`, mở Hải đồ với tuyến `salt_dune__agar_bay`.
- Chọn thật ở `screen_encounter`, không chọn ở đây; Sổ không khoá người chơi vào lối nào. Trước `q_ch2_03`, khối này không hiện (nhiệm vụ chưa tới vẫn là `common.locked`).
- Khi một lối đã xong mà chưa trả nhiệm vụ: thẻ của lối ấy (`ending`) có `ledger.done`, thẻ kia ẩn, mục tiêu là `story.step.turnin`, và nút Hải đồ chọn sẵn `lantern_wharf`.

| Trạng thái | Hiển thị |
|---|---|
| Bến chưa ghé | Ô chưa có giá ghi "—" (ô có giá từ tin đồn vẫn hiện giá), nhãn đọc `ledger.unseen`; bến chưa mở có hình ổ khoá ở đầu cột |
| Mới chơi | Bảng hiện đủ. Cột `lantern_wharf` có giá cả 10 hàng; cột `lotus_float` có sẵn đúng một ô `fish_sauce`, ghi ngày 1, mang dấu tin đồn (`port-services` mục 4). Vì vậy dòng `fish_sauce` có ▲ ở `lotus_float` và ▼ ở `lantern_wharf`; chín dòng kia chỉ có một giá nên không có dấu |
| Không có tin | `ledger.no_rumors` |
| Không có lời hứa | `ledger.no_promises` |

**Nhập, tiêu điểm.** Tab: đóng → tablist → nội dung → dock. Bảng là một điểm dừng, mũi tên đi từng ô, Enter chọn. Tiêu điểm đầu: tab đang mở. L hoặc Esc: đóng, về đúng màn hình bên dưới.

**Đi tới.** Màn hình bên dưới; Chợ, Hải đồ qua nút trong nội dung.

---

## 13. `overlay_dialogue` — Hội thoại

**Mục đích.** Kể ngắn, qua nhanh, không bao giờ giữ người chơi lại.

```
cao: tấm ở đáy                     rộng: tấm ở đáy, rộng tối đa 720, giữa
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ (màn hình dưới, mờ)        │     │ (màn hình dưới, mờ; thanh trạng thái còn thấy)    │
│                            │     │     ┌───────────────────────────────────────┐     │
├────────────────────────────┤     │     │ [mặt]  Keeper Tu               2/3    │     │
│ [mặt]  Keeper Tu      2/3  │     │     │  96    "Câu thoại…"                   │     │
│  72                        │     │     │                 [ Skip ] [ Continue ] │     │
│ "Câu thoại tối đa 120 ký   │     │     └───────────────────────────────────────┘     │
│ tự bản tiếng Anh."         │     └───────────────────────────────────────────────────┘
│ [ Skip ]      [ Continue ] │
└────────────────────────────┘
```

**Thành phần.** `role="dialog"`, tên theo `name.npc_*`. Người nói là `ledger`: hình cuốn sổ thay chân dung, tên `name.ledger`, chữ thẳng, nền khung `--panel-hi` để phân biệt (không in nghiêng vì hỏng dấu tiếng Việt và chữ Thái). Chữ 16 px; vùng chữ giữ chỗ sẵn cho câu dài nhất của đoạn để nút không nhảy. Nút chính `common.continue`; nút chữ `common.skip` bỏ hết đoạn, hệ quả nhiệm vụ vẫn chạy. Số thứ tự câu dạng `2/3`.

**Trạng thái.** Chữ hiện dần (nếu DS-FEEL dùng): bấm lần đầu hiện đủ câu, lần sau sang câu kế; trình đọc luôn nhận cả câu một lần. Câu cuối: ẩn Skip. Không có lựa chọn trả lời. Không phân biệt màu theo phe ngoài huy hiệu.

**Nhập, tiêu điểm.** Bấm bất kỳ chỗ nào trên tấm, Enter hoặc Space: tiếp. Esc: như Skip. 400 ms đầu của mỗi hội thoại mới bỏ qua mọi thao tác (`tech/ARCHITECTURE.md` mục 7). Tiêu điểm đầu và luôn ở: Continue. P vẫn mở cài đặt đè lên. Đóng: về phần tử trước đó.

---

## 14. `overlay_tutorial` — Hướng dẫn

**Mục đích.** Chỉ đúng một nút tại một thời điểm; người chơi học bằng cách làm thật.

```
cao                                rộng
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ …                          │     │ [status + wind]                                   │
│ ┌────────────────────────┐ │     ├──────┬────────────────────────────────────────────┤
│ │ [câu của BA-2]     2/6 │ │     │╔════╗│◄┌──────────────────────┐                   │
│ │                 [Skip] │ │     │║Mark║│ │ [câu của BA-2]   2/6 │                   │
│ └──▼─────────────────────┘ │     │╚════╝│ │               [Skip] │                   │
│ ╔══════╗                   │     │ dock │ └──────────────────────┘                   │
│ ║Market║ dock…             │     │      │                                            │
└────────────────────────────┘     └──────┴────────────────────────────────────────────┘
```

**Luật.** Không chặn: mọi nút khác vẫn dùng được, không làm tối nền. Bước tự qua khi người chơi làm xong việc (sự kiện do BA-2 định), dù làm bằng cách khác. Sang màn hình không có mục tiêu thì bong bóng tạm ẩn và hiện lại khi mục tiêu xuất hiện. Neo ở `UI_COMPONENTS.md` mục 3.13.

**Thành phần.** Bong bóng, số bước, nút `common.skip` tắt toàn bộ hướng dẫn. Cả 6 bước của BA-2 đều qua bằng sự kiện trong game nên không có nút Continue.

**Trạng thái.** Đang chỉ; ẩn tạm; đã xong hoặc đã bỏ (không hiện lại trong chiến dịch đó). Bị hội thoại hoặc lớp phủ khác che thì chờ.

**Nhập, tiêu điểm.** Không lấy tiêu điểm; được đọc qua `role="status"`; mục tiêu có `aria-describedby` trỏ tới câu hướng dẫn. Nút Skip nằm ngay sau mục tiêu theo thứ tự Tab. Esc giữ nghĩa của màn hình bên dưới, **không** tắt hướng dẫn.

---

## 15. `overlay_almanac` — Lịch Gió Mùa

**Mục đích.** Lập kế hoạch: gió nào tới, bao giờ, bến nào sắp họp chợ.

```
cao                                rộng: 3 thẻ đứng cạnh nhau, rộng tối đa 860
┌────────────────────────────┐     ┌───────────────────────────────────────────────────┐
│ Almanac · Day 12       [✕] │     │ Almanac · Day 12                             [✕]  │
│ ▮▮▮▮●▯▯▯│▯▯▯▯▯▯▯▯│▯▯▯▯▯    │     │ ▮▮▮▮●▯▯▯▯▯▯│▯▯▯▯▯▯▯▯▯▯▯▯│▯▯▯▯▯▯▯                 │
│ ┌────────────────────────┐ │     │ ┌──────────────┐┌──────────────┐┌──────────────┐  │
│ │[nồm] South Wind    Now │ │     │ │ South Wind   ││ North Wind   ││ Storm Season │  │
│ │ Faster heading north   │ │     │ │ Now          ││ in 3 days    ││ in 11 days   │  │
│ │ [đèn] Great Fair at …  │ │     │ │ Faster …     ││ Faster …     ││ Rough seas…  │  │
│ ├────────────────────────┤ │     │ │ Great Fair … ││ Great Fair … ││ Great Fair … │  │
│ │[bấc] North Wind in 3 d…│ │     │ └──────────────┘└──────────────┘└──────────────┘  │
│ │ …                      │ │     └───────────────────────────────────────────────────┘
│ ├────────────────────────┤ │
│ │[bão] Storm Season …    │ │
│ └────────────────────────┘ │
└────────────────────────────┘
```

**Thành phần.** Tiêu đề `name.overlay_almanac` và `common.day`; vạch một vòng gió, dài theo số ngày của BA-1, có dấu hôm nay; 3 thẻ theo thứ tự **sắp tới** (pha hiện tại đầu). Mỗi thẻ: hình 40, tên, `shell.now` hoặc `common.wind_next`, hướng nhanh (`shell.north_fast`, `shell.south_fast`, `shell.storm_note`), mỗi Phiên Chợ Lớn một dòng `shell.fair`. Cao: tấm phủ gần kín, cuộn bên trong.

**Trạng thái.** Bến chưa mở: không hiện phiên chợ của nó; mở rồi thì dòng tự có thêm (`port-services` mục 3). Mở trong Hành trình thì dừng thuyền. Mọi thông tin luôn đầy đủ, không có phần giấu.

**Nhập, tiêu điểm.** Tiêu điểm đầu: nút đóng. W, Esc, hoặc bấm vùng tối: đóng, về dải gió.

---

## 16. `overlay_settings` — Tạm dừng và cài đặt

**Mục đích.** Dừng an toàn, đổi vài công tắc, biết chắc đã lưu.

```
cao và rộng: hộp giữa, rộng tối đa 420, cuộn bên trong
┌──────────────────────────────┐
│ Pause and Settings       [✕] │
│ Sound                 [ ✓●]  │
│ Vibration             [● ]   │
│ Reduce motion         [● ]   │
│ Keyboard shortcuts    [ ✓●]  │
│  1–5  Choose a numbered item │
│  L  Ledger     W  Almanac    │
│  J  Jettison   F  Speed up   │
│  Esc, P  Go back or pause    │
│ Saved on day 12              │
│ [         Continue         ] │
│ [       Quit to title      ] │
└──────────────────────────────┘
```

**Thành phần.** Công tắc `role="switch"`, cả hàng 48 bấm được, trạng thái thấy bằng vị trí và dấu tích: `shell.sound`, `shell.haptics` (ẩn nếu không có `navigator.vibrate`), `shell.reduced_motion` (mặc định theo hệ thống), `shell.shortcuts`. Bảng phím chỉ hiện khi `(any-pointer: fine)` và công tắc phím bật; phím số ghi theo màn hình bên dưới (1–5, 1–3 hoặc 1–6). Bảng phím dùng `shell.key_choose`, `shell.key_back` và tên có sẵn `name.*`. Dòng lưu `shell.saved`. Nút chính `common.continue`; nút phụ `shell.to_title`. Cài đặt có hiệu lực ngay, lưu vào khoá cài đặt.

| Trạng thái | Hiển thị |
|---|---|
| Mở từ Tiêu đề | Bỏ dòng lưu, `shell.to_title`; nút chính thành `common.close` |
| Không lưu được | `common.save_failed` thay dòng lưu, màu `--warn` |
| Trên biển hoặc trong trận | Dòng lưu cho thấy ngày lưu gần nhất, để người chơi biết thoát bây giờ sẽ về ngày ấy |
| Tự mở vì thẻ bị ẩn trong trận | Như thường |

**Nhập, tiêu điểm.** Tiêu điểm đầu: Continue. Esc, P, bấm vùng tối, ✕: như Continue. Trong Hải chiến, bấm vùng tối **không** đóng để tránh vào lại trận do chạm nhầm.

---

## 17. Kiểm chiều cao

Tính ở khung nhỏ nhất, chứng minh khung dây chứa được. Đơn vị px.

| Màn hình | Khung | Vùng nội dung | Phân bổ |
|---|---|---|---|
| `screen_market` | 360×640 | 464 | tiêu đề 28 + danh sách 232 (4 dòng) + khay 200 + khe 4 |
| `screen_market` | 318×478 | 362 | danh sách 158 (3 dòng) + khay 200 + khe 4 |
| `screen_market` | 740×312 | 248 | khay 200 nằm cột phải; danh sách 248 |
| `screen_sea_map` | 318×478 | 362 | bản đồ 176 + chi tiết 182 + khe 4 |
| `screen_battle` | 318×478 | 414 (không dock) | canvas 238 + thế trận 56 + hàng thoát, tăng tốc, thả hàng 44 + chiêu 64 + khe 12 |
| `screen_battle` | 740×312 | 248 | cột phải: thế trận 56 + thoát 44 + chiêu 64 + khe 8 = 172 |
| `screen_encounter` | 318×478 | 414 | cảnh và thước thân 194 + ba nút 168 + Thả Hàng 44 + khe 8 |
