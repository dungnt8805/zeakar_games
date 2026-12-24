# GAME_FEEL — Haggle Harbor

> Chủ: DS-FEEL. File này quyết **chuyển động, thời lượng, đường cong** của mọi màn hình trừ hải chiến (xem `design/COMBAT_PRESENTATION.md`). Tiếng và rung: `design/AUDIO_DIRECTION.md`. Vị trí, kích thước thành phần thuộc DS-UX; hình và màu thuộc DS-ART.

## 1. Ngân sách cảm xúc

Buôn bán là lõi, nên phản hồi mạnh nhất thuộc về **lãi** và **Chữ Tín**. Mỗi sự kiện chỉ thuộc một tầng:

| Tầng | Kênh được dùng | Tổng thời gian | Dùng cho |
|---|---|---|---|
| T0 | hình | ≤ 120 ms | nhấn nút, tiêu điểm, đổi số lượng |
| T1 | hình + tiếng | ≤ 450 ms | mua, đổi thế trận, nhận khế ước, bị từ chối |
| T2 | hình + tiếng + số bay | ≤ 900 ms | bán lãi `small`/`good`, Chữ Tín tăng, cập bến, trúng đạn |
| T3 | hình + tiếng + hạt + rung | ≤ 1700 ms phần động, không tính thời gian giữ để đọc | bán lãi `great`/`superb`, lên bậc Chữ Tín, thắng trận, dàn xếp với trùm (hai kết cục này được tới 2200 ms) |

Bốn khoảnh khắc ký hiệu (mục 5): **Ghi Lãi**, **Đóng Dấu Chữ Tín**, **Căng Buồm**, **Dàn Xếp** (lối kết thương nhân). Đó là tên gọi trong tài liệu, không phải ID và không hiện cho người chơi.

## 2. Luật chung của chuyển động

1. **Không chặn thao tác.** Trạng thái game đổi ngay khi bấm; hình chạy theo sau. Nút không bị khoá để chờ hiệu ứng. Hai ngoại lệ. (a) Chống bấm đúp chung: con trỏ, hoặc cùng phím Enter hay Space, bấm lại trong 350 ms khi màn hình hoặc lớp phủ vừa đổi thì bị bỏ qua; phím đang giữ không tác động lên màn mới. Lần bấm đầu và bấm liên tiếp trên màn không đổi không bao giờ bị chặn (`tech/ARCHITECTURE.md` mục 7). (b) 250 ms đầu khi vừa vào `screen_voyage`, `screen_encounter`, `screen_result`, và 400 ms đầu của mỗi hội thoại mới (chỉ câu đầu).
2. **Chỉ động `transform` và `opacity`** ở DOM. Không động `width`, `height`, `top`, `box-shadow`, `filter`. Thanh tiến độ dùng `scaleX` với `transform-origin` ở đầu thanh.
3. **Luật ngắt mặc định (N1):** sự kiện mới trên cùng phần tử và cùng thuộc tính thì huỷ chuyển động cũ, bắt đầu từ **giá trị đang hiện**, đi tới đích mới. Không cộng dồn, không xếp hàng.
4. **Luật ngắt N2 (rời màn hình):** huỷ mọi chuyển động của màn hình cũ, đặt giá trị cuối. Riêng lên bậc Chữ Tín được giữ lại (mục 5.2).
5. **Kết thúc sạch:** xong thì gỡ `will-change`, trả về đúng giá trị nghỉ (`scale 1`, `translate 0`, `opacity 1`).
6. **Chữ luôn đọc được:** trình đọc màn hình chỉ nhận giá trị cuối, một lần, qua vùng `aria-live="polite"`; số đang nhảy có `aria-hidden="true"`.
7. **Tạm dừng:** mở `overlay_settings` hoặc ẩn thẻ thì đồng hồ trình diễn của `screen_voyage` và `screen_battle` dừng hẳn; chuyển động DOM ngắn cứ chạy hết.
8. **Màu:** giao diện DOM chỉ dùng 13 token; cảnh canvas dùng bảng màu cảnh ở `ART_DIRECTION.md`, gồm bảng trời và nước theo pha gió ở mục 4. Mọi tín hiệu bằng màu phải kèm dấu, chữ hoặc hình.

Đường cong (hằng số JS, không phải token CSS mới):

| Tên dùng trong tài liệu | Giá trị | Dùng cho |
|---|---|---|
| `OUT` | `cubic-bezier(0.22, 1, 0.36, 1)` | vào chỗ, thanh chạy |
| `IN` | `cubic-bezier(0.55, 0, 1, 0.45)` | rời đi |
| `IN_OUT` | `cubic-bezier(0.65, 0, 0.35, 1)` | đi từ A tới B |
| `BACK` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | nảy nhẹ, vượt khoảng 10% |
| `LINEAR` | `linear` | gió, sóng |

**Giảm chuyển động (GCĐ).** Công tắc `shell.reduced_motion` trong `overlay_settings`. Khi người chơi chưa từng chạm vào (giá trị lưu là `null`), công tắc theo `(prefers-reduced-motion: reduce)` và nghe sự kiện `change`; đã chạm thì lựa chọn của người chơi thắng. Áp dụng ngay, không cần tải lại. Khi bật: không dịch chuyển, không phóng, không rung khung, không hạt, không lặp vô hạn; chỉ còn mờ hiện tối đa 120 ms và đổi giá trị tức thì. **Không** dùng `* { animation: none }` toàn cục, vì sẽ làm mất sự kiện kết thúc mà code chờ; mỗi chuyển động có biến thể riêng ở cột GCĐ. Không logic nào được phụ thuộc `transitionend`; dùng `Animation.finished` kèm hẹn giờ dự phòng (thời lượng + 100 ms).

## 3. Sự kiện giao diện cần từ các luồng khác

Theo bảng chốt ở `tech/ARCHITECTURE.md` mục 6 và `core/events.js`; lệch thì hai nơi đó thắng. Bảng này chỉ ghi các sự kiện có phần trình diễn ở file này. Trình diễn chỉ đọc, không ghi trạng thái. Số tiền là số nguyên `tide_coin`.

| Sự kiện | Payload | Luồng phát |
|---|---|---|
| `goodsBought` | `goodId, qty, cost, credit, coinBefore, coinAfter, holdUsed, hold` | 3 |
| `goodsSold` | `goodId, qty, revenue, costBasis, profit, coinBefore, coinAfter, holdUsed, hold` | 3 |
| `coinChanged` | `before, after, cause` (`debt`, `repair`, `upgrade`, `ship`; phí, mãi lộ, thưởng, mua bán lấy số tiền từ sự kiện riêng) | 6, 7 |
| `trustChanged` | `portId, before, after, tierBefore, tierAfter, cause` | 6 |
| `contractAccepted` / `contractCompleted` / `contractFailed` | `contractId, templateId, portId, rewardCoin`; hai cái sau thêm `trustDelta` | 6 |
| `debtOverdue` | `portId, trustDelta` | 6 |
| `upgradeBought` / `shipChanged` / `shipRepaired` | `upgradeId, level` / `fromShipId, toShipId` / `hullBefore, hullAfter` | 7 |
| `voyageStarted` | `routeId, fromPortId, toPortId, days, windByDay: [{phaseId, wind}], upkeep, holdUsed, hold, encounterDay (null nếu không gặp)` | 5 |
| `arrived` | `portId, towed, turnedBack, day, phaseId` | 5 |
| `portUnlocked` | `portId` | 10 |
| `questProgressed` | `questId, stepId, value, target, goodId, qty` | 10 |
| `questStateChanged` | `questId, state, rewardCoin, chapterDone` | 10 |
| `sceneRequested` | `questId, scene` | 10 |

Bấm nút đang khoá: giao diện tự gọi M12 và `sfx_deny`. Hành động đã gửi mà luật từ chối: kho phát `actionRejected {action, reason, data}` trên bus, chỉ hiện chữ `common.action_failed`, không phát tiếng (`tech/ARCHITECTURE.md` mục 8.2). Tỉ lệ trong bậc của thanh Chữ Tín tính từ `TIER_MIN` ở `ECONOMY_TABLES.md` mục 7.

`wind` nhận `fair` (thuận), `cross` (ngang), `head` (ngược); mỗi ngày một phần tử, lấy từ cùng hàm tính ngày đi của luồng 5. Trình diễn không tự suy ra gió. Số ngày chốt theo pha lúc nhổ neo; `windByDay` chỉ để vẽ nếu pha đổi giữa đường.

## 4. Bảng chuyển động

`t` = thời lượng ms. Mọi dòng theo luật ngắt N1 và N2 trừ khi ghi khác.

### 4.1 Màn hình và lớp phủ

| # | Trigger | Phần tử, thuộc tính | `t`, đường cong | Ngắt | GCĐ |
|---|---|---|---|---|---|
| M01 | Đi sâu vào (bến → chợ, xưởng, Hội Quán, Sổ, hải đồ) | màn mới: `opacity 0→1`, `translateX 16px→0`; màn cũ gỡ ngay | 180 `OUT` | điều hướng mới gỡ màn đang vào và bắt đầu lại | `opacity` 80 |
| M02 | Quay lại | như M01, từ `-16px` | 160 `OUT` | như M01 | `opacity` 80 |
| M03 | Mở lớp phủ | nền mờ `opacity 0→1`; bảng `translateY 24px→0`, `opacity 0→1` | 200 `OUT` | đóng giữa chừng: chạy M04 từ vị trí hiện tại | `opacity` 80 |
| M04 | Đóng lớp phủ | ngược M03 | 140 `IN` | mở lại: M03 từ vị trí hiện tại | tức thì |
| M05 | Mở `screen_ledger` | thay M01 bằng `scaleX 0.92→1` từ phía dock (bố cục cao: `scaleY` từ đáy) và `opacity 0→1` | 220 `OUT` | như M01 | `opacity` 80 |
| M06 | Đổi tab trong Sổ hoặc chợ | nội dung `opacity 0→1` | 100 `OUT` | bấm tab khác: thay ngay | tức thì |

Thanh trạng thái, dải gió và dock đứng yên trong M01, M02; chỉ vùng nội dung động. Chuyển ngang giữa hai dịch vụ qua dock dùng M06. Tiêu điểm bàn phím chuyển ngay khi màn mới gắn vào DOM, không đợi M01 xong.

### 4.2 Nút, danh sách, thông báo

| # | Trigger | Phần tử, thuộc tính | `t`, đường cong | Ngắt | GCĐ |
|---|---|---|---|---|---|
| M10 | `pointerdown` hoặc phím Enter/Space xuống | nút `translateY 0→2px`, cạnh dưới mất ngay (theo UI_COMPONENTS mục 3) | 60 `OUT` | thả ra chuyển ngay sang M11 | trạng thái nhấn hiện tức thì |
| M11 | thả, rời, huỷ | nút `translateY →0` | 120 `BACK` | nhấn lại: M10 | tức thì |
| M12 | bấm nút khoá | nút `translateX 0,-4,4,-2,0 px`; dòng lý do hiện cạnh nút | 220 `LINEAR` | đang lắc thì không lắc lại | không lắc; dòng lý do viền `--bad` |
| M13 | Hiện `Toast` | `translateY 8px→0`, `opacity 0→1`; giữ 2200; rời 140 `IN` | 160 `OUT` | tin mới thay tin cũ ngay; không quá 1 tin; con trỏ không giữ và không chạm vào nó | hiện/ẩn tức thì, giữ 2600 |
| M17 | Hiện / đóng `Banner` | `opacity 0→1` / `1→0`; nằm đè, nội dung bên dưới không dịch | 160 `OUT` / 100 `IN` | N1 | tức thì |
| M18 | Giữ nút − hoặc + của `Stepper` | bước đầu ngay; sau 400 ms lặp mỗi 120 ms; giữ quá 1200 ms: mỗi 60 ms; giữ quá 2500 ms: mỗi bước 5 đơn vị, 100 ms | | thả, rời nút, mất tiêu điểm, ẩn thẻ hoặc chạm biên: dừng ngay | như cũ (đây là nhịp nhập, không phải chuyển động) |
| M14 | Vào danh sách hàng, khế ước | cả danh sách dùng M01, không hiện so le từng dòng | | | |
| M15 | `contractAccepted` | dấu nhỏ trên thẻ `scale 1.4→1`, `opacity 0→1` | 160 `IN` | không lặp cho cùng `contractId` | dấu hiện tức thì |
| M16 | Bước hướng dẫn trỏ vào nút | viền sáng `opacity 0.4↔1`, 3 nhịp rồi đứng ở 1 | 700/nhịp `IN_OUT` | bấm đúng nút: tắt ngay | viền đứng yên ở 1 |

### 4.3 Tiền, khoang, mua

| # | Trigger | Phần tử, thuộc tính | `t`, đường cong | Ngắt | GCĐ |
|---|---|---|---|---|---|
| M20 | tiền đổi bất kỳ | số ở thanh trạng thái nhảy từ giá trị đang hiện tới giá trị mới | giảm: 220; tăng: theo bậc lãi (5.1), mặc định 400; `OUT` | N1 | đặt giá trị cuối ngay |
| M21 | `goodsBought` | biểu tượng hàng `scale 1→1.12→1`; chữ `+qty` tại ô khoang `translateY 0→-16px`, `opacity 1→0` | 180 `BACK`; 500 `OUT` | mua tiếp trong 500 ms: gộp thành tổng `+qty`, chạy lại từ đầu | chữ `+qty` đứng yên 700 |
| M22 | khoang đổi | thanh khoang `scaleX` | 240 `OUT` | N1 | tức thì |
| M23 | khoang chạm 100% | thanh khoang nảy `scaleY 1→1.25→1` và hiện nhãn đầy khoang | 200 `BACK` | một lần mỗi khi chạm đầy | chỉ hiện nhãn |
| M24 | `upgradeBought`, `shipRepaired` | ô cấp mới `scale 0.6→1`; thanh chỉ số chạy `scaleX` | 260 `BACK`; 400 `OUT` | N1 | tức thì |
| M25 | `shipChanged` | hình thuyền cũ `translateX 0→-40px`, `opacity→0`; thuyền mới từ `40px` vào | 160 `IN` + 260 `OUT` | rời màn: N2 | đổi hình bằng `opacity` 120 |

Số nhảy: cập nhật `textContent` tối đa 30 lần/giây, dùng `font-variant-numeric: tabular-nums`, chừa sẵn bề rộng cho giá trị lớn hơn để bố cục không nhảy.

### 4.4 Hải đồ và lịch

| # | Trigger | Phần tử, thuộc tính | `t`, đường cong | Ngắt | GCĐ |
|---|---|---|---|---|---|
| M30 | chọn bến đích | vòng chọn `scale 0.7→1`, `opacity 0→1`; tuyến đổi từ nét mảnh sang nét đậm tức thì | 160 `BACK` | chọn bến khác: đổi ngay | hiện tức thì |
| M31 | đang chọn một tuyến | 3 vệt gió trôi dọc tuyến theo hướng gió thật, 18 px/s; tối đa 1 tuyến có vệt | lặp `LINEAR` | dừng khi bỏ chọn, ẩn thẻ hoặc có lớp phủ | 3 mũi tên đứng yên |
| M32 | pha gió đổi | biểu tượng pha ở thanh trạng thái `rotateY 90→0deg`, `opacity 0→1` kèm thông báo M13 | 300 `OUT` | một lần mỗi lần đổi pha | đổi tức thì + M13 |
| M33 | `portUnlocked`, lần đầu mở hải đồ sau đó | sương che bến `opacity 1→0`, dấu bến `scale 0→1` trễ 200 | 500 `OUT`; 300 `BACK` | bấm bất kỳ: đặt giá trị cuối | bến hiện `opacity` 120 |

### 4.5 Chờ và nền

- `screen_port`: đúng một chuyển động nền, nước hoặc đèn lồng nhấp nhô `translateY ±2px`, chu kỳ 4000 ms `IN_OUT`. Dừng khi có lớp phủ, ẩn thẻ hoặc GCĐ. Hình nào chuyển động do DS-ART chọn.
- `screen_title`: thuyền nhấp nhô như trên. Không có màn chờ, không có màn logo.
- `overlay_dialogue`: câu hiện **ngay toàn bộ** (`opacity` 100 ms), không gõ từng chữ. Chân dung người nói mới `translateX 8px→0` 140 ms `OUT`; GCĐ: tức thì.

## 5. Các khoảnh khắc ký hiệu

### 5.1 Ghi Lãi (`goodsSold`)

Bậc lãi theo tỉ suất `m = profit / costBasis`. `costBasis` là `costOut` của `trading-market` mục 3.5. Ngưỡng nằm trong một bảng hằng số.

| Bậc | Điều kiện | Nhảy số | Xu bay | Khác |
|---|---|---|---|---|
| `loss` | `profit < 0` | 220 ms | 0 | dòng lỗ `--bad`, dấu trừ; không lắc, không chế giễu |
| `small` | `0 ≤ m < 0,15`, hoặc `costBasis` là `null` hay 0 | 300 | 1 | |
| `good` | `0,15 ≤ m < 0,45` | 420 | 3 | |
| `great` | `0,45 ≤ m < 0,90` | 600 | 5 | dòng lãi gạch chân |
| `superb` | `m ≥ 0,90` | 750 | 8 | gạch chân đôi, nhãn lãi nảy hai nhịp |

Khi `profit < 5 × UPKEEP` của thuyền đang dùng (20 / 60 / 100), hạ `great`/`superb` xuống `good`: bán vài đơn vị lẻ không được ăn mừng lớn.

**Căn cứ của ngưỡng.** Đã mô phỏng giá, dao động, phiên chợ, áp lực và chênh theo Chữ Tín của `balance/ECONOMY_TABLES.md`: 200 seed × 60 chuyến, mỗi món bán hết một lần là một mẫu, chưa gồm khế ước, chạm trán, nâng cấp từng bước. Tỉ lệ lần bán rơi vào từng bậc (%):

| Người chơi, chuyến | `loss` | `small` | `good` | `great` | `superb` |
|---|---|---|---|---|---|
| Chỉ biết giá trong Sổ, 1–8 | 0 | 3 | 83 | 13 | 0,8 |
| Chỉ biết giá trong Sổ, 9–20 | 1 | 17 | 57 | 21 | 4,7 |
| Chỉ biết giá trong Sổ, 21–60 | 4 | 27 | 43 | 21 | 4,3 |
| Biết hết giá, 9–20 | 0 | 7 | 59 | 25 | 9,9 |
| Biết hết giá, 21–60 | 0 | 16 | 51 | 26 | 7,5 |

Ngưỡng cũ 40% / 80% cho `superb` tới 15,6% với người chơi giỏi nên đã nâng lên 45% / 90%. Với ngưỡng mới, `superb` rơi vào khoảng một trong 20–25 lần bán ở giữa game, thường nhờ Phiên Chợ Lớn hoặc hàng đi xa; tỉ suất cao nhất gặp trong mô phỏng là 199%. Chuyến hướng dẫn (18 `fish_sauce`, vốn 282, bán 359) đạt 27%, tức `good`. Nếu BA-1 đổi `B`, `FAIR_MULT` hoặc `SPREAD` thì đo lại; đích giữ nguyên: `great` 15–25%, `superb` 2–8% với người chỉ biết giá trong Sổ từ chuyến 9.

**Dòng mực** là chính `Toast` của DS-UX, đúng vị trí dưới thanh trạng thái (sát ô tiền), chỉ thay nhịp vào và ra bằng bảng dưới; không tạo thêm một thông báo nữa.

| ms | Diễn biến |
|---|---|
| 0 | Trạng thái đã đổi. Phát `sfx_sell` theo bậc. Dòng hàng `scale 1→0.98→1` trong 120 ms. |
| 0–60 | Dòng mực hiện: doanh thu, rồi **lãi** cỡ 18 px. `translateY 6px→0`, `opacity 0→1`, 160 ms `OUT`. |
| 40 | Xu rời dòng hàng vừa bán, cách nhau 45 ms, bay tới ô tiền theo cung cao 40 px, mỗi xu 380 ms `IN_OUT`, `scale 1→0.7`. |
| 60 | Số tiền bắt đầu nhảy, thời lượng theo bậc. |
| 420 | Xu đầu tới nơi: ô tiền `scale 1→1.08→1`, 160 ms `BACK`. Chỉ nảy một lần cho cả đợt. |
| 300–520 | Bậc `great` trở lên: gạch chân vẽ từ trái sang (`scaleX 0→1`, 220 ms `OUT`); `superb` thêm nét thứ hai trễ 90 ms. Rung thiết bị. |
| 2200 | Dòng mực (`superb`: 2600) `opacity→0` 140 ms `IN`. Phần động chính đã xong trước 1100 ms; phần giữ chỉ để đọc. |

- **Bán liên tiếp:** cùng mặt hàng trong 600 ms thì gộp doanh thu, giá vốn và lãi vào dòng đang hiện, tính lại bậc, số nhảy đi tiếp từ giá trị đang hiện. Tiếng phát lại nếu qua `gapMs`; hạ một bậc khi là lần gộp thứ ba trở đi, để bấm dồn không ồn. Xu đang bay không bị huỷ; tổng xu trên màn không quá 8.
- **Bán mặt hàng khác:** dòng cũ biến mất trong 80 ms, dòng mới bắt đầu.
- **Chuyến lãi:** khi người chơi rời chợ mà không có gì thêm thì không ăn mừng lại.
- **GCĐ:** dòng mực hiện `opacity` 80 ms, tiền đặt ngay, gạch chân có sẵn, không xu bay, giữ 2600 ms. Tiếng và rung giữ nguyên.

### 5.2 Đóng Dấu Chữ Tín (`trustChanged`)

**Tăng trong bậc (T2):** thanh Chữ Tín của bến `scaleX` 450 ms `OUT`; chữ `+N` `translateY 0→-14px`, giữ 500 ms rồi mờ 200 ms. Chữ Tín do buôn bán được cộng lúc nhổ neo: không diễn trên biển; nếu nó làm lên bậc thì dải lên bậc diễn ở bến kế tiếp và ghi rõ tên bến vừa rời. GCĐ: thanh đặt ngay, `+N` đứng yên 900 ms.

**Lên bậc (T3):** dải ngang trong ô nổi của `Banner`, ngay dưới thanh trạng thái. Dải nằm đè, không chiếm chỗ: hiện hay mất đều không làm nội dung dịch đi. Không che nút chính, khay giao dịch hay dock. Khác `Banner` thường: tự mất, vì bậc mới vẫn xem được ở Hội Quán và Sổ.

| ms | Diễn biến |
|---|---|
| 0–350 | Thanh chạy tới đầy (`OUT`). |
| 300 | Dải bậc hiện: tên bến, tên bậc mới. `opacity 0→1` 120 ms. |
| 450–570 | Con dấu bậc mới giáng xuống: `scale 1.8→1`, `rotate -14deg→-6deg`, `opacity 0→1`, 120 ms `IN`. |
| 570 | **Chạm giấy:** phát `sfx_trust` theo bậc (nên bắt đầu đúng 570 ms, không sớm hơn); dải `translateY 0→3px→0` 120 ms; rung thiết bị. |
| 570–900 | 6 chấm mực văng (DOM, `translate` 14–26 px, `opacity→0`, `OUT`). `trust_kin`: 10 chấm và một vòng chiêng `scale 0.6→1.8`, `opacity 0.5→0`, 700 ms. |
| 750 | Dòng quyền lợi vừa mở `opacity 0→1` 160 ms. Ghép từ chữ có sẵn, cách nhau bằng ` · `: `trust_regular`: `name.contract_rush`, `name.shipyard` + `shipyard.level` (2/3), `market.credit` + `≤ {creditLimit}`; `trust_friend`: `name.shipyard` + `shipyard.level` (3/3), `market.credit` + `≤ {creditLimit}`; `trust_kin`: `market.credit` + `≤ {creditLimit}`. |
| 4000 | Dải rời đi 160 ms `IN`. Có tiêu điểm hoặc đang trỏ thì giữ. Bấm vào dải: đóng ngay và không làm gì khác. Đổi màn khi dải đã hiện khoảng 1 giây: kết thúc luôn. |

- **Nhảy hai bậc một lúc:** chỉ diễn bậc cuối, liệt kê quyền lợi của cả hai, mỗi loại một lần theo mức của bậc cuối.
- **Bị cắt ngang** (rời màn trước 570 ms): giữ lại, diễn khi vào `screen_port`, `screen_market`, `screen_guild_hall` hoặc `screen_ledger` tiếp theo. Sau 570 ms thì coi là đã diễn. Không lưu vào bản lưu.
- **Giảm Chữ Tín:** thanh lùi 300 ms `OUT`, chữ `−N` `--bad`, `sfx_deny`. Tụt bậc: dải nêu bậc mới, không con dấu, không hạt, không rung. Lý do (lỡ hẹn hoặc nợ quá hạn) đã nằm ở dải báo `guild.missed` hiện ngay trước, nên dải bậc không lặp lại.
- **GCĐ:** dải hiện `opacity` 120 ms với con dấu nằm sẵn; tiếng và rung ngay lúc hiện; giữ 4500 ms.

### 5.3 Căng Buồm (`voyageStarted`)

Đây là lúc quyết định chọn gió và chất hàng hiện ra bằng mắt. Chi tiết ở mục 6.

### 5.4 Hàng đợi ăn mừng

Thứ tự là của `UX_FLOWS.md` mục 3; file này chỉ đặt nhịp. Mỗi lúc một việc. "Nhịp" là khoảng từ lúc việc trước bắt đầu tới lúc việc sau bắt đầu.

**Trả nhiệm vụ** (UX_FLOWS 3.2):

| # | Việc | Nhịp tới việc sau |
|---|---|---|
| 1 | Thưởng đã cộng và lưu; ô tiền mang ngay giá trị mới, không diễn | 0 |
| 2 | `overlay_dialogue`, cảnh `turnin` | khi hội thoại đóng (M04), thêm 120 ms |
| 3 | `overlay_dialogue`, cảnh `start` của nhiệm vụ kế, mở liền không nghỉ | khi đóng, thêm 120 ms |
| 4 | Diễn thưởng: `Toast` `story.reward`, chữ `+N` cạnh ô tiền (`translateY 0→-14px`, 500 ms `OUT`), ô tiền nảy một lần, `sfx_sell` bậc `good`. **Không** nhảy số lại, vì số đã là giá trị mới | 350 |
| 5 | Chữ Tín tăng; lên bậc nếu có (5.2) | 600; nếu lên bậc: 1100 |
| 6 | Dải báo tạm `story.quest_done` (M17) | 500 |
| 7 | Dải báo tạm `port.opened`, hoặc `story.free_trade` sau nhiệm vụ cuối | 500 |
| 8 | Bước kế của `overlay_tutorial` | |

**Cập bến** (UX_FLOWS 3.1): từng khế ước giao xong diễn `contractCompleted` (M15, tiền, Chữ Tín) cách nhau 450 ms, từ cái thứ ba trở đi 200 ms và không phát tiếng riêng; rồi dải báo xấu; rồi cảnh `arrive`; rồi hướng dẫn. Lên bậc của mọi khế ước gộp thành một dải cho mỗi bến, diễn sau khế ước cuối.

**Nộp Thu Mua:** `guild.kept` → tiền 350 → Chữ Tín 350 → lên bậc 600. **Nộp hàng nhiệm vụ:** `Toast` tiến độ, thanh khoang M22, `sfx_buy`; không tiền, không Chữ Tín.

Khi `contractCompleted` dẫn tới lên bậc, bỏ `sfx_trust` của khế ước. Bấm bất kỳ nút điều hướng nào: đặt mọi giá trị cuối, bỏ hiệu ứng còn lại, dải báo chưa đọc theo sang màn mới; lên bậc được giữ lại theo 5.2. GCĐ: cùng thứ tự, mọi nhịp còn 250 ms.

### 5.5 Dàn Xếp (lối kết thương nhân)

Kết thúc chiến dịch bằng uy tín thay vì đại bác, cùng tầm với thắng trùm: cùng 2200 ms, cùng `sfx_win`, cùng mẫu rung. Dòng thời gian ở `COMBAT_PRESENTATION.md` mục 11.

## 6. Hành trình (`screen_voyage`)

Kết quả chuyến đi đã tính xong trước khi diễn; bỏ qua hay xem hết cho cùng một kết quả.

### 6.1 Thời lượng

`T = clamp(1800 + 300 × days, 2400, 4200)` ms, chia ba đoạn: **Căng Buồm** 600 ms, **Đi** `T − 1100` ms, **Cập bến** 500 ms. Mỗi ngày chiếm một phần bằng nhau của đoạn Đi. Nếu có chạm trán ở ngày `d`, đoạn Đi dừng giữa phần của ngày `d`. Đi nốt sau chạm trán: bỏ Căng Buồm, chạy phần còn lại, tối thiểu 700 ms.

### 6.2 Dòng thời gian

| Lúc | Diễn biến |
|---|---|
| 0 | Phí duy trì cả chuyến trừ **một lần**: ô tiền giảm (M20), chữ `−N` hiện 700 ms; trên biển không trừ gì thêm. Canvas vẽ khung đầu; hiện sẵn tuyến, số ngày, pha gió, khoang `đã dùng/tối đa`. Phát `sfx_cast_off` theo gió ngày đầu. |
| 0–250 | Thuyền lún nhẹ rồi nhô (`+3px → 0`, `OUT`), neo rời nước. |
| 120–600 | Buồm no: bề phồng 0→100%, `BACK` khi thuận; `OUT` tới 70% khi ngang; `OUT` tới 45% rồi phập phồng ±8% khi ngược. |
| 600 → hết Đi | Nền trôi; dấu tiến trình chạy trên dải ngày. Qua mỗi ngày: ô ngày đổi trạng thái. |
| đổi pha giữa đường | biểu tượng pha đổi (M32), vệt gió chuyển hướng dần trong 400 ms. |
| chạm trán | nền hãm về 0 trong 250 ms `OUT`; bóng thuyền địch vào từ mép phải tới 80% bề rộng trong 350 ms `OUT`; tiếng chuông báo; sang `screen_encounter` ở 600 ms. |
| Cập bến, 0–500 | bến trượt vào từ phải 400 ms `OUT`, thuyền chạm cầu ở 320 ms: phát `sfx_dock`, thuyền nảy `translateX 0→-3px→0` 160 ms. Hết 500 ms sang `screen_port` bằng M01. |

### 6.3 Đọc gió và sức nặng khoang

Thuyền luôn đi từ trái sang phải; gió được vẽ **tương đối với mũi thuyền**, còn pha gió thật hiện bằng biểu tượng và chữ.

| `wind` | Vệt gió | Nền trôi | Buồm | Chữ |
|---|---|---|---|---|
| `fair` | trái → phải, 220 px/s, 10 vệt | 130 px/s | no căng | `voyage.tailwind` |
| `cross` | chéo xuống 60°, 150 px/s, 8 vệt | 95 px/s | phồng 70% | `voyage.crosswind` |
| `head` | phải → trái, 220 px/s, 10 vệt | 60 px/s | xẹp, phập phồng | `voyage.headwind` |

`phase_storm`: thêm 24 vệt mưa nghiêng theo gió, biên độ sóng × 1,6, thuyền vẽ viền vỏ sò `draw.ship(id, true)`. Không chớp sáng, không sét. Ở mọi pha, trời và nước lấy từ bảng ba pha gió của `ART_DIRECTION.md` mục 4 (bão: `sky #8A8DB2`, `band #6E7299`, `disc #F6B23C`, `sea #4C6595`, `deep #33487A`), không dùng `--bg2`; vệt gió và mưa vẽ bằng màu `vo`.

Với `h = holdUsed / holdCapacity` (kẹp 0–1):

| Đại lượng | Công thức | Rỗng → đầy |
|---|---|---|
| Thuyền chìm thêm | `2 + 12h` px | 2 → 14 |
| Góc lắc | `±(3.2 − 2h)` độ | 3,2 → 1,2 |
| Chu kỳ lắc | `2000 + 1400h` ms | 2,0 s → 3,4 s |
| Vệt nước sau lái | dài `24 + 44h` px, dày `2 + 3h` px | |
| Kiện hàng trên boong | `ceil(4h)` khối | 0 → 4 |

Số khoang luôn hiện bằng chữ; không thêm nhãn mới. Phông nền 3 lớp thị sai hệ số 0,2 / 0,5 / 1. Trong cảnh cao dưới 160 px, nhân mọi px với `chiều cao / 200`.

### 6.4 Bỏ qua

- Sau 250 ms đầu: chạm hoặc bấm vào cảnh, nút `common.skip`, Enter hoặc Space đều đưa thẳng tới điểm dừng kế tiếp. Bấm một lần là xong, không phải công tắc. Esc và P mở `overlay_settings`.
- Bỏ qua khi không có chạm trán: sang thẳng cập bến, chỉ diễn 160 ms cuối và `sfx_dock`.
- Bỏ qua khi có chạm trán: nhảy tới điểm chạm trán, diễn tối thiểu 300 ms để người chơi hiểu vì sao dừng. Không bao giờ bỏ qua chính chạm trán.

### 6.5 GCĐ

Cảnh đứng yên: thuyền ở giữa, mức chìm đúng theo `h`, 3 mũi tên gió tĩnh, buồm ở trạng thái cuối. Dải ngày nhảy từng ô, `T = clamp(150 × days + 700, 1000, 1800)` ms. Chạm trán: thuyền địch hiện bằng `opacity` 120 ms. Vẫn bỏ qua được, vẫn đủ tiếng.

## 7. Giới hạn hiệu năng

| Hạng mục | Trần |
|---|---|
| Hạt canvas trong hành trình / hải chiến | 40 / 80, cấp phát sẵn, không tạo đối tượng trong vòng lặp |
| Phần tử DOM hiệu ứng cùng lúc | 12 (gồm tối đa 8 xu) |
| `will-change` cùng lúc | 4 phần tử |
| Rung khung (chỉ canvas hải chiến) | lệch tối đa 6 px, không xoay; xem COMBAT_PRESENTATION |
| Nháy sáng | không phủ toàn màn; tối đa 2 lần/giây trên toàn game |
| Thời gian vẽ canvas | ≤ 6 ms/khung trên điện thoại tầm trung, kể cả cập nhật hạt |
| `devicePixelRatio` của canvas | `min(dpr, 2)` |
| `requestAnimationFrame` | một vòng lặp chung; chỉ chạy ở `screen_voyage`, `screen_battle` và khi có số nhảy/xu bay; dừng khi tạm dừng hoặc ẩn thẻ |
| Vẽ nền | nền tĩnh vẽ sẵn ra canvas phụ, chỉ vẽ lại khi đổi kích thước hoặc pha gió |
| Đọc bố cục | đọc vị trí một lần đầu hiệu ứng, không đọc trong vòng lặp |

**Tự giảm chất lượng:** nếu trung bình 60 khung liên tiếp vượt 20 ms: giảm một nửa số hạt và vệt; vẫn vượt sau 60 khung nữa: `dpr` canvas về 1; vẫn vượt: tắt thị sai và rung khung. Không tự tăng lại trong cùng trận hoặc chuyến. Bước thời gian trình diễn kẹp tối đa 50 ms để quay lại thẻ không nhảy hình.
