# voyage-map — Hải đồ và hành trình

> Chủ: BA-1. Số: `balance/ECONOMY_TABLES.md` (**ET**) mục 5, 6. Màn hình `screen_sea_map`, `screen_voyage` của DS-UX; chuyển động của DS-FEEL; chạm trán của BA-2.

## 1. Mục đích

Chọn bến kế tiếp với đủ thông tin: mấy ngày, tốn bao nhiêu, rủi ro ra sao, gió có đổi không. Sau khi bấm nhổ neo thì không quay lại.

## 2. Luật

1. Chỉ đi được giữa hai bến có tuyến trực tiếp trong 7 tuyến của GLOSSARY và cả hai đã mở. Bến khác: hiện `voyage.via` với bến trung gian đầu tiên của đường ngắn nhất (ít chặng nhất, hoà thì tổng `DIST` nhỏ hơn, hoà nữa thì theo thứ tự GLOSSARY).
2. Số ngày hiện ra là số thật, chốt lúc nhổ neo. Chạm trán không làm chuyến dài thêm.
3. **Lượng hàng không đổi số ngày.** "Khoang đầy thì chậm" chỉ có tác dụng trong chạm trán và hải chiến (`LOAD_SLOW` của BA-2). Lý do: số ngày trên Hải đồ phải đọc được ngay, không nhảy khi mua bán.
4. Phí duy trì trừ **một lần lúc nhổ neo**, cho cả chuyến.
5. Mỗi lần chỉ một chuyến. Không huỷ giữa đường.

## 3. Công thức

```
days(from, to) = max(1, ceilE(DIST[route] × windFactor / speed))     // speed đã gồm upg_sail
upkeep         = days × UPKEEP[ship]
nếu captain.upkeepMul ≠ 1 và upkeep > 0: upkeep = max(1, Math.round(upkeep × upkeepMul))
```

### Điều kiện nhổ neo

| Trường hợp | Kết quả |
|---|---|
| `tiền ≥ upkeep` | Đi, trừ đủ |
| `tiền < upkeep` và khoang **còn hàng của mình** (không niêm phong) | Chặn, `voyage.no_upkeep`. Bán bớt hàng |
| `tiền < upkeep` và **không** còn hàng của mình | Đi, trừ hết số tiền đang có, phần thiếu được bỏ qua. Nút hiện phí = số tiền đang có |

Dòng cuối là lý do không bao giờ có bế tắc: mọi hàng của mình đều bán được, mà hết hàng thì được đi. Người đang giữ Ký Gửi mà 0 đồng luôn đi được. Phần thiếu không thành nợ.

## 4. Thứ tự xử lý

**Lúc nhổ neo**, trong một lần cập nhật:

1. Kiểm điều kiện mục 3, tuyến, bến mở, khoang ≤ `hold`.
2. **Lưu** trạng thái hiện tại (điểm khôi phục nếu đóng thẻ trên biển), trước khi đổi `voyageIndex`, `encounterImmune` hay rút số nào.
3. Cộng Chữ Tín buôn bán của lần ghé (`trust-contracts` mục 3), đặt lại tổng giao dịch về 0. Vì bước này đứng trước chạm trán, bến thứ 5 đạt `trust_regular` lúc nhổ neo thì Dàn Xếp dùng được ngay chuyến đó.
4. `voyageIndex += 1`; trừ phí; chốt `days`, pha, chạm trán (`sea-encounters`).

**Trên biển:** hoạt cảnh; nếu có chạm trán thì xử lý ở giữa đường. Không lưu, trừ lúc kết của `q_ch2_03` được quyết (`win` hoặc `settled`; `sea-encounters` mục 3).

**Lúc cập bến** (đến nơi, hoặc về bến xuất phát vì `towed_home` hay quay đầu trước trùm), trong một lần cập nhật, đúng thứ tự:

1. `day += days`; `port` = bến cập. Bị kéo về thì `day` vẫn cộng đủ.
2. Giao mọi khế ước niêm phong có đích là bến này và `day ≤ due`: cộng thưởng, Chữ Tín.
3. Khế ước còn lại có `day > due`: lỡ hẹn (trừ Chữ Tín, trả khoang).
4. Nợ quá hạn: trừ Chữ Tín.
5. Ghi giá cả 10 hàng của bến vào Sổ (`port-services`).
6. Đặt lại `rumorHeard = false`, `visitTrade = 0`.
7. Bước nhiệm vụ `arrive` (chỉ khi tới đúng đích, không tính bị kéo về hay quay đầu).
8. Tính Gia Sản, ghi `best`; **lưu**; rồi mới vẽ `screen_port` và hàng đợi thông báo của `UX_FLOWS` mục 3.

Giao trước, tính lỡ hẹn sau: đến đúng ngày hạn vẫn kịp.

## 5. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Đóng thẻ khi đang trên biển | Mở lại ở bến xuất phát, trước khi nhổ neo (điểm lưu ở bước 2). Chạm trán và giá đều có seed nên đi lại ra đúng kết quả cũ. Ngoại lệ: khi kết của `q_ch2_03` đã được quyết (thắng trùm hoặc Dàn Xếp) thì mở lại ở bến đích, theo `story-quests` mục 7 |
| Gió đổi dọc đường | Số ngày giữ nguyên; `voyage.wind_turns` |
| Khế ước tới hạn đúng ngày bị kéo về | Đích khác bến xuất phát nên lỡ hẹn nếu `day > due` |
| `upg_sail` làm số ngày không đổi | Bình thường vì làm tròn lên; tốc độ vẫn có ích trong chạm trán. Xưởng nên hiện chỉ số, không hứa số ngày |
| Hai chuyến có cùng số ngày | Vẫn hiện đủ; người chơi so rủi ro và giá |

## 6. Tiêu chí nghiệm thu

1. Khớp bảng ngày ở ET mục 5; phí = ngày × `UPKEEP`; với `captain_ba_sau` đúng `max(1, round(0,9 × phí))`.
2. 0 đồng, khoang trống, ở bất kỳ bến, thuyền nào: nhổ neo được, tiền sau đó 0.
3. 5 đồng, 1 `sea_salt`, phí 12: bị chặn; bán xong thì đi được.
4. Đến nơi đúng ngày `due`: khế ước hoàn thành. Trễ 1 ngày: lỡ hẹn.
5. Đóng thẻ giữa chuyến, mở lại, đi lại cùng tuyến: cùng số ngày, cùng phí, cùng giá ở đích, cùng chạm trán.
6. Đi `lotus_float` → `agar_bay` không được; gợi ý đi qua `lantern_wharf` hoặc `salt_dune` theo luật 1 (cùng 2 chặng; 18 + 32 = 50 nhỏ hơn 24 + 36 = 60 → `lantern_wharf`).
7. Với mọi trạng thái trong 200 chuyến × 50 seed của bot: luôn có ít nhất một chuỗi hành động dẫn tới nhổ neo.

## 7. Phụ thuộc

`monsoon-almanac`, `ships-upgrades`, `sea-encounters`, `trust-contracts`, `port-services`, `captains`, `save-settings`, `ui-shell`.
