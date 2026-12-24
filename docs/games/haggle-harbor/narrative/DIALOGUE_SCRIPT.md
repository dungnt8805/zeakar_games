# DIALOGUE_SCRIPT — Lời thoại và chữ thuộc nội dung

> Chủ: BA-2. **Tiếng Anh là bản gốc**; tiếng Việt là bản dịch như 5 ngôn ngữ còn lại. Độ dài và ngân sách đo trên bản tiếng Anh. Tên tựa game không xuất hiện trong lời thoại; nếu sau này buộc phải nhắc thì lấy từ khoá `name.game_title`. "The ledger" trong thoại luôn là cuốn sổ của cụ thuyền trưởng (`ledger`).

## 1. Ngân sách: 76 khoá

Trần của BA-2 là 87 (72 cũ + 15 thêm, tổng cả game 345). Đang dùng 76, còn dư 11.

| Nhóm | Mẫu khoá | Số |
|---|---|---|
| Lời thoại cốt truyện | `story.<quest_id>.l1` … `l6` | 36 |
| Lời thoại riêng của lối thương nhân | `story.q_ch2_03.p1` … `p3` | 3 |
| Tên nhiệm vụ | `story.<quest_id>.title` | 6 |
| Mẫu mục tiêu | `story.step.<loại>` | 9 |
| Hướng dẫn | `story.tut.1` … `6` | 6 |
| Mô tả chiêu | `story.skill.<skill_id>` | 5 |
| Mô tả thế trận | `story.stance.<stance_id>` | 3 |
| Sở trường thuyền trưởng | `story.captain.<captain_id>` | 3 |
| Câu chào của địch | `story.hail.<enemy_id>` | 3 |
| Nhắc trong trận và ở kết quả | `story.hint.heavy`, `story.hint.rout` | 2 |
| **Tổng** | | **76** |

Tên nhân vật, thuyền, địch, chiêu dùng khoá `name.<id>` của DS-UX, không tính ở đây.

## 2. Quy tắc

- Mỗi câu một khoá, không nối chuỗi. Một câu là một khung thoại; bấm để qua câu kế. Tối đa 120 ký tự tiếng Anh cho lời thoại, 100 cho các chữ khác.
- **Người nói** là ID trong GLOSSARY. `ledger` là chữ viết tay của cụ thuyền trưởng: hiện hình cuốn sổ thay chân dung, không in nghiêng (phân biệt bằng hình và nền), không có "giọng".
- **Lúc phát** là tên cảnh trong `features/story-quests/design.md` mục 3.
- Ba thuyền trưởng dùng chung lời thoại, kể cả Bà Sáu. Vì vậy: gọi người chơi là "Captain" / "Thuyền trưởng", gọi người để lại sổ là "the old captain" / "cụ thuyền trưởng". Không dùng "your grandfather", "cháu", "con", "he/she" để chỉ người chơi.
- Nhân vật nói từ xa (thư, ghé thăm) vẫn dùng chân dung thường; không cần chữ "thư của".

Ghi chú cho người dịch 5 ngôn ngữ còn lại: dịch từ tiếng Anh. `ledger` khô khan, tự giễu; `npc_keeper_tu` hiền, hay nói chuyện cũ; `npc_broker_sen` nhanh nhảu, thẳng; `npc_heir_dong` kênh kiệu nhưng dễ ngượng; `npc_wave_lord` gầm gừ, giấu cảm xúc. Chuyện "đổ tại gió" lặp lại ở `q_ch1_01.l5`, `q_ch2_02.l2`, `q_ch2_03.l5`: giữ cùng một kiểu nói.

## 3. Chương 1

### `q_ch1_01`

| Khoá | Lúc phát | Người nói | English (gốc) | Tiếng Việt |
|---|---|---|---|---|
| `story.q_ch1_01.title` | | | The First Page | Trang Đầu Tiên |
| `story.q_ch1_01.l1` | `start` | `npc_keeper_tu` | There you are, Captain! The old captain left you this skiff and his ledger. Neither one leaks. Much. | Thuyền trưởng đây rồi! Cụ thuyền trưởng để lại chiếc ghe với cuốn sổ này. Ghe chưa thủng, sổ chưa mục. |
| `story.q_ch1_01.l2` | `start` | `npc_keeper_tu` | Everyone here makes fish sauce, so nobody here buys it. Lotus Float will. | Ở đây nhà nào cũng làm mắm nên chẳng ai mua. Chở sang Làng Nổi là có người đón. |
| `story.q_ch1_01.l3` | `turnin` | `npc_broker_sen` | I know that ledger! The old captain owes me one dinner and one apology. | Cuốn sổ này tôi biết nè! Cụ thuyền trưởng còn nợ tôi một bữa cơm với một câu xin lỗi. |
| `story.q_ch1_01.l4` | `turnin` | `npc_broker_sen` | You traded fair, so we'll call the dinner paid. The apology should be in the book. | Buôn bán đàng hoàng vậy thì bữa cơm coi như xong. Còn câu xin lỗi chắc nằm trong sổ. |
| `story.q_ch1_01.l5` | `turnin` | `ledger` | Owed to Sen: rice by full moon. Came three days late. Told her it was the wind. I overslept. | Nợ cô Sen: hẹn chở nếp trước rằm, trễ ba ngày. Đã nói tại gió. Thật ra tại ngủ quên. |
| `story.q_ch1_01.l6` | `turnin` | `npc_broker_sen` | I knew it! And there are four more debts in here. Salt Dune is next. | Biết ngay mà! Trong này còn bốn món nợ nữa. Kế tiếp là Cồn Muối Trắng. |

### `q_ch1_02`

| Khoá | Lúc phát | Người nói | English (gốc) | Tiếng Việt |
|---|---|---|---|---|
| `story.q_ch1_02.title` | | | Six Sacks of Rice | Sáu Bao Nếp |
| `story.q_ch1_02.l1` | `start` | `npc_broker_sen` | Salt Dune once lent the old captain six sacks of rice. Let's return all six. | Hồi đó Cồn Muối cho cụ thuyền trưởng mượn sáu bao nếp. Mình trả cho đủ sáu bao. |
| `story.q_ch1_02.l2` | `start` | `npc_broker_sen` | Take on two Guild Hall contracts, too. Deliver on time and people remember your face. | Sẵn chuyến, làm luôn hai khế ước của Hội Quán. Giao đúng hẹn là người ta nhớ mặt. |
| `story.q_ch1_02.l3` | `turnin` | `ledger` | Owed to Salt Dune: six sacks, from the bad storm year. They went hungry and told me they were full. | Nợ Cồn Muối: sáu bao, năm bão lớn. Họ nhịn đói mà cứ bảo tôi là no rồi. |
| `story.q_ch1_02.l4` | `turnin` | `ledger` | When you pay it back, no speeches. Buy some salt. Say it's very white. | Trả thì trả, đừng kể công. Mua ít muối, khen muối trắng, vậy là đủ. |
| `story.q_ch1_02.l5` | `turnin` | `npc_keeper_tu` | The Wardens have cleared you for Blue Kiln. Watch the reef. It has opinions about boats. | Đội Tuần Đèn cho thuyền trưởng lên Thành Gốm Lam rồi. Coi chừng khúc rạn, nó khó tính lắm. |
| `story.q_ch1_02.l6` | `turnin` | `npc_keeper_tu` | If a strange ship stops you, talk, dodge or fight. Lose, and we'll tow you home. We always do. | Gặp thuyền lạ thì nói chuyện, né, hay đánh đều được. Lỡ thua thì có tụi tôi kéo về. |

### `q_ch1_03`

| Khoá | Lúc phát | Người nói | English (gốc) | Tiếng Việt |
|---|---|---|---|---|
| `story.q_ch1_03.title` | | | Twenty Years Late | Trễ Hai Mươi Năm |
| `story.q_ch1_03.l1` | `arrive` | `npc_heir_dong` | So that's your ship? How sweet. My lunch arrives in a bigger one. | Thuyền của thuyền trưởng đó hả? Dễ thương ghê. Xuồng chở cơm nhà tôi còn to hơn. |
| `story.q_ch1_03.l2` | `arrive` | `npc_heir_dong` | The old captain promised our kiln crew six mats. That was twenty years ago. Bet you forget, too. | Cụ thuyền trưởng hứa cho thợ lò sáu chiếc chiếu, hai mươi năm rồi. Cá là thuyền trưởng cũng quên. |
| `story.q_ch1_03.l3` | `turnin` | `npc_heir_dong` | Six mats. You actually came back. ...Fine, I lose. Dessert is on me. | Đủ sáu chiếc. Quay lại thật kìa. ...Được rồi, tôi thua. Tôi bao chè. |
| `story.q_ch1_03.l4` | `turnin` | `ledger` | Owed to Blue Kiln: six mats. They gave me a chipped cup. Best tea I ever had. | Nợ Thành Gốm Lam: sáu chiếc chiếu. Họ tặng tôi cái chén mẻ, uống trà ngon nhất đời. |
| `story.q_ch1_03.l5` | `turnin` | `ledger` | Odd: someone here buys black dye by the boatload. Who needs that much black? | Lạ: ở đây có người mua thuốc nhuộm đen cả thuyền. Nhuộm gì mà dữ vậy? |
| `story.q_ch1_03.l6` | `turnin` | `npc_heir_dong` | Black dye? We make blue pots. It's in the name. ...Let me check our books. | Thuốc nhuộm đen? Nhà tôi làm gốm lam mà. ...Để tôi coi lại sổ sách đã. |

## 4. Chương 2

### `q_ch2_01`

| Khoá | Lúc phát | Người nói | English (gốc) | Tiếng Việt |
|---|---|---|---|---|
| `story.q_ch2_01.title` | | | Black Sails, Blue Pots | Buồm Đen, Gốm Lam |
| `story.q_ch2_01.l1` | `start` | `npc_keeper_tu` | The Black Wave is stopping every ship on the way to Agar Bay. Their sails are freshly dyed. | Sóng Đen chặn hết thuyền lên Vịnh Mây Trầm. Buồm tụi nó mới nhuộm, còn đen bóng. |
| `story.q_ch2_01.l2` | `start` | `npc_keeper_tu` | The old captain owes that bay four blue ceramics. Go on, Captain. I'll keep a lamp lit. | Cụ thuyền trưởng còn nợ vịnh ấy bốn món gốm lam. Thuyền trưởng đi đi, tôi thắp đèn chờ. |
| `story.q_ch2_01.l3` | `turnin` | `ledger` | Owed to Agar Bay: four ceramics. I sat on them. Don't ask. | Nợ Vịnh Mây Trầm: bốn món gốm. Tôi ngồi lên. Đừng hỏi. |
| `story.q_ch2_01.l4` | `turnin` | `npc_heir_dong` | I checked our books. Our escort office pays the Black Wave, then sells protection from them. | Tôi coi sổ rồi. Quầy hộ thương nhà tôi trả tiền cho Sóng Đen, rồi đi bán bảo vệ. |
| `story.q_ch2_01.l5` | `turnin` | `npc_heir_dong` | My father didn't know. Neither did I. Go ahead, laugh. I have it scheduled. | Cha tôi không biết. Tôi cũng không. Muốn cười thì cười đi, tôi chuẩn bị tinh thần rồi. |
| `story.q_ch2_01.l6` | `turnin` | `npc_keeper_tu` | One port complaining is just noise. Three ports signing the Sea Pact is law. | Một bến than thì chẳng ai nghe. Ba bến cùng ký Hải Ước thì thành luật. |

### `q_ch2_02`

| Khoá | Lúc phát | Người nói | English (gốc) | Tiếng Việt |
|---|---|---|---|---|
| `story.q_ch2_02.title` | | | Three Signatures | Ba Chữ Ký |
| `story.q_ch2_02.l1` | `start` | `npc_broker_sen` | They'll sign for someone they trust. So trade fair, keep your word, and bring me three ports. | Người ta tin ai thì mới ký cho người đó. Cứ buôn thẳng, giữ lời, rồi đem về đủ ba bến. |
| `story.q_ch2_02.l2` | `start` | `npc_heir_dong` | I'll witness it. My hand isn't shaking. It's the wind. | Tôi đứng ra làm chứng. Tay tôi không run đâu. Tại gió đó. |
| `story.q_ch2_02.l3` | `turnin` | `npc_broker_sen` | Three ports! Copper Star shut its escort office. Nobody pays the Black Wave now. | Đủ ba bến rồi! Sao Đồng dẹp quầy hộ thương. Hết người nuôi Sóng Đen. |
| `story.q_ch2_02.l4` | `turnin` | `ledger` | Last debt. I swore to fetch my sworn brother off the reef. The storm held me one night. | Món cuối. Tôi thề sẽ quay lại rạn đón thằng em kết nghĩa. Bão giữ tôi mất một đêm. |
| `story.q_ch2_02.l5` | `turnin` | `ledger` | He built a raft and left without me. Later I saw his black sail. I never dared say hello. | Nó tự đóng bè đi mất. Sau này tôi thấy cánh buồm đen của nó, mà không dám gọi. |
| `story.q_ch2_02.l6` | `turnin` | `npc_broker_sen` | That's the Wave Lord! Arm your ship, or win over all five ports. He'll respect either one. | Trời, là Chúa Sóng! Sắm thuyền cho mạnh, hoặc làm cả năm bến tin mình. Cách nào ông ta cũng nể. |

### `q_ch2_03`

| Khoá | Lúc phát | Người nói | English (gốc) | Tiếng Việt |
|---|---|---|---|---|
| `story.q_ch2_03.title` | | | The Last Debt | Món Nợ Cuối |
| `story.q_ch2_03.l1` | `boss_intro` | `npc_wave_lord` | That ledger! So he sent someone else to be late for him. | Cuốn sổ đó! Vậy là ông ta sai người khác tới trễ giùm. |
| `story.q_ch2_03.l2` | `boss_intro` | `npc_wave_lord` | You want to talk? Then beat me, or bring me five ports that will vouch for you. | Muốn nói chuyện hả? Đánh thắng ta, hoặc kiếm đủ năm bến đứng ra bảo đảm cho ngươi. |
| `story.q_ch2_03.p1` | `pact` | `npc_wave_lord` | All five ports vouch for you. Nobody vouched for me that night. ...Go on. I'm listening. | Cả năm bến đều bảo đảm cho ngươi. Đêm đó chẳng ai bảo đảm cho ta. ...Nói đi, ta nghe. |
| `story.q_ch2_03.p2` | `pact` | `npc_heir_dong` | My offer, in writing: guard the reef for all five ports. Honest pay. You get receipts. | Tôi viết sẵn đây: ông canh rạn cho cả năm bến. Trả công đàng hoàng. Có biên nhận. |
| `story.q_ch2_03.p3` | `pact` | `npc_wave_lord` | Receipts! You drive a hard bargain. Now read it to me. What did the old fool write? | Có cả biên nhận! Trả giá giỏi lắm. Giờ đọc ta nghe. Ông già đó viết gì? |
| `story.q_ch2_03.l3` | `boss_win` | `npc_wave_lord` | Ha! Well fought. Now read it to me. What did the old fool write? | Ha! Đánh được lắm. Giờ đọc ta nghe. Ông già đó viết gì? |
| `story.q_ch2_03.l4` | `ending` | `ledger` | Owed to my brother: one apology, and a seat in my boat. I never let anyone sit there. | Nợ em tôi: một lời xin lỗi, một chỗ trên ghe. Chỗ đó tôi chưa cho ai ngồi. |
| `story.q_ch2_03.l5` | `ending` | `npc_wave_lord` | ...I'm not crying. It's the wind. From today, I guard this reef. Tell them the Pact holds. | ...Ta không khóc. Tại gió đó. Từ nay ta canh khúc rạn này. Về nói họ: Hải Ước còn. |
| `story.q_ch2_03.l6` | `turnin` | `npc_keeper_tu` | All debts paid? Not quite. The old captain owes me a game of chess. Sit down, Captain. | Trả hết nợ rồi hả? Chưa đâu, cụ thuyền trưởng còn thiếu tôi ván cờ. Thuyền trưởng ngồi xuống đây. |

## 5. Mẫu mục tiêu nhiệm vụ (9)

Hiện ở Sổ, thẻ "Việc cần làm" và Hội Quán. Tiến độ `{n}/{max}` do giao diện vẽ cạnh câu, không nằm trong chữ.

| Khoá | English (gốc) | Tiếng Việt | Chỗ điền |
|---|---|---|---|
| `story.step.buy` | Buy {good} at {port} | Mua {good} ở {port} | `good`, `port` |
| `story.step.sell` | Sell any goods at {port} | Bán hàng ở {port} | `port` |
| `story.step.arrive` | Sail to {port} | Đi tới {port} | `port` |
| `story.step.deliver` | Bring {qty} {good} to {port} | Chở {qty} {good} tới {port} | `qty`, `good`, `port` |
| `story.step.contract` | Complete {qty} contracts | Hoàn thành {qty} khế ước | `qty` (luôn ≥ 2) |
| `story.step.trust` | Reach {tier} at {qty} ports | Đạt bậc {tier} ở {qty} bến | `tier`, `qty` |
| `story.step.encounter` | Get past the {enemy} | Vượt qua {enemy} | `enemy` |
| `story.step.defeat` | Find and beat the {enemy} | Tìm và đánh bại {enemy} | `enemy` |
| `story.step.turnin` | Report to the Guild Hall at {port} | Báo việc ở Hội Quán {port} | `port` |

## 6. Hướng dẫn (6)

| Khoá | English (gốc) | Tiếng Việt |
|---|---|---|
| `story.tut.1` | Open the Market. | Mở Chợ Bến. |
| `story.tut.2` | Fish Sauce is cheap here. Buy as much as you like. | Nước Mắm Cốt ở đây rẻ. Mua bao nhiêu tuỳ bạn. |
| `story.tut.3` | Now set sail. Open the Sea Map. | Giờ thì ra khơi. Mở Hải đồ. |
| `story.tut.4` | Wind changes how long each trip takes. Pick Lotus Float and cast off. | Gió làm chuyến đi nhanh hay chậm. Chọn Làng Nổi Sen Nước rồi nhổ neo. |
| `story.tut.5` | Sell your cargo in the Market here. | Bán hàng ở Chợ Bến này. |
| `story.tut.6` | Good trade! Sen is waiting at the Guild Hall. | Bán được rồi! Cô Sen đang chờ ở Hội Quán. |

## 7. Chiêu, thế trận, sở trường, địch

Chữ mô tả cố ý không ghi con số để cân bằng đổi mà không phải dịch lại. Riêng sở trường có con số vì người chơi phải chọn dựa vào nó; con số lấy từ chỗ điền `{n}`: Mai 10, Khôi 6, Bà Sáu 10.

| Khoá | English (gốc) | Tiếng Việt |
|---|---|---|
| `story.stance.stance_close` | Hit harder, get hit harder. Win here to take cargo. | Đánh mạnh, dính đòn cũng mạnh. Thắng ở thế này thì được hàng. |
| `story.stance.stance_range` | Steady fire, steady risk. | Bắn đều, đỡ đều. |
| `story.stance.stance_withdraw` | Take less damage and work toward escape. | Đỡ đau hơn và dần thoát khỏi trận. |
| `story.skill.skill_volley` | Fire every cannon at once. | Bắn dồn mọi khẩu pháo một lượt. |
| `story.skill.skill_quick_patch` | Patch up part of your hull. | Vá lại một phần thân thuyền. |
| `story.skill.skill_smoke_veil` | For a few seconds, most enemy shots miss. | Trong vài giây, địch bắn trượt gần hết. |
| `story.skill.skill_golden_shot` | Never misses. Breaks a heavy shot being loaded. | Không bao giờ trượt. Phá phát pháo nặng địch đang nạp. |
| `story.skill.skill_borrow_wind` | Reload faster, dodge better and escape sooner for a while. | Một lúc: nạp nhanh hơn, né giỏi hơn, thoát sớm hơn. |
| `story.captain.captain_mai` | Contracts pay {n}% more. Tolls cost {n}% less. | Khế ước trả thêm {n}%. Tiền mãi lộ bớt {n}%. |
| `story.captain.captain_khoi` | Cannons hit {n}% harder. | Pháo bắn mạnh hơn {n}%. |
| `story.captain.captain_ba_sau` | Upkeep costs {n}% less. Trouble finds you {n}% less often. | Phí đi biển giảm {n}%. Ít gặp chuyện hơn {n}%. |
| `story.hail.reef_raider` | Hand over some cargo! Please? It's my first week. | Đưa hàng đây! Đi mà? Tôi mới vô nghề tuần này. |
| `story.hail.black_wave_cutter` | This is a robbery. Kindly form an orderly line. | Cướp đây. Mời bà con xếp hàng trật tự. |
| `story.hail.copper_star_enforcer` | Route protection fee! Yes, you get a receipt. | Phí bảo vệ tuyến hàng! Có biên nhận đàng hoàng. |
| `story.hint.rout` | It fled with half the loot. Close In to finish the next one. | Nó chạy mất, mang theo nửa phần thu. Lần sau Áp Mạn mà kết thúc. |
| `story.hint.heavy` | Heavy shot coming! Withdraw to soften it. | Sắp có pháo nặng! Rút Lui cho đỡ đau. |

`black_wave_flagship` không có câu chào riêng; `story.q_ch2_03.l1`–`l2` làm việc đó. Khi gặp lại trùm sau một lần thua, bỏ qua hai câu này và vào thẳng màn chạm trán.

**Hai lối của `q_ch2_03`.** Đánh thắng: `l3` → `l4` → `l5`. Dàn xếp: `p1` → `p2` → `p3` → `l4` → `l5`. `l6` ở `lantern_wharf` dùng chung. Mỗi lần chơi chỉ nghe một trong hai nhánh, nên người chơi đọc 36 hoặc 38 câu dù có 39 câu trong bảng. Cậu Ba Đồng gửi thư, không có mặt ở rạn.

## 8. Nghiệm thu

1. Script đếm đúng 76 khoá ở mỗi ngôn ngữ, không khoá trống.
2. Mọi `story.q_*.l*` và `.p*` ≤ 120 ký tự tiếng Anh; các khoá khác ≤ 100.
3. Mỗi nhiệm vụ đúng 6 câu `l`, tổng 36; `q_ch2_03` thêm 3 câu `p`.
4. Không chuỗi nào ở bất kỳ ngôn ngữ nào chứa tựa game viết cứng.
5. Tập chỗ điền của mỗi khoá giống nhau ở mọi ngôn ngữ.
