# COMBAT_TABLES — Số liệu chiến đấu và chạm trán

> Chủ: BA-2. Nơi duy nhất chứa số chiến đấu. Luật dùng số: `features/naval-combat/design.md`, `features/sea-encounters/design.md`. Thời gian trong trận tính bằng tick (1 tick = 0,1 giây).

## 1. Kinh tế và thuyền dùng để cân bằng

Nguồn là `ECONOMY_TABLES.md` (BA-1 sở hữu; bảng dưới chỉ chép lại để đọc). Khi BA-1 đổi `hull`, `speed`, `hold`, `firepower`, cấp nâng cấp hoặc `REPAIR_RATE`: chạy lại mục 9 và 10.

`T` = 80 (`ch1`), 250 (`ch2`), 600 (`free_trade`). Lãi ròng đo được mỗi chuyến và giá trị hàng chở điển hình: xem `ECONOMY_TABLES.md` mục 10.

| Bộ | Thuyền, cấp thân / buồm / khoang / pháo | `hull` | `speed` | `hold` | `firepower` | Mốc | Sửa đầy từ 0 |
|---|---|---|---|---|---|---|---|
| A | `reed_skiff` 0/0/1/0 | 80 | 10 | 24 | 8 | Đầu `ch1`; mức thấp ở `q_ch2_01` | 40 |
| A+ | `reed_skiff` 1/0/1/0 | 92 | 10 | 24 | 8 | Cuối `ch1`, mức thường ở `q_ch2_01` | 46 |
| C1 | `swallow_runner` 1/0/1/1 | 126 | 14 | 38 | 12,65 | Trong `q_ch2_02` | 126 |
| C2 | `whale_barge` 1/0/1/1 | 195 | 8 | 72 | 14,95 | Trong `q_ch2_02`, hiếm | 244 |
| D0 | `swallow_runner` 1/0/1/2 | 126 | 14 | 38 | 14,3 | Trước trùm, mức thấp | 126 |
| D1 | `swallow_runner` 2/1/1/2 | 143 | 14,8 | 38 | 14,3 | Trước trùm, mức thường | 143 |
| D2 | `whale_barge` 2/0/1/2 | 221 | 8 | 72 | 16,9 | Trước trùm, hiếm | 276 |

Làm tròn theo công thức của BA-1: `Math.round(gốc × (1 + cộng thêm))` cho `hull`, `hold`; `speed` một chữ số thập phân; `firepower` giữ số thực.

## 2. Hằng số chung

| Hằng | Giá trị | | Hằng | Giá trị |
|---|---|---|---|---|
| `BATTLE_CAP` | 450 tick | | `STANCE_LOCK` | 20 tick |
| `PLAYER_RELOAD` | 25 tick | | `EXPOSED_MUL` | 1,35 |
| `HIT_BASE` | 0,85 | | `HIT_PER_SPEED` | 0,02 |
| `HIT_MIN` / `HIT_MAX` | 0,55 / 0,95 | | `STORM_HIT` | −0,08 |
| `LOAD_SLOW` | 0,50 | | `FLEE_TICKS` | 60 tick |
| `ESCAPE_PER_TICK` | 0,40 | | `ESCAPE_DECAY_PER_TICK` | 0,30 |
| `ESCAPE_MIN` / `ESCAPE_MAX` | 0,4 / 1,5 | | `JETTISON_ESCAPE` | +35 |

`THREAT`: `ch1` 1,00; `ch2` 1,00; `free_trade` 1,25.

`REED_EASE` (nhân vào `hull` và `firepower` của địch khi người chơi đi `reed_skiff`): `reef_raider` 1,00; `copper_star_enforcer` 0,78; `black_wave_cutter` 0,68; `black_wave_flagship` không áp dụng.

Sở trường: Khôi `firepowerMul` 1,06; Mai `tollMul` 0,90; Bà Sáu `encounterMul` 0,90 (đủ bảng ở `features/captains/design.md`).

## 3. Thế trận

| ID | Sát thương gây ra (`out`) | Sát thương nhận (`in`) | Thước thoát |
|---|---|---|---|
| `stance_close` | × 1,40 | × 1,50 | giảm |
| `stance_range` | × 1,00 | × 1,00 | giữ |
| `stance_withdraw` | × 0,40 | × 0,65 | tăng |

## 4. Chiêu

| ID | Hồi (`cd`) | Chờ đầu trận (`startDelay`) | Kéo dài | Số |
|---|---|---|---|---|
| `skill_volley` | 120 | 30 | — | `mult` 1,8 |
| `skill_quick_patch` | 160 | 60 | — | `heal` 0,12 thân tối đa |
| `skill_smoke_veil` | 150 | 50 | 40 | `SMOKE_HIT` 0,20; `SMOKE_ESCAPE` +8 |
| `skill_golden_shot` | 180 | 60 | — | `mult` 1,0; chắc trúng; xuyên giáp; phá nạp |
| `skill_borrow_wind` | 150 | 50 | 60 | `WIND_RELOAD` 1,6 (phát kế sau 16 tick); `WIND_DODGE` 0,25; `WIND_ESCAPE` 2 |

## 5. Địch

| ID | `hull` | `speed` | `firepower` | `reload` | `heavyEvery` | `telegraph` | `heavyMul` | `exposed` | `armor` | Đặc tính |
|---|---|---|---|---|---|---|---|---|---|---|
| `reef_raider` | 65 | 11 | 6 | 26 | 90 | 20 | 3,2 | 25 | 0 | `fleeBelow` 0,25 |
| `black_wave_cutter` | 150 | 12 | 10 | 26 | 80 | 18 | 3,6 | 25 | 0 | `rageBelow` 0,50; `rageReload` 0,80 |
| `copper_star_enforcer` | 135 | 9 | 10 | 32 | 80 | 22 | 4,0 | 35 | 0,25 | giáp |
| `black_wave_flagship` | 255 | 10 | 12 | 28 | 80 | 20 | 4,0 | 30 | 0 | `phase2Below` 0,50; `heavyEvery2` 55 |

`speed` của địch ở thang chuẩn hoá: 10 = `reed_skiff` gốc, khoang trống.

Kịch bản: `SCRIPT_RAIDER_HULL` 0,80; `SCRIPT_CUTTER_HULL` 0,85 (luỹ thừa số lần thua, tối đa 3); `BOSS_EASE` 0,94 (tối đa 4 → 0,78).

## 6. Xác suất chạm trán

`RISK_MAX` 0,45. `PHASE_RISK`: `phase_south_wind` 1,0; `phase_north_wind` 1,1; `phase_storm` 1,4.

| Tuyến | `ROUTE_RISK` | Gió Nồm | Gió Bấc | Mùa Bão | Nhóm |
|---|---|---|---|---|---|
| `lantern_wharf__lotus_float` | 0,10 | 10% | 11% | 14% | nam |
| `lantern_wharf__salt_dune` | 0,12 | 12% | 13,2% | 16,8% | nam |
| `lantern_wharf__blue_kiln` | 0,22 | 22% | 24,2% | 30,8% | tây bắc |
| `lantern_wharf__agar_bay` | 0,30 | 30% | 33% | 42% | đông bắc |
| `lotus_float__salt_dune` | 0,08 | 8% | 8,8% | 11,2% | nam |
| `lotus_float__blue_kiln` | 0,20 | 20% | 22% | 28% | tây bắc |
| `salt_dune__agar_bay` | 0,32 | 32% | 35,2% | 44,8% | đông bắc |

Do có một chuyến miễn nhiễm sau mỗi lần gặp, tần suất thật khi chạy lặp một tuyến thấp hơn: 8,6% (tuyến yên nhất) tới 27,3% (tuyến dữ nhất), trung bình ba pha.

`ENCOUNTER_TABLE` (trọng số, thứ tự cột là thứ tự cộng dồn):

| `stage` | Nhóm | `reef_raider` | `black_wave_cutter` | `copper_star_enforcer` |
|---|---|---|---|---|
| `ch1` | nam | 100 | 0 | 0 |
| `ch1` | tây bắc | 75 | 0 | 25 |
| `ch2` | nam | 80 | 20 | 0 |
| `ch2` | tây bắc | 35 | 20 | 45 |
| `ch2` | đông bắc | 20 | 55 | 25 |
| `free_trade` | nam | 50 | 40 | 10 |
| `free_trade` | tây bắc | 15 | 35 | 50 |
| `free_trade` | đông bắc | 10 | 60 | 30 |

## 7. Lựa chọn chạm trán, chiến lợi phẩm, hình phạt

| Hằng | Giá trị | | Hằng | Giá trị |
|---|---|---|---|---|
| `EVADE_BASE` | 0,60 | | `EVADE_PER_SPEED` | 0,03 |
| `EVADE_MIN` / `EVADE_MAX` | 0,10 / 0,95 | | `EVADE_FAIL_HULL` | 0,12 thân tối đa |
| `JETTISON_CHUNK` | 0,10 `hold` | | `JETTISON_MAX` | 3 mẻ được tính mỗi chạm trán; trong trận tối đa 1 mẻ |
| `JETTISON_EVADE` | +0,25 mỗi mẻ đầy | | `LOOT_CARGO` | 0,08 `hold` |
| `TOLL_MAX` | 0,70 T | | `TOW_CARGO` | 0,25 mỗi loại |
| `TOW_COINS` | 0,10 tiền đang có | | `TOW_COINS_CAP` | 0,7 T |
| `TOW_HULL` | 0,30 thân tối đa | | | |

| ID | `TOLL_RATE` | `TOLL_MIN` (× T) | `LOOT` (× T) | Tiền ở `ch1` / `ch2` / `free_trade` | `LOOT_GOODS` |
|---|---|---|---|---|---|
| `reef_raider` | 0,10 | 0,10 | 0,25 | 20 / 63 / 150 | `sea_salt`, `sticky_rice` |
| `black_wave_cutter` | 0,18 | 0,30 | 0,50 | — / 125 / 300 | `cinnamon_bark`, `white_pepper` |
| `copper_star_enforcer` | 0,14 | 0,25 | 0,45 | 36 / 113 / 270 | `sedge_mats`, `blue_ceramics` |
| `black_wave_flagship` | — | — | 0 | thưởng ở `q_ch2_03` | — |

Cơ hội Né Tránh khi chưa thả hàng (nửa khoang → đầy khoang):

| | `reef_raider` | `black_wave_cutter` | `copper_star_enforcer` |
|---|---|---|---|
| A `reed_skiff` | 49% → 42% | 46% → 39% | 55% → 48% |
| C1 `swallow_runner` | 58% → 48% | 55% → 45% | 64% → 54% |
| D1 `swallow_runner` | 60% → 49% | 57% → 46% | 66% → 55% |
| C2, D2 `whale_barge` | 45% → 39% | 42% → 36% | 51% → 45% |

Mỗi mẻ thả cộng khoảng 26–28 điểm (25 từ `JETTISON_EVADE`, phần còn lại vì thuyền nhẹ đi).

## 8. Vector kiểm chứng

`mulberry32(seed)` làm luồng `battle` trực tiếp, `load` = 0, thân đầy, gió không bão, thế mở đầu `stance_range`. "@n" là thao tác được xử lý ở bước 2 của tick thứ n (tick đầu tiên là 1). Khoá đổi thế bắt đầu từ 0.

| # | Bộ | Thuyền trưởng | Địch | Seed | Thao tác | Kết cục | Tick | Thân mình còn | Thân địch còn |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A | Mai | `reef_raider` | 1 | không | `win` | 225 | 25/80 | 0/65 |
| 2 | A | Khôi | `copper_star_enforcer` | 2 | không | `lose` | 239 | 0/80 | 63/105 |
| 3 | C1 | Bà Sáu | `black_wave_cutter` | 3 | @30 volley; @60 wind; @81 withdraw; @101 close; @130 range; @150 volley rồi patch | `win` | 223 | 83/126 | 0/150 |
| 4 | D1 | Khôi | `black_wave_flagship` | 5 | @95 golden; @96 close rồi volley; @130 range; @150 patch | `win` | 300 | 57/143 | 0/255 |
| 5 | D1 | Mai | `black_wave_flagship` | 6 | @82 withdraw rồi smoke; @103 close rồi volley; @130 range; @150 patch; @240 volley | `win` | 325 | 12/143 | 0/255 |

Vector 3: lệnh `@30 volley` không có tác dụng và không rút số, vì `startDelay` 30 nên chiêu chỉ bấm được từ tick 31. Nó kiểm việc bỏ qua chiêu chưa hồi.

Vector 2 kiểm luôn `REED_EASE`. Thay cho bộ vector của vòng trước; giữ chúng trong test với chỉ số thuyền cố định.

## 9. Kết quả mô phỏng

Mô phỏng bằng Node, cài đúng thứ tự tick của `naval-combat`. 2.000 trận cho mỗi thuyền trưởng ở mỗi ô, khoang nửa đầy, thân đầy, không bão. Ba bot:

- **Thụ động**: chọn Giữ Tầm rồi không bấm gì.
- **Vừa tay**: phản ứng 0,9 giây, để ý 60% lần địch đổi trạng thái, bấm chiêu trễ và không chọn lúc.
- **Khéo**: phản ứng 0,4 giây, để ý 95%, để dành chiêu cho đúng lúc.

Thắng % (gồm `rout`) theo Mai / Khôi / Bà Sáu; trung vị và phân vị 95 thời gian:

| Bộ và địch | Thụ động | Vừa tay | Khéo | Thời gian, bot vừa tay |
|---|---|---|---|---|
| A – `reef_raider` | 91 / 94 / 91 | 100 / 100 / 100 | 100 / 100 / 100 | 17,5 s; 23,9 s |
| A – `copper_star_enforcer` | 0 / 1 / 0 | 71 / 81 / 70 | 96 / 100 / 96 | 32,1 s; 38,6 s |
| A+ – `copper_star_enforcer` | 1 / 2 / 1 | 84 / 95 / 90 | 98 / 100 / 99 | 32,5 s; 40,0 s |
| A – `black_wave_cutter` (`q_ch2_01`) | 0 / 0 / 0 | 78 / 78 / 71 | 88 / 94 / 86 | 27,5 s; 36,5 s |
| A+ – `black_wave_cutter` | 1 / 2 / 1 | 92 / 95 / 92 | 96 / 99 / 98 | 28,0 s; 37,5 s |
| C1 – `black_wave_cutter` | 8 / 13 / 8 | 96 / 97 / 96 | 98 / 100 / 98 | 23,2 s; 32,5 s |
| C2 – `black_wave_cutter` | 60 / 70 / 60 | 100 / 100 / 100 | 100 / 100 / 100 | 22,5 s; 32,5 s |
| C1 – `copper_star_enforcer` | 30 / 38 / 30 | 100 / 100 / 100 | 100 / 100 / 100 | 25,0 s; 32,5 s |
| C2 – `copper_star_enforcer` | 88 / 94 / 88 | 100 / 100 / 100 | 100 / 100 / 100 | 22,8 s; 32,5 s |
| C1 – `black_wave_flagship` (thiếu pháo) | 0 / 0 / 0 | 40 / 52 / 41 | 83 / 93 / 78 | 33,7 s; 45,0 s |
| D0 – `black_wave_flagship` | 0 / 0 / 0 | 60 / 69 / 57 | 91 / 96 / 92 | 32,8 s; 40,7 s |
| D1 – `black_wave_flagship` | 1 / 2 / 1 | 85 / 89 / 83 | 97 / 99 / 98 | 32,9 s; 40,3 s |
| D2 – `black_wave_flagship` | 9 / 16 / 9 | 96 / 100 / 99 | 98 / 100 / 100 | 31,7 s; 42,5 s |

Không trận nào vượt 45 giây (theo cấu tạo). `timeout` cao nhất ở bot vừa tay: 9% (C1, Mai, trùm); các dòng khác ≤ 4%.

**Chi phí của một trận thắng** (bot vừa tay, thân còn lại trung bình): A – `reef_raider` còn 67%; A – `copper_star_enforcer` 30%; A – `black_wave_cutter` 26%; C1 – `black_wave_cutter` 39%; C1 – `copper_star_enforcer` 55%. C1 thắng `black_wave_cutter` tốn khoảng 77 đồng sửa, thu 125 đồng: còn lãi khoảng 48.

**Một thế trận có trội không?** Cùng cách bấm chiêu, giữ cố định một thế, so với bot vừa tay có đổi thế (1.500 trận):

| Bộ và địch | Chỉ Áp Mạn | Chỉ Giữ Tầm | Chỉ Rút Lui | Đổi thế, vừa tay | Đổi thế, khéo |
|---|---|---|---|---|---|
| A – `copper_star_enforcer` | 38 / 58 / 41 | 60 / 70 / 47 | 0 thắng, 100% thoát | 71 / 81 / 70 | 96 / 100 / 96 |
| A – `black_wave_cutter` | 53 / 62 / 53 | 72 / 66 / 55 | 0 thắng, 100% thoát | 78 / 78 / 71 | 88 / 94 / 86 |
| C1 – `black_wave_flagship` | 29 / 27 / 22 | 23 / 37 / 23 | 0 thắng, 100% thoát | 40 / 52 / 41 | 83 / 93 / 78 |
| D1 – `black_wave_flagship` | 73 / 72 / 52 | 69 / 75 / 61 | 0 thắng, 100% thoát | 85 / 89 / 83 | 97 / 99 / 98 |
| C1 – `black_wave_cutter` | 83 / 91 / 87 | 95 / 93 / 91 | 0 thắng, 100% thoát | 96 / 97 / 96 | 98 / 100 / 98 |

Ở trận ngang sức, đổi thế đúng lúc hơn mọi thế cố định.

**Tình huống phụ** (1.500 trận mỗi thuyền trưởng):

| Tình huống | Thụ động | Vừa tay | Khéo |
|---|---|---|---|
| Cướp rạn đầu tiên theo kịch bản, bộ A | 98 / 99 / 98 | 100 cả ba | 100 cả ba |
| `q_ch2_01` sau 1 lần thua, bộ A | 2 / 4 / 2 | 90 / 90 / 86 | 93 / 98 / 92 |
| `q_ch2_01` sau 3 lần thua, bộ A | 21 / 33 / 21 | 98 cả ba | 99 / 100 / 98 |
| `copper_star_enforcer`, bộ A, **khoang đầy** | 0 | 52 / 69 / 54 | 90 / 98 / 90 |
| `black_wave_cutter`, bộ A, **khoang đầy** | 0 | 67 / 69 / 60 | 83 / 90 / 80 |
| Trùm, bộ A | 0 | 0 | 0 |
| Trùm sau 4 lần thua, bộ A+ | 0 | 0 / 1 / 0 | 6 / 8 / 4 |
| Trùm sau 2 lần thua, C1 | 0 | 62 / 70 / 58 | 91 / 96 / 92 |
| Trùm sau 4 lần thua, C1 | 1 / 3 / 1 | 78 / 83 / 75 | 97 / 94 / 97 |
| Trùm trong bão, D1 | 0 / 2 / 0 | 74 / 86 / 77 | 93 / 97 / 95 |
| Trùm, vào trận với 60% thân, D1 | 0 | 32 / 39 / 29 | 74 / 81 / 67 |
| `free_trade`: `black_wave_cutter`, D1 | 1 / 3 / 1 | 89 / 85 / 83 | 93 / 99 / 92 |
| `free_trade`: `black_wave_cutter`, `swallow_runner` nâng hết | 19 / 28 / 19 | 99 / 99 / 98 | 99 / 100 / 100 |
| `free_trade`: `black_wave_cutter`, vẫn đi bộ A | 0 | 11 / 14 / 12 | 33 / 35 / 44 |

**Dải cho test tự động ở M2** (bot vừa tay, 1.000 trận mỗi thuyền trưởng, khoang nửa đầy):

| Cặp | Thắng phải trong |
|---|---|
| A – `reef_raider` | ≥ 95% |
| A – `copper_star_enforcer`, A – `black_wave_cutter` | 60–88% |
| A+ – `black_wave_cutter` | 86–98% |
| C1, C2 – `black_wave_cutter` | ≥ 90% |
| D1, D2 – `black_wave_flagship` | 78–100% |
| C1 – `black_wave_flagship` | 32–60% |
| Bot thụ động, D1 – `black_wave_flagship` | ≤ 15% |
| Khôi trừ người thấp nhất, mọi dòng của bảng đầu mục 9 | ≤ 15 điểm, dung sai lấy mẫu 3 |
| Trung vị thời gian mọi cặp | 12–38 s |

### 9.1 Định nghĩa đầy đủ của ba bot

Chép từ đúng chương trình đã sinh các bảng ở mục 9. Tên trường theo `naval-combat` mục 2.

**Thiết lập mỗi trận**

- `load` = 0,5, đặt thẳng là số thực, không suy từ số món hàng. Không bot nào Thả Hàng, nên `load` không đổi. Ở mục "Tình huống phụ", "khoang đầy" là `load` = 1.
- `hull` = thân tối đa của bộ ở mục 1; riêng dòng "60% thân" là `round(0,6 × thân tối đa)`. Không bão, trừ dòng ghi bão. Thế mở đầu `stance_range`, `stanceLock` = 0, trận chạy ngay từ tick 1.
- Địch theo `power` của `naval-combat` mục 2: `REED_EASE` cho bộ A, A+; `THREAT` 1,25 chỉ ở dòng ghi `free_trade`; hệ số kịch bản chỉ ở dòng ghi "theo kịch bản" hoặc "sau n lần thua".
- Mỗi cặp chạy riêng cho 3 thuyền trưởng. Chiêu: `skill_volley`, `skill_quick_patch` và chiêu riêng (Mai `skill_smoke_veil`, Khôi `skill_golden_shot`, Bà Sáu `skill_borrow_wind`). Sở trường duy nhất có tác dụng trong trận là `firepowerMul` của Khôi.
- Trận thứ `i` (từ 0) dùng `seed = i × 7919 + 13`, giống nhau cho mọi cặp, bot và thuyền trưởng. Hai luồng tách rời:

```
battle = mulberry32(seed)                  ; chỉ trận rút, hai số mỗi phát
bot    = mulberry32(seed XOR 0x5bd1e995)   ; chỉ bot rút
```

- Thắng = `win` + `rout`. Bot không bao giờ chủ động thoát trận.

**Bot thấy gì, lúc nào.** Bot được gọi một lần mỗi tick, ở bước 2, sau `t += 1`. Nó thấy trạng thái cuối tick trước: `mode`, `modeLeft`, `stance`, thân hai bên, `cooldown`. Nó không thấy `stanceLock`, `eShotIn` hay số ngẫu nhiên của trận. Lệnh trả về được xử lý ngay trong tick đó, đúng thứ tự: thế trận trước, rồi `skill_volley`, `skill_quick_patch`, chiêu riêng.

**Thụ động:** luôn trả về danh sách rỗng, không rút số nào.

**Vừa tay và Khéo** dùng chung mã, khác tham số:

| Tham số | Vừa tay | Khéo |
|---|---|---|
| `D`, trễ phản ứng (tick) | 9 | 4 |
| `NOTICE` | 0,60 | 0,95 |
| `SPREAD`, trễ thêm khi chiêu vừa hồi (tick) | 36 | 6 |
| `smart` | false | true |

```
khởi tạo: lastMode = "normal"; age = 0; seen = false; wait[mọi chiêu] = null

mỗi tick:
  out = []

  # 1. Để ý: đúng một lần rút cho MỖI lần mode đổi, kể cả khi đổi về normal
  nếu mode ≠ lastMode:  lastMode = mode; age = 0; seen = (bot() < NOTICE)
  không thì:            age += 1

  # 2. Chọn thế; luật sau đè luật trước
  want = stance_range
  nếu seen và age ≥ D:
      mode == "charging" → want = stance_withdraw
      mode == "exposed"  → want = stance_close
  nếu mode == "normal" và age < D:  want = stance            # giữ thế cũ
  nếu eHull / eHullMax < 0,25 và mode ≠ "charging" và (smart hoặc hull / hullMax > 0,35):
      want = stance_close                                    # dứt điểm
  nếu want ≠ stance:  out += want                            # gửi lại mỗi tick tới khi hết khoá

  # 3. Chiêu, theo thứ tự volley, patch, chiêu riêng
  với mỗi chiêu k:
      nếu cooldown[k] > 0:  wait[k] = null; bỏ qua k
      nếu wait[k] == null:  wait[k] = round(D + SPREAD × bot())    # một lần rút mỗi lần hồi xong
      nếu wait[k] > 0:      wait[k] −= 1; bỏ qua k
      nếu đủ điều kiện(k):  out += k                         # chưa đủ thì xét lại mỗi tick, không chờ thêm

  trả về out

đủ điều kiện(k):
  skill_quick_patch   : hull / hullMax < 0,75                # cả hai bot
  chiêu khác, Vừa tay : luôn đúng
  Khéo, skill_volley      : (mode == "exposed" và stance == stance_close) hoặc eHull < 20
  Khéo, skill_golden_shot : mode == "charging" và modeLeft < 14
  Khéo, skill_smoke_veil  : mode == "charging"
  Khéo, skill_borrow_wind : mode ≠ "exposed"
```

Những chỗ dễ đọc khác đi:

- `NOTICE` chỉ ảnh hưởng tới **thế trận**. Điều kiện chiêu đọc thẳng `mode`, kể cả khi `seen` = false.
- Không để ý, hoặc chưa hết `D`, lúc `charging` hay `exposed` thì về `stance_range`, **không** giữ thế cũ. Chỉ `normal` mới giữ thế cũ trong `D` tick đầu, và việc này không phụ thuộc `seen`.
- Luật dứt điểm không bao giờ áp dụng khi địch đang `charging`.
- `stance` trong điều kiện của `skill_volley` là thế **trước** khi xử lý lệnh của tick này, nên Loạt Pháo Dồn sớm nhất là một tick sau khi vào Áp Mạn.
- `eHull < 20` là điểm thân, không phải phần trăm.
- Mốc thời gian: địch nạp lần đầu ở cuối tick 80; bot thấy ở tick 81 với `age` = 0; Vừa tay Rút Lui ở tick 90, Khéo ở tick 85.

Các bot "chỉ một thế" của bảng "Một thế trận có trội không?": như Vừa tay nhưng `NOTICE` = 0 và `want` luôn là thế đó.

**Độ nhạy** của bot Khéo, A – `black_wave_cutter`, 2.000 trận, đổi đúng một điều so với định nghĩa trên (Mai / Khôi / Bà Sáu):

| Thay đổi | Thắng % |
|---|---|
| Không đổi | 88 / 94 / 86 |
| Dứt điểm cả khi địch đang `charging` | 80 / 84 / 75 |
| Vào trận với 90% thân | 80 / 88 / 78 |
| `skill_quick_patch` chỉ khi thân dưới 50% | 80 / 89 / 85 |
| `skill_volley` lúc `exposed` ở bất kỳ thế nào | 79 / 92 / 86 |
| `load` = 1 | 84 / 90 / 81 |
| Lệnh đổi thế gặp khoá thì bỏ luôn, không gửi lại | 41 / 72 / 48 |

**Trận mẫu do bot đánh.** Thiết lập như trên (`load` = 0,5), nhưng `seed` ghi thẳng trong bảng. Chỉ ghi lệnh có tác dụng; phát lại đúng các lệnh này không cần bot cũng ra cùng kết quả. "Số lần rút" là của luồng `bot`.

| # | Bộ, thuyền trưởng, địch | Bot | Seed | Lệnh | Kết cục | Tick | Thân mình còn | Thân địch còn | Số lần rút |
|---|---|---|---|---|---|---|---|---|---|
| B1 | A, Mai, `black_wave_cutter` | Vừa tay | 4 | @60 volley; @90 withdraw; @95 smoke; @110 range; @163 patch; @190 volley; @213 withdraw; @233 close; @281 range; @285 smoke; @334 patch; @336 withdraw; @337 volley | `win` | 337 | 23/80 | 0/102 | 14 |
| B2 | A, Khôi, `black_wave_cutter` | Khéo | 3 | @85 withdraw; @86 golden; @105 close; @106 volley; @124 patch; @125 range; @213 close; @234 volley | `win` | 250 | 15/80 | 0/102 | 10 |
| B3 | D1, Bà Sáu, `black_wave_flagship` | Khéo | 2 | @57 wind; @85 withdraw; @101 patch; @105 close; @106 volley; @135 range; @197 withdraw; @217 close; @231 volley; @243 wind; @269 patch | `win` | 296 | 57/143 | 0/255 | 12 |

Ba số đầu của luồng `bot`: seed 4 → 0,542908; 0,966102; 0,450582. Seed 3 → 0,894916; 0,271199; 0,296249. Seed 2 → 0,727340; 0,316367; 0,250118.

## 10. Thương Lượng, Né Tránh, Thả Hàng có phải lựa chọn thật không

So giá trị kỳ vọng (đơn vị `T`) của: trả tiền; né với 0–3 mẻ thả; đánh; vào trận rồi Rút Lui, có và không thả hàng. 8 cặp thuyền–địch × 3 mức thân (100/60/35%) × 4 kiểu khoang = 96 tình huống, 500 trận mỗi ô, bot vừa tay. Phí sửa theo `REPAIR_RATE`. Bốn kiểu khoang: **nửa** (nửa khoang, 1 `T`); **rẻ** (đầy `sea_salt`, 6 đồng mỗi chỗ); **điển hình** (đầy, 2 `T`); **lẫn** (đầy, 2,2 `T`, trong đó khoảng 30% chỗ là hàng rẻ).

Số tình huống mà mỗi cách là tốt nhất, với Mai:

| Cách | Mọi lựa chọn | Nếu người chơi không muốn đánh |
|---|---|---|
| Giao Chiến tới cùng | 46 | — |
| **Có Thả Hàng** (khi né, hoặc khi Rút Lui trong trận) | **26** | **28** |
| Thương Lượng | 12 | 13 |
| Né Tránh, không thả | 8 | 51 |
| Vào trận rồi Rút Lui, không thả | 4 | 4 |

Khôi: Thả Hàng 21/96. Bà Sáu: 23/96.

**Khi nào Thả Hàng là đúng** (26 tình huống của Mai): khoang lẫn 12, khoang rẻ 9, khoang điển hình 5, nửa khoang 0. Theo thân: 35% có 15, 60% có 10, 100% có 1. Gói lại: khoang đầy có hàng rẻ **và** thân từ 60% trở xuống thì Thả Hàng đúng ở 20/32 tình huống; thân đầy thì hầu như không bao giờ.

| Ví dụ (`T`, Mai) | Trả tiền | Né, không thả | Né, thả 1 | Né, thả 2 | Đánh | Rút Lui và thả |
|---|---|---|---|---|---|---|
| A – `black_wave_cutter`, thân 60%, khoang lẫn | −0,36 | −0,44 (39%) | −0,31 (65%) | **−0,17** (92%) | −0,61 | **−0,17** |
| C1 – `black_wave_cutter`, thân 60%, khoang lẫn | −0,36 | −0,37 (44%) | **−0,18** (72%) | −0,20 (95%) | −0,49 | −0,27 |
| C1 – `black_wave_cutter`, thân 35%, khoang điển hình | **−0,32** | −0,39 (44%) | −0,39 (72%) | −0,43 (95%) | −0,66 | −0,60 |
| C1 – `black_wave_cutter`, thân 100%, khoang lẫn | −0,36 | −0,04 (44%) | −0,09 (72%) | −0,18 (95%) | **+0,09** | −0,27 |

- Thuyền khoẻ: đánh. Thân thấp mà khoang toàn hàng đắt: trả tiền. Thân thấp mà có hàng rẻ: thả.
- Với bot thụ động, đánh lỗ ở cả 96 tình huống, nên người không thích hải chiến có lý do thật để chọn ngả khác.

**Mức phạt so với thu nhập** (`ch2`; lãi mỗi chuyến và giá trị hàng của người vừa sức lấy từ `ECONOMY_TABLES.md` mục 10): mãi lộ thấp nhất 25 / 75 / 63 đồng theo `reef_raider` / `black_wave_cutter` / `copper_star_enforcer`, cao nhất 175, tức nhiều nhất khoảng một chuyến. Với giá trị hàng trung vị của `ch2` ở đó, `black_wave_cutter` lấy khoảng 81 đồng (với Mai 73); ở mức p90 thì chạm trần 175. Thua trận mất 25% hàng, khoảng 113 đồng ở mức trung vị, và tiền không quá 175.

**Giới hạn cần biết:**

1. Trận với `reef_raider` trung vị 17,5 giây, ngắn nhất trong các cặp nhưng trong dải 12–38 giây ở mục 9. Cố ý: địch yếu thì nên nhanh.
2. Khôi hơn người thấp nhất tối đa 15 điểm ở bảng đầu mục 9 (C1 – trùm, bot khéo). Ngoài bảng đó vẫn có chỗ vượt: 17 điểm khi bộ A chở đầy gặp `copper_star_enforcer`, và 20 điểm nếu chỉ dùng Áp Mạn ở cặp này.
3. Khôi không đứng đầu ở mọi ô: ngang Mai ở A – `black_wave_cutter`, kém Mai 4 điểm ở D1 – `black_wave_cutter` trong `free_trade`, đều với bot vừa tay. Ở các trận trùm và với bot khéo, Khôi vẫn đứng đầu trừ hai ô phụ: `free_trade` với bộ A (Bà Sáu 44, Khôi 35) và trùm sau 4 lần thua (94 so với 97).
4. `reed_skiff` không hạ được trùm, kể cả sau 4 lần thua. Người chơi phải đổi thuyền, hoặc đi lối thương nhân của `q_ch2_03`.
5. `reed_skiff` ở `free_trade` thắng `black_wave_cutter` khoảng 11–14%. Cố ý: tới đó người chơi đã mua được thuyền khác, và Thương Lượng luôn mở.
6. Rút Lui ngay từ đầu với thân đầy và khoang nửa đầy thoát được 100%, mất khoảng 19–57% thân.
