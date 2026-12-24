# trading-market — Chợ và giá cả

> Chủ: BA-1. Số: `balance/ECONOMY_TABLES.md` (gọi tắt **ET**) mục 1–3, 9. Màn hình: `screen_market` của DS-UX. Tên hàm, trường `camelCase` là đề xuất cho TL.

## 1. Mục đích

Mua ở nơi làm ra, bán ở nơi thiếu. Giá trượt theo từng đơn vị nên không đổ hết khoang vào một món được; giá hồi theo ngày nên đi vòng nhiều bến lãi hơn chạy đi chạy lại.

## 2. Luật

1. **Bến nào cũng mua vào cả 10 mặt hàng.** Vì vậy hàng của mình luôn bán được ra tiền.
2. **Mỗi bến chỉ bán ra** các món có ký hiệu ● hoặc ○ ở ET mục 3, và chỉ khi bến sản xuất món ấy đã mở. Không có giới hạn tồn kho; giá trượt thay cho tồn kho.
3. Dòng hàng ở Chợ: hiện món bến đang bán ra và món người chơi đang có (không tính hàng niêm phong). Các món còn lại ẩn. `market.local` chỉ gắn cho ●.
4. Giá là số nguyên, tính **từng đơn vị**. Mua hay bán `n` đơn vị cho kết quả y hệt bấm `n` lần một đơn vị.
5. Giao dịch tức thời, không tốn ngày, không giới hạn số lần.
6. Hàng chiếm `BULK × số lượng` chỗ. Tổng chỗ gồm hàng của mình và hàng niêm phong, không vượt `hold`.
7. Hàng niêm phong không bán, không nộp nhiệm vụ, không tính giá trị.

## 3. Công thức

### 3.1 Áp lực giá

Bản lưu giữ `pressure[port][good] = { p, day }`; thiếu nghĩa là 0. Đọc ở ngày `d`:

```
pressureAt(port, good, d):  x = p; lặp (d − day) lần: x = x × RECOVER; trả x
```

Ghi lại sau mỗi đơn vị giao dịch với `day` = hôm nay.

### 3.2 Giá giữa

```
fair  = great_fair đang diễn ra ở port, cat(good) là nhóm của phiên chợ,
        và port không sản xuất good  →  FAIR_MULT, ngược lại 1
amp   = pha hiện tại là phase_storm ? 0.16 : 0.08                      (NOISE_AMP)
k     = floor((day − 1) / NOISE_BUCKET);  t = ((day − 1) mod NOISE_BUCKET) / NOISE_BUCKET
h(i)  = i ≤ NOISE_CALM ? 0 : rand01(`${seed}|noise|${port}|${good}|${i}`) × 2 − 1
noise = h(k) × (1 − t) + h(k + 1) × t
mid(x) = B[port][good] × fair × (1 + amp × noise) × (1 + x)            // x là áp lực
```

### 3.3 Mua và bán một đơn vị

```
s = SPREAD[bậc Chữ Tín hiện tại ở port]

MUA:  x = áp lực hôm nay
      giá = max(1, ceilE(mid(x) × (1 + s)))
      trừ tiền; hàng +1; áp lực = min(PRESSURE_MAX, x + 1/DEPTH)

BÁN:  x' = max(PRESSURE_MIN, áp lực hôm nay − 1/DEPTH)
      giá = max(1, floorE(mid(x') × (1 − s)))
      cộng tiền; hàng −1; áp lực = x'
```

Mua tính giá **trước** khi đẩy, bán tính giá **sau** khi đẩy. Nhờ vậy đơn vị thứ `k` mua vào rồi bán ngược có cùng `mid`, nên luôn lỗ phần chênh: không có lãi khi mua bán tại chỗ, ở mọi áp lực, kể cả khi vừa lên bậc.

**Luật cứng cho mọi tính năng sau này:** không hệ số nào được đẩy hệ số mua xuống dưới 1,01 hay hệ số bán lên trên 0,99. Sở trường của `captains` không chạm vào giá.

### 3.4 Số lượng tối đa

`maxSell(good)` = số đang có. `maxBuy(good)` = số lớn nhất `n` thoả đồng thời:

- `n × BULK ≤ hold − chỗ đã dùng`;
- mua tiền mặt: `tổng giá n đơn vị ≤ tiền − voyageReserve`;
- mua chịu: xem `trust-contracts` mục 5 (không cần `voyageReserve`).

`voyageReserve` = phí của chuyến **đắt nhất** từ bến này tới các bến kề đã mở, theo pha và thuyền hiện tại, đã nhân sở trường. Người chơi mua "Tối đa" vì thế luôn nhổ neo được. Đây là luật cứng cho nút mua, không chỉ là gợi ý: bộ chọn số lượng không vượt `maxBuy`. Nếu `maxBuy = 0` vì tiền, thiếu `n = giá 1 đơn vị + voyageReserve − tiền`; Chợ ghi rõ phần chừa lại bằng `market.need_reserve` (`keep = voyageReserve`), không chừa gì thì `common.need_coins`.

`voyageReserve` **không** áp cho sửa thuyền, nâng cấp, đổi thuyền và trả nợ.

### 3.5 Vốn và lãi hiển thị

- `cost[good]` là tổng tiền vốn (số nguyên). Mua: cộng giá thật (không gồm phí mua chịu). Hàng nhận từ trận: cộng 0.
- Bớt `q` trong `n` đơn vị vì bất kỳ lý do gì: `costOut = Math.round(cost × q / n)`; `q = n` thì lấy hết; `cost −= costOut`.
- Lãi của một lần bán = tổng tiền bán − `costOut`. `market.held` hiện `{cost}` = `Math.round(cost / n)` mỗi đơn vị.

### 3.6 Nhãn mức giá

So `mid` ở áp lực hiện tại với `AVG_PRICE`: `< 0,85` → `market.cheap`; `> 1,15` → `market.dear`; còn lại `market.fair`.

### 3.7 Gia Sản

Công thức ở ET mục 9. Tính lại sau mỗi lần cập bến và mỗi giao dịch. Nếu `net_worth > 0`: ghi `max(giá trị cũ, min(net_worth, BEST_CAP))` vào `milaan.haggleHarbor.best`. Gia Sản được phép giảm; `best` thì không.

## 4. Ví dụ tính tay

Seed bất kỳ, ngày 1, 300 đồng, `lantern_wharf`, `trust_stranger`. Phí chuyến đắt nhất là 3 ngày × 4 = 12.

1. `fish_sauce`: đơn vị 1 giá `ceilE(14 × 1,06)` = 15. Mua tối đa: **18** đơn vị, tổng 282, còn 18 đồng, áp lực 18/540 = 0,0333.
2. Nhổ neo tới `lotus_float`, ngược Gió Nồm: 3 ngày, phí 12, còn 6 đồng, đến ngày 4.
3. Đơn vị 1 bán `floorE(22 × (1 − 1/540) × 0,94)` = 20. Bán cả 18: tổng **359**. Còn 365 đồng, lãi chuyến 65 sau phí.
4. Áp lực ở `lantern_wharf` đã hồi còn 0,0333 × 0,92³ = 0,02596.

## 5. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Áp lực đã ở `PRESSURE_MAX`/`MIN` | Vẫn giao dịch được, giá đứng yên |
| Pha hoặc phiên chợ đổi khi đang đi | Giá theo ngày cập bến |
| Bến sản xuất vừa mở | Món ấy bán ra ngay từ lần vẽ kế tiếp, ở mọi bến có ký hiệu |
| Có món của bến chưa mở (từ chiến lợi phẩm) | Bán được bình thường |
| Lên bậc giữa lần ghé (trả khế ước, nhiệm vụ) | Áp `SPREAD` mới ngay |
| Tab lưu bị sửa tay ra số âm, `NaN` | Coi là bản lưu hỏng theo `save-settings` |
| Khoang quá tải do lỗi | Không xảy ra theo luật; test bất biến ở mục 7 |

## 6. Bot tham lam cho test

Bot dùng ở M2, không hải chiến: mỗi lần cập bến bán hết hàng. Với mỗi bến kề, chọn hàng bằng cách thêm từng đơn vị có `(giá bán đơn vị kế ở đích − giá mua đơn vị kế) / max(BULK/hold, giá mua/tiền)` lớn nhất và dương, tới khi hết chỗ, hết tiền (giữ lại phí chuyến) hoặc hết lãi; giá đích tính đúng cho ngày đến. Điểm của bến = lãi − phí + 0,8 × điểm tốt nhất của chuyến kế tiếp tính cùng cách. Đi bến điểm cao nhất, hoà thì theo thứ tự tuyến trong GLOSSARY.

## 7. Tiêu chí nghiệm thu

1. Sáu vector giá ở ET mục 3 ra đúng số mua, bán; `mid` lệch không quá 0,0001.
2. Ví dụ mục 4 ra đúng 18, 282, 359, 365.
3. Từ 3 tới 18 `fish_sauce` ở ngày 1 bán ở `lotus_float`: lãi sau phí ≥ 3 với mọi seed.
4. 20.000 chuỗi mua bán ngẫu nhiên trong một lần ghé, bắt đầu và kết thúc không có hàng: tiền cuối ≤ tiền đầu; bằng chỉ khi không giao dịch.
5. Mua `n` một lần và mua 1 đơn vị `n` lần cho cùng tổng tiền, cùng áp lực (sai số 1e-12).
6. Sau khi mua `maxBuy` tiền mặt, nhổ neo được tới **mọi** bến kề đã mở.
7. Các dải bot ở cuối ET mục 12.
8. `agarwood`, `white_pepper` không có dòng mua ở bất kỳ bến nào trước khi `agar_bay` mở; tương tự `blue_ceramics`, `cinnamon_bark` với `blue_kiln`.
9. `best` không bao giờ giảm và không vượt `BEST_CAP`.

## 8. Phụ thuộc

`monsoon-almanac` (pha, phiên chợ), `trust-contracts` (bậc, mua chịu, hàng niêm phong), `voyage-map` (phí), `ships-upgrades` (`hold`), `port-services` (bến mở, Sổ giá), `save-settings`, `sea-encounters` (hàng mất và được).
