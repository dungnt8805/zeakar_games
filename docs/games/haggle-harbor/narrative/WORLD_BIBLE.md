# WORLD_BIBLE — Quần đảo Vạn Triều

> Chủ: BA-2. Tài liệu nền cho người viết chữ, vẽ hình và làm âm thanh. Không có gì ở đây hiện thẳng trong game: chữ hiện trong game chỉ nằm ở `DIALOGUE_SCRIPT.md` và `design/UI_COPY.md`. Mọi thứ là hư cấu và nguyên bản.

## 1. Thế giới trong mười dòng

Vạn Triều là một vòng năm bến quanh vùng biển nông. Phía bắc là rạn san hô và núi rừng, phía nam là đầm sen và cồn cát. Không có vua, không có quân đội. Thứ giữ cho thuyền bè đi lại được là **Hải Ước** (the Sea Pact): ai giữ lời thì bến nào cũng đón, ai gặp nạn thì thuyền nào cũng kéo về. Hải Ước vốn chỉ là lời hứa miệng. Nhiều năm gần đây người ta bắt đầu tin giấy tờ và tiền bọc lót hơn tin nhau, thế là lời hứa miệng cứ mòn dần.

Trò chơi kể chuyện một người đi trả nợ cũ, và nhờ trả nợ mà người ta tin nhau trở lại.

## 2. Cụ thuyền trưởng và năm món nợ

"Cụ thuyền trưởng" (the old captain) là người ghi cuốn sổ. Không ai nói cụ là họ hàng của người chơi. Cụ giỏi đọc gió, dở đúng giờ, và hễ trễ là đổ tại gió. Cụ không phải anh hùng: cụ là người tốt hay lỡ hẹn, và biết điều đó. Cụ mất vì tuổi già, trước khi truyện bắt đầu; không có bí ẩn nào quanh cái chết. Mỗi trang sổ ghi một món nợ ân tình:

| # | Nợ ai | Nợ gì | Trả trong |
|---|---|---|---|
| 1 | Cô Sen, `lotus_float` | Một bữa cơm, một câu xin lỗi | `q_ch1_01` |
| 2 | Thợ muối, `salt_dune` | Sáu bao nếp họ cho mượn lúc chính họ đang đói | `q_ch1_02` |
| 3 | Thợ lò, `blue_kiln` | Sáu chiếc chiếu, trễ hai mươi năm | `q_ch1_03` |
| 4 | Dân `agar_bay` | Bốn món gốm lam cụ ngồi lên làm vỡ | `q_ch2_01` |
| 5 | Chúa Sóng | Một lời xin lỗi và một chỗ trên ghe | `q_ch2_03` |

Cụ còn thiếu Ông Tư Đèn một ván cờ, nhưng cái đó không ghi trong sổ.

## 3. Sự thật phía sau

1. Hồi trẻ, cụ thuyền trưởng và Chúa Sóng là anh em kết nghĩa, đi chung một ghe. Một mùa bão, người em kẹt lại trên rạn. Cụ thuyền trưởng thề sẽ quay lại, bị bão giữ một đêm, tới nơi thì rạn trống không.
2. Người em tự đóng bè thoát ra, tin rằng lời hứa không đáng gì, rồi treo buồm đen và lập Bang Sóng Đen. Ông ta cướp hàng, không hại người, và luôn thả thuyền đi: ông ta biết cảm giác bị bỏ lại giữa biển.
3. Quầy hộ thương của Thương Hội Sao Đồng lén trả tiền cho Sóng Đen chặn tuyến phía bắc, rồi bán "bảo vệ" cho tiểu thương. Cả nhà chủ Sao Đồng không biết; họ chỉ thấy con số đẹp và không hỏi thêm. Không có nhân vật phản diện riêng cho việc này: thủ phạm là một cái quầy và thói quen không hỏi.
4. Manh mối là thuốc nhuộm đen mua tại Thành Gốm Lam. Cậu Ba Đồng lần theo sổ sách nhà mình và tự nhận lỗi.
5. Ba bến ký lại Hải Ước, quầy hộ thương đóng cửa, Sóng Đen mất nguồn tiền. Chúa Sóng nhận canh rạn sau khi nghe đọc trang sổ cuối. Người chơi tới được câu chuyện ấy bằng một trong hai cách: đánh thắng, hoặc được cả năm bến đứng ra bảo đảm. Hai cách dẫn tới cùng một kết.

## 4. Sau khi hết truyện (`free_trade`)

Chúa Sóng canh rạn, nhưng biển vẫn có chạm trán: vài ghe Sóng Đen chưa nghe tin hoặc chưa chịu đổi nghề, vài người hộ thương mất việc vẫn đi thu phí với tập biên nhận cũ. Vì vậy ba loại địch thường tiếp tục xuất hiện và câu chào giữ nguyên. Soái thuyền không xuất hiện lại.

## 5. Phe phái

| ID | Muốn gì | Cư xử | Hình ảnh gợi ý | Không được |
|---|---|---|---|---|
| `silver_net_guild` | Buôn nhỏ mà sống được | Ồn ào, thẳng tính, cho mượn không ghi sổ | Lưới phơi, nhà bè, muối trắng | Thành người nghèo đáng thương |
| `copper_star_house` | Mọi tuyến hàng chạy qua tay mình | Lịch sự, biên nhận đủ ba bản | Bọc đồng, men lam, đồ đạc ngăn nắp | Thành phe ác toàn tập |
| `lantern_wardens` | Ai ra khơi cũng về được | Ít lời, thức khuya, kéo thuyền không lấy tiền | Đèn lồng, dây kéo, áo mưa | Thành quân đội |
| `black_wave_band` | Tiền dễ, và được ai đó sợ | Hung hăng mà vụng, lễ phép khi cướp | Buồm nhuộm đen, thuốc nhuộm lem tay | Giết người, bắt cóc, dùng đầu lâu xương chéo |

## 6. Bến

| ID | Một câu | Âm thanh | Dân ở đây hay nói về |
|---|---|---|---|
| `lantern_wharf` | Nơi đèn không tắt vì luôn có người chưa về | Dây buồm, đèn khua nhẹ | Gió ngày mai |
| `lotus_float` | Cả làng dập dềnh; hàng xóm đổi chỗ sau mỗi trận gió | Mái chèo, tiếng rao | Ai nợ ai bữa cơm |
| `salt_dune` | Nắng loá, người nói ít vì mặn miệng | Gió cát, cào muối | Muối năm nay trắng cỡ nào |
| `blue_kiln` | Khói lò, mùi quế, chén nào cũng có tên người nặn | Lửa lò, gốm khua | Mẻ gốm hỏng nổi tiếng nhất |
| `agar_bay` | Sương dày tới mức thuyền gõ chuông chào nhau | Chuông xa, nước nhỏ giọt | Trầm thật, trầm giả |

## 7. Nhân vật phụ

| ID | Là ai | Giọng | Muốn | Thay đổi |
|---|---|---|---|---|
| `npc_keeper_tu` | Bạn già của cụ thuyền trưởng, giữ hải đăng, lo cho người khác nhiều hơn mức cần | Chậm, ấm, đùa khô | Mọi thuyền về bến | Hết đợi cụ thuyền trưởng, có người chơi cờ cùng |
| `npc_broker_sen` | Chủ Hội Quán làng nổi, nhớ mọi món nợ của mọi người trừ của mình | Nhanh, thẳng, hay cười | Các bến tin nhau lại | Từ đòi nợ thành người đi gom chữ ký |
| `npc_heir_dong` | Người thừa kế trẻ tuổi, chưa từng bị ai bắt giữ lời | Kênh kiệu, dễ ngượng, câu bỏ lửng | Được người ta nể thật | Thua cược, nhận lỗi trước mọi người |
| `npc_wave_lord` | Người em kết nghĩa bị trễ một đêm | Gầm gừ, ngắn, giấu cảm xúc bằng chuyện gió | Một lời xin lỗi, nhưng không chịu nói ra | Từ người chặn đường thành người canh đường |

## 8. Thuyền trưởng

Ba người là ba cách chơi, không phải ba cốt truyện. Không ai được gọi là con cháu của cụ thuyền trưởng.

| ID | Vì sao ra khơi | Dáng vẻ |
|---|---|---|
| `captain_mai` | Quen hết bạn hàng của ba bến phía nam, muốn quen nốt hai bến phía bắc | Trẻ, nhanh, tay chống hông, khăn vắt vai |
| `captain_khoi` | Rời Đội Tuần Đèn vì muốn có lúc được cập bến | Vạm vỡ, đứng thẳng, nói ít |
| `captain_ba_sau` | Về hưu ba tháng thì chán | Nhỏ người, nón rộng, mắt luôn nhìn trời |

## 9. Quy tắc giọng kể

- Đùa dựa vào tính người, không dựa vào hoàn cảnh nghèo, ngoại hình, giọng nói hay giới.
- Hải tặc luôn cướp hàng và thả người. Không ai chết, không máu, không rượu, không cờ bạc ăn tiền (thua cược thì bao chè).
- Không nhắc tôn giáo, nhân vật lịch sử, địa danh, quốc gia hay trang phục nghi lễ có thật.
- Không giảng đạo lý. Khi tới chỗ cảm động, để nhân vật đánh trống lảng.
- Không "người được chọn", không lời nguyền, không kho báu cổ. Cái quý nhất truyện này là một chỗ ngồi trên ghe.
