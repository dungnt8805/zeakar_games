# ARCHITECTURE: Haggle Harbor

> Chủ: TL. Đường dẫn code tính từ `public/playable/haggle-harbor/`. Trường dữ liệu và bản lưu: `tech/DATA_SCHEMA.md`. Ai làm file nào: `tech/DEV_STREAMS.md`. Kiểm thử: `tech/TEST_PLAN.md`. Chữ ký hàm nằm trong JSDoc của chính module; khi tài liệu này và JSDoc lệch nhau thì báo TL, không tự chọn.

## 1. Tóm tắt

HTML, CSS và ES module chạy thẳng từ file tĩnh; không build, thư viện, mạng, ảnh hay file tiếng. Luật là hàm thuần trên một trạng thái JSON. Giao diện, bot và test đều đổi trạng thái qua **một** cổng: `dispatch(state, action)` ở `core/game.js`.

```
nút bấm, phím, bot
      │ action
      ▼
core/store.js ──► core/game.js dispatch() ──► một handler trong sys/ ──► reactor (Sổ, nhiệm vụ)
      │                  trả { ok, reason, data, state, events, persist }
      ├─ ghi persist và best qua core/storage.js
      ├─ screen.update(state, events)     màn hình đang mở vẽ số mới
      ├─ bus: fx/director.js (tiếng, rung), ui/notices.js (hàng đợi thông báo)
      └─ router: chuyển màn nếu trạng thái đòi
```

## 2. Cây thư mục

| Nơi | Chứa gì | Được đụng DOM? |
|---|---|---|
| `core/` | Danh mục ID, sự kiện, hành động; RNG, làm tròn; dispatch; kho, bus, router, phím, chữ, vòng lặp khung hình, debug | `router`, `keys`, `storage`, `loop`, `debug`, `applyStatic` có; phần còn lại không |
| `data/` | Bảng số chép từ tài liệu BA | Không |
| `sys/` | Luật | Không |
| `i18n/` | Chữ | Không |
| `art/` | Hàm trả về chuỗi SVG | Không |
| `fx/` | Âm thanh, chuyển động, rung, cảnh trận | Có, chỉ khi hàm được gọi |
| `ui/` | Khung, thành phần dùng chung, thông báo | Có, chỉ khi hàm được gọi |
| `screens/` | 12 màn hình, 4 lớp phủ, cảnh hành trình | Có, chỉ trong `mount` và sau đó |
| `css/` | `base.css` và một file cho mỗi khu vực | |

**File khoá.** `core/{ids,events,actions,types,rng,round,catalog}.js`, `screens/index.js`, `i18n/index.js`. Luồng 1 đứng tên sở hữu nhưng chỉ TL được đổi, vì mọi luồng phụ thuộc vào chúng.

**Cờ `STUB`.** Mỗi module chưa làm có `export const STUB = true`. Chủ file xoá dòng này khi làm xong. Test cần module của luồng khác ghi `{ skip: ship.STUB }` với `import * as ship`. Điều kiện vào G4: không còn module nào xuất `STUB`, không file nào import `core/stubs.js` (file ấy đã xoá).

## 3. Luật viết code

1. `sys/`, `data/`, `i18n/`, `core/{state,game,rng,round,actions,events,ids}` import và chạy được trong Node không có DOM. Cấm trong các file đó: `Math.random`, `Date`, `performance`, `window`, `document`, `localStorage`, `Math.pow`, toán tử `**`, `Intl`, `toLocaleString`.
2. Các module `sys/` được import vòng nhau, nên **không gọi hàm của module `sys/` khác ở cấp cao nhất của file**; chỉ gọi bên trong hàm.
3. Hàm hỏi (`quote…`, `…At`, `max…`) không đổi trạng thái. Chỉ `apply` của handler, reactor và các hàm có tham số tên `draft` được đổi.
4. Mỗi phần trạng thái có một cửa ghi: hàng qua `sys/cargo.js`, Chữ Tín qua `trust.addTrust`, ô giá qua `ledger.recordPort` (riêng tin đồn do `sys/rumors.js` ghi một ô).
5. Màn hình không tự tính luật và không viết chữ cứng. Khoá nút dựa vào `Reject` do luật trả về, đưa thẳng vào `button({ blocked })`.
6. Trình diễn chỉ đọc. Tắt cả `fx/` thì kết quả game không đổi.
7. Không `innerHTML` với chữ; chỉ chuỗi SVG của `art/draw.js` được đưa vào qua `ui/widgets.svg()`.

## 4. `dispatch`

```
dispatch(state, action):
  1. handler = handlers()[action.type]; không có, hoặc trường khác ACTIONS[type].args → từ chối "invalid"
  2. state null và không phải campaign.start → "invalid"
     hành động market.*, guild.*, shipyard.*, quest.*, tutorial.*, voyage.castOff khi state.voyage ≠ null → "invalid"
     hành động còn lại (trừ campaign.start) khi state.voyage = null → "invalid"
  3. r = handler.check(state, action); có r → { ok: false, state, events: [], persist: null, reason, data }
  4. draft = structuredClone(state); handler.apply(draft, action, emit). campaign.start thay draft bằng createCampaign
  5. duyệt events từ đầu tới cuối, kể cả sự kiện mới thêm: gọi lần lượt reactors()
  6. persist theo mục 5; trả { ok: true, state: draft, events, persist }
```

- Đầu vào không bao giờ bị sửa. `ok: false` trả lại đúng đối tượng cũ.
- `check` phải bắt cả số lượng không nguyên, âm, 0 và ID lạ (`invalid`). `dispatch` không ném lỗi vì dữ liệu của người gọi.
- `campaign.start` được `apply(draft, …)` với `draft = {}` rồi `Object.assign(draft, createCampaign(action))`.
- Không có sự kiện cho hành động bị từ chối. Kho phát `actionRejected` lên bus; `ui/notices` hiện `common.action_failed` và router vẽ lại màn từ trạng thái thật. Không có tiếng ở đây (mục 8.2).
- `legalActions(state)` nối `list(state)` của mọi handler. `list` chỉ trả vài hành động hữu ích (ví dụ mua 1, nửa, tối đa), không liệt kê mọi số lượng; mọi phần tử trả về phải được `dispatch` nhận.

### 21 hành động

| Hành động | Trường | Việc | Luồng |
|---|---|---|---|
| `campaign.start` | `captainId, seed` | Tạo chiến dịch, đè bản lưu | 1 |
| `market.buy` | `goodId, qty, credit` | Mua, có thể mua chịu | 3 |
| `market.sell` | `goodId, qty` | Bán | 3 |
| `guild.accept` | `contractId` | Nhận khế ước, chép nguyên vào trạng thái | 6 |
| `guild.handOver` | `contractId` | Nộp hàng Thu Mua | 6 |
| `guild.payDebt` | | Trả nợ của bến đang đậu | 6 |
| `guild.listen` | | Nghe một tin | 6 |
| `shipyard.repair` | | Sửa tối đa trong khả năng | 7 |
| `shipyard.upgrade` | `upgradeId` | Lên một cấp | 7 |
| `shipyard.swap` | `shipId` | Đổi thuyền | 7 |
| `quest.deliver` | | Nộp hàng nhiệm vụ, từng phần được | 10 |
| `quest.report` | | Báo việc xong | 10 |
| `tutorial.off` | | Bỏ qua hướng dẫn | 10 |
| `voyage.castOff` | `toPortId` | Nhổ neo | 5 |
| `voyage.meet` | | Thuyền tới điểm chạm trán | 5 |
| `voyage.resume` | | Rời kết quả trận, đi tiếp hoặc quay về | 5 |
| `voyage.arrive` | | Cập bến | 5 |
| `encounter.jettison` | `items: [{goodId, qty}]` | Thả hàng trước khi chọn | 8 |
| `encounter.choose` | `choiceId` | Thương Lượng, Né Tránh, Giao Chiến | 8 |
| `encounter.settle` | | Dàn Xếp với trùm (`enc_settle`) | 8 |
| `battle.end` | `log` | Kết trận: luật tự chạy lại `log` rồi mới tính kết quả | 8 |

Lý do từ chối và khoá chữ của từng lý do nằm ở `REASONS` trong `core/actions.js`; `REASON_SLOTS` cùng file đổi dữ liệu thành chỗ điền (`tierId`, `stanceId` → `{tier}`; `portId`, `viaPortId` → `{port}`; `need` → `{qty}`; `n` → `{n}`). Chỉ `ui/widgets.reasonText()` áp bảng này. Thứ tự báo khi có nhiều lý do: chưa mở → bậc → khoang → tiền.

## 5. Chuyến đi, thứ tự xử lý và thời điểm lưu (chốt C-11)

`state.voyage` khác `null` nghĩa là đang trên biển. `leg` cho biết đang ở đâu:

```
castOff ─► sailing ─(có địch) meet ─► encounter ─► choose fight, evade hụt ─► battle ─ battle.end ─► result ─ resume ─┐
              │                          │                                                                     ├─► sailing ─ arrive
              │ arrive (không có địch,    ├─ parley, evade được, settle ─────────────────────────────────────────┤
              │  hoặc đã xử lý xong)      └─ evade trước trùm ─► returning ─ arrive                              └─► returning ─ arrive
              ▼                                                                                                  (thua; trùm: thoát, hết giờ)
            bến
```

`passed` và `settled` không qua `screen_result`: handler phát `encounterResolved` rồi `voyageResumed` trong cùng một lần. `encounter.outcome === null` khi `leg` là `sailing` nghĩa là địch còn ở phía trước; lúc đó `voyage.arrive` bị từ chối, nên không thể bỏ qua chạm trán.

**`voyage.castOff`:** kiểm điều kiện (`tripQuote().blocked`) → `trust.settleVisit` → `voyageIndex += 1` → trừ phí → chốt số ngày và pha → `encounter.rollEncounter` (có thể tắt `encounterImmune`) → phát `voyageStarted`. Phát sự kiện Chữ Tín trước `voyageStarted`.

**`voyage.arrive`:** `day += days`, `portId = landPortId`, bỏ `voyage`, phát `arrived` → `contracts.settleArrival` (giao đúng hạn, rồi lỡ hẹn) → `trust.checkDebts` → `ledger.recordPort` → `rumorHeard = false`, `visitTrade = 0`. Bước nhiệm vụ `arrive` do reactor nhiệm vụ xử lý sau các việc trên, đúng thứ tự 1–7 của `voyage-map` mục 4.

**`encounter.*` và `battle.end`** (luồng 8): khi có kết cục, cùng một lần cập nhật ghi `encounter.outcome`, `landPortId`, `towed`, `turnedBack`, bật `encounterImmune`, rồi phát `encounterResolved`. `leg` thành `result`, hoặc `sailing` / `returning` khi không qua `screen_result`.

**`flags.seenHeavyHint`:** `stepBattle` bật `Battle.heavySeen` khi địch vào `charging`. `battle.end` chạy lại `log`, thấy `heavySeen` thì đặt cờ. `screen_battle` hiện `story.hint.heavy` khi cờ còn tắt **và** trận này chưa hiện; việc "trận này đã hiện" do màn tự nhớ, vì cờ chỉ đổi lúc hết trận. Bài học chỉ mở ở nhịp địch đang `charging` và `inputBlock` của `stance_withdraw` là `null`; chưa mở được thì màn nhớ là còn nợ, sang trận sau vẫn hiện. Chấp nhận: hoãn, hết trận trước phát nặng sau rồi tải lại trang thì mất bài học. Đóng thẻ giữa trận thì trận sau hiện lại, đúng như mọi thứ khác trên biển.

### Bản nào được ghi

`dispatch` quyết định; kho chỉ ghi đúng `persist` nhận được.

| Tình huống | `persist` |
|---|---|
| Hành động ở bến, `campaign.start`, `voyage.arrive` | Trạng thái mới |
| `voyage.castOff` | Trạng thái **đầu vào**, tức trước khi cộng Chữ Tín của lần ghé, trước khi tăng `voyageIndex`, trước khi đổi `encounterImmune`, trước mọi số ngẫu nhiên |
| Trên biển | `null` |
| Hành động vừa làm `ending` đổi từ `null` | Trạng thái **đã cập bến đích**: chạy tiếp `voyage.resume` (nếu `leg` là `result`) rồi `voyage.arrive` qua chính `dispatch`, lấy trạng thái cuối, bỏ sự kiện |

Dòng cuối dùng chính luật cập bến, nên bản lưu luôn bằng đúng trạng thái mà người chơi sẽ có nếu xem hết cảnh. Trạng thái đang chơi vẫn ở trên biển. Mở lại thì ở bến đích, cảnh không phát lại.

`best` được kho ghi sau mỗi lần có `persist` không phải của `castOff`: `min(max(0, netWorth), BEST_CAP)`, chỉ khi lớn hơn giá trị cũ. Tính trên `persist`.

## 6. Bảng sự kiện (chốt C-07)

Quy ước: `camelCase`, thì quá khứ, ID luôn có đuôi `Id` (`portId`, `goodId`, `enemyId`…). Sự kiện là đối tượng phẳng `{ type, …payload }`. Bảng máy đọc: `core/events.js`; `eventProblems(event)` kiểm một sự kiện.

| Sự kiện | Phát từ | Ai nghe | Ghi chú |
|---|---|---|---|
| `campaignStarted` | 1 | router, thông báo | `campaign.start` phát thêm `sceneRequested` cảnh `start` của `q_ch1_01` |
| `goodsBought`, `goodsSold` | 3 | Sổ, nhiệm vụ, tiếng, thông báo | Tiền trước và sau nằm trong sự kiện |
| `coinChanged` | 6, 7 | tiếng, ô tiền | Chỉ cho `debt`, `repair`, `upgrade`, `ship`. Phí, mãi lộ, thưởng, mua bán đã có số tiền trong sự kiện riêng |
| `trustChanged` | 6 | Sổ, nhiệm vụ, Đóng Dấu | Phát mỗi khi điểm thật sự đổi; bậc đổi khi `tierBefore ≠ tierAfter` |
| `contractAccepted`, `contractCompleted`, `contractFailed` | 6 | nhiệm vụ, thông báo | Hai cái sau có `trustDelta`; `trustChanged` đi ngay sau |
| `debtOverdue` | 6 | dải báo | `trustChanged` đi ngay sau |
| `rumorHeard` | 6 | Hội Quán, Sổ | |
| `upgradeBought`, `shipChanged`, `shipRepaired` | 7 | tiếng, xưởng | |
| `voyageStarted` | 5 | hành trình, tiếng | `windByDay: [{phaseId, wind}]`; `encounterDay` là `null` nếu không gặp địch |
| `encounterStarted` | 5 | nhiệm vụ (`boss_intro`), tiếng | |
| `cargoJettisoned` | 8 | chạm trán, tiếng | Thả trước trận. Thả trong trận là `jettison` của trận |
| `evadeFailed` | 8 | chạm trán | |
| `encounterResolved` | 8 | nhiệm vụ, kết quả, tiếng | `choiceId` là `enc_*` cuối cùng; trùm bị né: `outcome: "passed"`, `turnedBack: true` |
| `voyageResumed` | 5, 8 | nhiệm vụ (cảnh sau trùm), hành trình | |
| `arrived` | 5 | nhiệm vụ, thông báo, tiếng | `towed`, `turnedBack` |
| `questProgressed` | 10 | thông báo | `goodId`, `qty` là `null` trừ khi nộp hàng |
| `questStateChanged` | 10 | thông báo | `rewardCoin` là 0 trừ khi `done` |
| `portUnlocked` | 10 | hải đồ, thông báo | |
| `sceneRequested` | 10 | thông báo → `overlay_dialogue` | |
| `campaignFinished` | 10 | kho, thông báo | Phát khi kết được **quyết**, không phải lúc trả nhiệm vụ |

Sự kiện từng tick của trận (`shot`, `stance`, `skill`, `mode`, `rage`, `phase2`, `jettison`, `end`) do `stepBattle` trả về, đi thẳng vào cảnh trận, không qua bus. Sự kiện của vỏ chỉ có trên bus; người phát và người nghe ở mục 8.1.

**Tên cũ đổi hoặc bỏ**

| Tài liệu ghi | Tên cuối |
|---|---|
| `arrived.port`, `encounterStarted.enemy`, `encounterResolved.enemy`, `.choice` | `portId`, `enemyId`, `enemyId`, `choiceId` |
| `trustChanged {port, delta, tier}` (`trust-contracts` mục 6) | `{portId, before, after, tierBefore, tierAfter, cause}` |
| `contractCompleted {type, from}` | `{contractId, templateId, portId, rewardCoin, trustDelta}` |
| `encounterResolved.voyage` (`story-quests` mục 8) | Bỏ: reactor nhiệm vụ đọc `draft.voyage` |
| `enemy_intent`, `battle_started`, `hull_repaired`, `effect_ended`, `command_rejected`, `separated` | Bỏ, đã có tương đương: `mode`, lúc nhận thế đầu, `skill.healed`, bộ đếm về 0, `actionRejected`, `rout` / `escape` / `timeout` |

**Kết cục trận sang trình diễn:** `win`, `rout`, `escape`, `timeout`, `lose` ứng đúng COMBAT_PRESENTATION 10.1–10.5; `passed` mục 7; `passed` + `turnedBack` mục 10.6; `settled` mục 11. Không gộp.

## 7. Router

| `voyage.leg` | Màn hình bắt buộc |
|---|---|
| `sailing`, `returning` | `screen_voyage` |
| `encounter` | `screen_encounter` |
| `battle` | `screen_battle` |
| `result` | `screen_result` |
| không có chuyến | Màn có dock bất kỳ; vừa cập bến thì `screen_port` |
| không có chiến dịch | `screen_title`, `screen_captain_select` |

- Sau mỗi hành động được nhận: gọi `update(state, events)` của màn đang mở, **đợi** Promise nó trả về (để diễn xong thả hàng, né hụt, kết trận), rồi mới chuyển màn. Thời gian đợi tối đa 4 giây; quá thì chuyển luôn.
- Màn mới mount xong được gọi `update(state, events)` **một lần** với chính các sự kiện đã dẫn tới nó (`[]` khi người chơi tự chuyển màn). Đây là cách `screen_result` nhận `encounterResolved` và `screen_voyage` nhận `voyageStarted`. Màn không giữ sự kiện vào trạng thái.
- `ui/notices.js` nhận cùng danh sách sự kiện và chạy hàng đợi theo `UX_FLOWS` mục 3. `screen_voyage` không chạy đồng hồ khi hàng đợi đang mở hội thoại, vì `router.paused()` là `true`.
- `screen_ledger` mở đè: màn dưới giữ nguyên DOM, gọi `pause()`, đóng thì `resume()`. Mọi màn khác thay nhau: `destroy()` rồi `mount()`.
- Thứ tự lớp, `inert`, trả tiêu điểm: `UI_COMPONENTS` mục 1.2 và 5.
- Thẻ bị ẩn khi đang đánh: `screen_battle` tự gọi `router.open('overlay_settings')`. Hành trình chỉ dừng nhờ `router.paused()`.
- Màn `screen_voyage`, `screen_encounter`, `screen_result` tự bỏ qua thao tác trong 250 ms đầu, vì chúng có thể tự hiện ra khi người chơi không bấm gì. `overlay_dialogue` bỏ qua mọi thao tác (chuột, chạm, phím, kể cả Skip và Esc) trong **400 ms** đầu của mỗi hội thoại mới, để câu đầu luôn được thấy; các câu sau không chờ. Tính từ lúc hội thoại được tạo, kể cả khi nối ngay sau hội thoại khác. Lần bấm tính theo lúc bắt đầu: bấm xuống hoặc giữ phím từ trước mốc thì vô hiệu tới khi nhả. Tiêu điểm vẫn ở Continue. Các luật này riêng với chốt chống bấm đúp dưới đây.

**Không gì tự hiện hay tự mất được đẩy bố cục.** Lý do: dải lên bậc từng đẩy chợ xuống một hàng, người chơi bấm nhầm hàng.

- `Banner` và dải lên bậc nằm trong một ô nổi của `ui/frame.js`, ngay dưới thanh trạng thái (và dải gió), không chiếm chỗ. Nội dung không dịch khi chúng hiện, đổi chiều cao hay mất. `Toast` nằm dưới dải đang hiện, không đè lên nhau.
- Ô ấy không bao giờ che nút chính của màn, khay giao dịch hay dock, ở mọi khung chuẩn.
- Dải tự mất (lên bậc, tụt bậc): bấm vào thì đóng và không làm gì khác, lần bấm không lọt xuống nút bên dưới. Đổi màn khi dải đã hiện khoảng 1 giây thì dải kết thúc.
- `Banner` có nút Đóng cũng tự hiện theo hàng đợi nên theo cùng luật bố cục. Hai loại: **tạm** (`story.quest_done`, `port.opened`) tự mất sau 6 giây nhìn thấy được, hoặc khi đổi màn nếu đã thấy từ 1 giây; **ở lại** (`guild.missed`, `common.save_failed`, `story.free_trade`) tới khi đóng và theo sang màn mới. Thời gian chỉ tính khi dải không bị xếp chờ, không bị lớp phủ che, thẻ đang hiện; đang trỏ hoặc có tiêu điểm thì giữ.
- Luồng 1 làm ô nổi, luồng 9 làm dải.

**Chống bấm đúp, một chỗ dùng chung (luồng 1).** Một lần bấm bị bỏ qua khi đủ cả các điều kiện của nó:

| Loại | Bị bỏ qua khi |
|---|---|
| Con trỏ (chuột, chạm) | cách lần bấm con trỏ trước dưới 350 ms, **và** từ lần đó màn hình hoặc lớp phủ đã đổi |
| Enter, Space | cách lần bấm trước của **chính phím ấy** dưới 350 ms, từ lần đó màn hình hoặc lớp phủ đã đổi, **và** giữa hai lần không có phím nào khác |
| Phím giữ (`event.repeat`) | màn hình hoặc lớp phủ đã đổi từ lúc nhấn xuống: không tác động lên màn mới, dù giữ bao lâu |

- Luôn tự do: lần bấm đầu tiên (không bị hoãn), mọi lần bấm khi màn không đổi (mua liên tiếp), phím tắt, Tab rồi Enter, phím khác, và mọi lần bấm sau 350 ms. Ngoại lệ: Hội Quán chặt hơn, xem mục 8.4.
- Mốc 350 ms là lần bấm **được nhận** gần nhất. Lần bị bỏ qua không thành mốc mới, nên bấm ba lần thật nhanh cũng không lọt.
- Màn chỉ tự chặn thêm khi nội dung đổi **ngay trong màn** (thẻ ở Hội Quán, câu thoại, bước hướng dẫn, khay thả hàng). Việc đổi màn hay đổi lớp phủ để chốt chung lo, không chặn lần hai.
- **Bắt buộc gọi `moved()`** (`ui/frame.js`) khi một lần bấm làm lần bấm kế tiếp ở cùng chỗ, hay cùng phím, sẽ gây **tốn kém hoặc không lấy lại được**, kể cả khi không có gì khác đổi. Bấm đúp nhầm không bao giờ được xác nhận hay mua hai lần. Các trường hợp: nút hai bước vừa chuyển sang bước xác nhận (đổi thuyền, chuyến mới; `ui/widgets.js` gọi, màn không phải gọi); nâng cấp thành công; mua hoặc bán **từ 2 đơn vị trở lên** trong một lần bấm; phím Enter chỉ dời tiêu điểm sang nút tốn kém (dòng hàng, ô số lượng, bến trên Hải đồ, chọn thuyền trưởng).
- **Không gọi** cho thao tác miễn phí hay lặp được: bộ đếm số lượng, thế trận, mua bán từng đơn vị. Những thao tác này phải nhận mọi lần bấm nhanh.

`screen_battle` giữ một `Battle` riêng, gọi `createBattle(battleConfig(state))`, `startBattle` khi có thế đầu, `stepBattle` mỗi 100 ms, tối đa 5 tick mỗi khung. Khi có `end`: diễn cảnh kết, rồi `dispatch({ type: 'battle.end', log })`. Luật chạy lại `log`, nên giao diện không thể báo sai kết quả và bot dùng đúng cửa ấy.

Cảnh kết cần biết hàng thật được và mất. Khi có `end`, `screen_battle` gọi thử `dispatch(state, { type: 'battle.end', log })` của `core/game.js`: hàm thuần, không đổi kho, không lưu, không phát sự kiện. Đưa kết quả qua `resultView` rồi giao cho cảnh; diễn xong mới gọi `store.dispatch` như trên. Đây là chỗ duy nhất một màn được import `core/game.js`, và chỉ để xem trước.

## 8. Khởi động và lỗi

`main.boot`: đọc `?lang=` và cờ debug → `createStorage` (debug: bộ nhớ trong) → cài đặt → chữ, `<html lang>`, `applyStatic` → bus, kho, router, khung → `audio.init`, `fx.init`, `startDirector` → `screen_title` → `ready`.

- `index.html` có sẵn khối `#boot` chứa `common.loading` bằng 7 ngôn ngữ và `common.load_error` cùng nút Thử lại (gọi `location.reload()`), viết trong một đoạn script thường, không phải module, để hiện được cả khi module không tải nổi. Luồng 1 làm; chữ chép đúng từ `i18n/common.js`, có test so khớp.
- `document` nghe `error` và `unhandledrejection` trước khi `ready`: hiện khối lỗi. Sau `ready`: ghi `console.error`, game chạy tiếp.
- Không tự lấy tiêu điểm trước thao tác đầu tiên trong iframe.
- `main.js` import tĩnh `core/debug.js` để lấy `parseFlags`; `installDebug` chỉ chạy khi có `debug=1`, nên bình thường `window.__hh` không tồn tại.
- `Ctx.newSeed` = `() => flags.seed ?? newSeed()`. `screen_captain_select` lấy seed ở đây.
- Khung đặt `data-phase` trên `<html>` theo `phaseOf` của ngày đang hiện.
- `main.js` đặt trên `<html>`: `data-still` khi giảm chuyển động có hiệu lực (CSS dùng `:root:not([data-still])`; JS dùng `fx.reduced()`) và `data-no-shortcuts` khi tắt phím tắt.

### 8.1 Cài đặt và sự kiện của vỏ

`createSettings({ storage, bus })` ở `core/store.js` (luồng 1) cấp `Ctx.settings()` và `Ctx.setSettings(patch)`. `setSettings`: gộp vào giá trị hiện tại → có hiệu lực ngay → ghi `milaan.haggleHarbor.settings` → phát `settingsChanged {settings}` với đủ bốn trường. Không đổi gì thì không ghi, không phát. Ghi hỏng: giá trị mới vẫn dùng trong phiên, phát `saveFailed`. Chỉ `overlay_settings` (luồng 2) gọi `setSettings`.

| Sự kiện của vỏ | Phát từ | Ai nghe |
|---|---|---|
| `actionRejected` | `core/store` | `ui/notices`, router |
| `settingsChanged` | `createSettings` | `fx/director`: `audio.refresh()`, vừa bật tiếng thì thêm `sfx_tap` |
| `saveFailed` | `core/store`, `createSettings` | `ui/notices`: dải báo một lần mỗi phiên |
| `screenChanged` | router | `ui/notices` (mở hướng dẫn), `overlay_tutorial` (tính lại bước) |
| `overlayChanged` | router | `overlay_tutorial` (ẩn khi có lớp phủ khác, hiện lại khi đóng) |

`ui/notices` mở `overlay_tutorial` khi `tutorialStep()` khác `null`; `overlay_tutorial` tự đóng khi nó thành `null`.

### 8.2 Ai phát tiếng

| Tiếng | Nơi phát duy nhất |
|---|---|
| Bấm nút, công tắc, tab, bộ đếm; nút khoá (M12, `sfx_deny`) | `ui/widgets` |
| Sự kiện luật trên bus | `fx/director` |
| Sự kiện trận, đổi thế, chiêu | `screen_battle` và `fx/battle_scene` |
| Cảnh hành trình | `screens/voyage_scene` |

Trả nợ (`coinChanged`, `cause` là `debt`) dùng tiếng xu của mãi lộ (`sfx_buy`, chỉ lớp `coin`): cùng nghĩa "xu rời túi".

Nút khoá không gọi `dispatch`, nên không bao giờ có cả `sfx_deny` của nút lẫn `actionRejected`. Nút mà kết quả có tiếng riêng (mua, bán, nhổ neo, thế trận…) đặt `quiet: true`. Phím tắt bấm chính nút đó. `audio.init` tự gắn mở khoá và `visibilitychange`; đổi `Settings` thành `{ soundOn: sound, volume: 1 }`.

### 8.3 Phần luồng 1 bổ sung, đã nhận vào hợp đồng

| Nơi | Bổ sung | Ai được dùng |
|---|---|---|
| `ui/frame.js` | `showDay(day)`: dải gió, `data-phase` và biểu tượng pha (M32) theo ngày đang diễn | Chỉ `screens/voyage.js` (luồng 5) |
| `ui/widgets.js` | `initWidgets(ctx)` | Chỉ `main.js`, một lần, trước `createFrame` |
| `ui/widgets.js` | `button`: `quiet`, `back`, `sub` (dòng nhỏ thứ hai), `hint` (phím hiện sau khi người chơi đã dùng bàn phím); `segment`: `quiet`; `stepper`: `onEnter`; hàm `reveal`, `announce`, `newId` | Mọi màn |
| `core/router.js` | `createRouter({ root, screens, ctx, frame })`: `screens` gồm cả lớp phủ; `ctx`, `frame` là hàm vì tạo sau | Chỉ `main.js` |
| `core/router.js` | `close('screen_ledger')`, hoặc `close()` khi không có lớp phủ, đóng Sổ | Mọi màn |
| `core/router.js` | `sync`, `refresh`, `escape`, `instance`, `focusScreen` | Chỉ `core/` và `ui/` |
| `ui/notices.js` | `createNotices(frame, ctx)`; `reset()` | Chỉ `main.js`; chỉ router |
| `core/loop.js` | `dt` là 0 ở khung đầu sau khi bắt đầu hoặc hết tạm dừng; `wake()`, `advance(ms)` | Màn chỉ dùng `start` và hàm dừng nó trả về; `wake` của `main.js`, `advance` của debug |
| `core/debug.js` | `?debug=1&screen=<id>&overlay=<id>` mở thẳng một màn hoặc lớp phủ | Dev, QA. Bỏ qua khi thiếu `debug=1` |

**Ngày trên biển.** `state.day` đứng yên tới lúc cập bến. Ngày thứ `k` của chuyến (`k` = 1…`days`) là ngày lịch `state.day + k`; `k` = 0 là lúc nhổ neo. `windByDay[k − 1].phaseId` = `phaseOf(state.day + k)`, `encounter.day` cùng cách đếm, `legPlan().dayAt(ms)` trả `k`.

`screens/voyage.js` gọi `showDay(state.day + k)` ở mỗi `update()` và mỗi khi `k` đổi, kể cả khi Bỏ qua. Khi pha của `k` khác pha của ngày vừa hiện thì gọi thêm `ctx.notices.toast(ctx.fmt.name(phaseId))`, một lần cho mỗi lần đổi. **M32 không có khoá chữ riêng:** thông báo chỉ là tên pha, dùng `name.phase_*` có sẵn. `voyage.wind_turns` vẫn là chữ của Hải đồ. Tổng giữ 324 khoá.

**Ngày đang hiện (sửa G4-k1, làm ở giai đoạn B).** `ui/frame.js` là nơi duy nhất biết ngày đang hiện, và xuất thêm `shownDay()`: số ngày đang nằm trên dải gió. Không thêm trường vào `State`, không thêm sự kiện. Mỗi lần `frame.update(state)`, ngày được chọn như sau:

| Trạng thái | Ngày hiện |
|---|---|
| `voyage` là `null` | `state.day` |
| `leg` là `encounter`, `battle`, `result` | `state.day + voyage.encounter.day` |
| `leg` là `sailing`, `returning` | giữ ngày của `showDay` gần nhất nếu nằm trong `state.day`…`state.day + days`; không thì `state.day` |

Khung chọn ngày trước rồi mới vẽ một lần, nên M32 không chạy lại. Luồng 1 làm phần khung. Luồng 2 làm `overlay_almanac`: lấy `const day = shownDay()`, dùng cho tiêu đề, `cycleDay(day)` và `almanac({ ...state, day })`. Luồng 5 giữ nguyên lời gọi `showDay`. Luồng 8, 9 không phải làm gì. Ngoài `overlay_almanac` không ai đọc `shownDay`; luật và chữ khác vẫn dùng `state.day`.

**Neo hướng dẫn.** Luồng 1 đặt `dock-*`, `wind`, `coins`, `hold`; luồng 3 `market-row`, `market-qty`, `market-action`; luồng 4 `quest-card`; luồng 5 `map-port`, `map-depart`. Phần tử gốc của `screen_market` mang `data-good`, của `screen_sea_map` mang `data-port`: ID đang chọn, không có thì bỏ thuộc tính. `overlay_tutorial` đọc hai thuộc tính này làm `selected` cho `tutorialAnchor`.

### 8.4 Phần luồng 6 bổ sung

| Việc | Chốt |
|---|---|
| `creditState` khi bậc còn thấp | Nhận: `available: false`, `blocked` là `needTier` với `CREDIT_TIER`. `available` vẫn là cờ để ẩn công tắc mua chịu |
| Ký Gửi không vào `takenOffers` | Nhận: nó không chiếm ô của bảng. Đang giữ một Ký Gửi thì không được mời thêm |
| `trust.debtQuote`, `contracts.boardEnd`, `rumors.listenBlock` | Nhận, hàm thuần, màn khác được dùng |
| `questPanel` trong `screens/guild_hall.js` | Nhận, chỉ cho màn ấy và test |
| `trustDelta` trong `contractCompleted`, `contractFailed`, `debtOverdue` | **Sửa:** là số điểm **thật sự đổi** sau khi kẹp 0…`TRUST_MAX`, có thể là 0. Luồng 6 sửa `close()` ở `sys/contracts.js` và `checkDebts()` ở `sys/trust.js`: tính số kẹp trước, phát sự kiện, rồi gọi `addTrust`; thứ tự sự kiện giữ nguyên. Số ấy là 0 thì không có `trustChanged`. `Contract.trustDelta` trong bảng và bản lưu vẫn là số hứa. `ui/notices.js` không phải sửa |
| Tin phiên chợ | **Đã chốt, BA-1 duyệt** (`port-services` mục 5): hết hạn sau ngày `fairDay − 1`, nên không bao giờ đọc "sau 0 ngày". Luồng 6 đặt `expires` ở `sys/rumors.js`; QA sửa `lib/model.mjs` |

**Thước Chữ Tín, mọi màn:** phần đầy = Chữ Tín ÷ ngưỡng của bậc kế (`TIERS[next].min`), tính từ 0, không tính từ ngưỡng bậc đang có. Ví dụ 30 điểm ở `trust_regular`: 30/50. Bậc cao nhất không có bậc kế: thước đầy, chữ chỉ ghi số điểm (`design/SCREEN_SPECS.md`, Bến). Áp dụng cho `screen_port`, `screen_guild_hall`, `screen_ledger`.

**Bấm đúp ở Hội Quán, chặt hơn mốc 350 ms của mục 7** (`onePress` trong `screens/guild_hall.js`). Lý do: mỗi thao tác ở đây làm các thẻ dời chỗ ngay trong màn, nên nút khác có thể rơi vào đúng chỗ con trỏ hoặc nhận tiêu điểm.

- Chỉ áp dụng ngay sau một lần bấm **đã gây ra thao tác**. Lần bấm sau bị bỏ qua khi cùng loại (con trỏ hay phím), và cách lần trước dưới **500 ms** hoặc được trình duyệt đếm là lần thứ hai trở đi của một chuỗi bấm. Với con trỏ còn phải cách không quá **32 px**; với Enter và Space thì không xét vị trí.
- Khác mục 7: mỗi lần bấm bị bỏ qua lại tính 500 ms từ đầu.
- Tự do ngay: chỗ khác xa hơn 32 px, đổi giữa con trỏ và phím, bấm một phím khác Enter và Space (ví dụ Tab), hoặc nghỉ từ 500 ms.
- Lần nhấn chuột bị bỏ qua không làm mất tiêu điểm.

### 8.5 Kỷ lục Gia Sản và hai khoá mới

Khoá mới `common.best_worth`, chủ là luồng 1 (`i18n/common.js`, đủ 7 ngôn ngữ), vì hai màn cùng dùng: "Best Net Worth: {n}" / "Kỷ lục Gia Sản: {n}". `screen_ledger` (luồng 4) bỏ `common.high` ở chỗ này; `screen_title` (luồng 2) bỏ cách ghép từ `name.net_worth`, vốn đọc như Gia Sản hiện tại. Khoá thứ hai là `market.none_owned` (luồng 3), lý do khoá nút Bán: "None on board" / "Chưa có trong khoang". Lý do tương ứng là `noneOwned` (không có dữ liệu), **chỉ màn Chợ dùng** để khoá nút Bán; `dispatch` vẫn trả `missingGoods` với `n` khi bán quá số đang có. Tổng là **326** khoá, trần vẫn 345.

`store.best()` đổi trong `dispatch`, ngay khi có `persist` và hành động không phải `voyage.castOff`, trước khi báo người nghe; tính trên `persist`, chặn ở `BEST_CAP`. Vì vậy trong ván thật, ở bến, nó không bao giờ thấp hơn Gia Sản đang hiện, trừ khi Gia Sản vượt `BEST_CAP`. `store.replaceState` (debug, `__hh.setState`) cố ý không đổi kỷ lục, nên trạng thái dựng tay có thể hiện kỷ lục thấp hơn: không phải lỗi.

### 8.6 Phần luồng 5 và 8

| Việc | Chốt |
|---|---|
| `ui/widgets.stepper` không xuống 0 | Giữ nguyên, không thêm `min`. Bộ đếm này là để mua bán ít nhất 1; khay Thả Hàng của `screen_encounter` có 0 là giá trị hợp lệ nên giữ hàng nút riêng của luồng 8, với cùng luật vùng bấm và nhãn đọc |
| Chiêu đang hồi, thế trận đang khoá | Vẫn là `notReady`, không thêm lý do hay khoá chữ: màn đã hiện thời gian còn lại. Trong `screen_battle`, `notReady` chỉ làm mờ nút, **không** hiện chữ `common.action_failed` |
| `encounterQuote.toll` | Là số xu **thật sự bị lấy**; `tollCargo` là hàng bù phần thiếu |
| `encounterResolved.cargoLost` | Mọi hàng mất tính từ lúc trận bắt đầu, gồm cả hàng thả trong trận. Hàng thả trước trận đã nằm ở `cargoJettisoned`, không tính lại |
| `routes.travelDays` khi không có tuyến | Trả `Infinity`. Người gọi kiểm tuyến trước; không bao giờ ghi giá trị ấy vào `State` hay sự kiện |
| `?fx=0` | Tắt cả chuyển động CSS: `data-still` có mặt khi `fx=0` hoặc khi giảm chuyển động có hiệu lực, khớp `fx.reduced()` |

### 8.7 Sửa theo lần chơi thử của người mới

| Việc | Chốt |
|---|---|
| Hàng nhiệm vụ và khế ước đang cần | `sys/quests.js` (luồng 10) là nơi duy nhất tính. `questNeed(state, goodId)` trả `{n, portId}` hoặc `null`: số còn thiếu của bước `deliver` đang mở **và Sổ đang hiện**. `contractNeed(state, goodId)` trả `{n, portId, total}` hoặc `null`, xét các khế ước đã nhận, không niêm phong, cần món ấy và chưa quá hạn (`day <= due`): `portId` là bến của khế ước tới hạn sớm nhất, `n` là số cần **ở bến ấy**, `total` là số cần ở mọi bến. Hàm đọc thẳng `state.contracts`, vì `contracts.js` import `quests.js`. `spareUnits(state, goodId)` = số đang có trừ `questNeed.n` và `contractNeed.total`, không âm. Dùng ở thẻ gợi ý, Chợ, `cargoEstimate`. Luật bán không đổi: người chơi vẫn bán được hết |
| Khế ước trùng nhiệm vụ | Vòng 7: `sys/contracts.js` bỏ trước khi rút các món mà bất kỳ nhiệm vụ nào giao ở bến đích, và các món của bến do báo cáo ở bến đích mở ra, không phụ thuộc tiến độ, để thẻ đang treo không đổi món. Bảng cụ thể: `trust-contracts/design.md`. Không bảng nào mất ô. Ký Gửi không xét. `isQuestDelivery` không còn được game dùng |
| Lãi trên Hải đồ | `tripQuote().cargoResult` giữ nghĩa cũ, chưa trừ phí. Màn Hải đồ hiện `cargoResult − upkeep`, màu theo số đã trừ |
| Thiếu tiền vì chừa phí | Luật vẫn trả `needCoins`. Chỉ màn Chợ đổi sang lý do `needReserve` `{n, keep}` khi mua tiền mặt và `voyageReserve` > 0, như `noneOwned` |
| Trả nhiệm vụ | Có cảnh `turnin` thì mọi cảnh của cùng hành động chạy liền nhau trước, rồi mới tới tiền, Chữ Tín, dải báo. Tiền thưởng hiện bằng `Toast` `story.reward`, lấy `rewardCoin` của `questStateChanged` |
| Khoá mới | `market.needed`, `market.need_reserve`, `guild.supplied`, `guild.you_buy`, `story.reward`, `market.promised`, `guild.too_late`. Tổng **333**, trần vẫn 345 |

### 8.8 Vòng 4: sửa minor còn mở của G4 (đã chốt, chờ giao việc)

Tới khi các luồng làm xong, bản đang chạy vẫn theo mục 8.7 và có 333 khoá.

| Việc | Chốt |
|---|---|
| Giá phiên chợ trong Sổ (G4-m4) | Ô Sổ giữ nguyên số và ngày đã ghi. `fairFactor(portId, goodId, day)` của `sys/market.js` (luồng 3) là nơi duy nhất trả 1,35 hoặc 1; `basePrice` cũng dùng nó. Ước tính đổi giá ghi sang ngày đến: `sell × fairFactor(ngày đến) / fairFactor(ngày ghi)`. Chỉ dùng số đã thấy và lịch phiên chợ ai cũng biết, không đọc giá hôm nay |
| Ước tính | `cargoEstimate(state, portId, day = state.day)`; `tripQuote` truyền `arriveDay`. Hải đồ không ghi "giá cũ"; nhãn ấy chỉ có trong Sổ |
| `bestKnown` | (Thay bởi mục 8.9.) Bỏ qua ô ghi trong phiên chợ mà hôm nay phiên chợ ấy đã tan. Bảng giá của Sổ (`priceRow`) không đổi |
| Tiền khế ước (G4-m3) | `tripReward(state, portId, day)` của `sys/contracts.js` (luồng 6) trả `{coins, gain}`: khế ước tới bến ấy, `day <= due`; niêm phong thì tính ngay, Thu Mua chỉ khi đủ hàng sau phần nhiệm vụ, hạn gần trước. `gain` = `coins` trừ vốn của hàng Thu Mua. Tiền thưởng nhiệm vụ không tính |
| Lãi chuyến và lãi bán (G4-m5) | "Profit" chỉ còn ở Chợ: tiền bán trừ vốn. Hải đồ gọi là lãi cả chuyến, số có dấu: `(cargoResult ?? 0) + gain − upkeep`; ẩn khi `cargoResult` là `null` và `coins` là 0 |
| Trễ hẹn (G4-m1) | `lateContracts(state, arriveDay)` trả mọi khế ước trễ, hạn gần trước; mỗi cái một dòng `voyage.late`. `{trust}` lấy từ `trustChange`, `{from}` là `fromPortId`, bến mất Chữ Tín |
| Trước trận (G4-m6) | Màn không `wide`: ba mô tả thế trận phủ đúng chỗ hàng công cụ và hàng chiêu, hai hàng ấy `visibility: hidden` tới khi chọn thế. Không gì đổi chỗ. Khung cao từ 700 px: mô tả nằm thường trực trong nút như `wide` |
| Khoá mới | `voyage.reward`, `voyage.late`; `voyage.cargo` đổi chữ và chỗ điền từ `{result}` sang `{n}`. Tổng **335**, trần vẫn 345 |

**Đo G4-m4** (240 chiến dịch của bot, 5.016 chuyến, 4.432 chuyến có ước tính; so với giá bán thật lúc cập bến):

| | Lệch trung bình (tuyệt đối) | Hứa hơn gấp đôi lãi thật |
|---|---|---|
| Đang chạy | 72,3 xu | 18,4% |
| Đổi theo phiên chợ | **32,6 xu** (giữa 4%, 90% số chuyến dưới 10%) | **3,4%** |
| Thêm hồi giá sau khi mình bán | 32,4 xu | 3,6% |

Riêng 959 chuyến có giá phiên chợ đã tan: 183,5 xu xuống 33,3 xu, 72,8% xuống 3,4%. Phần còn lại là dao động giá ngẫu nhiên, không được tiết lộ. Giá tụt do chính lượt bán sắp tới đã nằm trong ước tính. Hồi giá không đáng làm.

### 8.9 Vòng 5: lời khuyên của game không được làm mất khế ước

Thay các dòng tương ứng ở mục 8.7 và 8.8.

| Việc | Chốt |
|---|---|
| Sớm nhất tới nơi | `earliestArrival(state, fromPortId, toPortId, day)` của `sys/routes.js` (luồng 5) là nơi duy nhất tính: ngày sớm nhất thuyền hiện tại tới được, qua tuyến đã mở, nhiều chặng, gió theo ngày nhổ neo từng chặng. Cùng bến trả `day`; không có đường trả `null` |
| Khế ước còn kịp | `earliestArrival(...) <= due`. Chỉ xét thời gian, không xét tiền phí hay việc còn phải mua hàng |
| Trễ hẹn | `lateContracts(state, portId, arriveDay)`: khế ước tới hạn trong chuyến, và khế ước từ đây còn kịp mà từ `portId`, tính từ ngày cập bến, thì không, dù hạn nằm sau ngày cập bến. Khế ước đã hỏng từ trước chỉ hiện khi tới hạn trong chuyến |
| Chọn sẵn trên Hải đồ | `firstChoice(state, wanted)` của `screens/sea_map.js`; luật ở `design/SCREEN_SPECS.md` |
| `contractNeed` | Bỏ qua khế ước không còn kịp; dạng `{n, portId, total}` không đổi, `spareUnits` theo cùng luật |
| `bestKnown` | Chỉ xét ngày sớm nhất tới bến ấy: ô ghi trong phiên chợ được tính khi ngày ấy đang có phiên, dù hôm nay thì không; ngược lại thì bỏ qua |
| Chợ | Chọn sẵn khi Mua = số còn thiếu cho nhiệm vụ và khế ước, trong giới hạn tiền và khoang. Bán quá phần dư: nút hai bước |
| Bảng khế ước | `offers` không trả khế ước niêm phong mà thuyền hiện tại không kịp. Ký Gửi luôn còn trên bảng, vì thuyền nào cũng kịp ở mọi tuyến và gió |
| Trận đầu có pháo nặng | `skill_golden_shot` không bị khoá trong lúc chờ |
| Nộp hàng đã hứa | `usesPromised` của `sys/contracts.js`; nút hai bước cho khế ước và nhiệm vụ, lý do dùng `market.needed` hoặc `market.promised`. Số "còn thiếu" đã trừ phần nhiệm vụ và khế ước hạn gần hơn cần |
| Khoá | Thêm `shipyard.upkeep`; bỏ `guild.too_late` cùng hai trường `tight`, `arrives` của `offers`. Tổng vẫn **335**, trần 345 |

### 8.10 Vòng 6: Nhận, Hải đồ và Chợ dùng chung một luật giữ khế ước

Thay các dòng "Khế ước còn kịp", "Trễ hẹn", "Chọn sẵn trên Hải đồ" ở mục 8.9.

| Việc | Chốt |
|---|---|
| Lộ trình tốt nhất | `bestRoute(state, list, from, start)` của `sys/contracts.js` (luồng 6) trả các khế ước giữ được: từ một bến và một ngày, tìm lộ trình giữ được **nhiều khế ước nhất**. Dò theo từng ngày qua từng tuyến đang mở, xét mọi ngày cập bến có thể chứ không chỉ ngày sớm nhất, vì tới muộn hơn có khi gặp gió thuận và về kịp hạn; không có chờ tại bến. Khế ước thiếu hàng (sau phần nhiệm vụ cần) phải ghé trước một bến đã mở có bán món ấy; mua ngay tại bến đang đứng cũng tính là được. Hàng đang chở được giữ lại cho khế ước khác khi như thế giữ được nhiều hơn, vì nộp là do người chơi bấm. Bằng số thì ưu tiên giữ khế ước hạn gần hơn, rồi theo thứ tự danh sách. Chỉ xét thời gian và hàng đang chở, không xét tiền, giá, chạm trán |
| Nhận khế ước | Nhận mà số giữ được không tăng thêm một: thẻ hiện `voyage.late` cho khế ước mà lộ trình tốt nhất phải bỏ, nút Nhận thành hai bước (`costOfAccepting(state, offer)`). Không cấm. Riêng Ký Gửi: khế ước đang giữ mà tiền mua hàng còn thiếu, theo giá tham chiếu chung của món (`GOODS[…].ref`, không theo bến), vượt số tiền hiện có thì không tính là bị mất, để lối thoát của người hết tiền vẫn một lần bấm |
| Cảnh báo trên Hải đồ | `voyage.late` cho mỗi khế ước: (a) tới hạn trong chuyến; (b) riêng nó từ đây còn giữ được mà sau chuyến này thì không; (c) rơi khỏi lộ trình tốt nhất vì chuyến này làm giảm số giữ được. Khế ước đã không thể kịp từ trước chỉ hiện theo (a) |
| Rời bến mà chưa mua hàng cần | Hàng cho khế ước chỉ kịp nếu mua ở bến đang đứng: mọi chuyến đi đều cảnh báo theo (b) hoặc (c) |
| Chọn sẵn trên Hải đồ | Bến của thẻ hoặc của nhiệm vụ nhường khi chuyến ấy làm giảm số giữ được; thay bằng chặng đầu của lộ trình tốt nhất, có thể là bến bán hàng còn thiếu. Bến nào cũng giảm thì chọn bến giữ được nhiều nhất. Bến của thẻ hoặc nhiệm vụ được giữ khi không chuyến nào khác giữ được nhiều hơn; các chặng đầu bằng nhau thì chọn chặng xong những khế ước ấy sớm hơn, rồi chuyến ngắn hơn. Bến của thẻ mà không đi thẳng tới được thì giữ. Không có khế ước nào giữ được thì theo thẻ hoặc nhiệm vụ như thường. Bước hướng dẫn 4 không đổi |
| Bán khi thiếu tiền | Lượt bán chọn sẵn mà lỗ: số vừa đủ tới phí đi biển, đã đủ phí thì 1 |
| Chợ mở ở món nào | Hướng dẫn trước hết; món được chỉ định; hàng dư mà bán cả phần dư có lãi; món nhiệm vụ rồi khế ước gần hạn nhất còn thiếu, bán ở đây, mua nổi và chứa được ít nhất một; còn hàng dư mà tiền dưới phí đi biển (kể cả khi khoang đầy) hoặc không mua nổi món rẻ nhất thì Bán; rồi như cũ, nhưng tránh món mà giá tốt nhất đã biết ở nơi khác thấp hơn giá mua tại đây khi còn món khác biết là có lãi. Món còn thiếu có dấu nhỏ trong danh sách |

## 9. CSS

**Trình duyệt tối thiểu:** Chrome và Edge 117, Safari 16.5, Firefox 121. **iOS 16.0–16.4 không được hỗ trợ:** bố cục sẽ vỡ ở đó, kể cả trong Chrome của iOS, vì mọi trình duyệt trên iOS 16 dùng chung bộ dựng hình của Safari. Mức này do CSS lồng nhau, `subgrid` và `:has()`. Bộ chọn lồng nhau phải bắt đầu bằng `&`, `.`, `#`, `:`, `[` hoặc `>`; bắt đầu bằng tên thẻ (`h2 { … }` trong một luật khác) đòi Chrome 120 và Safari 17.2, nên viết `& h2`.


`base.css` giữ token, lưới gốc, bốn chế độ bố cục, lớp dùng chung (`.panel`, `.btn`, `.card`…). File của luồng chỉ viết quy tắc bắt đầu bằng `[data-screen="…"]` hoặc `[data-overlay="…"]` của mình, không đặt token mới, không định nghĩa lại lớp dùng chung. Media query chép đúng bốn điều kiện ở `UI_COMPONENTS` mục 1.

## 10. Ngân sách

Điều phối viên đã duyệt hai trần cho cả thư mục game: **300 KB nén** (tổng `gzip` mức 6 của từng file, gần với số byte người chơi tải) và **750 KB chưa nén**. Từng luồng chỉ tính theo số nén.

| Luồng | KB nén | Gồm |
|---|---|---|
| 1 | 60 | file khoá, lõi, khung, `base.css`, `common` |
| 2 | 17 | |
| 3 | 17 | |
| 4 | 40 | `art/` ≤ 45 KB chưa nén, theo trần của DS-ART |
| 5 | 25 | |
| 6 | 19 | nới 1 KB ở vòng 6 |
| 7 | 18 | `names` 7 ngôn ngữ |
| 8 | 21 | |
| 9 | 42 | `fx/` ≤ 30 KB nén |
| 10 | 39 | `story` 7 ngôn ngữ khoảng 22 |
| Dự phòng của TL | 3 | |
| **Tổng** | **300** | |

Lệnh ở `TEST_PLAN` mục 2 đọc bảng này và in phần đã dùng của từng luồng theo quyền sở hữu file. Vượt phần mình thì xin TL chuyển từ luồng còn dư, không tự lấy.

Máy chủ có nén: Next bật `compress` mặc định, nginx chỉ chuyển tiếp. Có khoảng 100 file nhỏ, nên số tầng import ảnh hưởng thời gian tải nhiều hơn số byte. Vì vậy `index.html` có `<link rel="modulepreload">` cho mọi module mà `main.js` import tới (luồng 1, giai đoạn B), không gộp file. Ngưỡng 2 giây của G6-09 không đổi.

## 11. Trả lời mọi mục C của QA

| ID | Trạng thái | Chốt |
|---|---|---|
| C-01, 02 | Đã sửa trong tài liệu nguồn | `quest.deliver`, `quest.report`; không có hành động nhận nhiệm vụ |
| C-03 | Đã sửa | Hàng niêm phong nằm trong `contracts`, không nằm trong `cargo`, nên không cửa nào bán, thả hay lấy được |
| C-04, 05, 06 | Đã sửa | `encounterQuote`, `leg: returning`, `Battle.jettisoned` |
| C-07 | TL chốt | Mục 6 |
| C-08 | Đã sửa | Một `shot` với `skill: "skill_volley"` |
| C-09, 10 | Đã sửa | Bỏ qua là nhảy thẳng; thứ tự ở `ui/notices.planNotices` |
| C-11 | TL chốt | Mục 5 |
| C-12, 13, 14 | Đã sửa | |
| C-15 | TL chốt | `core/round.js`: tính `gốc × (1 + cộng)` trước, rồi `Math.round`. **Không** dùng phần trăm số nguyên: 110 × 115 / 100 ra 127, làm sai bảng của BA-1 và vector trận của BA-2 |
| C-16 | Đã chốt ở PLAN mục 5 | Dải của BA-2 |
| C-17, 18, 19, 20 | Đã sửa | 250 ms ở ba màn; nút khoá kèm lý do; `tripQuote().enemyId` cho tên trùm |
| C-21 | Đã chốt | PM duyệt 12 `sfx_*`, 7 kết cục, `enc_settle`, `sea_pact`. `ico_*`, tên sự kiện, `mode`, `leg`, trạng thái nhiệm vụ là tên kỹ thuật, danh sách đầy đủ ở `core/catalog.js` |
