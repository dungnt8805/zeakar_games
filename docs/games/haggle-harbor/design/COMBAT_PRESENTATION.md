# COMBAT_PRESENTATION — Haggle Harbor

> Chủ: DS-FEEL. Trình diễn `screen_encounter`, `screen_battle` và nhịp vào `screen_result`. Luật và số liệu: BA-2 (`features/sea-encounters/design.md`, `features/naval-combat/design.md`). Vị trí nút: DS-UX. Tiếng: `design/AUDIO_DIRECTION.md`. Đường cong, luật ngắt N1/N2, GCĐ (giảm chuyển động), trần hiệu năng: `design/GAME_FEEL.md`.

## 1. Hợp đồng với mô phỏng

1. **Một chiều.** `sys/battle.js` chạy bước cố định 100 ms (1 tick) và phát sự kiện. Trình diễn đọc sự kiện và ảnh chụp trạng thái, **không ghi ngược**, không gọi bộ sinh ngẫu nhiên của mô phỏng, không trì hoãn hay làm chậm mô phỏng. Cùng hạt giống ngẫu nhiên và cùng chuỗi lệnh phải cho cùng kết quả dù có trình diễn, giảm chuyển động hay không.
2. **Lệnh đi thẳng.** Bấm thế trận, chiêu, `jettison` gửi lệnh vào mô phỏng ngay; không lệnh nào chờ hiệu ứng xong. Nút phản hồi M10 tức thì; hiệu ứng lớn chỉ chạy khi mô phỏng xác nhận bằng sự kiện. Vị trí thuyền, thanh nạp và thanh đếm được nội suy giữa hai tick.
3. **Độ trễ hình.** Đạn cần thời gian bay, nên thanh thân thuyền trên màn hình cập nhật lúc đạn chạm, trễ hơn mô phỏng tối đa 380 ms (riêng `skill_volley` 620, `skill_golden_shot` 485). Vùng `aria-live` và nút luôn dùng trạng thái thật.
4. **Khựng hình.** Chỉ cảnh canvas đứng lại, tối đa 70 ms; mô phỏng, đồng hồ, hồi chiêu vẫn chạy. Khựng mới khi đang khựng: lấy thời điểm kết thúc muộn hơn, không cộng. Tối thiểu 500 ms giữa hai lần khựng.
5. **Tạm dừng.** Khi ẩn thẻ hoặc mở `overlay_settings`, mô phỏng và đồng hồ trình diễn cùng dừng. Sau khi ẩn thẻ, `overlay_settings` mở sẵn và người chơi phải bấm tiếp tục (UX_FLOWS). Đóng lớp phủ: đếm 3 vạch ngắn, mỗi vạch 300 ms, rồi cả hai cùng chạy; bấm bất kỳ nút trận nào để bỏ đếm. GCĐ: không đếm, chạy sau 300 ms.
6. **Dồn sự kiện.** Mỗi khung xử lý mọi sự kiện mới theo đúng thứ tự phát. Sự kiện cũ hơn 10 tick so với tick hiện tại thì bỏ hiệu ứng, chỉ áp giá trị cuối.
7. **Tăng tốc 2x.** Công tắc `battle.speed_up` (phím F) chạy số tick mỗi giây gấp đôi; tick vẫn là 100 ms mô phỏng nên luật và kết quả không đổi. Mặc định tắt, nhớ trong phiên, đổi được bất kỳ lúc nào kể cả trước trận. Trong lúc bật: đồng hồ trình diễn của cảnh (đạn bay, thuyền dịch, khói, gió, thanh đếm) cũng nhân 2; **không** nhân: thời gian giữ số sát thương (tối thiểu 450 ms), giảm `trauma`, phản hồi nút, tiếng; tắt khựng hình. Ngay khi nhận `end`, cảnh kết trận về 1x (vẫn bấm bỏ qua được). Câu nhắc đầu tiên và tạm dừng như thường. GCĐ: vẫn dùng được 2x.

## 2. Sự kiện và trạng thái dùng để diễn

Theo bảng chốt ở `tech/ARCHITECTURE.md` mục 6 và `core/events.js`; lệch thì hai nơi đó thắng. Tám sự kiện đầu do `stepBattle` trả về, đi thẳng vào cảnh trận; phần còn lại đi qua bus.

| Sự kiện | Payload | Dùng cho |
|---|---|---|
| `shot` | `from: 'player' \| 'enemy', hit, dmg, heavy, skill` | mục 4, 6 |
| `stance` | `id` | mục 5 |
| `skill` | `id, healed` (số thân thật sự hồi) | mục 6 |
| `mode` | `mode: 'charging' \| 'exposed' \| 'normal', ticks` | mục 6.6 |
| `rage`, `phase2` | trống | mục 6.6 |
| `jettison` | `units, items: [{goodId, qty}]` | mục 8, trong trận |
| `end` | `outcome: 'win' \| 'rout' \| 'escape' \| 'timeout' \| 'lose'` | mục 10 |
| `sceneRequested` | `questId, scene` | nối cảnh kết sau mục 10, 11 |
| `encounterStarted` | `enemyId, isBoss, day` | mục 7 |
| `cargoJettisoned` | `items, slots, holdUsed, hold` | mục 8, ở chạm trán |
| `evadeFailed` | `enemyId, hullBefore, hullAfter` | mục 7 |
| `encounterResolved` | `enemyId, isBoss, choiceId, outcome, coinDelta, cargoLost: [{goodId, qty}], loot: [{goodId, qty}], leftBehind, hullBefore, hullAfter, turnedBack` | mục 7, 10, 11, 12 |
| `voyageResumed` | `enemyId, isBoss, outcome, returning` | mục 10.6; đi tiếp sau mục 7, 11, 12 |

**Trạng thái đọc mỗi khung** (kiểu `Battle` ở `core/types.js`): `t, hull, hullMax, eHull, eHullMax, stance, stanceLock, shotIn, eShotIn, mode, modeLeft, escape, cooldown, smokeLeft, windLeft, jettisoned, load`.

Không cần sự kiện riêng cho mở trận (màn hình tự biết khi nhận thế trận đầu tiên), hết khói hay hết gió (bộ đếm về 0), và thao tác bị từ chối (nút đang khoá tự trả lời bằng M12, không gửi lệnh vào mô phỏng).

**Thanh thân thuyền hiển thị** = giá trị đang hiện trừ `dmg` khi đạn chạm; khi không còn đạn bay thì bằng đúng trạng thái thật.

**Kết cục.** Dùng đúng năm `outcome` của trận, cộng hai `outcome` của chạm trán: `passed` (Thương Lượng, Né Tránh được) và `settled` (Dàn Xếp với trùm). Mỗi kết cục có cảnh riêng ở mục 10 và 11, không gộp.

## 3. Khung hình và khả năng đọc

Cảnh phải đọc được từ khung thật hẹp nhất: iframe 318 px, cảnh khoảng 302×150; thiết kế ở 360×200, co theo `u = min(rộng/360, cao/200)`, kẹp `u` từ 0,75 đến 2. Mọi số px dưới đây nhân với `u`, trừ cỡ chữ.

| Thành phần | Quy cách ở 360×200 |
|---|---|
| Thuyền mình | tâm x theo thế trận (mục 5), rộng 92 px, hướng phải |
| Thuyền địch | tâm x = 0,76 bề rộng, rộng 92 px (trùm 138 px, đúng tỉ lệ `viewBox` 240:160), hướng trái |
| Đường nước | y = 0,68 chiều cao; dành 28 px trên cùng cho tên, thanh thân và đồng hồ, thêm 24 px bên địch cho dải ý định (SCREEN_SPECS mục 10) |
| Đạn | tròn 7 px, viền 1,5 px, vệt mờ dài 14 px |
| Số sát thương | 18 px đậm cố định, viền chữ 3 px `--bg2`; địch mất: `--text`; mình mất: `--bad` kèm dấu `−`; hồi: `--good` kèm dấu `+` |
| Trời, nước | bảng ba pha gió ở `ART_DIRECTION.md` mục 4, theo pha lúc nhổ neo; không dùng `--bg2`. Ở `phase_storm` mọi thuyền vẽ `draw.ship(id, true)` |
| Cùng lúc | tối đa 4 số, 6 viên đạn, 80 hạt |

- **Một trọng tâm mỗi lúc.** Hiệu ứng không vẽ ra ngoài canvas và không bao giờ đè lên nút. Khói không che thanh thân thuyền hay số.
- **Gộp số:** cùng mục tiêu trong 250 ms thì cộng vào số đang hiện và bắt đầu lại thời gian giữ.
- **Nạp pháo:** vòng nạp là một cung mảnh 2 px vẽ dưới đường nước cạnh mỗi thuyền, độ đầy = `1 − shotIn / N` (địch: `eShotIn`), `N` là giá trị của bộ đếm ngay sau lần đặt lại gần nhất. Vòng của địch ẩn khi `mode` khác `normal` vì lúc đó bộ đếm đứng yên. Đầy thì họng pháo nhô 2 px trong 100 ms trước phát bắn.
- **Hồi chiêu ở nút:** lớp phủ `scaleY` từ 1 về 0, cập nhật tối đa 10 lần/giây, kèm số giây. Hồi xong: nút `scale 1→1.05→1` 180 ms `BACK`, một lần, không tiếng.
- **Thanh thân thuyền:** phần đầy về đích trong 180 ms `OUT`; vệt mất máu phía sau giữ 250 ms rồi rút trong 300 ms. Dưới `HULL_WEAK` (35%): hình vết nứt và 2 cụm khói nhỏ trên thuyền; không nháy, không tiếng báo động lặp.
- **Sóng:** 2 lớp sóng hình sin; thuyền nhấp nhô ±2 px, chu kỳ 2400 ms (thuyền mình theo công thức sức nặng khoang ở GAME_FEEL 6.3, chia đôi biên độ).

### Rung cảnh

`trauma` 0–1, giảm 1,8 mỗi giây; độ lệch = `6 px × trauma²` theo hai hàm sin 11 Hz và 14 Hz, không xoay, không dịch DOM. Cộng dồn và kẹp ở 0,8. Về đúng 0 khi hết.

| Nguồn | Cộng `trauma` |
|---|---|
| Mình bắn | 0,12 |
| Địch trúng đạn | 0,2 |
| Mình trúng đạn | 0,35; phát nặng, hoặc từ 10% `hull` tối đa trở lên: 0,55 |
| `skill_golden_shot` trúng | 0,6 |
| `win` (địch hạ buồm) | 0,5 |

Nháy trúng đạn: chỉ thân thuyền bị trúng phủ `--text` độ đục 0,45 trong 70 ms; tối đa 2 lần/giây toàn cảnh, lần vượt mức thay bằng dịch thuyền. Không nháy toàn cảnh.

## 4. Phát bắn thường (`shot`, `skill` trống, `heavy` sai)

`F` = thời gian bay theo thế trận mình đang hiện: `stance_close` 200 ms, `stance_range` 300, `stance_withdraw` 380. Độ cao cung = `18 + F/12` px. Mốc 0 là lúc nhận sự kiện.

| ms | Diễn biến |
|---|---|
| 0 | `sfx_cannon`. Lóe họng pháo: hình sao 14 px, `scale 0.4→1→0` trong 90 ms. Thuyền bắn giật lùi 4 px trong 50 ms rồi về trong 180 ms `OUT`. 4 hạt khói, sống 500 ms. |
| 0 → `F` | Đạn bay `LINEAR` theo trục x, cung parabol theo trục y. |
| `F` | **Trúng:** `sfx_hit`; khựng 40 ms (mình trúng: 50); nháy thân; thuyền trúng dịch 5 px theo hướng đạn trong 60 ms, về trong 220 ms `BACK`; 6 mảnh gỗ, vận tốc 60–140 px/s, trọng lực 320 px/s², sống 450 ms; thanh thân thuyền bắt đầu giảm. |
| `F` → `F+600` | Số sát thương `translateY 0→-22px` 600 ms `OUT`, mờ dần trong 200 ms cuối. |
| `F` (trượt) | Đạn rơi xuống nước cách thuyền 16 px, cột nước cao 18 px trong 260 ms, tiếng nước nhỏ. Không số, không chữ. Không khựng, không rung. |

- **Ngắt:** sự kiện `stance` không đổi quỹ đạo đạn đang bay, trừ đích x bám theo thuyền mục tiêu. Khi có `end`, đạn đang bay vẫn bay hết (mục 10).
- **GCĐ:** không đạn bay, không giật, không rung, không khựng, không hạt. Tại 0: vạch nối mảnh từ thuyền bắn tới đích, độ đục 0,6→0 trong 120 ms. Tại 120: viền thuyền trúng 2 px giữ 200 ms, thanh thân thuyền đặt ngay, số đứng yên 700 ms. Tiếng theo cùng mốc.

## 5. Đổi thế trận (`stance`)

Chỉ thuyền mình di chuyển; địch không có thế trận. Trong lúc `stanceLock`, hai nút kia mờ và có thanh chờ `scaleX` chạy đúng số tick còn lại; bấm vào không có tiếng.

| Thế | Tâm x thuyền mình | Dáng thuyền | Dấu hiệu ổn định khi đang ở thế |
|---|---|---|---|
| `stance_close` | 0,42 | mũi chúi 3°, buồm căng | cả hai thuyền có viền sóng va nhau ở giữa |
| `stance_range` | 0,25 | thẳng | vạch tầm nét đứt giữa hai thuyền |
| `stance_withdraw` | 0,17 | quay mũi sang trái (lật hình), nghiêng 2° | vệt nước dài về phía địch; thanh thoát trận hiện |

| Chuyển | Thời lượng dịch |
|---|---|
| `stance_range` → `stance_close` | 420 |
| `stance_close` → `stance_range` | 420 |
| `stance_range` → `stance_withdraw` | 360 |
| `stance_withdraw` → `stance_range` | 360 |
| `stance_close` → `stance_withdraw` | 520 |
| `stance_withdraw` → `stance_close` | 520 |

| ms | Diễn biến (mọi chuyển đổi) |
|---|---|
| 0 | `sfx_tap` theo thế; nút thế trận chuyển chọn ngay. Buồm đổi dáng trong 160 ms. |
| 0–160 | Riêng vào hoặc ra `stance_withdraw`: lật hướng bằng `scaleX 1→0→-1` (hoặc ngược lại), 160 ms `IN_OUT`. |
| 0 → hết | Thuyền dịch tới x mới `IN_OUT`; nghiêng theo hướng đi 4° rồi về dáng thế mới; vệt nước dày gấp đôi. |
| hết | 4 giọt nước ở mũi thuyền. |

- **Ngắt:** đổi thế khi đang dịch thì đi từ vị trí hiện tại, dùng thời lượng của chuyển mới; đang lật thì đặt thẳng hướng mới.
- **GCĐ:** thuyền hiện ở vị trí mới sau khi mờ 120 ms; dấu hiệu ổn định vẫn hiện.
- **Tiến độ thoát trận:** thanh `scaleX` theo `escape / 100`, cập nhật tối đa 10 lần/giây. Qua mốc 50%: vệt nước dài thêm, một lần. Sang `stance_range` thanh đứng yên; sang `stance_close` thanh lùi dần theo mô phỏng; ẩn khi về 0.

## 6. Năm chiêu

Mở đầu chung khi có sự kiện `skill`: nút chiêu lóe viền `--accent` 160 ms; `sfx_skill` theo chiêu; tên chiêu hiện trên thuyền 13 px đậm trong 700 ms (mờ vào 100, mờ ra 150). Không hoạt cảnh, không chân dung to, không dừng trận. Chiêu mới trong lúc chiêu cũ đang diễn: phần mở đầu mới chạy song song, tên chiêu cũ bị thay.

### 6.1 `skill_volley` — Loạt Pháo Dồn

Mô phỏng phát **một** sự kiện `shot` (`skill: 'skill_volley'`, một `hit`, một `dmg`). Ba viên đạn chỉ là hình vẽ của sự kiện đó; cả ba cùng trúng hoặc cùng trượt.

| ms | Diễn biến |
|---|---|
| 0 | Mở đầu chung. Cả mạn thuyền nhô pháo 3 px trong 100 ms. |
| 0 / 120 / 240 | Ba viên rời họng pháo đầu, giữa, cuối mạn thuyền; mỗi viên bay `F` như mục 4. |
| `F` / `F+120` / `F+240` | **Trúng:** viên 1 và 2 mỗi viên trừ `floor(dmg/3)` trên thanh hiển thị, viên 3 trừ phần còn lại. Viên 1, 2: 3 mảnh gỗ, tiếng `sfx_hit` `gain` 0,5, không khựng. Viên 3: phản hồi trúng đủ của mục 4, khựng 60 ms. |
| `F+240` | Một số sát thương duy nhất = `dmg`, 22 px. |
| (trượt) | Ba cột nước lệch nhau 12 px, một tiếng nước ở viên 3. |

GCĐ: ba vạch nối cách nhau 120 ms, thanh đặt ngay ở vạch thứ ba, một số.

### 6.2 `skill_quick_patch` — Vá Gấp

| ms | Diễn biến |
|---|---|
| 0 | Mở đầu chung. Hai tấm ván xuất hiện cách thân 20 px, `opacity 0→1`. |
| 0–180 / 90–270 | Từng tấm áp vào thân, `IN`. Mỗi tấm chạm: thân `scaleY 1→0.97→1` 100 ms. |
| 270 (số lấy từ `skill.healed`) | Thanh thân thuyền tăng 300 ms `OUT`; số `+N` `--good`; 5 chấm sáng bay lên 16 px, 500 ms. |
| 900 | Ván mờ đi trong 200 ms; vết nứt biến mất nếu thân từ `HULL_WEAK` trở lên. |

Bị trúng đạn giữa lúc vá: vá tiếp, số `+` và `−` tách hai cột. GCĐ: ván hiện sẵn 700 ms, thanh và số đặt ngay. `healed` = 0 (thân đang đầy): ván vẫn áp, hiện `+0`, không chấm sáng.

### 6.3 `skill_smoke_veil` — Màn Khói (`captain_mai`)

| ms | Diễn biến |
|---|---|
| 0 | Mở đầu chung. Từ mạn thuyền phun 12 cụm khói `scale 0.2→1`, cách nhau 30 ms, mỗi cụm 400 ms `OUT`. |
| 400 → hết `smokeLeft` | Màn khói trước mũi thuyền, độ đục 0,55, trôi 6 px/s; thuyền mình vẫn thấy qua viền đậm. Vạch thời gian còn lại dưới thuyền. |
| `shot` của địch trượt khi còn khói | Đạn chui vào khói, khói lõm rồi khép 240 ms; tiếng nước. |
| `smokeLeft` về 0 | Khói tan: `opacity→0`, `scale→1.2` trong 350 ms. |

GCĐ: một mảng khói tĩnh, mờ vào và ra 120 ms.

### 6.4 `skill_golden_shot` — Phát Đạn Vàng (`captain_khoi`)

| ms | Diễn biến |
|---|---|
| 0 | Mở đầu chung. Đốm sáng thu vào họng pháo: 8 hạt từ vòng 26 px co về tâm, 200 ms `IN`. |
| `S` = 200 | `sfx_cannon` với `rate 0.9, gain 1`. Đạn 11 px màu `--accent`, vệt dài 40 px, quỹ đạo gần thẳng, bay `0.75 × F`. |
| `S + 0.75F` | Trúng: khựng 70 ms, `trauma` 0,6, vòng sóng `scale 0.3→1.6` 300 ms, 14 mảnh gỗ, số sát thương 26 px giữ 900 ms. Chiêu này luôn trúng. Nếu cắt được phát nặng (sự kiện `mode: exposed` cùng tick): vòng nạp của địch vỡ thành 6 mảnh ngay lúc trúng, rồi mới diễn sơ hở. |

Mô phỏng bắn ngay trong tick bấm; 200 ms gom sáng cộng bay chỉ là trễ hình, tối đa 485 ms. GCĐ: vạch nối dày 4 px 160 ms, viền thuyền địch 300 ms, số 26 px đứng yên.

### 6.5 `skill_borrow_wind` — Mượn Gió (`captain_ba_sau`)

| ms | Diễn biến |
|---|---|
| 0 | Mở đầu chung. 10 vệt gió quét từ trái sang phải, 320 px/s, trong 500 ms. |
| 120–320 | Buồm no 115% rồi về 105% `BACK`; thuyền nhấc 3 px. |
| 320 → hết `windLeft` | 4 vệt gió nhẹ lặp phía sau thuyền, vệt nước dài gấp đôi, vạch thời gian còn lại. Nếu đang ở `stance_withdraw`, vệt gió đổi chiều theo mũi thuyền. |
| `windLeft` về 0 | Buồm về bình thường 240 ms `OUT`. |

GCĐ: 3 mũi gió tĩnh sau thuyền suốt thời gian hiệu lực.

### 6.6 Nhịp của địch: `mode`, phát nặng, `rage`, `phase2`

Dải ý định (hình, chữ, thanh đếm) là HTML của DS-UX; dưới đây là phần trong cảnh. Thanh đếm luôn chạy đúng `modeLeft`, kể cả khi GCĐ, vì là thông tin.

| Sự kiện | Diễn biến | GCĐ |
|---|---|---|
| `mode: charging` | Chuông báo một tiếng. Pháo địch nhô 5 px; vòng nạp 30 px quanh họng pháo khép dần đúng `ticks × 100` ms; thuyền địch chúi về sau 3°. 6 tick cuối: vòng dày gấp đôi (không nháy). | pháo đã nhô, vòng vẫn khép |
| `shot` với `heavy` | Đạn 11 px, vệt 26 px, giật lùi 8 px, bay `F`. Trúng: khựng 70 ms, `trauma` 0,55, 12 mảnh gỗ, số 24 px, rung thiết bị. Đang ở `stance_withdraw`: thêm vòng nước chắn trước mũi thuyền 240 ms, để thấy là đỡ đúng lúc. Trượt: cột nước 32 px. | vạch nối dày 4 px, viền 300 ms |
| `mode: exposed` | Địch nghiêng 6°, buồm xẹp 60%, 3 cụm khói trắng, vòng nét đứt quanh thuyền quay chậm tới hết `ticks`. Riêng `copper_star_enforcer`: 4 tấm đồng bật ra, hết sơ hở thì khép lại trong 200 ms. | nghiêng sẵn, vòng đứng yên |
| `mode: normal` | Về dáng thường 200 ms `OUT`. | tức thì |
| `rage` | Một lần: buồm địch giật `scaleX 1→1.12→1` 300 ms, từ đó vệt khói đen mảnh sau thuyền tới hết trận. | khói tĩnh |
| `phase2` | Một lần: soái thuyền kéo thêm một cờ `black_wave_band` 500 ms `OUT`, sóng cao thêm 20%. | cờ hiện sẵn |

`mode` đổi khi hình cũ chưa xong: N1. Cảnh chờ `story.hint.heavy` là lúc tạm dừng mô phỏng, đồng hồ trình diễn dừng theo.

## 7. Chạm trán (`screen_encounter`)

Địch đã vào cảnh từ hành trình (GAME_FEEL 6.2). Hai thuyền đứng cách nhau, nút hiện ngay, nhận bấm sau 250 ms.

**Thương Lượng luôn thành công**, không có cảnh thất bại. Người chơi phải thấy rõ đã trả gì.

| Tình huống | Dòng thời gian | GCĐ |
|---|---|---|
| `enc_parley`, đủ tiền | 0: địch hạ pháo, hai thuyền bớt nhấp nhô. 0–500: ô tiền giảm (M20), chữ `−N`, 5 xu trong canvas bay cung từ thuyền mình sang địch, cách nhau 50 ms, 300 ms mỗi xu. 500: cờ hiệu địch phất một lần. 600–1100: địch rời khung về phải `IN`. | tiền đặt ngay, `−N` 700 ms, địch mờ 120 ms |
| `enc_parley`, thiếu tiền | Như trên, tiền về 0; từ 260 ms: mỗi món trong `cargoLost` thành kiện mang biểu tượng hàng, tối đa 4 kiện (món nhiều nhất trước), cách nhau 90 ms, chuyền sang địch 320 ms `IN_OUT`; `Toast` ghi tiền và số hàng; thanh khoang M22; thuyền nổi lên. Địch rời khung từ 900 ms. | kiện hiện sẵn cạnh địch 700 ms |
| `enc_parley`, không tiền không hàng | 0–400: địch khựng, lắc cờ hai nhịp; 400–900: rời khung. Không tiếng trả tiền. | địch mờ 120 ms |
| `enc_evade` được | 0: lớp buồm của `sfx_cast_off`. 0–600: thuyền mình vượt lên và rời khung về phải `IN`, địch lùi về trái. | địch mờ 120 ms |
| `enc_evade` hụt (`evadeFailed`) | 0: địch áp lại 24 px trong 220 ms `OUT`; 220: va mạn, `sfx_hit`, `trauma` 0,3, thanh thân giảm từ `hullBefore` tới `hullAfter`, số `−N`; `encounter.failed` giữ 1000 ms rồi sang `screen_battle`. | thanh đặt ngay, dòng chữ 1000 ms |
| `enc_evade` trước trùm | Quay đầu, mục 10.6. | |
| `enc_fight` | sang `screen_battle` ngay, thuyền giữ nguyên vị trí | như nhau |
| `encounter.settle` | Dàn Xếp, mục 11. | |

Bấm hoặc Enter bỏ qua mọi đoạn trên sau 250 ms; dòng Né Tránh hụt hiện tối thiểu 500 ms.

## 8. Thả Hàng (`cargoJettisoned`, `jettison`)

Dùng chung cho hai nơi. Ở chạm trán: thả bao nhiêu lần cũng được, theo số người chơi chọn trong khay. Trong trận: đúng một lần, một mẻ, chỉ khi đang `stance_withdraw`; thêm thước thoát nhảy `+` 300 ms `OUT` và nút chuyển hẳn sang trạng thái đã dùng. Khoá ở trận trùm nên không có cảnh nào cho trùm.

| ms | Diễn biến |
|---|---|
| 0 | Tiếng nước hai nhịp. Tổng số lượng quy ra `min(4, max(1, ceil(qty/4)))` kiện, mang biểu tượng hàng của món nhiều nhất. |
| 0–540 | Các kiện cách nhau 80 ms, bay cung cao 20 px ra phía lái, 300 ms mỗi kiện, chạm nước: cột nước 12 px. |
| 120–520 | Thuyền nổi lên theo công thức mức chìm mới, `BACK`; thanh khoang (M22) và chữ `−N` cạnh khoang. |
| 540–1500 | Kiện nổi trôi về phía địch rồi mờ. |

Người chơi phải thấy cả mất (`−N`, kiện trôi) lẫn được (thuyền nhẹ; phần trăm Né Tránh hoặc Thoát nhảy 240 ms). Thả tiếp khi đang diễn: N1 cho mức nổi, kiện mới thêm vào nhưng tổng không quá 6. GCĐ: kiện hiện sẵn trên nước 600 ms, mức nổi đặt ngay.

## 9. Mở trận

Trước trận cảnh đứng yên, thuyền đã ở vị trí. Trận bắt đầu khi người chơi chọn thế trận đầu tiên; mô phỏng chạy ngay, mở trận không giữ người chơi lại.

| ms | Diễn biến |
|---|---|
| 0 | Thuyền mình dịch tới x của thế vừa chọn (mục 5); tên địch hiện trên thuyền địch 900 ms. |
| 0 | Trùm `black_wave_flagship`: thêm chuông báo, thuyền địch vào 700 ms, cờ `black_wave_band` phất một lần. |

GCĐ: thuyền có sẵn ở vị trí, tên hiện 900 ms.

## 10. Kết trận (`end`)

Chung cho mọi kết cục: khoá nút trận (mờ 100 ms), về 1x, tắt hiệu ứng chiêu trong 150 ms. Đạn đang bay **bay hết** để phát quyết định được thấy trọn; mốc 0 của các bảng dưới là lúc viên cuối chạm, muộn nhất 650 ms sau `end`. Hậu quả được **tính trước** khi diễn nhưng chỉ áp vào trạng thái sau khi diễn xong (ARCHITECTURE mục 7). Kiện hàng trong cảnh phải đúng món thật được hoặc thật mất; số xu bay chỉ là tượng trưng. Bấm, Enter hoặc Space sau 250 ms: tới thẳng `screen_result`.

| `outcome` | Địch thường: đi tiếp | Trùm |
|---|---|---|
| `win` | 10.1 | 10.1, bản trùm |
| `rout` | 10.2 | không xảy ra |
| `escape` | 10.3 | 10.3 rồi 10.6 |
| `timeout` | 10.4 | 10.4 rồi 10.6 |
| `lose` | 10.5 | 10.5, không mất hàng |

### 10.1 `win`

| ms | Diễn biến |
|---|---|
| 0 | Khựng 70 ms, `trauma` 0,5. |
| 70–600 | Địch **không nổ, không chìm**: buồm hạ, nghiêng 8°, khói trắng, cờ trắng kéo lên. |
| 250 | `sfx_win`; rung thiết bị. |
| 400–1000 | Xu bay từ địch sang mình, 5 xu. Có `loot` (thắng ở `stance_close`): thêm tối đa 4 kiện, cách nhau 90 ms, 420 ms mỗi kiện `IN_OUT`; phần `leftBehind` nổi lại trên nước. Khoang đầy hẳn, không lấy được đơn vị nào: các kiện nổi là kiện trơn, không có biểu tượng hàng. |
| 1200 | Sang `screen_result`. |

**Bản trùm**, 2200 ms: không xu, không kiện. 600–1400: hai cờ `black_wave_band` trên soái thuyền hạ xuống. 900–2000: 12 dải lụa rơi. 2200: sang `screen_result`, rồi hội thoại `boss_win` nối `ending`.

### 10.2 `rout` — địch bỏ chạy

Vẫn là thắng, có thưởng nhưng nhỏ hơn: người chơi phải thấy cả hai điều.

| ms | Diễn biến |
|---|---|
| 0–200 | Địch lật mũi sang phải (`scaleX`), vệt nước dày. |
| 150 | `sfx_win` bản rút gọn. |
| 200–800 | Địch lao khỏi mép phải `IN`; một túi tiền văng lại, bay cung 24 px, rơi nổi giữa hai thuyền. |
| 600–1000 | Túi được kéo về thuyền mình 300 ms `IN_OUT`; tới nơi: 3 xu nảy, `sfx_sell` bậc `good`. |
| 1200 | Sang `screen_result`. Không cờ trắng, không kiện hàng, không rung. |

### 10.3 `escape`

| ms | Diễn biến |
|---|---|
| 0 | Lớp buồm của `sfx_cast_off`; thước thoát đầy. |
| 0–650 | Thuyền mình lướt khỏi mép trái `IN`; địch nhỏ dần `scale 1→0.8`. |
| 850 | Sang `screen_result`. Giọng nhẹ nhõm, không phải thua. |

### 10.4 `timeout`

Không ai thắng: hai bên cùng mệt.

| ms | Diễn biến |
|---|---|
| 0–300 | Đồng hồ dừng ở 0; pháo hai bên thụt vào, buồm cùng xẹp 40%. |
| 200 | `sfx_cast_off` lớp buồm, `gain` 0,7. |
| 300–1000 | Hai thuyền trôi ra hai mép `IN_OUT`, một dải sương ngang (5 vệt mờ, màu nhạt) khép giữa. Không dùng màu `band` của pha gió vì nó che mất buồm. |
| 1100 | Sang `screen_result`. |

### 10.5 `lose` — `towed_home`

| ms | Diễn biến |
|---|---|
| 0 | `sfx_lose`; không cộng `trauma`. Thuyền mình hạ buồm 300 ms, nghiêng 5°, vẫn nổi. |
| 200–700 | Địch vớt tối đa 3 kiện hàng rồi lùi về phải. **Trùm:** không lấy gì; soái thuyền hạ pháo và quay đi. |
| 600–1200 | Ghe nhỏ treo đèn lồng vào từ trái 400 ms `OUT`, dây thừng nối hai thuyền; rung thiết bị. |
| 1200–1600 | Hai thuyền cùng trôi về trái. |
| 1600 | Sang `screen_result`. |

Không màn đỏ, không chữ thua cuộc to, không làm tối cảnh.

### 10.6 Quay đầu trước trùm

Dùng khi chọn `enc_evade` trước trùm, và khi `escape` hoặc `timeout` với trùm. Người chơi không thua và không mất gì; cảnh phải nói "để lần sau".

| Từ đâu | Diễn biến |
|---|---|
| `enc_evade` | 0: lớp buồm của `sfx_cast_off`. 0–160: thuyền mình lật mũi sang trái. 160–900: rời mép trái `IN`; soái thuyền đứng yên, phất cờ một lần ở 400. 900: sang `screen_voyage` với `leg` là `returning`: chỉ diễn cảnh cập bến 500 ms của GAME_FEEL 6.2, chiều lật ngược, tới bến xuất phát; rồi `screen_port`. |
| `escape`, `timeout` | 10.3 hoặc 10.4 → `screen_result` có dòng `encounter.turn_back` → bấm tiếp tục → `screen_voyage`, `leg` là `returning`: cảnh cập bến lật ngược 500 ms → `screen_port`. |

Dải ngày chạy hết số ngày đã báo trong lúc cập bến, vì lịch vẫn trôi đủ. Bấm để bỏ qua sau 250 ms.

**GCĐ cho cả mục 10:** cảnh cuối đứng yên (cờ trắng / địch xa dần và túi tiền / biển trống phía sau / hai thuyền xa trong sương / ghe đèn lồng đã buộc dây / thuyền quay mũi) mờ vào 120 ms, giữ 900 ms (trùm 1200), rồi đi tiếp. Tiếng giữ nguyên.

## 11. Dàn Xếp với trùm (`encounter.settle`)

Khoảnh khắc ký hiệu, ngang tầm hạ trùm: cùng 2200 ms, cùng `sfx_win`, cùng mẫu rung, không tiếng nào mới. Ý hình: cả năm bến lần lượt đứng ra bảo đảm cho mình. Luật ở `sea-encounters` mục 7: nút mở khi `pactReady`, `outcome` là `settled`, không qua `screen_result`; trạng thái đã lưu trước khi diễn. Luôn vẽ đủ `n` = 5 lá cờ, kể cả khi một bến vừa tụt bậc, vì `pactReady` không tắt.

| ms | Diễn biến |
|---|---|
| 0 | Nút nhấn M10. Mọi nút mờ 100 ms. Hai thuyền hạ buồm 300 ms, pháo soái thuyền thụt vào, sóng giảm còn nửa biên độ. |
| `300 + 170i` | Lá cờ thứ `i` (0 tới 4) của từng bến kéo lên dây cờ giữa hai thuyền: `translateY 14px→0`, 160 ms `BACK`; mỗi lá một dấu `scale 1.8→1` 120 ms `IN`. Tiếng dấu cao dần (`sfx_trust`, một lần `play` bắt đầu ở 300). Dùng dấu bến nhỏ có sẵn của DS-ART, thứ tự GLOSSARY. |
| 1150 | Chiêng ngân. Sợi dây cờ sáng `--accent` từ trái sang phải 250 ms. |
| 1250 | `sfx_win`; rung thiết bị. Cờ `black_wave_band` trên soái thuyền hạ xuống. |
| 1250–2100 | Hai thuyền áp mạn (tâm 0,42 và 0,60) 500 ms `IN_OUT`; 12 dải lụa rơi như bản trùm. Không khựng, không `trauma`. |
| 2200 | `overlay_dialogue` cảnh `pact` nối `ending`, rồi đi tiếp tới bến đích. |

- **Bỏ qua:** sau 250 ms, bấm bất kỳ tới thẳng hội thoại. Bấm đúp nút không dàn xếp hai lần.
- **Chưa đủ điều kiện:** nút khoá, bấm chỉ có M12; không diễn lá cờ nào.
- **GCĐ:** dây cờ đủ 5 lá và hai thuyền áp mạn mờ vào 120 ms, giữ 1200 ms; chuỗi tiếng giữ nguyên.

## 12. `screen_result`

Tiêu đề hiện ngay; các dòng được và mất hiện cách nhau 90 ms, `opacity 0→1` và `translateY 6px→0` 140 ms `OUT`, tổng không quá 700 ms. Tiền chạy M20; nếu có tiền thưởng, `sfx_sell` bậc `good` một lần ở dòng tiền (bỏ với `rout` nếu đã phát trong cảnh). `rout`: cùng tiêu đề thắng, một dòng tiền, rồi `story.hint.rout` hiện cuối cùng, `opacity` 140 ms. Nút tiếp tục hiện từ đầu, nhận bấm sau 250 ms; bấm thì mọi giá trị về cuối và đi tiếp trong cùng một lần bấm. Chữ Tín đổi (nếu có) dùng GAME_FEEL 5.2. GCĐ: tất cả hiện cùng lúc.

## 13. Kiểm nghiệm

1. Chạy cùng hạt giống và cùng chuỗi lệnh theo tick bốn lần: không trình diễn, đầy đủ, GCĐ, 2x. Trạng thái cuối và danh sách sự kiện phải giống hệt.
2. Bơm cả danh sách sự kiện trong một khung: không lỗi, thanh thân thuyền đúng giá trị cuối, không quá 80 hạt, 6 đạn, 4 số.
3. Ở 360×640 và iframe 318×478: người lạ nhìn ảnh chụp giữa trận nói đúng ai đang bắn, ai trúng, đang ở thế nào.
4. Đổi thế trận 10 lần trong 2 giây: thuyền dừng đúng x của thế cuối.
5. Ẩn thẻ giữa trận 30 giây rồi trở lại: `t` không nhảy, không dồn tiếng.
6. Sau mỗi trận: `trauma` = 0, không còn vòng lặp khung hình, không còn hạt sống.
7. Cả năm `outcome`, quay đầu trước trùm và Dàn Xếp đều có cảnh riêng, đi đúng màn hình kế tiếp ở `UX_FLOWS.md` mục 2.
8. Một sự kiện `shot` của `skill_volley` vẽ đúng ba viên, một số sát thương, thanh thân giảm đúng `dmg`; không sinh thêm sự kiện nào.
9. Bật, tắt 2x mười lần trong một trận: kết cục, tick cuối và chuỗi sự kiện không đổi so với 1x khi thao tác rơi vào cùng tick.
