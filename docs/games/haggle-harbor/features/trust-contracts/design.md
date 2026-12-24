# trust-contracts — Chữ Tín, Khế Ước, mua chịu

> Chủ: BA-1. Số: `balance/ECONOMY_TABLES.md` (**ET**) mục 7, 8. Màn hình: `screen_guild_hall`, công tắc mua chịu ở `screen_market`, tab `ledger.promises`.

## 1. Mục đích

Giữ lời thì được tin, được tin thì buôn dễ hơn. Khế ước cho người ít vốn thứ để làm; mua chịu cho người có Chữ Tín thêm vốn; Ký Gửi bảo đảm không ai kẹt.

## 2. Chữ Tín

1. Mỗi bến một điểm `trust` riêng, số nguyên 0..`TRUST_MAX`.
2. Bậc = bậc cao nhất có `TIER_MIN ≤ trust`. Đổi điểm là đổi bậc ngay, lên hay xuống. Quyền lợi theo bậc hiện tại.
3. Tụt bậc không thu hồi: nâng cấp đã mua, khế ước đã nhận, nợ đang có đều giữ nguyên.
4. Mọi thay đổi kẹp trong 0..120. Nguồn tăng giảm: ET mục 7. Không còn nguồn nào khác ngoài thưởng nhiệm vụ của BA-2.

**`G` cho BA-2** = 20 (điểm từ `trust_stranger` lên `trust_regular`).

### Chữ Tín từ buôn bán

`visitTrade` = tổng tiền mua + tiền bán (cả mua chịu, không gồm phí) trong lần ghé này. Cộng điểm **khi nhổ neo**, một lần, theo ET mục 7. Không tính thưởng khế ước, sửa thuyền, nâng cấp. Tối đa +3 mỗi lần ghé, nên mua bán lòng vòng tại chỗ để lấy điểm chỉ tốn tiền.

## 3. Khế ước: luật chung

1. Bảng khế ước của bến có tối đa 3 ô, đổi mỗi `BOARD_DAYS` ngày cho mọi bến cùng lúc: `board = floor((day − 1) / BOARD_DAYS)`.
2. Nội dung ô là hàm thuần của seed, bến, `board`, ô, bậc hiện tại, tập bến đã mở và nhiệm vụ đang mở. Lên bậc thì các ô chưa nhận lớn lên ngay.
3. Nhận rồi thì chép nguyên vào bản lưu; không đổi nữa. Ô đã nhận biến mất tới bảng kế tiếp (`takenOffers`, xoá khi sang `board` mới).
4. Tối đa `MAX_ACTIVE` = 3 khế ước cùng lúc. Ký Gửi không tính vào số này, và mỗi lúc chỉ có 1 Ký Gửi.
5. Không huỷ được khế ước. Không theo thì chờ quá hạn.
6. **Quá hạn** (`day > due` lúc cập bến): −8 Chữ Tín ở bến giao, khế ước biến mất. Hàng niêm phong được "gửi trả qua đò": giải phóng khoang. **Không phạt tiền.**
7. Thưởng cuối = `Math.round(thưởng × contractRewardMul)` của `captains`, tính lúc nhận và lưu cùng khế ước; bảng hiện số đã nhân.

| | `contract_deliver` | `contract_procure` | `contract_rush` | `contract_consign` |
|---|---|---|---|---|
| Ô | 0 | 1 | 2 | thẻ riêng, đứng đầu |
| Bậc cần | không | không | `trust_regular` | không |
| Hàng | Giao sẵn, niêm phong | Tự tìm, hàng thường | Giao sẵn, niêm phong | Giao sẵn, niêm phong |
| Giao ở | Bến kề | Chính bến giao khế ước | Bến kề | Bến kề |
| Hoàn thành | Tự động khi cập bến đích | Bấm `guild.hand_over` | Tự động | Tự động |
| Vốn cần | 0 | Có | 0 | 0 |

Hàng niêm phong: chiếm chỗ; không bán, không thả, không bị cướp, không tính Gia Sản (khớp `sea-encounters` mục 4).

## 4. Sinh khế ước

Tiền tố khoá: `K(slot, k) = rand01(`${seed}|contract|${port}|${board}|${slot}|${k}`)`. `T` là bậc 0..3 ở bến. `pick(list, r) = list[floor(r × list.length)]`.

`neighbors` = các bến kề **đã mở**, theo thứ tự tuyến trong GLOSSARY.

**Ô 0, `contract_deliver`**, và **ô 2, `contract_rush`** (`slot` = 0 hoặc 2; ô 2 chỉ có khi `T ≥ 1`):

```
good  = pick(2 sản vật của port theo thứ tự GLOSSARY, K(slot, "good"))
to    = pick(neighbors, K(slot, "dest"))
qty   = floor(SLOTS[T] / BULK[good]);   slots = qty × BULK[good]
raw   = (REWARD_BASE + slots × DIST / 10 × RATE[T]) × (0,9 + 0,2 × K(slot, "reward"))
deliver: reward = round5(raw);               due = day + REF_DAYS[route] + DELIVER_SLACK
rush:    reward = round5(raw × RUSH_MULT);   due = day + days(port → to, pha hôm nay, speed = RUSH_SPEED)
```

`due` tính từ **ngày đang xem bảng**, nên nhận sau thì hạn cũng lùi theo; chốt lúc nhận. Hàng Gấp: `swallow_runner` luôn kịp nếu đi ngay; `reed_skiff` và `whale_barge` chỉ kịp ở một số tuyến và gió. Khế ước niêm phong mà thuyền hiện tại đi thẳng không kịp thì không lên bảng; đổi thuyền nhanh hơn hoặc gió đổi thì nó hiện ra.

**Ô 1, `contract_procure`:**

```
pool = các hàng (thứ tự GLOSSARY) mà port không bán ra và bến sản xuất đã mở.  Rỗng → không có ô 1
good = pick(pool, K(1, "good"))
qty  = max(1, min(floor(SLOTS[T] / BULK), floor(PROCURE_CAP[T] / B[port][good])))
reward = round5(qty × B[port][good] × PROCURE_MULT);   due = day + PROCURE_DAYS
```

Thưởng thay cho tiền bán (người chơi không bán số hàng ấy ở chợ), cao hơn chợ khoảng một phần ba. Trả đủ `qty` một lần, chỉ lấy hàng không niêm phong, `day ≤ due`. Có sẵn hàng thì nhận và trả ngay được; mỗi bảng chỉ một lần nên không thành vòng lặp. Trả hàng Thu Mua không đẩy giá chợ và không tính vào `visitTrade`.

**Không trùng nhiệm vụ.** Ở ô 0, 1, 2, một món không bao giờ được yêu cầu giao tới một bến nếu (1) có nhiệm vụ nào giao món ấy ở đó, hoặc (2) báo cáo nhiệm vụ ở đó mở ra bến sản xuất món ấy. Xét mọi nhiệm vụ bất kể tiến độ, kể cả ở Free Trade. Cụ thể: `salt_dune` không nhận `sticky_rice`, `blue_ceramics`, `cinnamon_bark`; `blue_kiln` không nhận `sedge_mats`, `agarwood`, `white_pepper`; `agar_bay` không nhận `blue_ceramics`. Bỏ các món này ra trước, rồi rút từ phần còn lại bằng cùng khoá. Ký Gửi không xét luật này. **Thẻ đang treo ở bến người chơi đang đứng không đổi món và bến giao**; số lượng và thưởng chỉ tăng, khi lên bậc Chữ Tín. Ngoại lệ chấp nhận: khi báo cáo mở ra một bến mới, bảng ở các bến **khác** được rút lại từ danh sách rộng hơn, nên quay lại trong cùng 6 ngày có thể thấy thẻ khác (nhiều nhất hai lần mỗi chiến dịch; khế ước đã nhận không đổi).

**`contract_consign`** chỉ hiện khi đủ cả ba:

- `tiền + Σ số lượng × REF_PRICE < CONSIGN_THRESHOLD` của thuyền hiện tại;
- khoang không có hàng của mình (hàng niêm phong thì được);
- không đang giữ Ký Gửi nào.

```
to     = pick(neighbors, rand01(`${seed}|consign|${port}|${day}`))
good   = sản vật đầu tiên của port theo GLOSSARY (chỉ để hiển thị)
qty    = floor(CONSIGN_SLOTS / BULK[good]);  slots luôn tính là CONSIGN_SLOTS = 8
reward = round5(CONSIGN_BASE + REF_DAYS × (6 + UPKEEP[ship]));   due = day + REF_DAYS + CONSIGN_SLACK
```

Nếu khoang trống ít hơn 8 chỗ (do hàng niêm phong khác): hiện nhưng khoá, `guild.need_space`; người chơi đi giao hàng niêm phong kia, vẫn không kẹt.

## 5. Mua chịu

1. Có ở bến từ bậc `trust_regular`, cho hàng ở Chợ. Không dùng cho Xưởng Thuyền.
2. Mỗi bến **một món nợ**. Bật công tắc `market.credit` rồi mua: giá từng đơn vị y như tiền mặt, tiền không bị trừ, gốc cộng vào nợ của bến.
3. Trong **cùng lần ghé** được mua chịu nhiều lần, dồn vào một món:

```
nợ phải trả = ceilE(gốc × (1 + CREDIT_FEE))          // tính lại trên tổng gốc
hạn         = ngày mua chịu đầu tiên + CREDIT_DAYS
điều kiện   : nợ phải trả sau khi mua ≤ CREDIT_LIMIT[bậc]
```

4. Không mua chịu được khi: bến này còn nợ từ lần ghé trước, hoặc **bất kỳ** bến nào có nợ quá hạn. Lý do hiện: `market.credit_blocked`.
5. Trả ở Hội Quán của đúng bến cho nợ, trả một lần đủ, bất cứ lúc nào kể cả ngay lập tức hay đã quá hạn. Trả không cộng Chữ Tín.
6. Quá hạn, xét lúc cập bến bất kỳ: `n = 1 + floor((day − due − 1) / 7)` là số lần phạt phải có tới nay; áp các lần còn thiếu so với `latePenalties` đã ghi: lần đầu −10, các lần sau −5, ở bến cho nợ. Tiền nợ không tăng, không ai tịch thu gì.
7. `net_worth` trừ nợ, nên nợ không làm điểm cao lên.

Phí cố định 5% không phải lãi vay: không tăng theo ngày, không có ngân hàng (GDD mục 9).

## 6. Dữ liệu đề xuất cho bản lưu

`trust: {port: n}`, `visitTrade: n`, `contracts: [{id, type, from, to, good, qty, slots, sealed, reward, due}]`, `takenOffers: {board, ids}`, `debts: {port: {principal, amount, due, latePenalties, day}}`. `id` = `` `${port}|${board}|${slot}` ``; Ký Gửi: `` `consign|${port}|${day}` ``.

Sự kiện: `trustChanged {port, delta, tier}`, `contractCompleted {type, from}`, `contractFailed`, `debtOverdue`. `trustChanged` phát cả khi lên lẫn xuống bậc.

## 7. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Đến đích đúng ngày `due` | Kịp |
| Cập bến có 2 khế ước cùng đích | Giao cả hai, mỗi cái một thông báo, theo thứ tự đã nhận |
| Nhận Hàng Gấp ngày cuối bảng | Bình thường, đã chép vào bản lưu |
| Bến giao khế ước chính là bến đích của khế ước khác | Hai việc độc lập |
| Lên bậc nhờ giao hàng, rồi mở bảng ở bến ấy | Ô chưa nhận theo bậc mới |
| Mở bến mới giữa bảng | `neighbors` và `pool` đổi, ô chưa nhận có thể đổi nội dung. Chấp nhận |
| Lỡ hẹn làm tụt dưới `trust_regular` khi còn nợ | Nợ giữ nguyên, vẫn trả được |
| Chữ Tín đang 0, lỡ hẹn | Vẫn 0 |
| Khoang nhỏ hơn cỡ hàng (`trust_kin` với `reed_skiff`) | Khoá, `guild.need_space` |
| Đổi thuyền khi giữ Ký Gửi | Thưởng đã chốt lúc nhận |
| Bán hết hàng rồi tiêu sạch để lấy Ký Gửi | Được, nhưng Ký Gửi luôn kém buôn thường (ET mục 12) |

## 8. Tiêu chí nghiệm thu

1. Vector sinh khế ước ở ET mục 8 khớp cả 4 bậc.
2. Trust 19 → 20: mua chịu, Hàng Gấp, nâng cấp 2 mở ngay không cần tải lại; 20 → 12: khoá lại.
3. Nhận, giao đúng hạn, và lỡ hẹn được cả 4 mẫu; Chữ Tín đổi đúng ET mục 7; tiền không bao giờ giảm vì lỡ hẹn.
4. Bậc `trust_regular`, mua chịu gốc 190: nợ 200, được. Gốc 191: nợ 201, bị chặn.
5. Nợ hạn ngày 20: cập bến ngày 20 không phạt; 21 phạt −10; 28 (lần kế) −5 thêm; nhảy thẳng từ 20 tới 28 phạt −15 một lượt.
6. Có nợ quá hạn ở A: công tắc mua chịu khoá ở mọi bến; trả xong thì mở lại.
7. 0 đồng, khoang trống, ở từng bến × 3 thuyền × 300 seed: luôn thấy `contract_consign` nhận được. Bot vừa sức, thân đầy, 5 bến mở, có nhận khế ước, không nâng cấp, tính tiền cộng hàng theo `REF_PRICE`: **tắt chạm trán**, có lại 200 đồng trong tối đa 15 chuyến, và ít nhất 90% trường hợp của mỗi thuyền trong 5 chuyến (đo được 94% / 99% / 99%). **Bật chạm trán** của `free_trade`: không ca nào quá 25 chuyến, và ít nhất 90% trong 8 chuyến (đo được 94% / 99% / 99,9%; xấu nhất 18).
8. Mua chịu tối đa rồi bán ngay tại chỗ: tiền thu ≤ nợ.
9. Khế ước Mai = `Math.round(1,10 × khế ước của Khôi)` cùng seed.

## 9. Phụ thuộc

`trading-market`, `voyage-map`, `monsoon-almanac`, `ships-upgrades`, `port-services`, `captains`, `sea-encounters`, `story-quests`, `save-settings`, `ui-shell`.
