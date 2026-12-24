# port-services — Dịch vụ bến, tin đồn, mở bến

> Chủ: BA-1. Số: `balance/ECONOMY_TABLES.md` (**ET**). Màn hình: `screen_port`, `screen_guild_hall`, `screen_ledger` của DS-UX.

## 1. Mục đích

Bến là chỗ dừng để quyết định. Cuốn Sổ nhớ hộ người chơi; tin đồn cho biết điều chưa tận mắt thấy. Thông tin có giá trị vì nó cũ đi.

## 2. Dịch vụ

Cả 5 bến có đủ `market`, `shipyard`, `guild_hall` từ lúc mở, không khoá, không phí vào.

## 3. Mở bến

| Bến | Điều kiện |
|---|---|
| `lantern_wharf`, `lotus_float`, `salt_dune` | Mở từ đầu |
| `blue_kiln` | `q_ch1_02` chuyển `done` |
| `agar_bay` | `q_ch2_01` chuyển `active` (xảy ra ngay khi `q_ch1_03` `done`) |

Khớp `story-quests` mục 4. Không điều kiện tiền hay Chữ Tín. Mở rồi không khoá lại. Khi một bến mở, **cùng lúc**: các tuyến nối nó đi được; hai sản vật của nó bán ra ở mọi bến có ký hiệu ○; nó vào danh sách đích khế ước; phiên chợ của nó hiện trong lịch.

## 4. Sổ giá

1. Mỗi ô `(bến, hàng)` giữ `{ sell, day, source }`. `sell` là **giá bán một đơn vị đầu tiên** ở bến đó theo công thức `trading-market` mục 3.3, với bậc Chữ Tín và áp lực tại thời điểm ghi. `source` là `"seen"` hoặc `"rumor"`.
2. Ghi cả 10 hàng của bến khi cập bến, và ghi lại sau mỗi giao dịch, mỗi lần đổi bậc ở bến đang đậu. Hàng chưa có bến sản xuất mở vẫn ghi (bến nào cũng mua cả 10).
3. Giá ở bến khác không tự cập nhật. Đây là chỗ người chơi phải nhớ rằng số có thể cũ. Riêng `market.best_known` bỏ qua giá ghi trong một Phiên Chợ Lớn đã tan (vòng 4). "Giá cũ" theo `SCREEN_SPECS`: ghi trước ngày đầu của pha hiện tại.
4. Lúc bắt đầu chiến dịch: ghi `lantern_wharf` ngày 1. Các bến khác trống, chỉ có một ô cho sẵn từ trang sổ của cụ: `fish_sauce` ở `lotus_float` = 20, ngày 1, `"rumor"`. Nhờ ô này nút mua ở chợ có `market.best_known` ngay chuyến đầu.
5. `voyage.cargo` (lãi ước tính) = Σ bán lần lượt từng đơn vị: đơn vị thứ `i` tính `giá × (1 − (i − 1) / DEPTH)` làm tròn xuống, trừ `cost`. Từ vòng 4, `giá` = `sell` đổi sang ngày đến: chia 1,35 nếu ghi lúc phiên chợ mua nhóm hàng ấy, nhân 1,35 nếu ngày đến có phiên chợ ấy (`ARCHITECTURE` mục 8.8). Không tính số hàng nhiệm vụ và khế ước đang cần. Hải đồ cộng tiền khế ước giao được ở bến ấy và trừ phí của chuyến. Là ước tính, không phải lời hứa.

## 5. Tin đồn

**Luật**

1. Mỗi lần cập bến nghe được **một** tin, miễn phí, bấm `guild.listen`. Nghe rồi thì khoá, `guild.no_news`, tới lần cập bến sau (`rumorHeard`).
2. Tin **luôn đúng tại ngày nghe**. Không có tin giả.
3. Sổ giữ 8 tin mới nhất còn hạn.
4. Tối đa 4 mẫu, là toàn bộ ngân sách chữ của BA-1.

**Mẫu** (tiếng Anh là gốc): 4 khoá chữ, đã có trong GLOSSARY

| Khoá | English | Tiếng Việt | Ghi vào Sổ giá | Hết hạn sau ngày |
|---|---|---|---|---|
| `guild.rumor.high` | {port} is paying {price} for {good}. | {port} đang mua {good} với giá {price}. | ô `(port, good)`, `"rumor"` | cuối pha gió hiện tại |
| `guild.rumor.low` | {good} is cheap at {port}: only {price}. | {good} ở {port} đang rẻ, chỉ {price}. | ô `(port, good)`: vẫn ghi giá **bán** | cuối pha gió hiện tại |
| `guild.rumor.fair` | {port} holds its Great Fair in {days}. They want {category}. | {port} họp Phiên Chợ Lớn sau {days}. Họ cần {category}. | không | `fairDay − 1`, với `fairDay` = ngày nghe + `fairDaysUntil`, là ngày đầu phiên chợ. Nhờ vậy không bao giờ đọc "sau 0 ngày"; phiên đang họp thì xem Lịch Gió Mùa |
| `guild.rumor.contract` | The Guild Hall at {port} pays {price} for {good} ×{qty}. | Hội Quán {port} trả {price} cho {qty} {good}. | không | ngày cuối của bảng khế ước hiện tại |

**Sinh tin.** `R(k) = rand01(`${seed}|rumor|${port}|${day}|${k}`)`. Chỉ nói về bến **khác**, đã mở; hàng có bến sản xuất đã mở.

```
high:     mọi (q, good) với q khác bến này: ratio = mid(q, good, hôm nay, kể cả áp lực) / AVG_PRICE[good]
          lấy 3 ratio lớn nhất (hoà: thứ tự bến rồi hàng); chọn bằng R("item"); {price} = giá bán đơn vị đầu
low:      mọi (q, good) mà q bán ra good: ratio = mid / B[q][good]
          lấy 3 ratio nhỏ nhất; chọn bằng R("item"); {price} = giá mua đơn vị đầu
fair:     bến q có 1 ≤ fairDaysUntil(q) ≤ 14; chọn bằng R("item")
contract: bến q có ô 1 (contract_procure) chưa nhận ở bảng hôm nay, theo bậc ở q; chọn bằng R("item")
chọn mẫu: r = R("type"): r < 0,40 high; < 0,60 low; < 0,80 fair; còn lại contract
          mẫu không có ứng viên → thử lần lượt high, low, fair, contract. high luôn có ứng viên
```

Tin `high` bỏ các ô mà ô Sổ đã ghi `"seen"` đúng hôm nay (không thể, vì chỉ nói bến khác) nên không cần lọc thêm.

## 6. Gia Sản

Công thức và trần: ET mục 9. Hiện ở tab `ledger.journey` và cạnh `best`.

## 7. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Bị kéo về bến xuất phát | Là một lần cập bến: ghi giá, có tin mới |
| Hai lần cập cùng bến, cùng ngày | Không xảy ra: mỗi chuyến ≥ 1 ngày |
| Tin giá trùng ô `"seen"` cũ hơn | Ghi đè, vì tin mới hơn |
| Tải lại sau khi nghe tin | Cùng tin, vì `rumorHeard` và tin đã lưu |
| Tin `contract` rồi lên bậc ở bến ấy | Số trong tin là số lúc nghe; Hội Quán hiện số thật |
| Bến chưa mở | Không xuất hiện trong tin, lịch, đích khế ước. Cột trong Sổ vẫn vẽ, để `ledger.unseen` |

## 8. Tiêu chí nghiệm thu

1. Ở mỗi trạng thái truyện, tập bến mở đúng bảng mục 3; `agar_bay` không có trong tin hay khế ước trước khi mở.
2. 10.000 tin sinh ngẫu nhiên: giá trong tin khớp hàm giá tại ngày nghe; tỉ lệ mẫu `high` 40–55%.
3. Nghe tin `high` về bến X rồi mở Sổ: ô ấy có số, ngày hôm nay, dấu tin đồn.
4. Rời bến và quay lại sau 5 ngày: ô giá cập nhật; các bến khác giữ ngày ghi cũ.
5. Nút nghe tin chỉ có tác dụng một lần mỗi lần cập bến, kể cả sau khi tải lại trang.

## 9. Phụ thuộc

`trading-market`, `monsoon-almanac`, `trust-contracts`, `voyage-map`, `story-quests`, `ui-shell`, `save-settings`.
