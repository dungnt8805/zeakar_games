# sea-encounters — Chạm trán trên biển

> Chủ: BA-2. Mọi con số nằm ở `balance/COMBAT_TABLES.md`; file này gọi chúng bằng tên hằng `VIẾT_HOA`. Giá trị `outcome` theo `GLOSSARY.md`; tên trường, trạng thái và sự kiện chính thức theo tài liệu trong `tech/`.

## 1. Mục đích

Một chuyến đi có thể bị chặn. Người chơi chọn trả tiền, liều, hoặc đánh, và cả ba đều có lúc đúng. Khoang hàng vừa là thứ địch muốn, vừa là thứ làm mình chậm.

## 2. Khi nào có chạm trán

Tính **một lần lúc nhổ neo**, kết quả gắn vào chuyến đi. Mỗi chuyến tối đa một chạm trán. Xét theo thứ tự, dừng ở dòng khớp đầu tiên:

1. **Theo kịch bản** (mục 7) → chắc chắn gặp địch đã định.
2. `q_ch1_02` chưa `done` → không có.
3. `encounterImmune` đang bật → không có, tắt cờ.
4. Rút `r1` từ luồng `encounter`. Có chạm trán khi `r1 < p`:

```
p = clamp(ROUTE_RISK[route] × PHASE_RISK[phase lúc nhổ neo] × captain.encounterMul, 0, RISK_MAX)
```

5. Nếu có, rút `r2` để chọn địch theo `ENCOUNTER_TABLE[stage][nhóm tuyến]` (cộng dồn trọng số theo thứ tự cột).

`stage` là `ch1` cho tới khi `q_ch1_03` `done`; `ch2` cho tới khi `q_ch2_03` `done`; sau đó `free_trade`.

Sau **bất kỳ** chạm trán nào (kể cả theo kịch bản, mọi kết cục) bật `encounterImmune = true`. Vậy không bao giờ có hai chạm trán ngẫu nhiên ở hai chuyến liền nhau, và thua xong luôn có một chuyến yên.

Chạm trán xảy ra ở ngày `ceil(D / 2)` của chuyến dài `D` ngày. Nó không làm chuyến dài thêm, không thêm phí.

**Nhãn rủi ro trên Hải đồ** dùng chính `p` (sau sở trường): `common.low` khi `p < 0,12`, `common.medium` khi `< 0,25`, còn lại `common.high`. Khi luật 2 hoặc 3 đang áp dụng: hiện `common.low`. Khi luật 1 áp dụng: `common.high`; riêng trận trùm hiện thêm tên địch.

## 3. Ngẫu nhiên có seed

Bản lưu giữ `campaignSeed` (uint32, tạo khi bắt đầu chiến dịch) và `voyageIndex` (tăng 1 mỗi lần nhổ neo, trước khi rút số). Mỗi luồng tạo mới từ chuỗi:

```
stream(name) = mulberry32( fnv1a32( `${campaignSeed}|${name}|${voyageIndex}` ) )
name ∈ { "encounter", "evade", "battle", "loot" }
```

```js
function fnv1a32(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}return h>>>0}
function mulberry32(a){a>>>=0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
```

Kiểm: `mulberry32(12345)` cho ba số đầu 0.9797282677609473, 0.3067522644996643, 0.484205421525985.

**Điểm lưu quanh chuyến đi.** Khi nhổ neo, ghi bản lưu **trước** khi tăng `voyageIndex`, trước khi đổi `encounterImmune` và trước khi rút số. Trong chuyến không lưu, trừ một ngoại lệ: ngay sau khi kết thúc truyện được quyết ở `q_ch2_03` (`win` hoặc `settled`). Tải lại giữa chuyến đưa người chơi về bến xuất phát với `voyageIndex` cũ, nên đi lại cùng tuyến cùng ngày gặp đúng địch đó: tải lại không đổi được vận may.

## 4. Màn chạm trán

Hiện: tên địch, `story.hail.<enemy>`, nhãn sức địch, thân thuyền hiện tại, và ba ngả kèm con số của chúng. Không có đồng hồ, không có lựa chọn mặc định theo thời gian. Không đóng được bằng Esc.

**Nhãn sức địch** (`encounter.strength`):

```
ratio = (firepower × firepowerMul × hull hiện tại) / (eFire × eHull)
common.low khi ratio ≥ 0,95; common.medium khi ≥ 0,6; common.high khi < 0,6
```

### Hàng niêm phong

Hàng người khác gửi (`contract_deliver`, `contract_rush`, `contract_consign`, tức hàng được giao sẵn) là **niêm phong**: không tính vào giá trị hàng khi Thương Lượng, không thả được, không bị lấy khi thua. Nó vẫn chiếm chỗ và làm thuyền nặng. Trong truyện: đụng vào hàng gửi thì cả quần đảo đi tìm mình, hải tặc cũng ngại. Nhờ luật này, chạm trán không bao giờ làm hỏng lưới an toàn Ký Gửi và không cần luật bồi thường. Hàng tự mua để nộp cho `contract_procure` hoặc nhiệm vụ là hàng thường.

Khi khoang trống hoặc chỉ còn hàng niêm phong, nút Thả Hàng đứng yên tại chỗ, khoá, kèm lý do `encounter.nothing_to_drop`; không ẩn đi. `eFire`, `eHull` ở nhãn sức địch là số đã nhân `power` và hệ số kịch bản (`naval-combat` mục 2).

### 4.1 Thương Lượng — `enc_parley`: chắc chắn, tốn tiền

```
cargoValue = Σ số lượng × giá gốc toàn cục của BA-1, chỉ hàng không niêm phong
toll = clamp(TOLL_RATE[enemy] × cargoValue, TOLL_MIN[enemy] × T, TOLL_MAX × T)
toll = max(1, ceil(toll × captain.tollMul))
```

`T` là lãi chuyến tham chiếu của `stage` (COMBAT_TABLES mục 1).

- Đủ tiền: trừ `toll`, qua.
- Không đủ tiền: trừ hết tiền đang có, phần thiếu `d` trả bằng hàng. Lấy từng đơn vị hàng không niêm phong, giá gốc thấp trước (hoà thì theo thứ tự GLOSSARY), tới khi tổng giá gốc đã lấy ≥ `d` hoặc hết hàng. Hết cả hai: cho qua. Nút hiện trước cả tiền lẫn số hàng sẽ mất.
- Luôn thành công, không có cảnh thất bại. Gặp trùm thì chỗ này là lối thương nhân (mục 7).

### 4.2 Né Tránh — `enc_evade`: may rủi, miễn phí nếu được

```
load     = chỗ đã dùng / hold                     (hold = 0 → 0; kẹp 0..1)
effSpeed = speed × (1 − LOAD_SLOW × load)
speedN(x)= 10 × x / speed gốc của reed_skiff       (đưa về thang chiến đấu)
pEvade   = clamp(EVADE_BASE + EVADE_PER_SPEED × (speedN(effSpeed) − enemy.speed)
                 + JETTISON_EVADE × dropCredit, EVADE_MIN, EVADE_MAX)
```

Nút hiện `floor(100 × pEvade)`%. Rút một số từ luồng `evade`; `< pEvade` là được.

- Được: qua an toàn, không mất gì.
- Hụt: `hull = max(1, hull − round(EVADE_FAIL_HULL × hull tối đa))`, rồi **vào thẳng hải chiến**. Không chọn lại.

### 4.3 Thả Hàng — `jettison`

- Làm được trước khi chọn một trong ba ngả, bao nhiêu lần cũng được. Người chơi tự chọn mặt hàng và số lượng trong khay (`design/SCREEN_SPECS.md` mục 9); chỉ hàng không niêm phong. Thứ tự liệt kê: giá gốc trên mỗi chỗ thấp nhất trước.
- Một **mẻ** = `max(1, ceil(JETTISON_CHUNK × hold))` chỗ. `dropCredit = min(JETTISON_MAX, tổng số chỗ đã thả trong chạm trán này / mẻ)`, là số thực. Thả quá `JETTISON_MAX` mẻ vẫn được và thuyền vẫn nhẹ đi, nhưng không cộng thêm phần thưởng.
- Hàng thả mất hẳn, kể cả khi sau đó chọn Thương Lượng hay Giao Chiến. Thương Lượng tính lại theo hàng còn lại; chuyện này cố ý và không có lợi, vì phần tiền mãi lộ bớt được luôn nhỏ hơn giá trị hàng đã thả.
- `pEvade` trong khay và trên nút Né Tránh cập nhật theo số đang chọn.
- Trong hải chiến Thả Hàng khác một chút: một lần bấm, đúng một mẻ, tự lấy hàng rẻ nhất trên mỗi chỗ trước (xem `naval-combat`).

### 4.4 Giao Chiến — `enc_fight`

Sang `screen_battle` với thân thuyền hiện tại và `load` sau khi thả. Luật ở `naval-combat`.

## 5. Kết cục và hậu quả

Cả hải chiến lẫn chạm trán trả về một `outcome`. Trạng thái áp dụng **một lần**, trước khi vẽ `screen_result`.

| `outcome` | Đến từ | Hàng và tiền | Thân thuyền | Chuyến đi |
|---|---|---|---|---|
| `passed` | Thương Lượng, Né Tránh được | như 4.1 / không đổi | không đổi | đi tiếp |
| `win` | Thân địch về 0 | + tiền; + hàng nếu đang ở `stance_close` lúc kết thúc | giữ nguyên số còn lại | đi tiếp |
| `rout` | Địch bỏ chạy (`reef_raider`) | + nửa tiền, không hàng | giữ nguyên | đi tiếp |
| `escape` | Đầy thước Rút Lui | không đổi (trừ hàng đã thả) | giữ nguyên | đi tiếp |
| `timeout` | Hết `BATTLE_CAP` | không đổi | giữ nguyên | đi tiếp |
| `lose` | Thân mình về 0 | mất theo mục 6 | mục 6 | về bến xuất phát |
| `settled` | Chỉ trùm: chọn Dàn Xếp | không đổi, không có chiến lợi phẩm | không đổi | đi tiếp |

**Chiến lợi phẩm.** Rút từ luồng `loot`, đúng thứ tự: `a` (tiền), `b` (chọn hàng).

```
lootCoins = round(LOOT[enemy] × T × (0,9 + 0,2 × a))          ; rout: round(một nửa)
lootUnits = max(1, ceil(LOOT_CARGO × hold))                    ; chỉ khi win ở stance_close
lootGood  = LOOT_GOODS[enemy][b < 0,5 ? 0 : 1]
```

Phần hàng không vừa khoang bị bỏ lại (`result.left_behind`). Giá vốn của hàng thu được là 0.

Chữ cho `screen_result`: `win`, `rout` → `result.won`; `escape`, `timeout` → `encounter.passed`; `lose` → `name.towed_home`. `settled` không qua `screen_result`.

**`rout` hiện và trả gì:** tiêu đề `result.won`; một dòng tiền bằng nửa `lootCoins`; không có dòng hàng, kể cả khi vừa đổi sang Áp Mạn; ngay dưới là `story.hint.rout`, để người chơi biết lần sau làm gì. Với nhiệm vụ, `rout` tính là đã vượt qua.

## 6. Được Kéo Về Bến — `towed_home`

1. Về **bến xuất phát** của chuyến. Lịch vẫn trôi đủ `D` ngày như đã báo lúc nhổ neo; phí chuyến đã trả không hoàn, không thu thêm.
2. Mỗi loại hàng không niêm phong mất `ceil(TOW_CARGO × số lượng)`.
3. Mất `min(floor(TOW_COINS × tiền), round(TOW_COINS_CAP × T))` đồng. Không bao giờ âm.
4. `hull = max(1, round(TOW_HULL × hull tối đa))`.
5. Không mất thuyền, nâng cấp, Chữ Tín, tiến độ nhiệm vụ. Khế ước có hạn vẫn đếm ngày bình thường.
6. Bật `encounterImmune`.

Thuyền có `hull` thấp vẫn ra khơi được; không có mức chặn. Cập bến sau `towed_home` tính là một lần cập bến (tự lưu, sinh khế ước mới…).

## 7. Chạm trán theo kịch bản

| Khi nào | Địch | Luật riêng |
|---|---|---|
| `q_ch1_03` đang `active`, bước `s1` chưa xong, chuyến đi **tới** `blue_kiln`, cờ `metRaider` chưa bật | `reef_raider`, thân × `SCRIPT_RAIDER_HULL` | Bật `metRaider` ở mọi kết cục, nên chỉ một lần |
| `q_ch2_01` đang `active`, bước `s1` chưa xong, chuyến đi **tới** `agar_bay` | `black_wave_cutter`, thân × `SCRIPT_CUTTER_HULL^n`, `n` = số lần đã thua ở bước này (tối đa 3) | Lặp lại tới khi có kết cục khác `lose` |
| `q_ch2_03` đang `active`, bước `s1` chưa xong, đi tuyến `salt_dune__agar_bay` theo chiều nào cũng được | `black_wave_flagship`, thân × `BOSS_EASE^n`, `n` = số lần đã thua (tối đa 4) | Dưới đây |

**Gặp trùm, ba ngả là:**

| Phím | Ngả | Luật |
|---|---|---|
| 1 | Dàn Xếp `encounter.settle`, thay chỗ Thương Lượng | Mở khi `pactReady`; không tốn tiền, không tốn hàng, luôn được. Chưa đủ: khoá, hiện `story.step.trust` và số bến đạt / 5 |
| 2 | Né Tránh, dòng phụ `encounter.turn_back` | Luôn được |
| 3 | Giao Chiến | Luôn được |

`pactReady` bật khi **cả 5 bến** cùng ở bậc `trust_regular` trở lên (20 điểm). Xét lại mỗi khi Chữ Tín đổi, từ lúc `q_ch2_03` `active`, kể cả ngay lúc bắt đầu. Bật rồi thì không tắt dù Chữ Tín tụt. Chi tiết và lý do chọn mức: `story-quests` mục 4.

- Chọn Dàn Xếp: `outcome = settled`, lưu ngay, phát cảnh, rồi thuyền **đi tiếp tới bến đích** như sau `win`. Không có trận, không có `screen_result`.
- `enc_evade` không hiện phần trăm, nghĩa là **quay đầu**: về bến xuất phát, giữ hàng, lịch trôi đủ `D` ngày. Thả Hàng khoá, lý do `encounter.no_drop`, cả ở đây lẫn trong trận.
- `escape` và `timeout` trong trận trùm cũng là quay đầu, không tính là thua.
- `lose`: không mất hàng, không mất tiền; thân thuyền theo `TOW_HULL`. Chúa Sóng muốn được đánh lại, không cần hàng. Thua bao nhiêu lần cũng không khoá lối nào.
- `win`: lưu ngay, `screen_result`, cảnh kết, rồi đi tiếp tới bến đích. Không có chiến lợi phẩm (tiền thưởng nằm ở nhiệm vụ).

## 8. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Khoang trống, còn tiền | `toll` = mức tối thiểu; Thả Hàng khoá |
| Khoang trống, hết tiền | Thương Lượng cho qua, tốn 0 |
| Khoang đầy hàng niêm phong | `cargoValue = 0`, toll tối thiểu; không thả được; `load` vẫn tính |
| Pha gió đổi giữa chuyến | Dùng pha lúc nhổ neo |
| Đổi sang chương mới khi đang trên biển | Không xảy ra: nhiệm vụ chỉ trả ở bến |
| Hụt Né Tránh khi thân thuyền còn rất thấp | Kẹp ở 1, vẫn vào trận |
| Hàng mục tiêu của nhiệm vụ bị lấy hoặc thả | Không sao: mục tiêu giao hàng không có hạn, mua lại |

## 9. Tiêu chí nghiệm thu

1. Cùng `campaignSeed`, cùng chuỗi hành động → cùng chuỗi chạm trán, cùng địch, cùng kết quả né.
2. 20.000 lần nhổ neo mỗi tuyến × pha (cờ miễn nhiễm tắt): tần suất lệch `p` không quá 1 điểm phần trăm.
3. Trước khi `q_ch1_02` `done`: 0 chạm trán. Không bao giờ có hai chạm trán ngẫu nhiên ở hai chuyến liên tiếp.
4. Với 10.000 trạng thái ngẫu nhiên (tiền 0..10⁵, hàng bất kỳ), sau mọi lựa chọn: tiền ≥ 0, mọi số lượng hàng ≥ 0, hàng niêm phong không đổi, `hull ≥ 1`.
5. `pEvade` tăng nghiêm ngặt sau mỗi lần thả tới khi chạm `EVADE_MAX`.
6. Người chơi có 0 đồng và khoang trống luôn đi tiếp được qua Thương Lượng, trừ trùm; với trùm luôn quay đầu được.
7. Hải đồ: nhãn rủi ro khớp `p` đã nhân sở trường của Bà Sáu.
8. Thua trùm 4 lần liên tiếp không mất đồng nào và thân trùm lần sau bằng `round(255 × BOSS_EASE⁴)`.
9. Trùm với 4/5 bến `trust_regular`: phím 1 không làm gì; lên 5/5 thì mở. Cho một bến tụt xuống 12 điểm: vẫn mở.
10. Dàn Xếp: tiền, hàng, thân không đổi; tải lại ngay sau đó thì người chơi ở bến đích, nhiệm vụ `ready`.
11. Tải lại giữa chuyến rồi nhổ neo lại cùng tuyến, 100 lần: luôn cùng địch, cùng kết quả né.

## 10. Phụ thuộc

`naval-combat`, `voyage-map`, `monsoon-almanac`, `trading-market` (giá gốc, khoang), `trust-contracts` (hàng niêm phong), `ships-upgrades`, `captains`, `story-quests`, `save-settings`.
