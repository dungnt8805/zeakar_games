# GLOSSARY — Haggle Harbor

Nguồn sự thật duy nhất về **tên gọi và ID**. Mọi tài liệu, bảng cân bằng, file dữ liệu và code phải dùng đúng ID ở đây.

Quy tắc:
- ID là `snake_case` tiếng Anh, không đổi sau khi đã dùng. Tên hiển thị có thể chỉnh, ID thì không.
- Không ai ngoài PM được thêm/bớt mục trong file này. Cần mục mới: ghi `[ĐỀ XUẤT GLOSSARY]` trong tài liệu của mình, không tự đặt ID.
- File này chỉ chứa danh tính và một dòng mô tả. **Giá, chỉ số, tỉ lệ, số cân bằng thuộc về BA**, không ghi ở đây.
- Toàn bộ tên là hư cấu. Không dùng địa danh, nhân vật, thương hiệu có thật, và không lấy tên từ game khác.
- **Tiếng Anh là bản gốc.** Sáu ngôn ngữ còn lại (vi, zh, fr, th, ja, ko) do AI dịch từ bản tiếng Anh, không có người bản ngữ duyệt, giữ nguyên ID. Cột "Tiếng Việt" ở đây là bản dịch tiếng Việt đã chốt, mọi tài liệu và file chữ dùng đúng như vậy.
- File này duyệt **ID thực thể** và một số khoá chữ có tên riêng (mục 17). ID hình `ico_*` là ID tài sản, thuộc `design/ASSET_LIST.md` của DS-ART. Tên sự kiện, tên trường, enum kỹ thuật (ví dụ `mode` của địch, trạng thái nhiệm vụ) thuộc tài liệu `tech/` của TL. Hai nhóm đó không cần có mặt ở đây.

## 1. Tựa game và định danh kỹ thuật

| Mục | Giá trị |
|---|---|
| Tựa game | **Haggle Harbor**, giữ nguyên ở cả 7 ngôn ngữ, không dịch; khoá chữ `name.game_title` |
| Tên dùng trong `arcade.ts` | Haggle Harbor |
| Slug của game | `haggle-harbor` |
| Thư mục code (tương lai) | `public/playable/haggle-harbor/` |
| Thư mục tài liệu | `docs/games/haggle-harbor/` |
| Tiền tố localStorage | `milaan.haggleHarbor.` |
| Khoá lưu chiến dịch | `milaan.haggleHarbor.save` |
| Khoá cài đặt | `milaan.haggleHarbor.settings` |
| Khoá điểm cao nhất | `milaan.haggleHarbor.best` |
| Thế giới | Quần đảo Vạn Triều / Van Trieu Archipelago / `van_trieu` |
| Cuốn sổ của người chơi | Sổ Gió / Ledger / `ledger`; khoá chữ `name.ledger`. Khác với tựa game, không bao giờ dùng thay cho nhau |
| Người để lại cuốn sổ | cụ thuyền trưởng / the old captain; không có tên riêng, không có ID, không xuất hiện trên màn hình |
| Lời hứa chung của các bến | Hải Ước / the Sea Pact / `sea_pact`; thuật ngữ bối cảnh, không phải thực thể dữ liệu |
| Đơn vị thời gian | ngày / day / `day` |
| Điểm xếp hạng | Gia Sản / Net Worth / `net_worth` (tiền cộng giá trị thuyền và hàng; lưu mức cao nhất) |

## 2. Tiền tệ và danh tiếng

| Loại | Tiếng Việt | English | ID | Mô tả |
|---|---|---|---|---|
| Tiền tệ (duy nhất) | Đồng Triều | Tide Coin | `tide_coin` | Tiền đồng đúc hình con sóng, dùng ở mọi bến. |
| Danh tiếng (không tiêu được) | Chữ Tín | Trust | `trust` | Thước đo uy tín, tính **riêng cho từng bến**. |

Bậc Chữ Tín (4 bậc, theo từng bến):

| Bậc | Tiếng Việt | English | ID |
|---|---|---|---|
| 1 | Khách Lạ | Stranger | `trust_stranger` |
| 2 | Khách Quen | Regular | `trust_regular` |
| 3 | Bạn Hàng | Trade Friend | `trust_friend` |
| 4 | Người Nhà | Kin | `trust_kin` |

## 3. Phe phái (4)

Trong MVP phe phái chỉ là bối cảnh; không có thang danh tiếng theo phe.

| Tiếng Việt | English | ID | Mô tả |
|---|---|---|---|
| Hội Lưới Bạc | Silver Net Guild | `silver_net_guild` | Hội của dân chài và tiểu thương; trọng lời hứa hơn giấy tờ. |
| Thương Hội Sao Đồng | Copper Star House | `copper_star_house` | Nhà buôn giàu nhất quần đảo, muốn độc quyền mọi tuyến hàng; đối thủ lịch sự mà lạnh lùng. |
| Đội Tuần Đèn | Lantern Wardens | `lantern_wardens` | Người giữ hải đăng và tuần biển; ít người, ít thuyền, giữ luật Hải Ước. |
| Bang Sóng Đen | Black Wave Band | `black_wave_band` | Hải tặc vùng rạn phía bắc; cướp hàng chứ không giết người. |

## 4. Bến cảng (5)

Mỗi bến sản xuất đúng 2 mặt hàng; mỗi mặt hàng chỉ có 1 bến sản xuất.

| Tiếng Việt | English | ID | Vị trí trên hải đồ | Phe chủ | Sản vật | Mở khoá | Mô tả |
|---|---|---|---|---|---|---|---|
| Bến Lồng Đèn | Lantern Wharf | `lantern_wharf` | Trung tâm | `lantern_wardens` | `fish_sauce`, `sedge_mats` | Bắt đầu | Bến nhà của người chơi; ngọn hải đăng treo nghìn chiếc đèn lồng. |
| Làng Nổi Sen Nước | Lotus Float | `lotus_float` | Tây nam | `silver_net_guild` | `sticky_rice`, `lotus_silk` | Bắt đầu | Làng nhà bè giữa đầm sen, chợ họp trên thuyền. |
| Cồn Muối Trắng | Salt Dune | `salt_dune` | Đông nam | `silver_net_guild` | `sea_salt`, `pearls` | Bắt đầu | Cồn cát trắng loá với ruộng muối và thợ lặn ngọc trai. |
| Thành Gốm Lam | Blue Kiln | `blue_kiln` | Tây bắc | `copper_star_house` | `blue_ceramics`, `cinnamon_bark` | Trong Chương 1 | Thành lò gốm men lam dựa lưng vào rừng quế. |
| Vịnh Mây Trầm | Agar Bay | `agar_bay` | Đông bắc | `copper_star_house` | `agarwood`, `white_pepper` | Đầu Chương 2 | Vịnh kín gió quanh năm phủ sương, nức tiếng trầm và tiêu. |

### Tuyến đường biển (7)

ID tuyến = hai ID bến nối bằng `__`, đúng thứ tự bảng dưới. Tuyến đi được hai chiều.

| # | ID | Nối |
|---|---|---|
| 1 | `lantern_wharf__lotus_float` | Bến Lồng Đèn – Làng Nổi Sen Nước |
| 2 | `lantern_wharf__salt_dune` | Bến Lồng Đèn – Cồn Muối Trắng |
| 3 | `lantern_wharf__blue_kiln` | Bến Lồng Đèn – Thành Gốm Lam |
| 4 | `lantern_wharf__agar_bay` | Bến Lồng Đèn – Vịnh Mây Trầm |
| 5 | `lotus_float__salt_dune` | Làng Nổi Sen Nước – Cồn Muối Trắng |
| 6 | `lotus_float__blue_kiln` | Làng Nổi Sen Nước – Thành Gốm Lam |
| 7 | `salt_dune__agar_bay` | Cồn Muối Trắng – Vịnh Mây Trầm |

### Dịch vụ tại bến (3)

| Tiếng Việt | English | ID | Mô tả |
|---|---|---|---|
| Chợ Bến | Market | `market` | Mua bán hàng hoá. |
| Xưởng Thuyền | Shipyard | `shipyard` | Sửa thuyền, nâng cấp, đổi thuyền. |
| Hội Quán | Guild Hall | `guild_hall` | Nhận khế ước, nghe tin đồn, nộp hàng và trả nhiệm vụ cốt truyện. |

## 5. Hàng hoá (10, chia 3 nhóm)

Nhóm hàng (3):

| Tiếng Việt | English | ID | Số mặt hàng |
|---|---|---|---|
| Lương thực | Provisions | `cat_provisions` | 3 |
| Hương liệu | Spices | `cat_spices` | 3 |
| Hàng quý | Fine Goods | `cat_fine` | 4 |

| Tiếng Việt | English | ID | Nhóm | Bến sản xuất | Mô tả |
|---|---|---|---|---|---|
| Gạo Nếp Thơm | Fragrant Sticky Rice | `sticky_rice` | `cat_provisions` | `lotus_float` | Nếp trồng trên bè nổi, bến nào cũng cần. |
| Nước Mắm Cốt | First-Press Fish Sauce | `fish_sauce` | `cat_provisions` | `lantern_wharf` | Mắm nhĩ ủ chum qua ba mùa gió. |
| Muối Hầm | Kiln Salt | `sea_salt` | `cat_provisions` | `salt_dune` | Muối nung trong ống tre, rẻ mà nặng. |
| Tiêu Sọ | White Pepper | `white_pepper` | `cat_spices` | `agar_bay` | Hạt tiêu trắng cay nồng, nhẹ khoang. |
| Quế Rừng | Forest Cinnamon | `cinnamon_bark` | `cat_spices` | `blue_kiln` | Vỏ quế cuộn từ rừng sau thành gốm. |
| Trầm Mây | Cloud Agarwood | `agarwood` | `cat_spices` | `agar_bay` | Gỗ trầm quý, mùa lễ nào cũng cháy hàng. |
| Gốm Lam | Blue Ceramics | `blue_ceramics` | `cat_fine` | `blue_kiln` | Gốm men lam vẽ sóng. |
| Lụa Tơ Sen | Lotus Silk | `lotus_silk` | `cat_fine` | `lotus_float` | Lụa dệt từ tơ cuống sen, mỏng như sương. |
| Chiếu Cói | Sedge Mats | `sedge_mats` | `cat_fine` | `lantern_wharf` | Chiếu cói dệt tay, cồng kềnh nhưng dễ bán. |
| Ngọc Trai | Pearls | `pearls` | `cat_fine` | `salt_dune` | Ngọc trai lặn tay, quý nhất trong các mặt hàng. |

## 6. Thuyền (3)

Người chơi chỉ sở hữu **một** thuyền tại một thời điểm.

| Tiếng Việt | English | ID | Vai trò | Mô tả |
|---|---|---|---|---|
| Ghe Cói | Reed Skiff | `reed_skiff` | Khởi đầu | Chiếc ghe nhỏ cụ thuyền trưởng để lại; khoang bé, pháo yếu. |
| Ghe Én | Swallow Runner | `swallow_runner` | Nhanh, nhẹ | Thân thon, buồm cánh én; chạy hàng gấp và né hải tặc. |
| Ghe Bầu Cá Ông | Whale Barge | `whale_barge` | Chở nặng, thân dày, chậm | Bụng thuyền tròn như cá voi; khoang lớn nhất. |

Chỉ số thuyền (4):

| Tiếng Việt | English | ID |
|---|---|---|
| Thân | Hull | `hull` |
| Tốc độ | Speed | `speed` |
| Sức chứa | Hold | `hold` |
| Hoả lực | Firepower | `firepower` |

Nhánh nâng cấp (4 nhánh × 3 cấp, áp dụng cho mọi thuyền):

| Tiếng Việt | English | ID | Tăng chỉ số |
|---|---|---|---|
| Gia cố thân | Hull Plating | `upg_hull` | `hull` |
| Buồm | Sails | `upg_sail` | `speed` |
| Khoang hàng | Cargo Hold | `upg_hold` | `hold` |
| Pháo | Cannons | `upg_cannon` | `firepower` |

## 7. Thuyền trưởng chọn chơi (3)

Chọn 1 trong 3 khi bắt đầu chiến dịch. Khác nhau ở một sở trường và một chiêu riêng; cốt truyện dùng chung (lời thoại gọi người chơi là "Thuyền trưởng").

| Tiếng Việt | English | ID | Sở trường | Chiêu riêng | Mô tả |
|---|---|---|---|---|---|
| Mai | Mai | `captain_mai` | Buôn bán, Chữ Tín | `skill_smoke_veil` | Con gái làng chài, mau miệng, nhớ mặt từng bạn hàng. |
| Khôi | Khoi | `captain_khoi` | Hải chiến | `skill_golden_shot` | Cựu pháo thủ Đội Tuần Đèn, ít nói, bắn không trượt. |
| Bà Sáu | Granny Sau | `captain_ba_sau` | Đi biển, đọc gió | `skill_borrow_wind` | Hoa tiêu già về hưu rồi lại ra khơi vì chán ngồi yên. |

## 8. Nhân vật phụ chủ chốt (4)

| Tiếng Việt | English | ID | Phe | Ở đâu | Mô tả |
|---|---|---|---|---|---|
| Ông Tư Đèn | Keeper Tu | `npc_keeper_tu` | `lantern_wardens` | `lantern_wharf` | Người giữ hải đăng, bạn cũ của cụ thuyền trưởng; người dẫn dắt và hướng dẫn. |
| Cô Sen | Broker Sen | `npc_broker_sen` | `silver_net_guild` | `lotus_float` | Chủ Hội Quán làng nổi, giao khế ước đầu tiên. |
| Cậu Ba Đồng | Young Master Dong | `npc_heir_dong` | `copper_star_house` | `blue_kiln` | Người thừa kế Sao Đồng; đối thủ kênh kiệu, không phải kẻ ác. |
| Chúa Sóng | the Wave Lord | `npc_wave_lord` | `black_wave_band` | tuyến `salt_dune__agar_bay` | Thủ lĩnh Bang Sóng Đen; người chơi gặp ở hồi kết Chương 2, đánh thắng hoặc dàn xếp đều khép được truyện. |

## 9. Mùa gió (3 pha, lặp vòng theo thứ tự)

| # | Tiếng Việt | English | ID | Mô tả |
|---|---|---|---|---|
| 1 | Gió Nồm | South Wind | `phase_south_wind` | Gió ấm từ nam lên; đi về bắc thuận buồm. |
| 2 | Gió Bấc | North Wind | `phase_north_wind` | Gió lạnh từ bắc xuống; đi về nam thuận buồm. |
| 3 | Mùa Bão | Storm Season | `phase_storm` | Biển động, rủi ro cao, giá hàng biến động mạnh. |

Sự kiện theo mùa: **Phiên Chợ Lớn** / Great Fair / `great_fair` — mỗi bến có một pha diễn ra phiên chợ, khi đó một nhóm hàng tăng cầu.

Hướng tuyến để tính gió: bến ở hàng bắc là `blue_kiln`, `agar_bay`; hàng giữa là `lantern_wharf`; hàng nam là `lotus_float`, `salt_dune`. Tuyến số 5 chạy ngang, không chịu ảnh hưởng hướng gió.

## 10. Chạm trán và hải chiến

Lựa chọn khi chạm trán (3):

| Tiếng Việt | English | ID |
|---|---|---|
| Thương Lượng | Parley | `enc_parley` |
| Né Tránh | Evade | `enc_evade` |
| Giao Chiến | Fight | `enc_fight` |

Hành động phụ: **Thả Hàng** / Jettison / `jettison` — vứt bớt hàng để tăng cơ hội Né Tránh hoặc Rút Lui.

Thế trận trong hải chiến (3):

| Tiếng Việt | English | ID | Ý nghĩa |
|---|---|---|---|
| Áp Mạn | Close In | `stance_close` | Gây nhiều sát thương, nhận nhiều sát thương, thắng thì thu được hàng. |
| Giữ Tầm | Hold Range | `stance_range` | Cân bằng. |
| Rút Lui | Withdraw | `stance_withdraw` | Giảm sát thương nhận vào, tích dần tiến độ thoát trận. |

Chiêu thức (5 = 2 chung + 3 riêng; mỗi trận người chơi có 3):

| Tiếng Việt | English | ID | Của ai |
|---|---|---|---|
| Loạt Pháo Dồn | Massed Volley | `skill_volley` | Chung |
| Vá Gấp | Quick Patch | `skill_quick_patch` | Chung |
| Màn Khói | Smoke Veil | `skill_smoke_veil` | `captain_mai` |
| Phát Đạn Vàng | Golden Shot | `skill_golden_shot` | `captain_khoi` |
| Mượn Gió | Borrow the Wind | `skill_borrow_wind` | `captain_ba_sau` |

Lối riêng khi gặp trùm: **Dàn Xếp** / Settle by Trade / `enc_settle` — thay chỗ Thương Lượng trong `q_ch2_03`; mở khi cả 5 bến cùng đạt `trust_regular` trở lên. Không tính vào 3 lựa chọn chạm trán thường.

Kết cục của một lần chạm trán hoặc một trận (7):

| Tiếng Việt | English | ID | Đến từ |
|---|---|---|---|
| Qua An Toàn | Passed | `passed` | Thương Lượng, hoặc Né Tránh thành công |
| Thắng | Win | `win` | Thân thuyền địch về 0 |
| Địch Bỏ Chạy | Rout | `rout` | Địch tự rút khỏi trận |
| Thoát | Escape | `escape` | Đầy thước Rút Lui |
| Hết Giờ | Timeout | `timeout` | Trận chạm trần thời gian |
| Thua | Lose | `lose` | Thân thuyền mình về 0; dẫn tới `towed_home` |
| Dàn Xếp | Settled | `settled` | Chỉ với trùm: chọn Dàn Xếp |

Hậu quả khi thua: **Được Kéo Về Bến** / Towed Home / `towed_home` — không có "game over".

## 11. Loại địch (4, gồm 1 trùm)

| Tiếng Việt | English | ID | Phe | Mô tả |
|---|---|---|---|---|
| Ghe Cướp Rạn | Reef Raider | `reef_raider` | `black_wave_band` | Ghe nhỏ rình ở rạn san hô; yếu, hay đi lẻ. |
| Thuyền Sóng Đen | Black Wave Cutter | `black_wave_cutter` | `black_wave_band` | Thuyền cướp tiêu chuẩn của bang, buồm nhuộm đen. |
| Thuyền Hộ Thương Sao Đồng | Copper Star Enforcer | `copper_star_enforcer` | `copper_star_house` | Thuyền bọc đồng "bảo vệ tuyến hàng", chặn đường thương nhân nhỏ. |
| Soái Thuyền Sóng Đen | Black Wave Flagship | `black_wave_flagship` | `black_wave_band` | **Trùm.** Soái thuyền của Chúa Sóng, chỉ xuất hiện trong nhiệm vụ `q_ch2_03`. |

## 12. Chương truyện, nhiệm vụ, khế ước

Chương (2):

| Tiếng Việt | English | ID | Số nhiệm vụ |
|---|---|---|---|
| Chương 1: Sổ Gió Của Cụ | Chapter 1: The Old Captain's Ledger | `ch1` | 3 |
| Chương 2: Bóng Sóng Đen | Chapter 2: Shadow of the Black Wave | `ch2` | 3 |

Nhiệm vụ cốt truyện (6): ID cố định `q_ch1_01`, `q_ch1_02`, `q_ch1_03`, `q_ch2_01`, `q_ch2_02`, `q_ch2_03`. Tên và nội dung do BA-2 viết. `q_ch1_01` gắn với hướng dẫn. `q_ch2_03` là hồi kết, có **hai kết thúc ngang giá trị**: đánh thắng Chúa Sóng (`win`) hoặc dàn xếp bằng chữ tín (`settled`).

Chế độ sau khi xong chiến dịch: **Buôn Tự Do** / Free Trade / `free_trade` — chơi tiếp không giới hạn để nâng Gia Sản.

Mẫu khế ước lặp lại (4):

| Tiếng Việt | English | ID | Mô tả |
|---|---|---|---|
| Giao Hàng | Delivery | `contract_deliver` | Chở hàng được giao sẵn tới bến khác. |
| Thu Mua | Procurement | `contract_procure` | Tự tìm mua một lượng hàng và mang về. |
| Hàng Gấp | Rush Order | `contract_rush` | Giao hàng với hạn chót ngắn, thưởng cao. |
| Ký Gửi | Consignment | `contract_consign` | Chở hàng hộ không cần vốn; lưới an toàn khi cạn tiền. |

## 13. Màn hình (12) và lớp phủ (4)

| Tiếng Việt | English | ID |
|---|---|---|
| Màn hình tiêu đề | Title | `screen_title` |
| Chọn thuyền trưởng | Captain Select | `screen_captain_select` |
| Bến cảng | Port | `screen_port` |
| Chợ Bến | Market | `screen_market` |
| Xưởng Thuyền | Shipyard | `screen_shipyard` |
| Hội Quán | Guild Hall | `screen_guild_hall` |
| Hải đồ | Sea Map | `screen_sea_map` |
| Hành trình | Voyage | `screen_voyage` |
| Chạm trán | Encounter | `screen_encounter` |
| Hải chiến | Battle | `screen_battle` |
| Kết quả trận | Battle Result | `screen_result` |
| Sổ Gió | Ledger | `screen_ledger` |

| Lớp phủ | English | ID |
|---|---|---|
| Hội thoại | Dialogue | `overlay_dialogue` |
| Hướng dẫn | Tutorial | `overlay_tutorial` |
| Lịch Gió Mùa | Almanac | `overlay_almanac` |
| Tạm dừng và cài đặt | Pause and Settings | `overlay_settings` |

## 14. Token giao diện (biến CSS; giá trị do DS-ART quyết định)

DS-UX chỉ tham chiếu **tên**; DS-ART gán **giá trị**. Tên theo thói quen của các playable hiện có. Không ai thêm token ngoài danh sách này.

`--bg`, `--bg2`, `--panel`, `--panel-hi`, `--line`, `--text`, `--muted`, `--accent`, `--accent-dark`, `--good`, `--bad`, `--warn`, `--font`.

## 15. Bảng đếm (PLAN.md phải khớp bảng này)

| Hạng mục | Số lượng |
|---|---|
| Bến cảng | 5 |
| Tuyến đường biển | 7 |
| Dịch vụ tại bến | 3 |
| Hàng hoá | 10 |
| Nhóm hàng | 3 |
| Thuyền | 3 |
| Chỉ số thuyền | 4 |
| Nhánh nâng cấp | 4 (× 3 cấp) |
| Thuyền trưởng | 3 |
| Nhân vật phụ chủ chốt | 4 |
| Phe phái | 4 |
| Loại địch | 4 (gồm 1 trùm) |
| Tiền tệ | 1 |
| Bậc Chữ Tín | 4 |
| Pha mùa gió | 3 |
| Lựa chọn chạm trán | 3 |
| Thế trận | 3 |
| Chiêu thức | 5 |
| Chương | 2 |
| Nhiệm vụ cốt truyện | 6 |
| Mẫu khế ước | 4 |
| Màn hình | 12 |
| Lớp phủ | 4 |
| Token giao diện | 13 |
| Kết cục chạm trán và trận | 7 |
| Kết thúc chiến dịch | 2 |
| Hiệu ứng âm thanh | 12 |

## 16. Hiệu ứng âm thanh (12)

Tổng hợp bằng Web Audio, không file. Công thức và thời điểm phát: `design/AUDIO_DIRECTION.md`.

| ID | Dùng cho |
|---|---|
| `sfx_tap` | Bấm nút |
| `sfx_buy` | Mua hàng |
| `sfx_sell` | Bán hàng |
| `sfx_trust` | Chữ Tín tăng, lên bậc |
| `sfx_cast_off` | Nhổ neo |
| `sfx_dock` | Cập bến |
| `sfx_cannon` | Bắn pháo |
| `sfx_hit` | Trúng đạn |
| `sfx_skill` | Dùng chiêu |
| `sfx_win` | Thắng, khép truyện |
| `sfx_lose` | Thua |
| `sfx_deny` | Thao tác bị từ chối |

## 17. Khoá chữ có tên riêng đã duyệt

Chỉ là khoá chữ, không phải ID thực thể. Mọi khoá chữ khác do chủ file chữ đặt theo quy ước của TL.

| Khoá | Nội dung |
|---|---|
| `name.game_title` | Haggle Harbor, giống nhau ở 7 ngôn ngữ |
| `name.ledger` | Ledger / Sổ Gió |
| `guild.rumor.high` | Tin đồn: một bến đang mua giá cao |
| `guild.rumor.low` | Tin đồn: một mặt hàng đang rẻ ở một bến |
| `guild.rumor.fair` | Tin đồn: sắp có Phiên Chợ Lớn |
| `guild.rumor.contract` | Tin đồn: Hội Quán một bến đang treo khế ước |
