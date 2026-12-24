# story-quests — Cốt truyện và nhiệm vụ

> Chủ: BA-2. Lời thoại: `narrative/DIALOGUE_SCRIPT.md`. Bối cảnh: `narrative/WORLD_BIBLE.md`. Tiền thưởng: mục 5 dưới đây, tính theo `T` ở `balance/COMBAT_TABLES.md` mục 1.

## 1. Mục đích

Sáu nhiệm vụ nối nhau thành một chuyến đi trả nợ. Mỗi nhiệm vụ dạy hoặc thử đúng một hệ thống, và người chơi luôn đọc được mình cần làm gì tiếp theo, ở bến nào.

| Nhiệm vụ | Tên | Món nợ | Dạy hoặc thử |
|---|---|---|---|
| `q_ch1_01` | The First Page / Trang Đầu Tiên | Bữa cơm và lời xin lỗi | Mua, đi, bán |
| `q_ch1_02` | Six Sacks of Rice / Sáu Bao Nếp | Sáu bao nếp | Khế ước (2 cái) |
| `q_ch1_03` | Twenty Years Late / Trễ Hai Mươi Năm | Sáu chiếc chiếu | Chạm trán, gió bắc–nam |
| `q_ch2_01` | Black Sails, Blue Pots / Buồm Đen, Gốm Lam | Bốn món gốm | Thuyền cướp thật sự, vốn lớn hơn |
| `q_ch2_02` | Three Signatures / Ba Chữ Ký | Lời hứa chung của các bến | Chữ Tín ở nhiều bến |
| `q_ch2_03` | The Last Debt / Món Nợ Cuối | Một chỗ trên ghe | Chọn lối kết: đánh hoặc dàn xếp |

## 2. Máy trạng thái

Mỗi nhiệm vụ: `locked → active → ready → done`. Luôn có đúng một nhiệm vụ không ở `locked`/`done`, cho tới khi xong hết.

| Chuyển | Điều kiện | Việc làm (trong một lần cập nhật) |
|---|---|---|
| `locked → active` | Nhiệm vụ trước `done`; `q_ch1_01`: chiến dịch mới bắt đầu | Áp "Khi bắt đầu"; đặt mọi tiến độ = 0; xét lại các bước tính theo trạng thái; phát cảnh `start` |
| `active → ready` | Mọi bước xong | Mục tiêu đổi thành `story.step.turnin` |
| `ready → done` | Người chơi bấm Báo việc xong (`guild.report`) ở `guild_hall` của bến trả | Cộng thưởng, áp "Khi xong", nhiệm vụ kế chuyển `active`, tự lưu. Sau đó mới diễn, đúng thứ tự: cảnh `turnin` → cảnh `start` của nhiệm vụ kế → thưởng → `story.quest_done` |

- **Không có nút nhận nhiệm vụ truyện**, ở bất kỳ màn nào. `guild.accept` chỉ dùng cho khế ước. Nhiệm vụ kế tự bắt đầu ngay tại Hội Quán vừa trả, đúng ý GDD "nhận và trả ở Hội Quán" mà không có khoảng trống "giờ làm gì".
- Không nhiệm vụ nào có hạn, thất bại, hay bỏ được.
- Các bước của một nhiệm vụ làm **theo thứ tự bất kỳ**, trừ khi ghi khác. Sổ hiện mọi bước; thẻ "Việc cần làm" hiện bước chưa xong đầu tiên.
- Thưởng và trạng thái ghi **trước** khi phát thoại. Tải lại trang giữa cảnh: không mất gì, cảnh không phát lại.

### Loại bước

| Loại | Tính tiến độ khi | Khoá chữ |
|---|---|---|
| `buy` | Mua hàng `good` tại `port`, cộng số lượng | `story.step.buy` |
| `sell` | Bán bất kỳ hàng nào tại `port`, cộng số lượng | `story.step.sell` |
| `arrive` | Cập bến `port` theo đường thường (không phải kéo về); hoặc đang ở đó khi nhiệm vụ bắt đầu | `story.step.arrive` |
| `deliver` | Bấm nộp ở `guild_hall` của `port`: chuyển `min(còn thiếu, đang có)` hàng **không niêm phong** từ khoang vào nhiệm vụ | `story.step.deliver` |
| `contract` | Hoàn thành khế ước bất kỳ mẫu nào, kể cả Ký Gửi, mỗi cái +1. Tính sau khi nhiệm vụ bắt đầu; khế ước nhận từ trước vẫn tính nếu giao xong sau đó | `story.step.contract` |
| `trust` | Trạng thái: số bến đang ở bậc ≥ `tier`. Xét lại mỗi khi Chữ Tín đổi. Đã xong thì không mất dù bậc tụt lại | `story.step.trust` |
| `encounter` | Chạm trán với `enemy` có `outcome` khác `lose` | `story.step.encounter` |
| `defeat` | `outcome` là `win` với `enemy`; riêng `q_ch2_03`, `settled` cũng xong bước này | `story.step.defeat` |

**Nộp hàng (`deliver`) là một nút bấm ở Hội Quán, không tự động.** Trên thẻ nhiệm vụ truyện ở `guild_hall`:

| Tình huống | Nút |
|---|---|
| Đúng bến của bước, bước chưa xong, có ít nhất 1 đơn vị hàng đó **không niêm phong** trong khoang | `guild.hand_over_n`, số = `min(còn thiếu, đang có)`. Bấm được |
| Đúng bến, bước chưa xong, không có hàng đó | Cùng nút, khoá |
| Sai bến | Không nộp được; hiện `guild.wrong_port` với bến đúng |
| Mọi bước xong, đang ở bến trả | Nút đổi thành `guild.report` |

Bấm một lần: trừ đúng số hàng đó khỏi khoang, cộng vào tiến độ, lưu. **Nộp từng phần được**, nên không cần khoang đủ lớn. Không trả tiền, không cộng Chữ Tín: đây là trả nợ. Nếu lần nộp này làm xong mọi bước ở đúng bến trả, nút thành `guild.report` ngay tại chỗ; hai việc vẫn là hai lần bấm.

## 3. Cảnh thoại

| Cảnh | Khi nào | Lời |
|---|---|---|
| `start` | Nhiệm vụ vừa `active` | theo bảng mục 4 |
| `arrive` | Lần đầu cập bến chỉ định khi nhiệm vụ `active` | chỉ `q_ch1_03` |
| `boss_intro` | Ngay trước `screen_encounter` của trùm, chỉ lần gặp đầu (cờ `bossMet`) | chỉ `q_ch2_03` |
| `boss_win` | Sau `screen_result` của trận thắng trùm: l3, rồi `ending` | chỉ `q_ch2_03` |
| `pact` | Ngay sau khi chọn Dàn Xếp: p1–p3, rồi `ending` | chỉ `q_ch2_03` |
| `ending` | Nối liền sau `boss_win` hoặc `pact`: l4–l5, giống nhau ở cả hai lối | chỉ `q_ch2_03` |
| `turnin` | Vừa `done` | theo bảng mục 4 |

Chỉ một cảnh phát mỗi lúc; cảnh khác xếp hàng. Bỏ qua (`common.skip`) bỏ hết phần còn lại của cảnh đang phát, không bỏ cảnh kế. Cảnh không phát giữa trận. Giữa chuyến đi chỉ có các cảnh của lần gặp trùm.

## 4. Nhiệm vụ chi tiết

### `q_ch1_01`
| | |
|---|---|
| Khi bắt đầu | Chiến dịch mới, ở `lantern_wharf`. Sau cảnh `start` mở hướng dẫn |
| `s1` | `buy` `fish_sauce` × 1 tại `lantern_wharf` |
| `s2` | `sell` × 1 tại `lotus_float` |
| Luật riêng | `s2` xong thì `s1` coi như xong (người chơi mua hàng khác vẫn đi tiếp được) |
| Trả ở | `lotus_float` |
| Cảnh | `start`: l1–l2; `turnin`: l3–l6 |

### `q_ch1_02`
| | |
|---|---|
| `s1` | `contract` × 2 |
| `s2` | `deliver` `sticky_rice` × 6 tại `salt_dune` |
| Trả ở | `salt_dune` |
| Khi xong | Mở `blue_kiln`; từ đây có chạm trán ngẫu nhiên |
| Cảnh | `start`: l1–l2; `turnin`: l3–l6 |

### `q_ch1_03`
| | |
|---|---|
| `s1` | `arrive` `blue_kiln` |
| `s2` | `deliver` `sedge_mats` × 6 tại `blue_kiln`. Hiện trong Sổ sau khi `s1` xong; nếu người chơi mang chiếu theo sẵn thì nộp được luôn |
| Chạm trán theo kịch bản | `reef_raider` yếu, trên chuyến đầu tới `blue_kiln` |
| Trả ở | `blue_kiln` |
| Khi xong | Hết `ch1` |
| Cảnh | `arrive`: l1–l2; `turnin`: l3–l6. Không có `start`: mục tiêu "Sail to Blue Kiln" và l5–l6 của nhiệm vụ trước đã đủ |

### `q_ch2_01`
| | |
|---|---|
| Khi bắt đầu | Mở `agar_bay`; `stage` = `ch2` |
| `s1` | `encounter` `black_wave_cutter` × 1. Chỉ tính chạm trán trên chuyến **tới** `agar_bay` |
| `s2` | `deliver` `blue_ceramics` × 4 tại `agar_bay` |
| Chạm trán theo kịch bản | `black_wave_cutter`, lặp tới khi `s1` xong, yếu dần sau mỗi lần thua. Người chơi thường vẫn đi `reed_skiff`; `REED_EASE` tính cho việc đó |
| Trả ở | `agar_bay` |
| Cảnh | `start`: l1–l2; `turnin`: l3–l6 |

Tới được `agar_bay` nghĩa là `s1` đã xong, nên không có thứ tự nào gây kẹt.

### `q_ch2_02`
| | |
|---|---|
| `s1` | `trust` bậc `trust_regular` tại 3 bến. Tính cả bến đã đạt trước đó |
| Trả ở | `lotus_float` |
| Cảnh | `start`: l1–l2; `turnin`: l3–l6 |

Nếu đã đủ 3 bến lúc bắt đầu: `active → ready` ngay sau cảnh `start`. Đây là phần thưởng cho người chơi chăm khế ước.

### `q_ch2_03`
| | |
|---|---|
| `s1` | Gặp `black_wave_flagship` trên tuyến `salt_dune__agar_bay`, rồi **đánh thắng** (`win`) **hoặc dàn xếp** (`settled`) |
| Trả ở | `lantern_wharf` |
| Khi xong | Hết `ch2`; vào `free_trade` (mục 6) |
| Ghi lại | `ending` = `"fight"` hoặc `"pact"` |
| Cảnh | `boss_intro`: l1–l2; rồi `boss_win`: l3 **hoặc** `pact`: p1–p3; `ending`: l4–l5; `turnin`: l6 |

Hải đồ đánh dấu tuyến này và hiện tên địch trước khi nhổ neo; không có bước xác nhận thêm. Luật lần gặp trùm ở `sea-encounters` mục 7.

**Hai lối, một kết.**

| | Đánh | Dàn xếp kiểu nhà buôn |
|---|---|---|
| Điều kiện | Không có; nên có thuyền cỡ bộ D1 | **Cả 5 bến** ở bậc `trust_regular` trở lên (≥ 20 điểm mỗi bến). Bến đã đủ từ trước vẫn tính |
| Trả bằng | Tiền nâng cấp, thân thuyền | Chuyến đi và khế ước; không tốn tiền lúc dàn xếp |
| Nơi quyết | Phím 3 khi gặp trùm | Phím 1 khi gặp trùm |
| Sau đó | Đi tiếp tới bến đích | Đi tiếp tới bến đích |
| Phần thưởng | Như nhau: 5 T, +0,25 G cả 5 bến, cảnh `ending`, `free_trade` | Như nhau |

- Hai lối cùng mở từ lúc `q_ch2_03` `active` tới khi một lối xong. Không phải chọn trước, không lối nào khoá lối kia; đang gom Chữ Tín vẫn đánh thử được, thua rồi vẫn dàn xếp được.
- Tab Hành trình của Sổ luôn hiện cả hai thẻ: thẻ đánh dùng `story.step.defeat`; thẻ kia dùng `story.step.trust` với `tier` = `trust_regular`, `qty` = 5, số bến đạt / 5, và từng bến có dấu tích hoặc `port.trust_left`.
- Đủ một lần là đủ luôn (`pactReady` không tắt), nên trễ khế ước sau đó không lấy mất lối này.
- Không bao giờ cụt: mỗi lần buôn ≥ 50 đồng ở một bến đã được +1 Chữ Tín, khế ước giao đúng hẹn được +5 tới +8, và `agar_bay` tới được bằng tuyến `lantern_wharf__agar_bay` không có trùm.

**Vì sao là 5 bến ở `trust_regular`.** Lúc chọn mức, thử 5 điều kiện trên bản mô phỏng kinh tế trước khi có trận thật (300 chiến dịch mỗi ô). Bảng chỉ để so các điều kiện với nhau; **độ dài chính thức của hai lối nằm ở `balance/ECONOMY_TABLES.md` mục 10**.

| Điều kiện | Đã đủ sẵn khi xong `q_ch2_02` (bot vừa sức) | Độ dài so với mức đã chọn |
|---|---|---|
| `trust_regular` × 4 | 53% | ngắn hơn |
| **`trust_regular` × 5** | 5% | mức đã chọn |
| `trust_friend` × 1 | 26% | trung vị bằng, dao động nhiều hơn |
| `trust_friend` × 2 | 4% | dài gấp đôi |

4 bến thì hơn nửa số người đã đủ mà không phải làm gì; `trust_friend` × 2 quá dài. 5 bến gần như luôn đòi thêm công, và ý nghĩa rõ: không bến nào vắng mặt. So công: dàn xếp mất nhiều chuyến hơn sau `q_ch2_02`, nhưng vừa đi vừa buôn nên Gia Sản lúc xong cao hơn. Lối đánh ít chuyến hơn vì phần lớn tiền đã bỏ trước đó vào `upg_cannon` và `upg_hull`.

## 5. Thưởng

`T` = lãi chuyến tham chiếu của chương. Mọi thưởng ≤ 5 `T` theo PLAN mục 7. `G` = số điểm Chữ Tín từ `trust_stranger` lên `trust_regular` (BA-1 đặt); thưởng Chữ Tín = `round(hệ số × G)`.

| Nhiệm vụ | Tiền | Bằng Đồng Triều nếu `T` = 80 / 250 | Chữ Tín |
|---|---|---|---|
| `q_ch1_01` | 0,75 T | 60 | `lotus_float` +0,5 G |
| `q_ch1_02` | 2 T | 160 | `salt_dune` +0,5 G |
| `q_ch1_03` | 3 T | 240 | `blue_kiln` +0,5 G |
| `q_ch2_01` | 2 T | 500 | `agar_bay` +0,5 G |
| `q_ch2_02` | 3 T | 750 | `lotus_float` +0,5 G |
| `q_ch2_03`, cả hai lối | 5 T | 1.250 | cả 5 bến +0,25 G |

Hàng nộp ở `deliver` là chi phí thật: theo giá gốc ở bến sản xuất, 6 nếp ≈ 60, 6 chiếu ≈ 102, 4 gốm ≈ 232. Cả ba không quá nửa tiền thưởng của chính nhiệm vụ đó (80 / 120 / 250). Mua dồn đẩy giá lên thì gốm có thể chạm mức nửa; ai đổi giá phải kiểm lại ba số này.

Sở trường của Mai không nhân thưởng nhiệm vụ.

## 6. Buôn Tự Do — `free_trade`

Khi `q_ch2_03` `done`, dù kết bằng lối nào: `mode = "free_trade"`, `stage` = `free_trade`, hiện dải `story.free_trade` sau câu l6. Giữ nguyên mọi thứ: tiền, thuyền, ngày, khế ước, nợ. Khác biệt: không còn mục tiêu truyện (thẻ "Việc cần làm" ẩn hoặc chuyển sang khế ước), địch mạnh hơn theo `THREAT`, soái thuyền không xuất hiện. Không có màn hình kết riêng, không đổi về lại được.

## 7. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Cạn tiền giữa nhiệm vụ `deliver` | Không có hạn; Ký Gửi là đường gỡ |
| Nộp dư | Không thể: chỉ lấy phần còn thiếu |
| Hàng cần nộp là hàng khế ước niêm phong | Không nộp được, không tính vào "đang có" |
| Gợi ý bán (thẻ ở Bến, Chợ, lãi ước tính) khi có hàng nhiệm vụ hoặc khế ước đang cần | Chỉ tính phần dư: `spareUnits` = đang có − còn thiếu cho bước `deliver` mà Sổ đang hiện − tổng của các khế ước đã nhận, không niêm phong, còn giao kịp. Chỉ là lời khuyên, người chơi vẫn bán được hết. Cách tính: `tech/ARCHITECTURE.md` mục 8.7 |
| Bị kéo về đúng `blue_kiln` | Không tính `arrive` (bến xuất phát thì đã tới trước đó rồi) |
| Đóng thẻ sau khi thắng trùm hoặc dàn xếp, trước khi cập bến | Không mất: **lưu ngay lúc kết được quyết**, trước `screen_result` và mọi hội thoại. Bản lưu này có `s1` xong, `ending`, và người chơi đã cập bến đích đúng ngày tới nơi. Mở lại thì ở bến đích; cảnh không phát lại [yêu cầu cho `save-settings`] |
| Bấm Dàn Xếp hai lần liền | Chỉ lần đầu có tác dụng |
| Đủ 5 bến ngay khi `q_ch2_03` bắt đầu | `pactReady` bật luôn; vẫn phải ra gặp trùm |
| Đủ bến thứ 5 đúng lúc nhổ neo (điểm buôn bán cộng khi rời bến) | Tính trước khi chạm trán, nên dùng được ngay chuyến đó |
| Bản lưu có `quest` thiếu hoặc lạ | Nhiệm vụ chưa biết coi là `locked`; nếu không nhiệm vụ nào `active`/`ready` và chưa `free_trade` thì mở nhiệm vụ đầu tiên chưa `done` |
| Trả nhiệm vụ khi khoang có nợ quá hạn | Cho trả bình thường |

## 8. Dữ liệu và sự kiện đề xuất cho TL

Bản lưu: `quests[id] = { state, steps: { s1: n, s2: n } }`, `flags: { metRaider, bossMet, pactReady, seenHeavyHint }`, `ending: null | "fight" | "pact"`, `losses: { cutter, boss }`, `tutorialStep`, `mode`.
Nghe: `goodsBought`, `goodsSold`, `arrived {port, towed}`, `contractCompleted`, `trustChanged`, `encounterResolved {enemy, outcome, voyage}`.
Phát: `questStateChanged`, `portUnlocked`, `sceneRequested {questId, scene}`, `campaignFinished {ending}`.

Tên sự kiện ở đây chỉ mô tả nội dung; tên chính thức theo bảng chung của TL.

## 9. Tiêu chí nghiệm thu

1. Test tự động đi hết 6 nhiệm vụ bằng chuỗi sự kiện giả, cho cả 3 thuyền trưởng và cả 2 lối kết, kết thúc ở `free_trade`; mỗi thời điểm có đúng một nhiệm vụ `active` hoặc `ready`.
2. Mỗi cảnh phát đúng một lần, đúng thứ tự, tổng 36 câu ở lối đánh và 38 câu ở lối dàn xếp; bỏ qua mọi cảnh vẫn hoàn thành được chiến dịch.
3. Bấm Báo việc xong 10 lần liên tiếp chỉ cộng thưởng một lần.
4. Nộp 6 chiếu bằng 6 chuyến mỗi chuyến 1 chiếc vẫn xong `q_ch1_03`.
5. Bắt đầu `q_ch2_02` với 3 bến đã `trust_regular`: chuyển `ready` không cần thao tác nào thêm.
6. Tải lại trang ở mọi trạng thái của mọi nhiệm vụ: mục tiêu hiện ra giống trước khi tải.
7. `blue_kiln` không vào được trước khi `q_ch1_02` `done`; `agar_bay` không vào được trước khi `q_ch2_01` `active`.
8. Người chơi thử không cần hỏi "làm gì tiếp theo": luôn có đúng một mục tiêu nổi có tên bến; ở `q_ch2_03`, nói được cả hai cách và còn thiếu bến nào.
9. Từ `q_ch2_03` `active`: thua trùm 5 lần rồi dàn xếp, và đủ 5 bến rồi vẫn đánh thắng, đều tới `free_trade` với cùng tiền thưởng và Chữ Tín.
10. Hàng nộp giảm đúng số trên nút; bấm nộp 10 lần liên tiếp không trừ quá số còn thiếu.

## 10. Phụ thuộc

`onboarding-tutorial`, `sea-encounters`, `naval-combat`, `trust-contracts`, `port-services`, `trading-market`, `voyage-map`, `save-settings`, `ui-shell`.
