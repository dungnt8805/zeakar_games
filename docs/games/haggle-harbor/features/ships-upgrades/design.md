# ships-upgrades — Thuyền và nâng cấp

> Chủ: BA-1. Số: `balance/ECONOMY_TABLES.md` (**ET**) mục 6. Chỉ số thuyền dùng trong trận theo `COMBAT_TABLES.md` mục 1 (hai bảng đã khớp). Màn hình: `screen_shipyard`.

## 1. Mục đích

Mục tiêu tiêu tiền rõ ràng ở mỗi phiên. `swallow_runner` để đi nhanh và nhận Hàng Gấp; `whale_barge` để chở nhiều và chịu đòn; nâng cấp thì không bao giờ phí vì đi theo người chơi.

## 2. Luật

1. Sở hữu đúng một thuyền. Bến nào cũng bán đủ 3 thuyền, không cần bậc.
2. **Nâng cấp thuộc về người chơi, không thuộc về thuyền.** Đổi thuyền thì giữ nguyên cấp cả 4 nhánh, phần trăm tính lại trên chỉ số gốc của thuyền mới. Cả game chỉ có 12 bước.
3. Nâng theo thứ tự cấp 1 → 2 → 3. Cấp 2 cần `trust_regular`, cấp 3 cần `trust_friend` ở bến đang đậu. Nâng ở bến nào cũng được miễn đủ bậc **ở bến đó**. Bậc tụt sau đó không mất cấp.
4. Không bán lại nâng cấp.
5. Mua, nâng, đổi, sửa đều tức thời, không tốn ngày, chỉ bằng tiền mặt.

## 3. Công thức

```
hull, hold  = Math.round(gốc × (1 + cộng[cấp]))
speed       = Math.round(gốc × (1 + cộng[cấp]) × 10) / 10
firepower   = gốc × (1 + cộng[cấp])                     // số thực; hiển thị 1 chữ số lẻ
```

`speed` đã làm tròn 1 chữ số lẻ được dùng ở mọi nơi (số ngày, né tránh, trận).

**Nâng `upg_hull`:** thân tối đa tăng bao nhiêu, thân hiện tại tăng bấy nhiêu. Thân đầy vẫn đầy.

**Đổi thuyền:** trả `PRICE[mới] − floorE(TRADE_IN × PRICE[cũ])` (âm thì nhận tiền). Thuyền mới về với thân đầy. Điều kiện: đủ tiền; chỗ đã dùng (gồm hàng niêm phong) ≤ `hold` mới. Giá thu lại không phụ thuộc thân đang hỏng: đổi thuyền lỗ ít nhất 40% giá thuyền cũ nên không thành cách sửa rẻ. Đổi đi rồi đổi lại luôn lỗ.

**Sửa:**

```
missing = hull tối đa − hull hiện tại
cost(n) = ceilE(n × REPAIR_RATE[ship])
n       = missing nếu cost(missing) ≤ tiền, ngược lại floorE(tiền / REPAIR_RATE)     // khoá khi n = 0
```

Sửa `n` điểm một lần bấm (`shipyard.repair`). Không có sửa miễn phí: thân thấp vẫn ra khơi được, và Thương Lượng luôn cho qua nên không kẹt.

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Đang mang 25 chỗ hàng, đổi về `reed_skiff` (20) | Khoá, `shipyard.too_much_cargo` với `n` = 5 |
| Đổi thuyền làm hết tiền, không còn hàng | Đi tiếp theo luật `voyage-map` mục 3; Ký Gửi hiện ra |
| Thân 1 điểm, 0 đồng | Đi được |
| Nâng cấp đã đủ 3 | `shipyard.maxed` |
| Còn nợ mua chịu, bán thuyền lớn lấy tiền | Được. Gia Sản đã trừ nợ |
| Đổi xuống rồi thưởng khế ước cỡ lớn không vừa | Khoá ở Hội Quán, `guild.need_space` |

## 5. Tiêu chí nghiệm thu

1. Bảng chỉ số sau nâng ở ET mục 6 khớp cả 3 × 4 × 4 ô; bảng tiền đổi thuyền khớp 6 ô.
2. Nâng đủ 12 bước tốn đúng 13.530; đổi qua cả 3 thuyền giữ nguyên 12 cấp.
3. `reed_skiff` thân 50/80, nâng `upg_hull` 1: 62/92.
4. Sửa: `whale_barge` thiếu 100 điểm, có 50 đồng → sửa 40 điểm, còn 0 đồng.
5. Đổi `reed_skiff` → `swallow_runner` → `reed_skiff`: tốn 720 − 240 = 480.
6. Ở bến `trust_stranger`: cấp 2 khoá dù đã `trust_kin` ở bến khác.
7. 3 cấp `upg_sail` với `reed_skiff` làm chuyến 36 tầm ngược gió từ 5 còn 4 ngày.

## 6. Phụ thuộc

`trust-contracts` (bậc), `trading-market` (khoang, Gia Sản), `voyage-map` (`speed`, phí), `naval-combat`, `sea-encounters`, `save-settings`, `ui-shell`.
