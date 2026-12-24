# monsoon-almanac — Lịch Gió Mùa

> Chủ: BA-1. Số: `balance/ECONOMY_TABLES.md` (**ET**) mục 4, 5. Hiển thị: `overlay_almanac` của DS-UX.

## 1. Mục đích

Một cuốn lịch người chơi đọc trước được. Gió nói nên đi hướng nào, phiên chợ nói nên chở gì. Không có yếu tố bất ngờ trong lịch; bất ngờ chỉ nằm ở giá và chạm trán.

## 2. Luật

1. Đơn vị thời gian duy nhất là `day`, số nguyên bắt đầu từ 1, chỉ tăng.
2. **Ngày chỉ trôi khi đi biển.** Ở bến không có gì trôi, không có nút chờ. Muốn đợi phiên chợ thì đi một chuyến ngắn rồi quay lại.
3. Ba pha lặp theo thứ tự `phase_south_wind` → `phase_north_wind` → `phase_storm`, tổng 28 ngày. Lịch giống nhau ở mọi chiến dịch.
4. **Số ngày và rủi ro của một chuyến tính theo pha lúc nhổ neo**, giữ nguyên tới khi đến nơi dù gió đổi dọc đường. **Giá và phiên chợ tính theo ngày đang xét**, tức ngày cập bến.
5. `great_fair` diễn ra suốt pha của nó, tự động, lặp lại mỗi vòng. Hiệu lực: `FAIR_MULT` cho nhóm hàng tương ứng, trừ hàng do chính bến ấy sản xuất. Áp vào cả giá mua lẫn giá bán ở bến đó.
6. `phase_storm`: mọi tuyến chậm hơn (kể cả tuyến ngang), giá dao động gấp đôi, rủi ro cao hơn (`PHASE_RISK` của BA-2).
7. Phiên chợ của bến chưa mở không hiện trong lịch.

## 3. Công thức

```
c = (day − 1) mod 28
phaseOf(day):   c < 10 → phase_south_wind;  c < 20 → phase_north_wind;  còn lại phase_storm
daysLeft(day):  10 − c;  20 − c;  28 − c          // gồm cả hôm nay
nextPhase:      pha kế tiếp theo vòng; common.wind_next với {days} = daysLeft
fairDaysUntil(port, day): 0 nếu đang diễn ra; ngược lại số ngày tới ngày đầu tiên của pha có phiên chợ
```

Hệ số gió cho chuyến `from → to` ở pha `ph` (hàng: 0 bắc `blue_kiln`, `agar_bay`; 1 giữa `lantern_wharf`; 2 nam `lotus_float`, `salt_dune`):

```
ph = phase_storm                      → 1,20
hàng(from) = hàng(to)                 → 1,00
goingNorth = hàng(to) < hàng(from)
goingNorth = (ph = phase_south_wind)  → 0,75, ngược lại 1,30
```

Chip gió trên Hải đồ: 0,75 → `voyage.tailwind`; 1,30 → `voyage.headwind`; 1,00 → `voyage.crosswind`; mùa bão → không dùng chip hướng, dùng tên pha `name.phase_storm`.

`voyage.wind_turns` hiện khi `phaseOf(day + số ngày đi) ≠ phaseOf(day)`, nêu pha ở ngày đến.

## 4. Vì sao đặt phiên chợ như vậy

| Pha | Gió giúp | Phiên chợ | Bài toán |
|---|---|---|---|
| `phase_south_wind` | Lên bắc | `blue_kiln` cần lương thực; `salt_dune` cần hàng quý | Chở gạo, mắm, muối lên thuận gió; hoặc ở lại nam bán lụa, chiếu |
| `phase_north_wind` | Xuống nam | `lotus_float` cần hương liệu | Chở quế, tiêu, trầm xuống thuận gió |
| `phase_storm` | Không ai | `lantern_wharf` tích lương thực; `agar_bay` cần hàng quý | Đi ngắn an toàn, hay liều lên đông bắc |

Vòng đầu tiên, ngay khi chỉ có 3 bến, `salt_dune` đã có phiên chợ nên người chơi gặp cơ chế này trong 2–3 chuyến đầu.

## 5. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Cập bến đúng ngày đầu pha mới | Pha mới, giá và phiên chợ mới |
| `lantern_wharf` có phiên lương thực: `fish_sauce` | Không tăng (sản vật của bến); `sticky_rice`, `sea_salt` tăng, cả giá mua vào từ quầy trung chuyển |
| `blue_kiln` mở giữa phiên chợ của nó | Có hiệu lực ngay |
| Chiến dịch rất dài | `day` là số nguyên, không giới hạn; mọi công thức chỉ dùng phép chia dư |

## 6. Tiêu chí nghiệm thu

1. Ngày 1, 10, 11, 20, 21, 28, 29 cho pha: nồm, nồm, bấc, bấc, bão, bão, nồm. `daysLeft` tương ứng 10, 1, 10, 1, 8, 1, 10.
2. Bảng số ngày ở ET mục 5 khớp cho cả 7 tuyến × 2 chiều × 3 pha × 3 thuyền (126 ô).
3. Giá `lotus_silk` ở `salt_dune` ngày 10 so ngày 11 cùng áp lực: `mid` chia cho phần dao động giảm đúng 1,35 lần.
4. Đứng ở bến, mở đóng mọi màn hình 100 lần: `day` không đổi.
5. Lịch hiện đúng hai phiên chợ của `phase_south_wind` khi `blue_kiln` đã mở, một khi chưa.

## 7. Phụ thuộc

`voyage-map`, `trading-market`, `sea-encounters` (`PHASE_RISK`), `ui-shell`.
