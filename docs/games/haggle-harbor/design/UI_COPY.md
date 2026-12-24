# UI_COPY — Haggle Harbor

> Chủ: DS-UX. Nhãn nút, thông báo hệ thống và nội dung trang giới thiệu, **bản gốc là tiếng Anh**, kèm bản dịch tiếng Việt. Năm ngôn ngữ còn lại cũng dịch từ tiếng Anh. Tên thực thể lấy nguyên từ `GLOSSARY.md`; lời thoại, tên nhiệm vụ, mô tả chiêu, 6 câu hướng dẫn thuộc BA-2; mẫu tin đồn thuộc BA-1. Màn hình dùng khoá: `SCREEN_SPECS.md`.

## 1. Ngân sách chữ

Trần của cả game là 345 khoá mỗi ngôn ngữ (điều phối đã nâng từ 320 của PLAN). Cách chia:

| Phần | Khoá | Chủ nội dung |
|---|---|---|
| Nhãn và thông báo trong file này | 170 | DS-UX (đã dùng hết phần được cấp, đếm bằng script) |
| Tên thực thể `name.<id>` (mục 3) | 84 | PM, chép từ GLOSSARY |
| Lời thoại cốt truyện | 39 | BA-2: 36 câu chung và 3 câu của lối thương nhân |
| Tên và mục tiêu nhiệm vụ, hướng dẫn, mô tả chiêu, thế trận, thuyền trưởng, câu chào của địch, câu nhắc | 37 | BA-2, chia chi tiết ở `narrative/DIALOGUE_SCRIPT.md` mục 1 |
| Mẫu tin đồn | 4 | BA-1 (trần của PLAN) |
| Dự phòng | 11 | PM (BA-2 được dùng thêm tối đa 11) |
| **Tổng** | **345** | |

Hệ quả: mô tả một dòng của bến, hàng, thuyền, khế ước, địch và phe trong GLOSSARY **không hiện trong game** ở MVP. Không màn hình nào có chỗ cho chúng. Muốn thêm phải lấy từ phần dự phòng.

## 2. Quy ước

- **Tựa game là "Haggle Harbor" ở cả 7 ngôn ngữ**, không dịch, lấy từ `name.game_title`. Cuốn sổ trong truyện là `ledger`, nhãn riêng `name.ledger`; hai thứ không dùng chung khoá.
- Người để lại chiếc ghe và cuốn sổ được gọi là "the old captain" / "cụ nhà", đúng quy tắc ở `narrative/DIALOGUE_SCRIPT.md` mục 2.
- **Khoá không đổi** sau khi đã dùng; chữ thì sửa được. Phần trước dấu chấm là khu vực, ứng với một file `i18n/` của một luồng dev. TL có quyền đổi cách chia file nhưng giữ nguyên khoá. Mỗi file chứa đủ 7 ngôn ngữ.
- **Chỗ điền** `{…}` phải có đủ ở mọi ngôn ngữ, được đổi thứ tự. Không nối chuỗi trong code; ghép câu chỉ bằng chỗ điền.
- `{days}` là chữ đã dựng từ `common.days_one` hoặc `common.days_other` theo `Intl.PluralRules(lang)`; loại khác `one` đều dùng `other`. `{result}` là chữ đã dựng từ `market.profit`, `market.loss` hoặc `market.even`; con số luôn dương. `{level}` là `common.low|medium|high`.
- Chỗ điền tên (`{port}`, `{good}`, `{phase}`, `{tier}`, `{category}`, `{enemy}`, `{quest}`, `{captain}`) lấy từ `name.*` hoặc tên nhiệm vụ của BA-2. Đặt tên ở vị trí không cần mạo từ hay biến cách; bản dịch tiếng Pháp phải giữ điều này (dùng dấu hai chấm nếu cần).
- Số và tiền: `toLocaleString(lang)`. Biểu tượng `tide_coin` đứng trước số ở nơi có hình; nhãn đọc thay biểu tượng bằng `name.tide_coin`.
- Giọng: gọi người chơi là "bạn" hoặc bỏ chủ ngữ, câu ngắn, nút bắt đầu bằng động từ. Lỗi nêu việc bị vướng rồi cách gỡ, không xin lỗi, không dấu chấm than. Dấu chấm than chỉ có ở `guild.kept` và `encounter.failed`. Không in nghiêng.
- Không viết HOA cả từ, không đặt biểu cảm (emoji) trong chữ, không chữ trong hình.

Loại chữ và độ dài tối đa. Độ dài tính ở tiếng Anh sau khi điền; khung phải chứa được bản dài gấp 1,4 lần:

| Loại | Dùng cho | Tiếng Anh tối đa | Khi dài quá |
|---|---|---|---|
| D | Nhãn dock, tab | 11 ký tự | Xuống 2 dòng |
| C | Nhãn ngắn, chip | 18 | Xuống 2 dòng; chip tự rộng |
| B | Nút | 22 | Nút cao thêm, 2 dòng |
| L | Một dòng thông tin | 42 | Xuống 2 dòng |
| P | Câu báo | 100 | Tự xuống dòng |

## 3. Tên thực thể (84 khoá, chép từ GLOSSARY)

Mẫu khoá `name.<id>`. Chữ lấy từ cột English của GLOSSARY làm gốc, cột Tiếng Việt làm bản dịch.

| Nhóm | ID | Số |
|---|---|---|
| Tựa game | `name.game_title` = Haggle Harbor, giống nhau ở 7 ngôn ngữ. | 1 |
| Cuốn sổ | `name.ledger` = Ledger / Sổ Gió | 1 |
| Tiền, điểm | `tide_coin`, `trust`, `net_worth` | 3 |
| Bậc | `trust_stranger`, `trust_regular`, `trust_friend`, `trust_kin` | 4 |
| Phe | 4 ID ở GLOSSARY mục 3 (hiện ở `screen_port` và thẻ địch) | 4 |
| Bến | 5 ID ở mục 4 | 5 |
| Dịch vụ | `market`, `shipyard`, `guild_hall` | 3 |
| Nhóm hàng | `cat_provisions`, `cat_spices`, `cat_fine` | 3 |
| Hàng | 10 ID ở mục 5 | 10 |
| Thuyền, chỉ số, nhánh | 3 + 4 + 4 ID ở mục 6 | 11 |
| Thuyền trưởng, nhân vật phụ | 3 + 4 ID ở mục 7, 8 | 7 |
| Pha gió, phiên chợ | 3 ID ở mục 9 + `great_fair` | 4 |
| Chạm trán, thế trận, chiêu | 3 + `jettison` + 3 + 5 + `towed_home` ở mục 10 | 13 |
| Địch | 4 ID ở mục 11 | 4 |
| Chương, chế độ, khế ước | 2 + `free_trade` + 4 ở mục 12 | 7 |
| Màn hình, lớp phủ cần nhãn riêng | `screen_captain_select`, `screen_sea_map`, `overlay_almanac`, `overlay_settings` | 4 |
| **Tổng** | | **84** |

Nhãn dock của Sổ dùng `name.ledger`; khi quá 2 dòng thì được cắt bằng dấu ba chấm, nhãn đọc giữ đủ.

## 4. Nhãn và thông báo (168 khoá)

### `common.*` (Luồng 1 — dùng ở nhiều màn hình)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `common.continue` | B | Continue | Tiếp tục | Tiêu đề, hội thoại, kết quả trận, cài đặt |
| `common.close` | B | Close | Đóng | Nút đóng lớp phủ và Sổ |
| `common.skip` | B | Skip | Bỏ qua | Hội thoại, hướng dẫn, Hành trình |
| `common.retry` | B | Try again | Thử lại | Lỗi tải |
| `common.set_sail` | D | Set Sail | Ra Khơi | Mục 5 của dock |
| `common.back_to_port` | B | Back to port | Về bến | Nhãn đọc của nút trái thanh trạng thái |
| `common.confirm_again` | B | Press again | Bấm lần nữa | Bước 2 của nút hai bước |
| `common.max` | C | Max | Tối đa | Bộ chọn số lượng |
| `common.half` | C | Half | Nửa | Bộ chọn số lượng |
| `common.less` | C | Less | Bớt | Nhãn đọc nút trừ |
| `common.more` | C | More | Thêm | Nhãn đọc nút cộng |
| `common.quantity` | C | Quantity | Số lượng | Nhãn đọc bộ chọn số lượng |
| `common.day` | C | Day {n} | Ngày {n} | Dải gió, tiêu đề, Sổ |
| `common.days_one` | C | {n} day | {n} ngày | Ghép vào chỗ {days} |
| `common.days_other` | C | {n} days | {n} ngày | Ghép vào chỗ {days} |
| `common.wind_next` | L | {phase} in {days} | {phase} sau {days} | Dải gió |
| `common.hold` | C | Hold {used}/{max} | Khoang {used}/{max} | Thanh trạng thái, khay giao dịch |
| `common.locked` | C | Locked | Chưa mở | Bến, mục chưa mở |
| `common.need_coins` | L | Short by {n} Tide Coins | Thiếu {n} Đồng Triều | Lý do khoá nút |
| `common.need_trust` | L | Requires {tier} | Cần {tier} | Lý do khoá nút; trong trận {tier} là tên thế Rút Lui |
| `common.low` | C | Low | Thấp | Rủi ro, sức địch |
| `common.medium` | C | Medium | Vừa | Rủi ro, sức địch |
| `common.high` | C | High | Cao | Rủi ro, sức địch |
| `common.best_worth` | L | Best Net Worth: {n} | Kỷ lục Gia Sản: {n} | Tiêu đề, Sổ |
| `common.debt` | L | Owe {n} · due day {day} | Nợ {n} · hạn ngày {day} | Bến, Chợ, Hội Quán, Sổ |
| `common.loading` | L | Opening the ledger… | Đang mở sổ… | Khởi động |
| `common.load_error` | P | The game could not load. Check your connection and try again. | Không tải được game. Hãy kiểm tra mạng rồi thử lại. | Khởi động |
| `common.save_failed` | P | This browser is blocking saves. You can keep playing, but closing the tab loses progress. | Trình duyệt không cho lưu. Bạn vẫn chơi được, nhưng đóng thẻ sẽ mất tiến độ. | Dải báo, cài đặt |
| `common.action_failed` | L | That did not go through. Try again. | Chưa làm được. Hãy thử lại. | Thông báo nổi |

### `shell.*` (Luồng 2 — tiêu đề, cài đặt, Lịch Gió Mùa)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `shell.tagline` | P | Read the wind, keep your word, sail Van Trieu. | Đọc gió, giữ chữ tín, giong buồm khắp Vạn Triều. | Tiêu đề |
| `shell.new_game` | B | New voyage | Chuyến mới | Tiêu đề |
| `shell.new_game_warn` | P | A new voyage replaces your saved campaign. Your best Net Worth stays. | Chuyến mới sẽ thay chiến dịch đang lưu. Kỷ lục Gia Sản vẫn còn. | Tiêu đề, bước xác nhận |
| `shell.save_broken` | P | Your save could not be read. You can start a new voyage. | Không đọc được bản lưu. Bạn có thể bắt đầu chuyến mới. | Tiêu đề |
| `shell.sound` | C | Sound | Âm thanh | Cài đặt |
| `shell.haptics` | C | Vibration | Rung | Cài đặt |
| `shell.reduced_motion` | C | Reduce motion | Giảm chuyển động | Cài đặt |
| `shell.shortcuts` | B | Keyboard shortcuts | Phím tắt | Cài đặt: công tắc và tiêu đề bảng phím |
| `shell.key_choose` | L | Choose a numbered item | Chọn mục đánh số | Bảng phím |
| `shell.key_back` | L | Go back or pause | Quay lại hoặc tạm dừng | Bảng phím |
| `shell.saved` | L | Saved on day {n} | Đã lưu ngày {n} | Cài đặt |
| `shell.to_title` | B | Quit to title | Về màn hình đầu | Cài đặt |
| `shell.now` | C | Now | Đang thổi | Lịch Gió Mùa |
| `shell.north_fast` | L | Faster heading north | Đi về bắc nhanh hơn | Lịch Gió Mùa |
| `shell.south_fast` | L | Faster heading south | Đi về nam nhanh hơn | Lịch Gió Mùa |
| `shell.storm_note` | L | Rough seas, restless prices | Biển động, giá dễ đổi | Lịch Gió Mùa |
| `shell.fair` | L | Great Fair at {port}: {category} | Phiên Chợ Lớn ở {port}: {category} | Lịch Gió Mùa, Bến, Chợ |

### `market.*` (Luồng 3 — Chợ Bến)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `market.buy` | C | Buy | Mua | Khay giao dịch |
| `market.sell` | C | Sell | Bán | Khay giao dịch |
| `market.buy_n` | B | Buy {qty} · {total} | Mua {qty} · {total} | Nút chính |
| `market.sell_n` | B | Sell {qty} · {total} | Bán {qty} · {total} | Nút chính |
| `market.held` | L | Own {qty} · paid {cost} each | Có {qty} · vốn {cost}/món | Dòng hàng |
| `market.local` | C | Made here | Sản vật ở đây | Dòng hàng |
| `market.cheap` | C | Cheap | Rẻ | Mức giá |
| `market.fair` | C | Fair | Vừa giá | Mức giá |
| `market.dear` | C | High | Đắt | Mức giá |
| `market.profit` | C | Profit {n} | Lãi {n} | Chỗ {result} |
| `market.loss` | C | Loss {n} | Lỗ {n} | Chỗ {result} |
| `market.even` | C | Break even | Hoà vốn | Chỗ {result} |
| `market.after` | L | Left {coins} · hold {used}/{max} | Còn {coins} · khoang {used}/{max} | Khay giao dịch |
| `market.slide` | L | Price moves {from} → {to} | Giá đổi dần {from} → {to} | Khay giao dịch |
| `market.best_known` | L | {port} paid {price} on day {n} | Sổ ghi {port} mua {price}, ngày {n} | Khay giao dịch |
| `market.hold_full` | L | Your hold is full | Khoang đã đầy | Lý do khoá nút |
| `market.not_sold` | L | Not sold here | Bến này không bán | Lý do khoá nút Mua |
| `market.none_owned` | L | None on board | Chưa có trong khoang | Lý do khoá nút Bán |
| `market.reserved` | L | Contract cargo: {qty} | Hàng khế ước: {qty} | Dòng hàng |
| `market.needed` | L | Your task needs {qty} at {port} | Nhiệm vụ cần {qty} ở {port} | Khay giao dịch, cả hai bên |
| `market.promised` | L | A contract needs {qty} at {port} | Khế ước cần {qty} ở {port} | Khay giao dịch, cả hai bên |
| `market.need_reserve` | L | Short by {n}: {keep} kept for upkeep | Thiếu {n}: giữ lại {keep} làm phí đi biển | Lý do khoá nút Mua |
| `market.credit` | B | Buy on credit | Mua chịu | Công tắc trả sau |
| `market.credit_blocked` | L | Settle your debt first | Hãy trả món nợ cũ trước | Lý do khoá |
| `market.bought` | L | Bought {good} ×{qty} | Đã mua {qty} {good} | Thông báo nổi |
| `market.sold` | L | Sold {good} ×{qty} · {result} | Đã bán {qty} {good} · {result} | Thông báo nổi |

### `port.*` (Luồng 4 — Bến cảng)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `port.sell_here` | L | {good} sells here: {result} | {good} bán ở đây: {result} | Thẻ gợi ý |
| `port.next_task` | C | Next task | Việc cần làm | Thẻ nhiệm vụ |
| `port.trust_left` | L | {n} more to {tier} | Còn {n} để lên {tier} | Thước Chữ Tín |
| `port.opened` | L | New port open: {port} | Bến mới đã mở: {port} | Dải báo |
| `port.hull_low` | L | Hull is weak. Repair soon. | Thân thuyền yếu, nên sửa | Thẻ gợi ý |

### `ledger.*` (Luồng 4 — Sổ Gió)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `ledger.prices` | D | Prices | Giá | Tab |
| `ledger.rumors` | D | Rumours | Tin đồn | Tab, dấu ghi nguồn |
| `ledger.promises` | D | Promises | Lời hứa | Tab |
| `ledger.journey` | D | Journey | Hành trình | Tab |
| `ledger.noted` | L | Noted on day {n} | Ghi ngày {n} | Đầu cột, chi tiết |
| `ledger.unseen` | C | Not noted | Chưa ghi | Ô trống |
| `ledger.old` | C | Old price | Giá cũ | Ô ghi trước pha hiện tại |
| `ledger.low` | L | Cheapest: {port} {price} | Rẻ nhất: {port} {price} | Dòng chi tiết |
| `ledger.high` | L | Highest: {port} {price} | Cao nhất: {port} {price} | Dòng chi tiết |
| `ledger.no_rumors` | L | No rumours yet. Ask at a Guild Hall. | Chưa có tin. Ghé Hội Quán để nghe. | Trạng thái trống |
| `ledger.no_promises` | L | No debts and no promises due. | Không nợ ai, không hẹn ai. | Trạng thái trống |
| `ledger.done` | C | Done | Đã xong | Nhiệm vụ |
| `ledger.two_ways` | L | Two ways to settle this | Hai cách khép lại chuyện này | Hành trình, nhiệm vụ cuối |

### `voyage.*` (Luồng 5 — Hải đồ, Hành trình)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `voyage.pick` | L | Choose where to sail | Chọn bến muốn đến | Hải đồ |
| `voyage.here` | C | You are here | Đang ở đây | Hải đồ |
| `voyage.trip` | L | Arrive day {day} · upkeep {cost} | Đến ngày {day} · phí {cost} | Hải đồ |
| `voyage.tailwind` | C | Tailwind | Thuận gió | Hải đồ |
| `voyage.headwind` | C | Headwind | Ngược gió | Hải đồ |
| `voyage.crosswind` | C | Crosswind | Gió ngang | Hải đồ |
| `voyage.risk` | C | Risk: {level} | Rủi ro: {level} | Hải đồ |
| `voyage.wind_turns` | L | Wind turns on the way: {phase} | Gió đổi dọc đường: {phase} | Hải đồ |
| `voyage.cargo` | L | Estimated trip profit, upkeep paid: {n} | Ước lãi cả chuyến, đã trừ phí: {n} | Hải đồ, số có dấu |
| `voyage.reward` | L | Contract reward here: +{coins} | Thưởng khế ước ở đây: +{coins} | Hải đồ |
| `voyage.late` | P | Too late: {good} for {port}. Trust at {from} −{trust} | Trễ hẹn: {good} tới {port}. Chữ Tín ở {from} −{trust} | Hải đồ, `{from}` là bến giao khế ước; cũng ở thẻ khế ước chưa nhận mà nhận thì mất một khế ước |
| `voyage.via` | L | No direct route. Go via {port}. | Không có tuyến thẳng. Qua {port}. | Hải đồ |
| `voyage.depart` | B | Cast off · {days} | Nhổ neo · {days} | Nút chính |
| `voyage.no_upkeep` | P | Not enough for upkeep. Sell some cargo first. | Không đủ phí đi biển. Bán bớt hàng trước đã. | Hải đồ |
| `voyage.heading` | L | Sailing to {port} | Đang tới {port} | Hành trình |

### `guild.*` (Luồng 6 — Hội Quán)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `guild.contracts` | D | Contracts | Khế ước | Tiêu đề khu, Sổ |
| `guild.active` | C | Hand over here | Nộp ở bến này | Tiêu đề khu |
| `guild.accept` | B | Accept | Nhận | Chỉ khế ước |
| `guild.hand_over` | B | Hand over | Nộp hàng | Khế ước, nhiệm vụ: nút khi đang khoá |
| `guild.hand_over_n` | B | Hand over {qty} | Nộp {qty} | Khế ước, nhiệm vụ: nút khi nộp được |
| `guild.wrong_port` | L | Hand over at {port} | Nộp hàng ở {port} | Nhiệm vụ: lý do khoá khi sai bến |
| `guild.report` | B | Report back | Báo việc xong | Nhiệm vụ |
| `guild.cargo_to` | L | {good} ×{qty} → {port} | {qty} {good} → {port} | Khế ước |
| `guild.supplied` | L | Goods supplied. Handed over on arrival. | Có sẵn hàng. Tới bến là tự giao. | Thẻ khế ước chưa nhận, hàng giao sẵn |
| `guild.you_buy` | L | You buy the goods and hand them over here | Bạn tự mua hàng rồi nộp ở đây | Thẻ Thu Mua chưa nhận |
| `guild.due` | L | Due day {day} · {days} left | Hạn ngày {day} · còn {days} | Khế ước |
| `guild.reward` | L | Reward {coins} · Trust +{trust} | Thưởng {coins} · Chữ Tín +{trust} | Khế ước |
| `guild.slots_full` | L | Finish a contract first | Giao bớt khế ước rồi nhận tiếp | Lý do khoá |
| `guild.need_space` | L | Needs {n} more hold space | Cần thêm {n} chỗ trong khoang | Lý do khoá |
| `guild.missing` | L | {n} still needed | Còn thiếu {n} | Lý do khoá |
| `guild.none` | L | No new contracts today | Hôm nay chưa có khế ước mới | Trạng thái trống |
| `guild.kept` | L | Promise kept at {port}! Trust +{trust} | Giữ lời với {port}! Chữ Tín +{trust} | Thông báo nổi |
| `guild.missed` | L | Promise missed at {port}. Trust −{trust} | Lỡ hẹn với {port}. Chữ Tín −{trust} | Dải báo |
| `guild.listen` | B | Hear a rumour | Nghe tin đồn | Tin đồn |
| `guild.no_news` | L | No fresh rumours today | Hôm nay hết tin mới | Tin đồn |
| `guild.pay_debt` | B | Pay debt · {n} | Trả nợ · {n} | Nợ mua chịu |

### `shipyard.*` (Luồng 7 — Xưởng Thuyền)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `shipyard.repair` | B | Repair {n} · {cost} | Sửa {n} · {cost} | Nút sửa |
| `shipyard.sound_hull` | L | Hull is in good shape | Thân thuyền còn nguyên | Đã đầy |
| `shipyard.upgrades` | D | Upgrades | Nâng cấp | Tab |
| `shipyard.ships` | D | Ships | Đổi thuyền | Tab |
| `shipyard.upgrade` | B | Upgrade · {cost} | Nâng · {cost} | Nút nâng |
| `shipyard.level` | C | Level {n}/{max} | Cấp {n}/{max} | Nhánh nâng cấp |
| `shipyard.maxed` | C | Maxed out | Đã tối đa | Nhánh nâng cấp |
| `shipyard.yours` | C | Your ship | Thuyền của bạn | Thẻ thuyền |
| `shipyard.swap` | B | Swap · {cost} | Đổi · {cost} | Nút đổi |
| `shipyard.swap_back` | B | Swap · get {n} | Đổi · nhận {n} | Nút đổi khi được trả lại tiền |
| `shipyard.upkeep` | C | Upkeep per day | Phí mỗi ngày | Thẻ thuyền, cũ và mới |
| `shipyard.trade_in` | L | Trade-in included. Upgrades carry over. | Đã tính ghe cũ. Giữ mọi nâng cấp. | Dưới nút đổi |
| `shipyard.too_much_cargo` | L | Free {n} hold space first | Bán bớt {n} chỗ hàng trước | Lý do khoá |

### `encounter.*` (Luồng 9 — Chạm trán)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `encounter.sighted` | L | {enemy} blocks the way | {enemy} chặn đường | Tiêu đề |
| `encounter.strength` | C | Threat: {level} | Sức địch: {level} | Thẻ địch |
| `encounter.chance` | C | {n}% chance | Cơ hội {n}% | Nút lựa chọn |
| `encounter.toll` | C | Costs {n} | Tốn {n} | Nút Thương Lượng |
| `encounter.toll_cargo` | L | Costs {n} + {qty} cargo | Tốn {n} + {qty} hàng | Nút Thương Lượng khi thiếu tiền |
| `encounter.settle` | B | Settle by trade | Dàn xếp kiểu nhà buôn | Lối thương nhân: gặp trùm, Sổ |
| `encounter.turn_back` | L | Turn back to {port} | Quay về {port} | Nút Né Tránh gặp trùm, Kết quả |
| `encounter.drop` | B | Drop {qty} | Thả {qty} | Nút Thả Hàng |
| `encounter.nothing_to_drop` | L | Nothing you can drop | Không có hàng thả được | Lý do khoá Thả Hàng |
| `encounter.passed` | L | Safely away | Đã qua an toàn | Kết quả |
| `encounter.failed` | L | Too slow. Battle stations! | Không kịp thoát. Giao chiến! | Né Tránh hụt |
| `encounter.no_drop` | L | No need to drop cargo here | Không cần thả hàng lúc này | Lý do khoá Thả Hàng ở trận trùm |

### `battle.*` (Luồng 9 — Hải chiến)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `battle.start` | L | Choose a stance to begin | Chọn thế trận để vào trận | Trước trận |
| `battle.stance` | C | Stance | Thế trận | Tên nhóm nút |
| `battle.skills` | C | Skills | Chiêu thức | Tên nhóm nút |
| `battle.seconds` | C | {n} s | {n} giây | Đồng hồ, hồi chiêu |
| `battle.escape` | C | Escape {n}% | Thoát {n}% | Thước Rút Lui |
| `battle.speed_up` | C | Speed up | Tăng tốc | Công tắc tốc độ trận |
| `battle.charging` | C | Heavy shot | Pháo nặng | Địch đang nạp phát nặng |
| `battle.exposed` | C | Exposed | Sơ hở | Địch đang sơ hở |
| `battle.used` | C | Already used | Đã dùng | Lý do khoá Thả Hàng |

### `result.*` (Luồng 9 — Kết quả trận)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `result.won` | L | Victory | Thắng trận | Tiêu đề |
| `result.gained` | C | Gained | Thu được | Danh sách |
| `result.lost` | C | Lost | Mất | Danh sách |
| `result.left_behind` | L | Hold full, {qty} left behind | Khoang đầy, bỏ lại {qty} | Danh sách |
| `result.towed_note` | L | Your ship is safe. Rest and set out again. | Thuyền vẫn còn. Nghỉ rồi đi tiếp. | Được Kéo Về Bến |

### `story.*` (Luồng 10 — thuyền trưởng, nhiệm vụ, hướng dẫn)

| Khoá | Loại | English (gốc) | Tiếng Việt | Dùng ở |
|---|---|---|---|---|
| `story.strength` | C | Strength | Sở trường | Chọn thuyền trưởng |
| `story.signature` | C | Signature skill | Chiêu riêng | Chọn thuyền trưởng |
| `story.begin` | B | Sail with {captain} | Ra khơi cùng {captain} | Nút chính |
| `story.quest_done` | L | Task done: {quest} | Xong việc: {quest} | Dải báo tạm |
| `story.reward` | L | Reward: {n} Tide Coins | Thưởng: {n} Đồng Triều | Thông báo nổi |
| `story.free_trade` | P | Free Trade is open. From here, follow the wind. | Buôn Tự Do đã mở. Từ nay, cứ đi theo gió. | Dải báo |

## 5. Nhãn cho trình đọc màn hình

Không tạo khoá riêng cho nhãn đọc; ghép từ khoá sẵn có, các phần cách nhau bằng dấu phẩy:

| Phần tử | Nhãn đọc (`aria-label`) |
|---|---|
| Nút tiền | `name.tide_coin`, số |
| Dải gió | `common.day`, `name.<pha hiện tại>`, `common.wind_next` |
| Dòng hàng | `name.<hàng>`, `market.buy` và giá (hoặc `market.not_sold`), `market.sell` và giá, mức giá, `market.held` nếu có, `{result}` nếu có |
| Nút bến trên Hải đồ | `name.<bến>`, `common.days_*`, gió, `voyage.risk`; hoặc `voyage.here`, `common.locked` |
| Ô giá trong Sổ | giá, `ledger.old` hoặc `ledger.unseen` nếu đúng (hàng và bến đọc từ `<th scope>`) |
| Thước thân thuyền | tên thuyền, `name.hull`; `aria-valuetext` = "số/số" |
| Nút thế trận, chiêu | tên, mô tả của BA-2, `battle.seconds` nếu đang hồi |

## 6. Nội dung trang giới thiệu

Dev của luồng tích hợp chép vào `messages.json` (`arcade.games['haggle-harbor']`) và `arcade-games.json` ở M4. `scripts/verify.ts` đòi đúng **3** mục `howTo` và **3** mục `features`. Các con số trong bài là số cứng ở PLAN mục 2.

### English (gốc)

- `tag`: Arcade · Sea trading
- `desc`: Read the monsoon, buy low and sell high across five ports, keep your word and turn an old captain's skiff into a fortune.
- `intro`: Haggle Harbor is a sea trading game you can play free in your browser. You inherit an old captain's reed skiff and his book of winds, then sail between the five ports of the Van Trieu Archipelago to buy low and sell high. The wind turns with the season, so today's best route may not pay on your next trip. Keep your promises to earn better prices and credit, upgrade your ship, deal with the Black Wave Band by cannon or by contract, then trade freely to raise your Net Worth.
- `howTo`:
  1. Open the Market, pick a cheap good, choose how many and press Buy. Open the Sea Map, check the wind and the travel days, choose a port and cast off.
  2. At the next port, sell when the price beats what you paid. Your Ledger remembers every price you have seen; take contracts at the Guild Hall and deliver on time to earn Trust.
  3. When a strange ship appears, Parley, Evade or Fight. In battle, change stance and use skills by tapping the buttons or pressing keys 1–6.
- `features`:
  1. 5 ports, 10 goods and 3 wind phases that keep changing the best route
  2. A 2-chapter campaign with 3 captains and 2 ways to end it, then Free Trade mode
  3. Automatic saves, with touch, mouse or keyboard controls

### Tiếng Việt (bản dịch)

- `tag`: Arcade · Buôn bán đường biển
- `desc`: Đọc gió mùa, mua rẻ bán đắt giữa năm bến cảng, giữ chữ tín và gây dựng cơ nghiệp từ chiếc ghe cũ của cụ nhà.
- `intro`: Haggle Harbor là game buôn bán đường biển chơi miễn phí ngay trên trình duyệt. Bạn thừa kế chiếc ghe cói và cuốn sổ ghi gió của cụ nhà, rồi đi giữa năm bến của quần đảo Vạn Triều để mua rẻ, bán đắt. Gió đổi theo mùa nên tuyến lãi nhất hôm nay có thể không còn lãi vào chuyến sau. Giữ đúng lời hứa để được giá tốt và mua chịu, nâng cấp thuyền, đối phó Bang Sóng Đen bằng pháo hoặc bằng giao kèo, rồi buôn tự do để đẩy Gia Sản lên cao.
- `howTo`:
  1. Vào Chợ Bến, chọn một mặt hàng rẻ, chọn số lượng rồi bấm Mua. Mở Hải đồ, xem gió và số ngày đi, chọn bến rồi Nhổ neo.
  2. Đến bến mới, bán hàng khi giá cao hơn vốn. Cuốn Sổ nhớ mọi giá bạn đã thấy; nhận khế ước ở Hội Quán và giao đúng hạn để tăng Chữ Tín.
  3. Gặp thuyền lạ, hãy Thương Lượng, Né Tránh hoặc Giao Chiến. Khi đánh, đổi thế trận và dùng chiêu bằng cách chạm nút hoặc bấm phím 1–6.
- `features`:
  1. 5 bến, 10 mặt hàng và 3 pha gió làm tuyến tốt nhất luôn thay đổi
  2. Chiến dịch 2 chương với 3 thuyền trưởng và 2 cách kết, sau đó là Buôn Tự Do
  3. Tự lưu tiến độ, chơi bằng chạm, chuột hoặc bàn phím
