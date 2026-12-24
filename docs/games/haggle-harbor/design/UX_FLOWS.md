# UX_FLOWS — Haggle Harbor

> Chủ: DS-UX. Sơ đồ điều hướng 12 màn hình và 4 lớp phủ, các luồng chính, số lần bấm. Chi tiết từng màn hình: `SCREEN_SPECS.md`. Thành phần và phím: `UI_COMPONENTS.md`. Nhãn nút ghi bằng tiếng Anh, là bản gốc.

## 1. Mô hình điều hướng

**Bến là trung tâm, dock là đường tắt.** Khi thuyền đang đậu, 5 nút dock luôn ở đó, nên từ bất kỳ dịch vụ nào cũng sang dịch vụ khác, Sổ hoặc Hải đồ bằng một lần bấm. Khi ra biển, dock biến mất và luồng chỉ đi tới.

```
                 screen_title
          Continue │        │ New voyage
                   │        ▼
                   │  screen_captain_select
                   ▼        ▼
      ┌──────► screen_port ◄──────────────────────────────┐
      │            │ dock                                 │
      │   ┌────────┴──┬─────────────┬────────────┐        │
      │   ▼           ▼             ▼            ▼        │
      │ screen_    screen_       screen_     screen_      │
      │ market  ↔  guild_hall ↔  shipyard ↔  sea_map      │
      │                                          │ Cast off
      │   screen_ledger: mở đè lên               ▼        │
      │   bất kỳ màn hình có dock          screen_voyage ─┘ đến nơi
      │                                     ▲        │ gặp thuyền
      │                                     │        ▼
      │     Parley, Evade được: đi tiếp ────┼─ screen_encounter
      ├──── gặp trùm: Evade = quay đầu ─────┼────────┤ Fight, hoặc Evade hụt
      │                                     │        ▼
      │                                     │  screen_battle
      │     thắng, thoát: đi tiếp           │        ▼
      └── thua; trùm: thoát, hết giờ ───────┴─ screen_result
```

Có ba loại chuyển cảnh:

| Loại | Màn hình | Luật |
|---|---|---|
| **Thay** (replace) | Mọi `screen_*` trừ Sổ | Không có lịch sử nhiều bước. "Về" luôn là về `screen_port` |
| **Mở đè** (push) | `screen_ledger` | Nhớ màn hình bên dưới nguyên trạng (cuộn, hàng đang chọn, số lượng); đóng thì trả lại |
| **Phủ** (overlay) | 4 `overlay_*` | Xếp chồng theo thứ tự ở `UI_COMPONENTS.md` mục 1.2 |

Bấm một mục dock khi Sổ đang mở: đóng Sổ rồi chuyển. Bấm lại mục Sổ: đóng Sổ. Lịch sử trình duyệt không bị đụng tới; nút Back của trình duyệt là rời trang.

## 2. Bảng chuyển cảnh

"Bến" nghĩa là màn hình có dock.

| Từ | Kích hoạt | Tới | Điều kiện và ghi chú |
|---|---|---|---|
| (khởi động) | tải xong | `screen_title` | |
| `screen_title` | Continue | `screen_port` | Có bản lưu đọc được. Luôn mở ở Bến, dù lúc đóng thẻ đang ở đâu |
| `screen_title` | New voyage | `screen_captain_select` | Có bản lưu: nút hai bước. Bản lưu cũ chỉ bị thay khi xác nhận thuyền trưởng |
| `screen_captain_select` | Sail with … | `screen_port` | Tạo chiến dịch, rồi `overlay_dialogue` mở đầu `q_ch1_01` |
| `screen_captain_select` | nút trái, Esc | `screen_title` | Bản lưu cũ còn nguyên |
| Bến | dock 1–5 | màn hình tương ứng | Luôn mở được, không khoá mục dock |
| Dịch vụ, Hải đồ | nút trái, Esc | `screen_port` | |
| `screen_sea_map` | Cast off | `screen_voyage` | Đủ điều kiện của BA-1. Trừ phí, bắt đầu trôi ngày |
| `screen_voyage` | đến nơi | `screen_port` | Tự chuyển, không cần bấm. Tự lưu |
| `screen_voyage` | gặp thuyền | `screen_encounter` | Tự chuyển |
| `screen_encounter` | Parley, hoặc Evade được | `screen_voyage` | Tiếp phần đường còn lại. Parley luôn thành công |
| `screen_encounter` (trùm) | Evade | `screen_port` | Quay đầu: về bến xuất phát, giữ hàng, lịch trôi đủ số ngày. Tự lưu |
| `screen_encounter` (trùm) | `encounter.settle` | `overlay_dialogue`, rồi `screen_voyage` | `settled`, khi `pactReady`. Lưu ngay lúc bấm; cảnh `pact` nối `ending`; đi tiếp tới bến đích. Không qua `screen_battle` hay `screen_result` |
| `screen_encounter` | Fight, hoặc Evade hụt | `screen_battle` | Evade hụt mất một phần thân trước khi vào trận |
| `screen_battle` | hết trận | `screen_result` | Mọi `outcome`: `win`, `rout`, `escape`, `timeout`, `lose` |
| `screen_result` | Continue | `screen_voyage` | `win`, `rout`, `escape`, `timeout` với địch thường |
| `screen_result` | Continue | `screen_port` | `lose`: về bến xuất phát (`towed_home`). Tự lưu |
| `screen_result` (trùm) | Continue | `screen_port` | `escape`, `timeout`: quay đầu, về bến xuất phát. Tự lưu |
| `screen_result` (trùm) | Continue | `overlay_dialogue`, rồi `screen_voyage` | `win`: cảnh `boss_win` nối `ending`, rồi đi tiếp tới bến đích. Đã lưu lúc thắng, trước `screen_result` |
| `overlay_settings` | Quit to title | `screen_title` | Bản lưu là lần tự lưu gần nhất |

## 3. Thứ tự thông báo

Nhiều việc có thể xảy ra cùng lúc. Mỗi lúc chỉ một việc, đúng thứ tự dưới đây; `GAME_FEEL.md` lo nhịp trong từng bước.

### 3.1 Khi cập bến

1. Vẽ `screen_port` và tự lưu.
2. Khế ước tự giao: `guild.kept` cho từng cái, theo thứ tự đã nhận, kèm tiền và Chữ Tín.
3. Dải báo xấu: lỡ hẹn khế ước, nợ trễ.
4. Cảnh `arrive` của nhiệm vụ, nếu có.
5. Bước kế tiếp của `overlay_tutorial`.

### 3.2 Khi trả nhiệm vụ (bấm Report back)

1. Luật cộng thưởng, đặt nhiệm vụ kế thành `active`, rồi tự lưu ngay. Số tiền ở thanh trạng thái mang giá trị mới, chưa diễn gì. Nút biến mất nên không bấm đúp được.
2. `overlay_dialogue` cảnh `turnin`.
3. Cảnh `start` của nhiệm vụ kế, nếu có, mở liền ngay sau. Nhiệm vụ tự bắt đầu, không có nút nhận. Hai cảnh liền nhau để màn hình không tỏ ra rảnh rồi lại bị che.
4. Diễn thưởng: tiền kèm `story.reward`, Chữ Tín, lên bậc nếu có.
5. Dải báo tạm `story.quest_done`.
6. Dải báo tạm `port.opened` nếu mở bến; sau nhiệm vụ cuối là `story.free_trade`, ở lại tới khi đóng.
7. Bước kế tiếp của `overlay_tutorial`.

Skip chỉ bỏ cảnh đang phát; các bước sau vẫn chạy. Bấm dock trong bước 4–6: dải chưa đọc theo sang màn hình mới. Đóng thẻ giữa chừng: thưởng đã lưu, không phát lại.

### 3.3 Khi nộp Thu Mua, nộp hàng nhiệm vụ

Thu Mua: `guild.kept` → tiền → Chữ Tín → lên bậc. Không kèm hội thoại. Nộp hàng nhiệm vụ: thông báo nổi ghi mục tiêu và tiến độ mới; nếu đó là phần cuối và đang ở đúng bến trả thì nút đổi ngay thành Report back.

Hội thoại chỉ mở ở Bến, Hội Quán, và quanh trận trùm (`boss_intro` trước `screen_encounter` ở lần gặp đầu; `boss_win` hoặc `pact`, rồi `ending`); không mở giữa Chợ, Sổ hay trong trận.

## 4. Luồng một phút đầu

Từ lúc tải xong đến giao dịch đầu tiên, chưa đầy 60 giây:

| # | Người chơi thấy | Việc làm | Bấm |
|---|---|---|---|
| 1 | Tiêu đề, một nút chính New voyage | Bấm | 1 |
| 2 | Ba thuyền trưởng, đã chọn sẵn `captain_mai` | Bấm Sail with Mai | 1 |
| 3 | Hội thoại mở đầu | Đọc và bấm qua, hoặc Skip | 1–3 |
| 4 | `lantern_wharf`, hướng dẫn chỉ vào Market | Bấm Market | 1 |
| 5 | Chợ, đã chọn sẵn một sản vật mua được, đang ở Buy | Bấm Max | 1 |
| 6 | Nút ghi rõ số lượng và tổng tiền | Bấm Buy | 1 |

Tổng 6–8 lần bấm. Tài liệu của BA đã giữ được mốc này: 2 câu thoại trước khi hướng dẫn chỉ vào Chợ, và vốn đầu mua được 18 `fish_sauce`.

Không có bảng tên người chơi, chọn độ khó, chọn ngôn ngữ hay màn hình giới thiệu nào chen vào trước bước 6.

## 5. Vòng buôn thường ngày

| Việc | Bấm tối thiểu |
|---|---|
| Đến bến → vào Chợ | 1 |
| Bán hết một mặt hàng đang lãi (đã chọn sẵn, số lượng đặt sẵn là toàn bộ) | 1 |
| Mua đầy một mặt hàng (chọn dòng, Max, Buy) | 3 |
| Mở Hải đồ, chọn bến, Cast off | 3 |
| **Cả vòng** | **8** |

Bàn phím làm đúng vòng ấy: `1` → Enter (bán) → mũi tên chọn dòng → Enter (sang ô số) → End → Enter (sang nút) → Enter (mua) → `5` → mũi tên chọn bến → Enter → Enter.

## 6. Luồng khi thiếu tiền

GDD hứa không có bế tắc; giao diện phải chỉ được đường ra ở mọi chỗ bị chặn:

- Chợ, không đủ mua 1 đơn vị nào: nút khoá có lý do `common.need_coins`, hoặc `market.need_reserve` khi đang giữ lại phí đi biển; nếu đủ bậc thì công tắc `market.credit` nằm ngay trong khay.
- Hải đồ, không đủ phí mà còn hàng của mình: nút khoá, `voyage.no_upkeep`; Chợ cách một lần bấm.
- Hải đồ, không đủ phí và không còn hàng của mình: vẫn đi được, phí bằng số tiền đang có. Vì vậy không có bế tắc.
- Hội Quán: cạn vốn và không còn hàng của mình thì thẻ `contract_consign` đứng đầu danh sách, theo điều kiện ở `trust-contracts` mục 4.
- Chạm trán: Thương Lượng luôn bấm được, phần tiền thiếu trả bằng hàng.

## 7. Rời giữa chừng và gián đoạn

| Tình huống | Hành vi |
|---|---|
| Thẻ bị ẩn trong Hải chiến | Dừng ngay. Quay lại thấy `overlay_settings` mở sẵn, bấm Continue mới chạy |
| Thẻ bị ẩn trong Hành trình | Dừng; quay lại tự chạy tiếp |
| Mở lớp phủ trong Hành trình, Hải chiến | Dừng; đóng lớp phủ thì chạy tiếp |
| Đóng thẻ ở Bến hoặc dịch vụ | Tiếp tục đúng trạng thái sau giao dịch cuối |
| Đóng thẻ khi đang trên biển | Tiếp tục ở bến xuất phát, trạng thái trước khi nhổ neo (`sea-encounters` mục 3). Ngoại lệ: đã hạ hoặc dàn xếp xong với trùm thì ở bến đích, cảnh không phát lại |
| Xoay máy, đổi cỡ khung, vào toàn khung | Chỉ đổi CSS; giữ màn hình, lựa chọn, vị trí cuộn, tiêu điểm. Canvas vẽ lại theo cỡ mới, trận không khởi động lại |
| Trang nạp lại iframe sau khi đăng nhập | Như đóng thẻ rồi mở lại: về Tiêu đề, có Continue |
| localStorage bị chặn | Dải báo `common.save_failed` một lần ở Bến; vẫn chơi được |

## 8. Chuyển động giữa màn hình

DS-FEEL quyết thời lượng và đường cong. UX chỉ yêu cầu:

- Dịch vụ ↔ dịch vụ: đổi nội dung tại chỗ; thanh trạng thái và dock đứng yên.
- Sổ: mở như lật sách từ phía dock.
- Hải đồ → Hành trình → Bến: liền cảnh, cùng hướng đi.
- Nút của màn hình mới không chờ hiệu ứng xong; thao tác bấm làm hiệu ứng kết thúc tức thì. Hai ngoại lệ (`GAME_FEEL.md` mục 2): lần bấm thứ hai của một cú bấm đúp vừa làm đổi màn hình hoặc lớp phủ bị bỏ qua; Hành trình, Chạm trán, Kết quả bỏ qua thao tác trong 250 ms đầu, và mỗi hội thoại mới bỏ qua thao tác trong 400 ms đầu.
- `prefers-reduced-motion` hoặc công tắc trong cài đặt: chuyển cảnh thành đổi ngay.
