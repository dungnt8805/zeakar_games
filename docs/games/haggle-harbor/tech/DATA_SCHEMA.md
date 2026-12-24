# DATA_SCHEMA: Haggle Harbor

> Chủ: TL. Kiểu máy đọc: JSDoc trong `core/types.js` và đầu mỗi file `data/`. File này ghi nghĩa, giới hạn, bất biến và định dạng lưu.

## 1. ID

Mọi ID lấy từ `core/ids.js`, chép từ GLOSSARY. Không viết chuỗi ID mới ở nơi khác. Thứ tự mảng trong file đó là thứ tự GLOSSARY, dùng để phá hoà ở mọi luật.

## 2. Module dữ liệu

| File | Bảng | Nguồn số | Luồng |
|---|---|---|---|
| `data/calendar.js` | `PHASES`, `FAIRS` | ECONOMY_TABLES 4 | 2 |
| `data/goods.js` | `GOODS`, `START_COINS`, `BEST_CAP` | ECONOMY_TABLES 2, 3, 9 | 3 |
| `data/ports.js` | `PORTS` | GLOSSARY 4, `port-services` 3 | 4 |
| `data/routes.js` | `ROUTES` | ECONOMY_TABLES 5 | 5 |
| `data/trust.js` | `TIERS`, `TRUST_MAX` | ECONOMY_TABLES 3, 7, 8 | 6 |
| `data/ships.js` | `SHIPS`, `UPGRADES` | ECONOMY_TABLES 6 | 7 |
| `data/enemies.js` | `ENEMIES`, `STAGES`, `ROUTE_RISK` | COMBAT_TABLES 1, 2, 5–7 | 8 |
| `data/skills.js` | `STANCES`, `SKILLS` | COMBAT_TABLES 3, 4 | 8 |
| `data/captains.js` | `CAPTAINS` | `captains` 3 | 10 |
| `data/quests.js` | `QUESTS` | `story-quests` 3–5, DIALOGUE_SCRIPT | 10 |

Hình dạng bảng đã cố định và đủ mọi ID; số hiện là số trung tính, chủ file điền số thật **trước tiên**. Hằng chỉ một luồng dùng thì đặt trong file của luồng đó, giữ tên `VIẾT_HOA` của tài liệu. Được thêm trường riêng, không đổi hay bỏ trường đã có.

## 3. Trạng thái chiến dịch

| Trường | Kiểu | Mặc định | Ghi chú |
|---|---|---|---|
| `v` | số | 1 | `SAVE_VERSION` |
| `seed` | uint32 | từ `newSeed()` | `campaignSeed` của BA |
| `captainId` | ID | người chơi chọn | |
| `day` | nguyên ≥ 1 | 1 | |
| `portId` | ID | `lantern_wharf` | Khi trên biển: bến vừa rời |
| `coins` | nguyên ≥ 0 | 300 | |
| `shipId`, `hull` | ID, nguyên | `reed_skiff`, 80 | Thân tối đa tính bằng `shipStats` |
| `upgrades` | `{upg_*: 0..3}` | 0 | Đủ 4 khoá |
| `cargo` | `{goodId: {qty, cost}}` | `{}` | Chỉ hàng của mình. `qty` ≥ 1; hết thì xoá khoá |
| `trust` | `{portId: 0..120}` | 0 | Đủ 5 khoá |
| `visitTrade` | nguyên ≥ 0 | 0 | |
| `pressure` | `{portId: {goodId: {p, day}}}` | `{}` | Thiếu = 0 |
| `ledger` | `{portId: {goodId: {sell, day, source}}}` | theo `port-services` 4 | `source`: `seen`, `rumor` |
| `rumors` | `Rumor[]` ≤ 8 | `[]` | Mới nhất trước; giữ tham số, không giữ câu chữ |
| `rumorHeard` | bool | `false` | |
| `contracts` | `Contract[]` | `[]` | Theo thứ tự nhận; `sealed: true` thì chiếm `slots` chỗ |
| `takenOffers` | `{board, ids}` | `{board: 0, ids: []}` | `board` khác bảng hôm nay thì coi như rỗng |
| `debts` | `{portId: Debt}` | `{}` | |
| `quests` | `{questId: {state, steps}}` | `initQuests()` | `steps`: `{s1: n, s2: n}` |
| `flags` | 4 bool | `false` | `metRaider`, `bossMet`, `pactReady`, `seenHeavyHint` |
| `losses` | `{cutter, boss}` | 0 | |
| `ending` | `null`, `fight`, `pact` | `null` | |
| `tutorialOff` | bool | `false` | |
| `voyageIndex` | nguyên ≥ 0 | 0 | |
| `encounterImmune` | bool | `false` | |
| `voyage` | `Voyage` hoặc `null` | `null` | Không bao giờ có trong bản lưu |

Khác đề xuất của BA-2: không lưu `mode` và `tutorialStep` 1–6. `mode` suy ra từ `stageOf(state)`; bước hướng dẫn vốn luôn tính lại từ trạng thái, nên chỉ cần nhớ đã tắt.

**ID khế ước:** `` `${portId}|${board}|${slot}` ``; Ký Gửi `` `consign|${portId}|${day}` ``. Khoá RNG kinh tế giữ nguyên chữ trong tài liệu BA-1.

**Đổi tên trường so với tài liệu BA:** `port` → `portId`, `ship` → `shipId`, `campaignSeed` → `seed`; khế ước `id, type, from, to, good, reward` → `contractId, templateId, fromPortId, toPortId, goodId, rewardCoin`, thêm `trustDelta`.

## 4. Bất biến — `checkInvariants(state)`

1. Không có `NaN`, `Infinity`, `undefined`, số âm ở trường ghi ≥ 0; đi qua `JSON.parse(JSON.stringify())` không đổi.
2. Mọi ID thuộc danh mục.
3. `1 ≤ hull ≤ shipStats.hull`; `0 ≤ holdUsed ≤ hold`; số ở `upgrades` trong 0..3.
4. `cargo[g].qty` nguyên ≥ 1, `cost` nguyên ≥ 0. Chữ Tín nguyên trong 0..120. `|p| ≤ 0,5`.
5. Không quá 3 khế ước không phải Ký Gửi và 1 Ký Gửi; `contractId` không trùng; ở bến thì không khế ước nào có `due < day`.
6. Có đúng một nhiệm vụ `active` hoặc `ready`, trừ khi cả 6 `done`; nhiệm vụ trước nó `done`, sau nó `locked`.
7. `ending ≠ null` khi và chỉ khi bước `s1` của `q_ch2_03` xong.
8. `portId` là bến đã mở. Khi có `voyage`: `leg` hợp lệ, hai bến có tuyến, `encounter ≠ null` nếu `leg` là `encounter`, `battle`, `result`.
9. `coins`, `day`, `voyageIndex` nguyên an toàn (`Number.isSafeInteger`).

## 5. Bản lưu

Ba khoá localStorage, đều là chuỗi JSON:

| Khoá | Nội dung |
|---|---|
| `milaan.haggleHarbor.save` | `State` ở bến, `voyage: null` |
| `milaan.haggleHarbor.settings` | `{sound, haptics, reducedMotion, shortcuts}` |
| `milaan.haggleHarbor.best` | Số nguyên dương trần, ví dụ `1234` |

- **Phiên bản:** `v` bắt đầu từ 1. `migrate(raw)` nâng từng bước `v → v+1`; mỗi bước là một hàm trong `sys/save.js`, có một bản lưu mẫu trong test. Thêm trường: mặc định ở mục 3. Đổi nghĩa trường: tăng `v`.
- **Đọc:** `JSON.parse` → `migrate` → điền trường thiếu có mặc định → `checkInvariants`. Còn lỗi thì `broken`. `v` lớn hơn bản game biết cũng là `broken`; chuỗi cũ giữ nguyên cho tới khi người chơi bắt đầu chuyến mới.
- **Được tự sửa:** thiếu `flags`, `losses`, `tutorialOff`, `takenOffers`, `rumors`; nhiệm vụ thiếu hoặc lạ (`story-quests` mục 7). **Không tự sửa:** `seed`, `captainId`, `coins`, `day`, `portId`, `shipId`, `cargo`, `contracts`.
- **Khi ghi:** ghi nguyên `State`, không bỏ, không làm tròn mục nào, kể cả `pressure` rất nhỏ. Tải lại không được đổi gì: `deserialize(serialize(s))` giống hệt `s`. Bản trước bỏ `pressure` dưới 0,001 nên một lần mua 18 đơn vị có thể lệch 1 xu sau khi tải lại. Bảng này có tối đa 50 mục (5 bến × 10 mặt hàng), khoảng 2,7 KB, nên không cần cắt. Cũng không cắt trong `pressureAt`: giá, vector và luật mua `n` một lần bằng mua từng đơn vị giữ nguyên.
- **Cỡ:** dưới 20 KB; trạng thái đầy mọi bảng với số lớn nhất đo được 9,6 KB (`tech/TEST_PLAN.md` mục 4).

## 6. Trận

`BattleConfig` chứa mọi thứ một trận cần, không đọc trạng thái toàn cục. `seed` là `streamSeed(state.seed, 'battle', state.voyageIndex)`; test đưa số của vector vào thẳng. `Battle.rng` là con trỏ của luồng, nên `Battle` là JSON thuần, chép và chạy tiếp được. `log` là `[tick, loại, id]`, tick 0 là thế mở đầu; đưa `config` và `log` vào `replayBattle` ra đúng trận ấy.

Các luồng `encounter`, `evade`, `loot` dùng `nextRand({ rng: streamSeed(…) })`, rút theo đúng thứ tự ghi ở `sea-encounters`.

## 7. Ai ghi, ai đọc

`createCampaign` (luồng 1) đặt giá trị đầu cho mọi trường và `sys/save` nạp lại; bảng ghi các nơi đổi **sau đó**. Trường có nhiều nơi ghi thì nơi nào cũng có tên; không nơi nào khác được ghi. Lệnh ở `tech/TEST_PLAN.md` mục 2 kiểm bảng có đủ mọi trường.

### State

| Trường | Ghi (luồng) | Đọc |
|---|---|---|
| `v` | `save.migrate` (2) | `save.deserialize` |
| `seed` | không đổi | giá, khế ước, tin đồn, `streamSeed` |
| `captainId` | không đổi | `CAPTAINS` ở 5, 6, 8; thẻ và Sổ |
| `day` | `voyage.arrive` (5) | mọi luật theo ngày |
| `portId` | `voyage.arrive` (5) | mọi luật ở bến |
| `coins` | mua, bán (3); phí nhổ neo (5); nộp hàng, trả nợ, `settleArrival` (6); xưởng (7); mãi lộ, `battle.end` (8); `quest.report` (10) | thanh trạng thái, mọi báo giá |
| `shipId` | `shipyard.swap` (7) | `shipStats` |
| `hull` | xưởng (7); né hụt, `battle.end` (8) | xưởng, `battleConfig` |
| `upgrades` | `shipyard.upgrade` (7) | `shipStats` |
| `cargo` | chỉ qua `sys/cargo`: gọi từ 3, 6, 8, 10 | chợ, khoang, mãi lộ |
| `trust` | chỉ qua `trust.addTrust`: gọi từ 6, 10 | `tierAt`, `pactProgress` |
| `visitTrade` | mua, bán cộng vào (3); `settleVisit`, `voyage.arrive` đặt lại (6, 5) | `settleVisit` |
| `pressure` | mua, bán (3) | `pressureAt` |
| `ledger` | `recordPort` (4); một ô mỗi tin giá (6) | Sổ, `bestKnown`, `cargoEstimate` |
| `rumors` | `guild.listen` (6), cũng bỏ tin hết hạn và giữ 8 | `liveRumors` |
| `rumorHeard` | `guild.listen` bật (6); `voyage.arrive` tắt (5) | `nextRumor` |
| `contracts` | nhận, nộp, `settleArrival` (6) | `sealedSlots`, `promises`, Hội Quán |
| `takenOffers` | `guild.accept` (6) | `offers` |
| `debts` | `market.buy` với `debtAfter` (3); `payDebt`, `checkDebts` (6) | `creditState`, `netWorth`, `promises` |
| `quests` | `quests.onEvent`, `quest.deliver`, `quest.report` (10) | `objective`, `stageOf`, `isOpen`, `rollEncounter` |
| `flags` | bảng dưới | bảng dưới |
| `losses` | `quests.onEvent` khi `encounterResolved` là `lose` và `script` là `cutter` hoặc `boss` (10) | `rollEncounter` tính `hullMul` (8) |
| `ending` | `quests.onEvent` khi `win` hoặc `settled` với trùm (10) | `dispatch` chọn `persist`, cảnh kết, Sổ |
| `tutorialOff` | `tutorial.off` (10) | `tutorialStep` |
| `voyageIndex` | `voyage.castOff` (5) | `streamSeed` |
| `encounterImmune` | `rollEncounter` tắt khi đã dùng; mọi hành động phát `encounterResolved` bật (8) | `rollEncounter`, `riskOf` |
| `voyage` | tạo ở `voyage.castOff`, bỏ ở `voyage.arrive` (5) | router, màn trên biển |

### flags

| Trường | Ghi (luồng) | Đọc |
|---|---|---|
| `metRaider` | `quests.onEvent` khi `encounterResolved`, `script` là `raider`, mọi kết cục (10) | `rollEncounter` (8) |
| `bossMet` | `quests.onEvent` khi `encounterStarted` với trùm, sau khi xin cảnh `boss_intro` (10) | chính nó: chỉ xin cảnh lần đầu |
| `pactReady` | `quests.onEvent` khi `trustChanged` và khi `q_ch2_03` thành `active` (10); không tắt | `pactProgress`, `encounter.settle` (8) |
| `seenHeavyHint` | `battle.end` khi trận chạy lại có `heavySeen` (8) | `screen_battle` (9) |

### Voyage

| Trường | Ghi (luồng) | Đọc |
|---|---|---|
| `routeId`, `fromPortId`, `toPortId`, `days`, `phaseId` | `voyage.castOff` (5) | cảnh hành trình, luật chạm trán, `voyage.arrive` |
| `landPortId`, `towed`, `turnedBack` | `voyage.castOff` đặt đích và `false` (5); kết cục đổi (8) | `voyage.arrive`, sự kiện `arrived` |
| `leg` | `castOff`, `meet`, `resume` (5); chọn, dàn xếp, `battle.end` (8) | router |
| `encounter` | `voyage.castOff` từ `rollEncounter` (5, 8) | màn trên biển, `sys/encounter` |

Phí không nằm trong `Voyage`: `voyageStarted.upkeep` đã mang nó.

### Encounter

| Trường | Ghi (luồng) | Đọc |
|---|---|---|
| `enemyId`, `isBoss`, `hullMul`, `day` | `rollEncounter` (8) | màn trên biển, `battleConfig` |
| `script` | `rollEncounter` (8) | `quests.onEvent` (10) |
| `droppedSlots` | `encounter.jettison` (8) | `encounterQuote` |
| `choiceId` | chọn, dàn xếp (8) | `battle.end` điền vào `encounterResolved` |
| `outcome` | mọi hành động kết thúc chạm trán (8) | `voyage.arrive`, `voyage.resume` |

### Settings

Ghi: chỉ `Ctx.setSettings` (1), gọi từ `overlay_settings` (2).

| Trường | Ghi (luồng) | Đọc |
|---|---|---|
| `sound` | `Ctx.setSettings` | `fx/audio` (9) |
| `haptics` | `Ctx.setSettings` | `fx.vibrate` (9) |
| `reducedMotion` | `Ctx.setSettings` | `fx.reduced` (9) |
| `shortcuts` | `Ctx.setSettings` | `core/keys` (1), bảng phím ở `overlay_settings` |

`best`: `core/store` ghi; `store.best()` đọc ở Tiêu đề và Sổ.
