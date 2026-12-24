# naval-combat — Hải chiến

> Chủ: BA-2 (luật và số). Con số: `balance/COMBAT_TABLES.md`. Vị trí nút: DS-UX. Chuyển động và âm thanh: DS-FEEL.

## 1. Mục đích

Trận 1 đấu 1 dài tối đa 45 giây. Pháo tự bắn; người chơi đọc nhịp của địch và đổi thế trận cho đúng lúc. Không cần phản xạ nhanh: mọi phát nguy hiểm được báo trước khoảng 2 giây.

Nhịp chính: **địch bắn thường → nạp phát nặng (báo trước) → bắn → sơ hở**. Lúc nạp thì Rút Lui, lúc sơ hở thì Áp Mạn, còn lại Giữ Tầm.

## 2. Mô phỏng

- Bước cố định: 1 tick = 100 ms mô phỏng, `BATTLE_CAP` = 450 tick. Vòng `requestAnimationFrame` dồn thời gian thật rồi chạy số tick tương ứng (tối đa 5 tick mỗi khung hình, phần dư bỏ). Công tắc `battle.speed_up` nhân thời gian thật với 2 trước khi dồn: chỉ phát lại nhanh gấp đôi, không đổi độ dài tick, thứ tự tick, số ngẫu nhiên hay kết quả. Hình vẽ nội suy; luật không đọc thời gian thật.
- Module luật không đụng DOM, nhận `(state, inputs[])` cho mỗi tick và phát sự kiện.
- **Chưa chạy tick nào** tới khi người chơi chọn thế trận đầu tiên (`battle.start`). Lựa chọn đầu tiên không tính vào khoá đổi thế.
- Tạm dừng khi mở cài đặt, khi thẻ bị ẩn, và khi hiện `story.hint.heavy` lần đầu.
- Mọi bộ đếm là số nguyên tick. `round` là `Math.round`.

### Trạng thái đầu trận

```
hull, hullMax  = thân hiện tại, thân tối đa của thuyền
power = THREAT[stage] × (thuyền là reed_skiff ? REED_EASE[enemy] : 1)          ; trùm: power = 1
eHull = eHullMax = round(enemy.hull × power × hệ số kịch bản)
eFire = enemy.firepower × power
fire  = firepower đã nâng cấp × captain.firepowerMul        (không làm tròn)
shotIn = PLAYER_RELOAD ; eShotIn = enemy.reload
mode = "normal" ; modeLeft = enemy.heavyEvery
escape = 0 ; stanceLock = 0 ; jettisoned = false ; phase2 = false ; rage = false ; fleeTicks = 0
cooldown[mỗi chiêu] = skill.startDelay
smokeLeft = windLeft = 0
```

Trùm luôn dùng `power` = 1. `THREAT` chỉ khác 1 ở `free_trade`. `REED_EASE` áp cho mọi chương, nhân cùng `THREAT`: Bang Sóng Đen và hộ thương chỉ cử thuyền nhỏ đi chặn ghe nhỏ. Địch theo kịch bản cũng dùng `power`, rồi mới nhân hệ số kịch bản vào thân.

### Một phát bắn

Mỗi phát rút **đúng hai số** từ luồng `battle`, theo thứ tự `h` (trúng) rồi `v` (lệch sát thương), kể cả khi phát đó chắc chắn trúng hoặc đã trượt.

```
ds = (speedN(effSpeed) − enemy.speed) × HIT_PER_SPEED ; w = phase_storm ? STORM_HIT : 0
Người chơi bắn: chance = clamp(HIT_BASE + ds + w, HIT_MIN, HIT_MAX)
Địch bắn:       chance = clamp(HIT_BASE − ds + w − (windLeft>0 ? WIND_DODGE : 0), HIT_MIN, HIT_MAX)
                nếu smokeLeft>0: chance ×= SMOKE_HIT          (nhân SAU khi kẹp)
trúng khi h < chance ; spread = 0,9 + 0,2 × v

Người chơi: dmg = max(1, round(fire × hệ số phát × STANCE[stance].out × spread
                    × (mode=="exposed" ? EXPOSED_MUL : 1)
                    × (mode=="exposed" hoặc xuyên giáp ? 1 : 1 − enemy.armor)))
Địch:       dmg = max(1, round(eFire × hệ số phát × STANCE[stance].in × spread))
```

`effSpeed`, `speedN`, `load`: `sea-encounters` mục 4.2. Hệ số phát: 1 cho phát thường, `enemy.heavyMul` cho phát nặng, `mult` cho chiêu.

### Thứ tự trong một tick (không được đổi)

```
1. t += 1
2. Xử lý thao tác theo thứ tự nhận:
   thế trận: nếu khác thế hiện tại và stanceLock ≤ 0 → đổi; stanceLock = STANCE_LOCK
   thả hàng: nếu chưa thả trong trận, đang stance_withdraw và có hàng thả được → thả 1 mẻ; tính lại load; escape += JETTISON_ESCAPE; jettisoned = true
   chiêu: nếu cooldown ≤ 0 → cooldown = skill.cd; áp hiệu ứng (mục 4)
3. Nếu eHull > 0: shotIn −= 1; nếu ≤ 0 → người chơi bắn; shotIn = windLeft>0 ? round(PLAYER_RELOAD / WIND_RELOAD) : PLAYER_RELOAD
4. eHull ≤ 0 → kết thúc "win"
5. Đặc tính địch theo tỉ lệ q = eHull/eHullMax:
   rageBelow:   q < rageBelow   → rage = true (không tắt lại)
   phase2Below: q < phase2Below và chưa phase2 → phase2 = true; nếu mode=="normal" thì modeLeft = min(modeLeft, 20)
   fleeBelow:   q < fleeBelow   → fleeTicks += 1; nếu fleeTicks ≥ FLEE_TICKS và stance ≠ stance_close → kết thúc "rout"
6. modeLeft −= 1
   normal:   eShotIn −= 1; nếu ≤ 0 → địch bắn thường; eShotIn = round(enemy.reload × (rage ? rageReload : 1))
             nếu modeLeft ≤ 0 → mode = "charging"; modeLeft = enemy.telegraph
   charging: nếu modeLeft ≤ 0 → địch bắn phát nặng; mode = "exposed"; modeLeft = enemy.exposed
   exposed:  nếu modeLeft ≤ 0 → mode = "normal"; modeLeft = phase2 ? enemy.heavyEvery2 : enemy.heavyEvery; eShotIn = round(enemy.reload / 2)
7. hull ≤ 0 → kết thúc "lose"
8. stance_withdraw: escape += ESCAPE_PER_TICK × clamp(speedN(effSpeed)/enemy.speed, ESCAPE_MIN, ESCAPE_MAX) × (windLeft>0 ? WIND_ESCAPE : 1)
   stance_close:    escape = max(0, escape − ESCAPE_DECAY_PER_TICK)
   stance_range:    giữ nguyên
9. escape ≥ 100 → kết thúc "escape"
10. t ≥ BATTLE_CAP → kết thúc "timeout"
11. stanceLock, smokeLeft, windLeft, mọi cooldown −= 1
```

Địch không bắn khi `charging` (trừ chính phát nặng) và khi `exposed`. Hai bên cùng về 0 trong một tick là không thể: thắng được xét trước, địch chưa kịp bắn.

## 3. Thế trận

| ID | Dùng khi | Ý đồ |
|---|---|---|
| `stance_close` | Địch sơ hở; địch sắp chìm; muốn lấy hàng | Hạ nhanh nhưng lỗ máu nếu giữ suốt |
| `stance_range` | Mặc định | Ngang bằng |
| `stance_withdraw` | Địch đang nạp phát nặng; muốn thoát | Bắn yếu, đỡ nhiều, đầy thước thoát |

Đổi thế có hiệu lực ngay cho phát kế tiếp của cả hai bên. Trong lúc `stanceLock`, hai nút kia hiện trạng thái chờ; thao tác bấm bị bỏ qua chứ không xếp hàng.

## 4. Chiêu

| ID | Hiệu ứng khi bấm |
|---|---|
| `skill_volley` | Bắn ngay **đúng một** phát (rút hai số, một sự kiện, một con số sát thương; vẽ mấy viên đạn là việc của trình diễn) hệ số `mult`, theo thế và sơ hở lúc bấm. Không đổi `shotIn` |
| `skill_quick_patch` | `hull = min(hullMax, hull + round(hullMax × heal))`. Bấm được cả khi thân đầy (phí chiêu, nút nên mờ) |
| `skill_smoke_veil` | `smokeLeft = duration`. Nếu đang `stance_withdraw`: `escape += SMOKE_ESCAPE` |
| `skill_golden_shot` | Bắn ngay một phát hệ số `mult`, chắc chắn trúng, xuyên giáp. Nếu địch đang `charging`: huỷ phát nặng, `mode = "exposed"`, `modeLeft = enemy.exposed` (sau khi tính sát thương của chính phát này) |
| `skill_borrow_wind` | `windLeft = duration`: nạp nhanh, né tốt, thoát nhanh hơn. Không rút ngắn phát đang nạp |

Hồi chiêu không đổi theo gì cả. Bấm trong lúc hồi: bỏ qua.

## 5. Địch

Cả bốn dùng chung máy trạng thái ở mục 2, khác nhau ở số và **một** đặc tính:

| ID | Đặc tính | Người chơi cảm thấy | Cách đánh |
|---|---|---|---|
| `reef_raider` | Bỏ chạy khi gần chìm | Vội vàng, nhát | Áp Mạn cuối trận để nó không thoát và để lấy hàng |
| `black_wave_cutter` | Dưới nửa thân thì bắn nhanh hơn | Càng đau càng hăng | Để dành chiêu cho nửa sau, kết thúc nhanh |
| `copper_star_enforcer` | Giáp đồng, chỉ hở khi `exposed` | Lì, chậm, phát nặng rất đau | Dồn Loạt Pháo Dồn vào lúc sơ hở |
| `black_wave_flagship` | Dưới nửa thân thì phát nặng dày hơn | Hai màn | Màn một giữ thân, màn hai đọc nhịp |

## 6. Sự kiện phát ra cho trình diễn

`shot {from, hit, dmg, heavy, skill}`, `stance {id}`, `skill {id}`, `mode {mode, ticks}`, `rage`, `phase2`, `jettison {units}`, `end {outcome}`. Tên và trường chính thức: `tech/ARCHITECTURE.md`; cách diễn: `design/COMBAT_PRESENTATION.md`. DS-FEEL có thể kéo dài hình ảnh nhưng không được làm chậm tick quá phần đệm sau `end`.

Thông tin phải thấy được trên `screen_battle`: thân hai bên (số và thanh), thế hiện tại, ba chiêu với hồi, đồng hồ còn lại, thước thoát, `mode` của địch với thanh đếm ngược khi `charging` và `exposed`.

## 7. Trường hợp biên

- Vào trận với `hull` = 1: hợp lệ.
- Thả Hàng trong trận: tối đa 1 lần, tách khỏi số lần thả ở màn chạm trán; khoá ở trận trùm (`encounter.no_drop`) và khi chỉ còn hàng niêm phong. Chỉ bấm được khi đang `stance_withdraw`; hàng rẻ nhất trên mỗi chỗ đi trước.
- `escape` vượt 100 ngay sau thả hàng hoặc khói: kết thúc ở bước 9 của tick đó, nên vẫn có thể trúng đạn hoặc thua trước ở bước 7.
- Thẻ ẩn: không dồn tick khi quay lại.
- `timeout` không phải thắng cũng không phải thua.
- Thoát về màn hình tiêu đề hoặc đóng thẻ giữa trận: trận không được lưu (xem `sea-encounters` mục 3).

## 8. Tiêu chí nghiệm thu

1. Module luật chạy bằng Node; cùng seed và cùng chuỗi thao tác theo tick → cùng chuỗi sự kiện.
2. Khớp cả 5 vector ở `COMBAT_TABLES.md` mục 8.
3. Không trận nào dài quá 450 tick trong 10.000 trận mỗi cặp.
4. Tỉ lệ thắng của ba bot nằm trong dải ở `COMBAT_TABLES.md` mục 9.
5. Bot chỉ dùng một thế trận thắng ít hơn bot đổi thế ở các cặp ngang sức ghi trong mục 9.
6. Phát Đạn Vàng bấm lúc `charging`: phát nặng đó không bắn ra và địch vào `exposed` ngay tick đó.
7. Trận dừng hẳn khi thẻ ẩn 30 giây: `t` không đổi.
8. Cùng seed và thao tác theo tick, bật hay tắt `battle.speed_up` cho cùng chuỗi sự kiện.
9. Bấm một chiêu 20 lần trong 1 giây chỉ có tác dụng 1 lần.

## 9. Phụ thuộc

`sea-encounters`, `ships-upgrades`, `captains`, `monsoon-almanac`, `audio-feedback`, `ui-shell`.
