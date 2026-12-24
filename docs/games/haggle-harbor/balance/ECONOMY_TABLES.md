# ECONOMY_TABLES — Số liệu kinh tế và tiến trình

> Chủ: BA-1. **Nơi duy nhất chứa số kinh tế.** Luật dùng số nằm ở `features/{trading-market, monsoon-almanac, trust-contracts, ships-upgrades, voyage-map, port-services}/design.md`; các file ấy gọi số bằng tên hằng `VIẾT_HOA` ở đây. Số chiến đấu ở `COMBAT_TABLES.md`. Tiền tính bằng `tide_coin`, luôn là số nguyên.

## 1. Quy ước tính chung

| Mục | Quy ước |
|---|---|
| Làm tròn giá mua (ask), phí, nợ | `ceilE(x) = Math.ceil(x − 1e-6)` |
| Làm tròn giá bán (bid), Gia Sản | `floorE(x) = Math.floor(x + 1e-6)` |
| Làm tròn thưởng khế ước | `round5(x) = 5 × Math.round(x / 5)` |
| Kẹp | `clamp(x, lo, hi)` |
| Luỹ thừa theo ngày | nhân lặp từng ngày, **không** dùng `Math.pow`, để mọi trình duyệt ra cùng số |
| Thứ tự liệt kê | bến, hàng, tuyến theo đúng thứ tự bảng GLOSSARY |

**Ngẫu nhiên có seed.** Dùng lại `fnv1a32` và `mulberry32` đã ghi ở `features/sea-encounters/design.md` mục 3, để cả game chỉ có một bộ:

```
rand01(key) = mulberry32( fnv1a32(key) )()      // số đầu tiên của luồng, trong [0, 1)
```

Mọi số ngẫu nhiên kinh tế là hàm thuần của `campaignSeed` và khoá chuỗi, không có trạng thái, không cần lưu. Tải lại trang không đổi được kết quả. Vector: `rand01("1|noise|lantern_wharf|fish_sauce|2")` = 0.7511909443419427 (`fnv1a32` = 3069504677).

## 2. Khởi đầu

| Hằng | Giá trị |
|---|---|
| `START_COINS` | 300 |
| Ngày, bến, thuyền | ngày 1, `lantern_wharf`, `reed_skiff` thân đầy, 0 nâng cấp |
| Chữ Tín | 0 ở cả 5 bến |
| Bến mở | `lantern_wharf`, `lotus_float`, `salt_dune` |
| Gia Sản lúc đầu | 480 (300 + 60% × 300) |

## 3. Hàng hoá

`B[port][good]` là giá gốc trước mọi biến động. ● bến sản xuất; ○ bến có bán hàng trung chuyển; không ký hiệu: bến chỉ **mua vào** từ người chơi. `REF_PRICE` = giá gốc ở bến sản xuất, là "giá gốc toàn cục" mà BA-2 dùng cho mãi lộ, Thả Hàng, chiến lợi phẩm. `AVG_PRICE` là trung bình 5 bến làm tròn, chỉ để dán nhãn Rẻ/Vừa/Đắt.

| ID | Nhóm | `REF_PRICE` | Chỗ mỗi đơn vị `BULK` | `DEPTH` | `lantern_wharf` | `lotus_float` | `salt_dune` | `blue_kiln` | `agar_bay` | `AVG_PRICE` |
|---|---|---|---|---|---|---|---|---|---|---|
| `sticky_rice` | `cat_provisions` | 10 | 1 | 600 | 15 ○ | 10 ● | 16 | 18 ○ | 21 | 16 |
| `fish_sauce` | `cat_provisions` | 14 | 1 | 540 | 14 ● | 22 ○ | 21 | 26 | 27 ○ | 22 |
| `sea_salt` | `cat_provisions` | 12 | 2 | 360 | 20 ○ | 21 | 12 ● | 29 | 26 | 22 |
| `white_pepper` | `cat_spices` | 42 | 1 | 360 | 63 | 71 | 63 ○ | 69 | 42 ● | 62 |
| `cinnamon_bark` | `cat_spices` | 34 | 2 | 360 | 52 | 53 ○ | 63 | 34 ● | 56 | 52 |
| `agarwood` | `cat_spices` | 120 | 2 | 100 | 172 | 182 | 172 | 192 | 120 ● | 168 |
| `blue_ceramics` | `cat_fine` | 58 | 3 | 260 | 88 | 86 | 106 | 58 ● | 107 | 89 |
| `lotus_silk` | `cat_fine` | 46 | 1 | 300 | 67 | 46 ● | 66 | 75 ○ | 87 | 68 |
| `sedge_mats` | `cat_fine` | 17 | 2 | 330 | 17 ● | 28 | 27 ○ | 33 | 35 | 28 |
| `pearls` | `cat_fine` | 90 | 1 | 90 | 128 | 132 | 90 ● | 146 | 138 ○ | 127 |

Bến bán gì (rút từ bảng trên): `lantern_wharf` 4 món, `lotus_float` 4, `salt_dune` 4, `blue_kiln` 4, `agar_bay` 4. Hàng có bến sản xuất chưa mở thì chưa bán ở đâu cả. Trước khi mở `blue_kiln`: 4, 3, 3 món.

### Biến động giá

| Hằng | Giá trị | Nghĩa |
|---|---|---|
| `PRESSURE_MIN` / `PRESSURE_MAX` | −0,50 / +0,50 | Trần đẩy giá do người chơi |
| Bước mỗi đơn vị | `1 / DEPTH[good]` | Mua +, bán − |
| `RECOVER` | 0,92 | Mỗi ngày áp lực còn 92% |
| `NOISE_AMP` | 0,08; trong `phase_storm` 0,16 | Biên độ dao động giá |
| `NOISE_BUCKET` | 4 ngày | Khoảng giữa hai mốc dao động |
| `NOISE_CALM` | 1 | Mốc 0 và 1 bằng 0: ngày 1–5 giá đúng bằng giá gốc |
| `FAIR_MULT` | 1,35 | Hệ số Phiên Chợ Lớn |
| `LEVEL_CHEAP` / `LEVEL_DEAR` | 0,85 / 1,15 | So `mid / AVG_PRICE` |

### Chênh mua bán theo bậc Chữ Tín

| Bậc | `SPREAD` | Giá mua = mid × | Giá bán = mid × |
|---|---|---|---|
| `trust_stranger` | 0,06 | 1,06 | 0,94 |
| `trust_regular` | 0,05 | 1,05 | 0,95 |
| `trust_friend` | 0,04 | 1,04 | 0,96 |
| `trust_kin` | 0,03 | 1,03 | 0,97 |

Bất biến: hệ số mua luôn ≥ 1,01 và hệ số bán luôn ≤ 0,99, kể cả sau này có thêm sở trường.

**Vector kiểm chứng giá** (áp lực 0, bậc `trust_stranger`; cột bán là giá đơn vị đầu tiên, tức sau một bước áp lực):

| Seed | Bến | Hàng | Ngày | Pha | noise | mid | Mua | Bán |
|---|---|---|---|---|---|---|---|---|
| 1 | `lantern_wharf` | `fish_sauce` | 1 | `phase_south_wind` | 0 | 14,0000 | 15 | 13 |
| 1 | `lantern_wharf` | `fish_sauce` | 10 | `phase_south_wind` | 0,239816 | 14,2686 | 16 | 13 |
| 1 | `lotus_float` | `cinnamon_bark` | 13 | `phase_north_wind`, phiên chợ | −0,285317 | 69,9168 | 75 | 65 |
| 1 | `lantern_wharf` | `sticky_rice` | 24 | `phase_storm`, phiên chợ | −0,162761 | 19,7227 | 21 | 18 |
| 7 | `salt_dune` | `lotus_silk` | 34 | `phase_south_wind`, phiên chợ | 0,265458 | 90,9922 | 97 | 85 |
| 7 | `agar_bay` | `pearls` | 55 | `phase_storm`, phiên chợ | 0,237771 | 193,3875 | 205 | 179 |

## 4. Lịch Gió Mùa

| Pha | Số ngày | Ngày trong vòng 28 | Hệ số thuận | Hệ số ngược | Tuyến ngang |
|---|---|---|---|---|---|
| `phase_south_wind` | 10 | 1–10 | 0,75 (đi về bắc) | 1,30 (đi về nam) | 1,00 |
| `phase_north_wind` | 10 | 11–20 | 0,75 (đi về nam) | 1,30 (đi về bắc) | 1,00 |
| `phase_storm` | 8 | 21–28 | 1,20 mọi hướng | 1,20 | 1,20 |

| Bến | Pha có `great_fair` | Nhóm hàng tăng cầu |
|---|---|---|
| `salt_dune` | `phase_south_wind` | `cat_fine` |
| `blue_kiln` | `phase_south_wind` | `cat_provisions` |
| `lotus_float` | `phase_north_wind` | `cat_spices` |
| `lantern_wharf` | `phase_storm` | `cat_provisions` |
| `agar_bay` | `phase_storm` | `cat_fine` |

Hàng do chính bến ấy sản xuất **không** tăng giá trong phiên chợ của bến.

## 5. Tuyến đường

`DIST` là khoảng cách tính bằng "tầm"; tốc độ là số tầm mỗi ngày.
`days = max(1, ceilE(DIST × hệ số gió / speed))`.

| Tuyến | `DIST` | `REF_DAYS` = ceilE(DIST × 1,3 / 10) |
|---|---|---|
| `lantern_wharf__lotus_float` | 18 | 3 |
| `lantern_wharf__salt_dune` | 18 | 3 |
| `lantern_wharf__blue_kiln` | 28 | 4 |
| `lantern_wharf__agar_bay` | 32 | 5 |
| `lotus_float__salt_dune` | 24 | 4 |
| `lotus_float__blue_kiln` | 36 | 5 |
| `salt_dune__agar_bay` | 36 | 5 |

Số ngày với thuyền chưa nâng buồm. Mỗi ô: `reed_skiff` / `swallow_runner` / `whale_barge`. Cột "Đi" theo thứ tự ID tuyến, "Về" là chiều ngược lại.

| Tuyến | Gió Nồm, Đi | Gió Nồm, Về | Gió Bấc, Đi | Gió Bấc, Về | Mùa Bão, hai chiều |
|---|---|---|---|---|---|
| `lantern_wharf__lotus_float` | 3 / 2 / 3 | 2 / 1 / 2 | 2 / 1 / 2 | 3 / 2 / 3 | 3 / 2 / 3 |
| `lantern_wharf__salt_dune` | 3 / 2 / 3 | 2 / 1 / 2 | 2 / 1 / 2 | 3 / 2 / 3 | 3 / 2 / 3 |
| `lantern_wharf__blue_kiln` | 3 / 2 / 3 | 4 / 3 / 5 | 4 / 3 / 5 | 3 / 2 / 3 | 4 / 3 / 5 |
| `lantern_wharf__agar_bay` | 3 / 2 / 3 | 5 / 3 / 6 | 5 / 3 / 6 | 3 / 2 / 3 | 4 / 3 / 5 |
| `lotus_float__salt_dune` | 3 / 2 / 3 | 3 / 2 / 3 | 3 / 2 / 3 | 3 / 2 / 3 | 3 / 3 / 4 |
| `lotus_float__blue_kiln` | 3 / 2 / 4 | 5 / 4 / 6 | 5 / 4 / 6 | 3 / 2 / 4 | 5 / 4 / 6 |
| `salt_dune__agar_bay` | 3 / 2 / 4 | 5 / 4 / 6 | 5 / 4 / 6 | 3 / 2 / 4 | 5 / 4 / 6 |

Sau khi nâng `upg_sail` (cấp 0 → 1 → 2 → 3), mỗi ô ghi *thuận · ngược · bão*:

| `DIST` | `reed_skiff` | `swallow_runner` | `whale_barge` |
|---|---|---|---|
| 18 | 2·3·3 → 2·3·3 → 2·3·2 → 2·2·2 | 1·2·2 ở mọi cấp | 2·3·3 ở mọi cấp |
| 24 (*ngang · bão*) | 3·3 ở mọi cấp | 2·3 → 2·2 → 2·2 → 2·2 | 3·4 ở mọi cấp |
| 28 | 3·4·4 → 2·4·4 → 2·4·3 → 2·4·3 | 2·3·3 ở mọi cấp | 3·5·5 → 3·5·4 → 3·5·4 → 3·4·4 |
| 32 | 3·5·4 → 3·4·4 → 3·4·4 → 3·4·4 | 2·3·3 ở mọi cấp | 3·6·5 → 3·5·5 → 3·5·5 → 3·5·5 |
| 36 | 3·5·5 → 3·5·5 → 3·5·4 → 3·4·4 | 2·4·4 → 2·4·3 → 2·3·3 → 2·3·3 | 4·6·6 → 4·6·6 → 3·6·5 → 3·5·5 |

Rủi ro trên biển theo tuyến và pha: `COMBAT_TABLES.md` mục 6 (BA-2 sở hữu).

## 6. Thuyền và nâng cấp

| ID | Giá `PRICE` | `hull` | `speed` | `hold` | `firepower` | Phí mỗi ngày `UPKEEP` | Sửa mỗi điểm `REPAIR_RATE` |
|---|---|---|---|---|---|---|---|
| `reed_skiff` | 300 | 80 | 10 | 20 | 8 | 4 | 0,5 |
| `swallow_runner` | 900 | 110 | 14 | 32 | 11 | 12 | 1 |
| `whale_barge` | 3.600 | 170 | 8 | 60 | 13 | 20 | 1,25 |

`TRADE_IN` = 0,60. Tiền đổi thuyền = `PRICE[mới] − floorE(0,60 × PRICE[cũ])`; số âm nghĩa là được nhận lại tiền:

| Từ \ sang | `reed_skiff` | `swallow_runner` | `whale_barge` |
|---|---|---|---|
| `reed_skiff` | — | 720 | 3.420 |
| `swallow_runner` | −240 | — | 3.060 |
| `whale_barge` | −1.860 | −1.260 | — |

Mỗi cấp nâng cấp: phần cộng là **tổng ở cấp ấy** trên chỉ số gốc của thuyền đang dùng.

| ID | Cấp 1: cộng, giá | Cấp 2 | Cấp 3 | Tổng giá |
|---|---|---|---|---|
| `upg_hull` | +15%, 180 | +30%, 700 | +45%, 2.200 | 3.080 |
| `upg_sail` | +6%, 200 | +12%, 750 | +18%, 2.300 | 3.250 |
| `upg_hold` | +20%, 250 | +40%, 900 | +60%, 2.800 | 3.950 |
| `upg_cannon` | +15%, 200 | +30%, 750 | +45%, 2.300 | 3.250 |

Đủ 12 bước: 13.530. Bậc cần có **ở bến đang đậu**: cấp 1 không cần; cấp 2 `trust_regular`; cấp 3 `trust_friend`. Đổi thuyền không cần bậc.

Chỉ số sau nâng (cấp 0 / 1 / 2 / 3):

| ID | `hull` | `speed` | `hold` | `firepower` |
|---|---|---|---|---|
| `reed_skiff` | 80 / 92 / 104 / 116 | 10 / 10,6 / 11,2 / 11,8 | 20 / 24 / 28 / 32 | 8 / 9,2 / 10,4 / 11,6 |
| `swallow_runner` | 110 / 126 / 143 / 160 | 14 / 14,8 / 15,7 / 16,5 | 32 / 38 / 45 / 51 | 11 / 12,65 / 14,3 / 15,95 |
| `whale_barge` | 170 / 195 / 221 / 247 | 8 / 8,5 / 9 / 9,4 | 60 / 72 / 84 / 96 | 13 / 14,95 / 16,9 / 18,85 |

Sửa từ 0 lên đầy (chưa nâng): 40 / 110 / 213 = 0,50 / 0,44 / 0,35 `T` của chương thường dùng thuyền đó. Gánh nặng thật của phí sửa: mục 12. `HULL_WEAK` = 0,35 (dưới mức này thì gợi ý sửa).

## 7. Chữ Tín

| Bậc | Ngưỡng `TIER_MIN` | Chênh giá | Cỡ hàng khế ước (chỗ) | Trần nợ mua chịu | Mở thêm |
|---|---|---|---|---|---|
| `trust_stranger` | 0 | 6% | 6 | không có | Giao Hàng, Thu Mua, Ký Gửi; nâng cấp 1 |
| `trust_regular` | 20 | 5% | 10 | 200 | Hàng Gấp; mua chịu; nâng cấp 2 |
| `trust_friend` | 50 | 4% | 16 | 600 | Nâng cấp 3 |
| `trust_kin` | 100 | 3% | 24 | 1.500 | |

`TRUST_MAX` = 120. Điểm kẹp trong 0..120.

| Nguồn | Thay đổi | Ở bến |
|---|---|---|
| `contract_deliver` đúng hạn | +5 | bến giao khế ước |
| `contract_procure` đúng hạn | +6 | bến giao khế ước |
| `contract_rush` đúng hạn | +8 | bến giao khế ước |
| `contract_consign` đúng hạn | +2 | bến giao khế ước |
| Lỡ hẹn khế ước bất kỳ | −8 | bến giao khế ước |
| Buôn bán, tính khi nhổ neo theo tổng tiền mua + bán trong lần ghé | ≥ 50: +1; ≥ 300: +2; ≥ 1.000: +3 | bến vừa rời |
| Nợ quá hạn ngày đầu | −10 | bến cho nợ |
| Nợ quá hạn, mỗi 7 ngày tiếp theo | −5 | bến cho nợ |
| Thưởng nhiệm vụ | xem `story-quests` mục 5, với `G` = 20 (tức +10 hoặc +5) | |

## 8. Khế ước và mua chịu

| Hằng | Giá trị |
|---|---|
| `BOARD_DAYS` (bảng khế ước đổi mỗi) | 6 ngày |
| `MAX_ACTIVE` | 3, không tính Ký Gửi |
| `SLOTS[bậc]` | 6 / 10 / 16 / 24 chỗ |
| `RATE[bậc]` | 2,0 / 2,2 / 2,5 / 2,8 |
| `REWARD_BASE` | 15 |
| `RUSH_MULT` / `RUSH_SPEED` | 1,5 / 12 |
| `DELIVER_SLACK` | 4 ngày |
| `PROCURE_MULT` / `PROCURE_DAYS` | 1,25 / 14 ngày |
| `PROCURE_CAP[bậc]` | 150 / 450 / 1.200 / 3.000 |
| `CONSIGN_SLOTS` / `CONSIGN_SLACK` | 8 chỗ / 6 ngày |
| `CONSIGN_BASE` / `CONSIGN_PER_DAY` | 30 / 6 + `UPKEEP` của thuyền |
| `CONSIGN_THRESHOLD` | 100 + 5 × `UPKEEP` = 120 / 160 / 200 theo thuyền |
| `CREDIT_FEE` | 5%, tính một lần, không lãi theo ngày |
| `CREDIT_DAYS` | 14 ngày |

Thưởng danh nghĩa (khi số rút bằng 0,5; dao động ±10%), dạng Giao Hàng / Hàng Gấp:

| Bậc | `DIST` 18 | 24 | 28 | 32 | 36 |
|---|---|---|---|---|---|
| `trust_stranger` | 35 / — | 45 / — | 50 / — | 55 / — | 60 / — |
| `trust_regular` | 55 / 80 | 70 / 100 | 75 / 115 | 85 / 130 | 95 / 140 |
| `trust_friend` | 85 / 130 | 110 / 165 | 125 / 190 | 145 / 215 | 160 / 240 |
| `trust_kin` | 135 / 205 | 175 / 265 | 205 / 305 | 230 / 345 | 255 / 385 |

(Hàng cồng kềnh không chia hết cỡ khoang thì số chỗ và thưởng giảm chút; xem công thức.)

Thưởng Ký Gửi, cố định:

| Thuyền | `REF_DAYS` 3 | 4 | 5 |
|---|---|---|---|
| `reed_skiff` | 60 | 70 | 80 |
| `swallow_runner` | 85 | 100 | 120 |
| `whale_barge` | 110 | 135 | 160 |

**Vector sinh khế ước** — seed 1, ngày 13, `lotus_float`, đủ 5 bến mở, chưa nhân sở trường:

Từ vòng 5, bảng chỉ có khế ước niêm phong mà thuyền hiện tại kịp: Hàng Gấp luôn có với `swallow_runner`, còn khoảng một phần ba với `reed_skiff` và chưa tới một phần mười với `whale_barge` (dev đo 37% và 7%, QA đo 34% và 8%).

| Bậc | Ô 0 `contract_deliver` | Ô 1 `contract_procure` | Ô 2 `contract_rush` |
|---|---|---|---|
| `trust_stranger` | 6 `lotus_silk` → `salt_dune`, 40, hạn ngày 21 | 3 `sea_salt`, 80, hạn 27 | không có |
| `trust_regular` | 10, 65, hạn 21 | 5, 130, hạn 27 | 10 `lotus_silk` → `salt_dune`, 105, hạn 15 |
| `trust_friend` | 16, 100, hạn 21 | 8, 210, hạn 27 | 16, 170, hạn 15 |
| `trust_kin` | 24, 165, hạn 21 | 12, 315, hạn 27 | 24, 270, hạn 15 |

## 9. Gia Sản và bảng xếp hạng

`net_worth = floorE(tiền + 0,60 × PRICE[thuyền] + 0,50 × tổng tiền nâng cấp theo giá bảng + Σ số lượng × REF_PRICE − Σ nợ)`. Không tính hàng niêm phong.

`BEST_CAP` = **10.000.000**. TL đăng ký `best('milaan.haggleHarbor.best', 10_000_000)`. Trang **từ chối** điểm vượt trần chứ không cắt, nên game phải ghi `min(net_worth, BEST_CAP)`. Cơ sở: bot tham lam biết hết giá kiếm khoảng 880 mỗi chuyến, cao nhất đạt 171.360 sau 200 chuyến; chạm trần cần khoảng 11.000 chuyến, tức hơn 100 giờ chơi liên tục.

## 10. Bảng cho BA-2: tài sản và sức thuyền ở từng mốc truyện

**Cách đo.** Mô phỏng chạy cả chiến dịch với **trận thật**: động cơ trận, chỉ số địch, tần suất, bảng địch, mãi lộ, chiến lợi phẩm và hình phạt thua đúng `COMBAT_TABLES.md`; chạm trán theo kịch bản, 2 khế ước, 6 chiếu và cả hai lối kết đúng `story-quests`. Ba thuyền trưởng chia đều. Bot vụng và vừa sức đánh bằng bot "vừa tay" của BA-2, bot tham lam bằng bot "khéo". Bot đánh khi thân ≥ 60% và cân sức, ngoài ra né hoặc trả tiền; sửa thuyền khi mất trên 15% thân và đủ tiền; đánh trùm khi đã rời `reed_skiff`, có `upg_cannon` 2 và `upg_hull` 1. **Không mô phỏng Thả Hàng**, nên kết quả hơi thiệt cho người chơi.

500 seed. Số ghi là p10 / trung vị / p90. "Vừa sức" là bot chỉ biết giá trong Sổ, có nhận khế ước. Tiền và Gia Sản đo **ngay sau khi nhận thưởng**.

| Vừa xong | Số chuyến, bot vừa sức | Số chuyến, bot vụng | Ngày | Tiền | `net_worth` | Thuyền | Cấp trung bình thân / buồm / khoang / pháo |
|---|---|---|---|---|---|---|---|
| `q_ch1_01` | 1 / 1 / 1 | 1 / 1 / 1 | 4 | 66 / 67 / 171 (đã mua chuyến mới hoặc còn hàng) | 498 / 499 / 547 | `reed_skiff` | 0 / 0 / 0 / 0 |
| `q_ch1_02` | 3 / 4 / 5 | 3 / 5 / 8 | 12 | 168 / 298 / 456 | 677 / 722 / 787 | `reed_skiff` | 0 / 0 / 0,9 / 0 |
| `q_ch1_03` | 5 / 6 / 8 | 6 / 7 / 10 | 20 | 338 / 447 / 639 | 754 / 896 / 1.054 | `reed_skiff` | 0,9 / 0 / 1 / 0 |
| `q_ch2_01` | 8 / 10 / 13 | 8 / 11 / 15 | 33 | 730 / 918 / 1.148 | 1.210 / 1.430 / 1.738 | `reed_skiff` 98% | 1 / 0 / 1 / 0,7 |
| `q_ch2_02` | 13 / 15 / 21 | 16 / 21 / 27 | 48 | 761 / 1.017 / 1.781 | 2.052 / 2.529 / 3.601 | `swallow_runner` 98% | 1,1 / 0,2 / 1,1 / 1,2 |
| `q_ch2_03`, đánh khi đủ sức | 17 / 20 / 26 | 20 / 25 / 32 | 63 | 1.271 / 1.403 / 2.193 | 3.390 / 4.042 / 5.805 | `swallow_runner` 96%, `whale_barge` 4% | 1,8 / 0,5 / 1,4 / 2,0 |
| `q_ch2_03`, chỉ dàn xếp | 20 / 26 / 35 | 26 / 32 / 40 | — | — | 4.315 / 5.953 / 7.677 | — | — |

Từ lúc xong `q_ch2_02` tới lúc **nhận thưởng** `q_ch2_03`: đánh 3 / 4 / 8 chuyến, dàn xếp 5 / 10 / 18 (bot vừa sức). Dàn xếp dài hơn khoảng 6 chuyến nhưng Gia Sản lúc xong cao hơn, vì vừa đi vừa buôn. Bot nhắm đánh vẫn có khoảng 10% đủ 5 bến trước và dàn xếp luôn.

Hệ quả cho cân bằng trận:

- Chạm trán ở `ch1` và **cả `q_ch2_01`** diễn ra với `reed_skiff`: đầu `ch1` là bộ A, tới `q_ch2_01` phần lớn đã là bộ A+ (có `upg_hull` 1).
- `swallow_runner` thường mua ở chuyến 10–15, tức **trong** `q_ch2_02`.
- Trước trùm: giữa bộ D0 và D1 (`swallow_runner`, thân 1–2, pháo 2). Trung bình thua trùm 0,7 lần rồi mới thắng.
- Cấp pháo phụ thuộc thứ tự mua của bot (khoang → thân → pháo ở `reed_skiff`; khoang → pháo → thân ở `swallow_runner`).

**`T` tham chiếu.** Lãi ròng mỗi chuyến đo được, đã trừ phí, sửa, mãi lộ, hàng nộp nhiệm vụ và **không** tính thưởng nhiệm vụ:

| `stage` | Bot vụng | Vừa sức | Tham lam | `T` chốt |
|---|---|---|---|---|
| `ch1` | 44 | 52 | 82 | **80** |
| `ch2` | 140 | 149 | 269 | **250** |
| `free_trade` (120 chuyến đầu) | 409 | 598 | 837 | **600** |

Dòng `ch1` chưa tính chuyến đầu tiên; tính cả thì là 35 / 41 / 66. `T` giữ nguyên. Hàng nộp nhiệm vụ lấy thêm khoảng 25–30 đồng mỗi chuyến ở `ch1` và 17 ở `ch2`; cộng lại thì người vừa sức lãi khoảng 80 và 166. Giữ `T` = 80 / 250 / 600. `ch2` nghiêng về phía người chơi giỏi: với người vừa sức, mãi lộ cao nhất (175) xấp xỉ một chuyến. Giá trị hàng chở lúc ra khơi (trung vị, bot vừa sức): 168 / 450 / 1.416, tức 2,1 / 1,8 / 2,4 `T`; p90: 378 / 1.028 / 2.958.

**Lãi mỗi ngày trong game**, không tính thưởng nhiệm vụ, 200 chuyến × 200 seed, p10 / trung vị / p90 theo seed (dải cho cổng G5-01):

| `stage` | Vụng | Vừa sức | Tham lam |
|---|---|---|---|
| `ch1` | 6 / 11 / 16 | 7 / 13 / 22 | 14 / 22 / 30 |
| `ch2` | 25 / 43 / 70 | 22 / 46 / 73 | 59 / 85 / 124 |
| `free_trade` | 102 / 109 / 117 | 153 / 163 / 175 | 216 / 223 / 231 |

Dải đạt cho bot tham lam chạy chiến dịch, lấy **trung bình các seed**: `ch1` 18–38, `ch2` 60–125, `free_trade` 170–270 đồng/ngày. Dải này suy từ bot của BA-1, **chưa đo** bằng bot của test ở `trading-market` mục 6; lần chạy G5 đầu tiên cần xác nhận.

**Đính chính `ch1`.** Bản trước ghi 11 / 15 / 20, 12 / 19 / 27 và 20 / 27 / 35. Script lấy mốc đầu là 200 đồng trong khi `START_COINS` = 300, nên cộng thừa 100 đồng vào `ch1` của mỗi seed. Bảng trên đã sửa; trung bình các seed của bot tham lam là 22 / 88 / 223 đồng/ngày. Dải đạt `ch1` 18–38 đặt theo số cũ và **chưa đổi**: 22 vẫn nằm trong nhưng gần mép dưới. Đổi dải hay không là việc của người giữ cổng. `ch2` và `free_trade` không bị ảnh hưởng.

**Luật giữ tiền của bot khi mua thuyền và nâng cấp.** Đây là luật có thật trong bot đã ra các số trên, chép từ code của bot, không phải suy lại. Cả ba bot dùng chung.

```
giữ = hold hiện tại (đã gồm upg_hold) × k        k: reed_skiff 9, swallow_runner 18, whale_barge 22
```

- **Ý nghĩa:** `giữ` là số đồng ước lượng để chất đầy khoang chuyến sau. `k` là hằng số đặt tay, không tính từ giá chợ. Không cộng thêm phí chuyến.
- **Theo chương:** không đổi. Chỉ đổi theo thuyền và cấp khoang.
- **Khi nào xét:** một lần mỗi lần ở bến, kể cả ngày 1 và khi bị kéo về. Thứ tự: trả Thu Mua, nộp và nhận thưởng nhiệm vụ, bán hàng (trừ phần để dành cho nhiệm vụ và Thu Mua), sửa thuyền, **đổi thuyền, nâng cấp**, rồi mới mua hàng.
- **`giữ` tính một lần** trước khi đổi thuyền và dùng cho cả lần ghé, dù vừa đổi thuyền hay vừa nâng khoang.

| Việc | Điều kiện về tiền | Điều kiện khác |
|---|---|---|
| `reed_skiff` → `swallow_runner` | tiền ≥ 720 + `giữ` (900 với khoang 20; 936 với khoang 24) | — |
| `swallow_runner` → `whale_barge` | tiền ≥ 3.060 + 1,3 × `giữ` (khoảng 3.950 với khoang 38) | đã vào `free_trade`, hoặc `upg_cannon` ≥ 1 |
| Mỗi cấp nâng cấp | tiền ≥ giá cấp đó + `giữ` | bậc Chữ Tín ở bến đang đậu |

Xét đổi thuyền trước, tối đa một lần mỗi lần ghé, rồi duyệt danh sách của thuyền đang có:

- `reed_skiff`: `upg_hold` 1, `upg_hull` 1, `upg_cannon` 1.
- `swallow_runner`: `upg_hold` 1, `upg_cannon` 1, `upg_hull` 1, `upg_cannon` 2, `upg_hull` 2, `upg_hold` 2, `upg_sail` 1.
- `whale_barge`: `upg_hold`, `upg_cannon`, `upg_hull`, `upg_sail` tới cấp 2, rồi cùng thứ tự tới cấp 3.

Mục đã đạt cấp thì bỏ qua. Mỗi mục mua tối đa **một cấp** mỗi lần ghé, mua xong xét mục kế. **Thiếu tiền thì dừng cả danh sách** để dành cho mục đó; đủ tiền mà thiếu bậc Chữ Tín thì bỏ qua và xét mục sau.

Các khoản giữ khác: sửa đầy khi mất trên 15% thân và còn ít nhất 60 đồng sau khi sửa; không đủ thì chỉ sửa một phần khi thân dưới 50%, cũng chừa 60. Khi mua hàng để buôn, bot chỉ chừa đúng phí của chuyến sắp đi.

## 11. Đường cong thu nhập

500 seed, 120 chuyến, cùng cách đo với mục 10. "Thu nhập" là tiền kiếm ròng trung bình mỗi chuyến trong 5 chuyến gần nhất, **gồm** thưởng nhiệm vụ. Phút chơi là quy đổi 1,2 phút mỗi chuyến khi còn cốt truyện, 1 phút sau đó [ASSUMPTION].

| Chuyến | ≈ Phút | Vụng: Gia Sản, thu nhập | Vừa sức: Gia Sản (p10–p90), thu nhập | Tham lam: Gia Sản, thu nhập | Mốc của người vừa sức |
|---|---|---|---|---|---|
| 2 | 2,5 | 587, 62 | 600 (518–631), 76 | 524, 71 | Lần lãi đầu tiên |
| 5 | 6 | 567, 49 | 641 (558–758), 68 | 736, 94 | `upg_hold` 1 |
| 10 | 12 | 891, 102 | 1.113 (837–1.342), 130 | 1.286, 174 | 3 nâng cấp đầu |
| 15 | 18 | 1.355, 157 | 1.988 (1.253–2.500), 259 | 2.600, 401 | `swallow_runner` |
| 20 | 24 | 2.288, 276 | 2.979 (2.215–4.498), 395 | 4.860, 622 | Xong truyện (lối đánh) |
| 30 | 34 | 4.843, 347 | 5.844 (4.807–7.271), 426 | 9.140, 777 | `whale_barge` |
| 40 | 44 | 6.828, 354 | 9.042 (7.430–10.384), 537 | 13.717, 798 | 9 nâng cấp |
| 60 | 64 | 11.043, 416 | 17.721 (13.955–20.988), 617 | 30.629, 851 | Đủ 12 nâng cấp |
| 120 | 124 | 36.207, 449 | 56.152 (51.743–61.537), 665 | 82.550, 892 | |

Từ chuyến 60 thu nhập gần như phẳng vì tốc độ hồi giá của biển là trần tự nhiên. Đây là chủ ý: Gia Sản tăng đều, không bùng nổ.

## 12. Kết quả mô phỏng

Mô phỏng bằng Node, cài đúng công thức ở các `design.md`. Bốn bot: **Vụng** (mỗi chuyến chỉ mua một món, chọn đích lẫn may rủi), **Vừa sức** (chỉ biết giá trong Sổ, tính lãi theo từng đơn vị, nhận khế ước), **Tham lam** (biết hết giá, nhìn trước hai chuyến, đánh khéo), **Một tuyến** (chỉ chạy đi chạy lại một tuyến, biết hết giá).

| Kiểm tra | Mục tiêu | Kết quả | Đạt |
|---|---|---|---|
| Chuyến đầu `fish_sauce` → `lotus_float`, 3..18 đơn vị, sau phí | luôn lãi | lãi 3 (3 đơn vị) tới 65 (18 đơn vị), giống nhau ở mọi seed | Có |
| Vòng mua–bán tại chỗ, 20.000 lần rút ngẫu nhiên, kể cả nhảy từ `trust_stranger` lên `trust_kin` giữa lần ghé | ≤ 0 | tốt nhất −38 | Có |
| 200 chuyến × 300 seed × 2 bot, có trận thật: tiền âm, khoang âm hoặc quá tải, số lạ | 0 | 0 | Có |
| Chiến dịch hoàn thành trong 120 chuyến | 100% | 1.500/1.500 (3 bot × 500 seed) | Có |
| Chỉ đi lối dàn xếp, hoặc chỉ nhắm lối đánh, trong 200 chuyến | 100% | 3.000/3.000 | Có |
| Cạn sạch **và** thân còn 1 (0 đồng, khoang trống), 3 thuyền × 5 bến × 300 seed, địch của `free_trade`: số chuyến để có lại 200 đồng và thân ≥ 60% | không kẹt | trung vị 4–5, p90 6–8, xấu nhất 18; 0 ca kẹt trên 4.500 | Có |
| Như trên, nhưng luôn đánh và đánh bằng bot thụ động | không kẹt | trung vị 4–5, p90 8–10, xấu nhất 34; 0 ca kẹt | Có |
| 0 đồng, thân 1, `reed_skiff`, đặt vào đầu từng nhiệm vụ `q_ch1_02` … `q_ch2_02`, mọi bến đã mở × 300 seed | xong truyện trong 200 chuyến | 5.100/5.100 | Có |
| Chiến dịch với người **luôn thua**: luôn đánh, không bấm gì, đi lối dàn xếp, 1.000 lần | xong truyện | 1.000/1.000; trung vị 38–49 chuyến, xấu nhất 155, thua trung bình 17–21 trận trong 250 chuyến | Có |
| Chỉ trả tiền, hoặc chỉ né, cả chiến dịch | xong truyện | 2.000/2.000; trung vị 26–32 chuyến, bằng mức chung của lối dàn xếp | Có |
| Đi săn địch để kiếm tiền: chạy khoang trống qua lại `salt_dune__agar_bay` | kém xa buôn bán | `ch2` tốt nhất +8 mỗi chuyến, `free_trade` tốt nhất +20 (buôn: 149 và 598) | Có |
| Chỉ sống bằng Ký Gửi | kém xa buôn bán | 63 mỗi chuyến (`reed_skiff`) | Có |
| Mua chịu rồi bán ngay tại chỗ ở cả 5 bến | lỗ | −180 / −513 / −969 theo bậc 2 / 3 / 4 | Có |
| Mua chịu không bao giờ trả, 60 chuyến | không lợi | chuyến 60: −7% (vừa sức), −1% (tham lam). Bot tham lam có lúc nhỉnh hơn 3–5% ở chuyến 30–40 rồi mất | Có |
| Số lần tuyến lãi nhất đổi trong 20 chuyến đầu (200 seed, áp lực 0) | ≥ 3 | ít nhất 6, trung vị 10 (3 bến) và 8 (5 bến) | Có |
| Một tuyến so với đi tự do, chuyến 15–30, `swallow_runner` / `whale_barge` | tự do hơn hẳn | tuyến tốt nhất 282 / 432; tự do 432 / 771 | Có |
| Tỉ trọng tuyến dùng nhiều nhất | < 1/3 | vụng 29%, vừa sức 22%, tham lam 24% | Có |
| Tổng thu nhập khế ước / tổng tiền kiếm được, bot vừa sức | không lấn át | khoảng một nửa | Sát trên |

**Phí sửa có chịu nổi không.** Trung bình mỗi chuyến, đồng; tỉ lệ tính trên lãi trước khi trừ sửa, mãi lộ và thua trận, không gồm thưởng nhiệm vụ:

| `stage`, bot | Phí sửa | Tỉ lệ | Chiến lợi phẩm | Mất do thua trận | Số chuyến có địch |
|---|---|---|---|---|---|
| `ch1`, vừa sức | 0,4 | 1% | 3,6 | 0 | 18% |
| `ch2`, vụng / vừa sức / tham lam | 16 / 19 / 14 | 10% / 11% / 5% | 20 / 18 / 19 | 0,8 / 1,2 / 0,9 | 27% / 30% / 26% |
| `free_trade`, vụng / vừa sức / tham lam | 21 / 20 / 15 | 5% / 3% / 2% | 57 / 52 / 47 | 1,4 / 1,2 / 0,1 | 22% / 20% / 18% |

Chịu được: ở `ch2`, nơi nặng nhất, chiến lợi phẩm xấp xỉ bù phí sửa. `ch1` gần như không tốn vì trận đầu xảy ra ngay trước khi hết chương; hoá đơn dồn sang đầu `ch2`, nhiều nhất 46 đồng với `reed_skiff` đã nâng thân.

**Lặp một tuyến thì lãi giảm.** `swallow_runner`, mỗi chuyến bắt đầu với 3.000 đồng, tắt dao động và phiên chợ; lãi mỗi **vòng khứ hồi**:

| Tuyến | Vòng 1 | 2 | 3 | 4 | 5 | 6 | Vòng 6 / vòng 1 |
|---|---|---|---|---|---|---|---|
| `lantern_wharf__lotus_float` | 322 | 136 | 105 | 71 | 64 | 55 | 0,17 |
| `lantern_wharf__salt_dune` | 234 | 102 | 86 | 58 | 47 | 34 | 0,15 |
| `lantern_wharf__blue_kiln` | 362 | 305 | 281 | 263 | 240 | 235 | 0,65 |
| `lantern_wharf__agar_bay` | 570 | 386 | 290 | 220 | 209 | 225 | 0,39 |
| `lotus_float__salt_dune` | 382 | 136 | 104 | 82 | 61 | 49 | 0,13 |
| `lotus_float__blue_kiln` | 571 | 334 | 311 | 263 | 279 | 283 | 0,50 |
| `salt_dune__agar_bay` | 614 | 325 | 273 | 200 | 223 | 188 | 0,31 |

**Chữ Tín trong các phép đo một tuyến (cho G5-02).** Hai phép đo làm khác nhau:

- **Bảng trên, và dải "Vòng 6 / vòng 1" ở M2: giữ cố định.** Chữ Tín ở cả 5 bến đặt lại về 0 trước mỗi chuyến, nên luôn ở `trust_stranger`. Không khế ước, không địch, tiền đặt lại 3.000 mỗi chuyến, `swallow_runner` chưa nâng cấp; gió vẫn đổi theo lịch.
- **Dòng "Một tuyến so với đi tự do": để tăng.** Bắt đầu ở 20 (`swallow_runner`) hoặc 50 (`whale_barge`) tại cả 5 bến rồi tăng tự nhiên, chỉ nhờ buôn bán. Bot đi tự do cũng vậy. Không khế ước, không địch, không mua nâng cấp; có dao động giá và phiên chợ; tiền cộng dồn.

Không phép nào đo đúng "10 chuyến cuối so với 10 chuyến đầu" của G5-02. Để đo riêng ảnh hưởng của việc lặp tuyến thì nên giữ Chữ Tín cố định: Chữ Tín tăng làm chênh giá hẹp lại và có thể che bớt phần lãi giảm.

**Thuyền và nâng cấp có đáng tiền không** (bot tham lam, bắt đầu 4.000 đồng, đều Chữ Tín 30, không địch, lãi mỗi chuyến; nâng cả 4 nhánh cấp 0 / 1 / 2 / 3): `reed_skiff` 351 / 394 / 446 / 485; `swallow_runner` 447 / 494 / 568 / 612; `whale_barge` 639 / 706 / 771 / 791.

### Chưa đạt hoặc cần để mắt

1. **Chiến dịch ngắn hơn mục tiêu đặt ban đầu** (15–20 phút mỗi chương). Người vừa sức xong Chương 1 sau 6 chuyến (p90: 8), cả chiến dịch sau 20 (p90: 26). Quy đổi 1,2 phút mỗi chuyến, cộng thoại và hướng dẫn: Chương 1 khoảng 8–12 phút, cả chiến dịch khoảng 25–40. Đã chấp nhận: PLAN mục 5 và cổng G5-08 dùng hai khoảng này.
2. **Thưởng `q_ch2_03` lớn so với lãi thật.** 1.250 đúng bằng 5 `T`, nhưng bằng khoảng 7,5 lần lãi chuyến thật của người vừa sức ở `ch2` (166). Đã chấp nhận: G5-08 đo thưởng theo `T`.
3. **Cấp 3 của nâng cấp hoàn vốn chậm** (trên 40 chuyến). Chấp nhận: đó là chỗ tiêu tiền của Buôn Tự Do và có giá trị trong trận.
4. **Mua chịu gần như trung tính** với bot: Gia Sản ở chuyến 60 thấp hơn 1–4% vì phí 5%. Nó là phao khi thiếu vốn, không phải cách làm giàu. Không có vòng tín dụng nào sinh lời.
5. **Sau khoảng 60 chuyến không còn gì để mua**, chỉ còn Gia Sản. Đúng phạm vi MVP.
6. **`lotus_float` → `salt_dune` hay là tuyến tốt nhất ở đầu game** (40% số thời điểm khi mới có 3 bến, tính với áp lực 0). Áp lực giá làm nó mất ưu thế ngay từ vòng thứ hai (bảng trên).
7. Bot lỡ khoảng 16 khế ước mỗi 120 chuyến, chủ yếu Thu Mua mà nó nhận rồi không theo; không phải lỗi số liệu.
8. **Người cố tình vừa luôn đánh, vừa luôn thua, vừa không bao giờ sửa thuyền** thì 136/1.000 chiến dịch chưa xong sau 250 chuyến. Không phải ngõ cụt: Thương Lượng luôn qua được dù thân thấp tới đâu. Giao diện nên gợi ý Thương Lượng sau vài lần thua liên tiếp.
9. **Trùm có thể thua nhiều lần liền**: chuỗi về lại bến xuất phát dài nhất của bot vừa sức (thua, hết giờ hoặc quay đầu để sửa) là 6 chuyến. Lối dàn xếp vẫn mở trong lúc đó.

### Dải cho test tự động ở M2

Bot tham lam của test (định nghĩa ở `trading-market` mục 6), không hải chiến, 5 bến mở, không nhiệm vụ:

| Kiểm | Dải |
|---|---|
| 200 chuyến, 50 seed | không tiền âm, khoang ≤ `hold`, luôn có ít nhất một bến nhổ neo được |
| Lãi trung bình mỗi chuyến, chuyến 15–30, bắt đầu với `whale_barge`, 2 cấp mỗi nhánh, Chữ Tín 50, 4.000 đồng, không khế ước | 550–950 (tham chiếu 771) |
| Như trên, `swallow_runner` 1 cấp mỗi nhánh, Chữ Tín 20, 1.200 đồng | 300–560 (tham chiếu 432) |
| Vòng 6 / vòng 1 khi lặp một tuyến, theo cách đo ở bảng trên | ≤ 0,75 ở cả 7 tuyến |
