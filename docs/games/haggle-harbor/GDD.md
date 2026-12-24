# GDD — Haggle Harbor

> Tài liệu một trang. Tên và ID: `GLOSSARY.md`. Phạm vi, mốc, phân việc: `PLAN.md`. Chi tiết từng tính năng: `features/<slug>/design.md`. Mọi đường dẫn tính từ `docs/games/haggle-harbor/`.

## 1. Tựa và khẩu hiệu

**Haggle Harbor** (slug `haggle-harbor`; tựa giữ nguyên ở cả 7 ngôn ngữ)
*"Read the wind, keep your word, trade your way across the isles."* — *"Đọc gió, giữ chữ tín, buôn khắp Vạn Triều."*

Đây là game **nguyên bản** thuộc thể loại buôn bán đường biển casual. Chỉ kế thừa cơ chế chung của thể loại (mua rẻ bán đắt, nâng cấp thuyền, hải chiến, dịch vụ bến cảng, nhiệm vụ). Không dùng lại tên, nhân vật, cốt truyện, bản đồ, danh sách thuyền/hàng/nhiệm vụ, lời thoại, bố cục giao diện, hình ảnh hay âm nhạc của bất kỳ game nào khác, và không ai trong nhóm đi tìm nội dung game khác để phỏng theo.

## 2. Người chơi được là ai

Một thuyền trưởng trẻ thừa kế chiếc ghe nhỏ và cuốn sổ ghi gió (Sổ Gió / Ledger) của một cụ thuyền trưởng. Từ một người lạ ở mọi bến, bạn trở thành thương nhân mà cả quần đảo tin lời: biết gió nào đưa thuyền nhanh, bến nào sắp họp phiên chợ lớn, và lời hứa nào phải giữ.

## 3. Đối tượng và nền tảng

- **Đối tượng:** khách ghé trang game web của studio, chơi thử không cần cài đặt hay đăng nhập; thích game quản lý nhẹ nhàng; đủ 7 ngôn ngữ của trang (en, vi, zh, fr, th, ja, ko). Tiếng Anh là bản gốc; sáu bản còn lại do AI dịch. [ASSUMPTION]
- **Nền tảng:** mini game chạy trong trình duyệt, nhúng bằng iframe ở trang `/play/haggle-harbor/` như các playable khác. **Không Godot, không bản di động, không cửa hàng ứng dụng.**
- **Bố cục:** một giao diện co giãn cho cả hai hướng, không khoá dọc. Lý do một dòng: game là danh sách và nút bấm nên xếp lại được bằng CSS grid: cột đơn trên điện thoại cầm dọc, hai cột (cảnh bên trái, bảng thao tác bên phải) khi khung rộng hơn tỉ lệ 5:4.
- **Điều khiển:** chuột và bàn phím trên máy tính, chạm trên điện thoại; mọi thao tác làm được bằng một lần bấm hoặc chạm, không kéo thả, không cần bàn phím.
- **Nhịp chơi:** vào game và làm chuyến buôn đầu tiên trong chưa đầy 1 phút; người chơi đi thẳng theo truyện xong Chương 1 trong khoảng 8–12 phút và cả chiến dịch trong khoảng 25–40 phút (số mô phỏng của BA-1; ngắn hơn mục tiêu 15–20 phút mỗi chương đặt ban đầu, đã chấp nhận); chiến dịch được lưu, chơi tiếp qua nhiều phiên, rồi Buôn Tự Do không giới hạn.
- **Công nghệ:** HTML, CSS, JavaScript thuần, không thư viện, không bước build, không file ảnh hay âm thanh (vẽ bằng SVG/canvas, âm thanh tổng hợp). Chi tiết ở PLAN mục 9.

## 4. Trụ cột thiết kế

1. **Mỗi chuyến đi là một quyết định, không phải một phép tính.** Gió, phiên chợ và hạn khế ước khiến tuyến tốt nhất hôm nay khác hôm qua.
2. **Chữ tín quý hơn tiền.** Tiền mua được thuyền; chỉ Chữ Tín mở được giá tốt, mua chịu, cốt truyện, và cả một cách khép truyện không cần nổ súng.
3. **Thông tin là hàng hoá.** Người chơi chỉ biết giá ở bến mình đã ghé hoặc nghe tin đồn; cuốn Sổ ghi lại tất cả.
4. **Không bao giờ bị phạt đến mức bỏ chơi.** Thua trận không mất game; cạn tiền luôn có đường gỡ; đóng thẻ trình duyệt không mất tiến độ.
5. **Ấm áp, tươi sáng, có duyên.** Hải tặc cướp hàng chứ không giết người; đối thủ kênh kiệu chứ không tàn ác.

## 5. Vòng lặp cốt lõi

- **Một phút:** xem giá ở Chợ Bến → mua hàng → mở Hải đồ, xem gió → chọn bến → hành trình vài giây (có thể chạm trán) → cập bến, bán hàng, thấy lãi.
- **Một phiên (khoảng 10–20 phút):** 8–15 chuyến; hoàn thành 2–4 khế ước; lên bậc Chữ Tín ở một bến; mua một nâng cấp hoặc đổi thuyền; xong một nhiệm vụ cốt truyện.
- **Dài hạn (lưu lại):** mở đủ 5 bến, đạt bậc Người Nhà ở từng bến, hoàn thành 2 chương và khép chuyện Sóng Đen theo một trong hai cách (đánh thắng hoặc dàn xếp); sau đó vào chế độ Buôn Tự Do để đẩy Gia Sản lên bảng xếp hạng.

## 6. Cơ chế tạo khác biệt

**A. Lịch Gió Mùa (`monsoon-almanac`).** Thời gian trôi theo ngày, xoay vòng qua 3 pha gió. Mỗi pha đổi số ngày đi của từng tuyến theo hướng bắc–nam, đổi mức rủi ro trên biển, và kích hoạt Phiên Chợ Lớn ở những bến nhất định (một nhóm hàng tăng cầu). Người chơi luôn thấy pha hiện tại, số ngày còn lại và pha kế tiếp, nên đây là công cụ lập kế hoạch chứ không phải may rủi.

**B. Chữ Tín và Khế Ước (`trust-contracts`).** Mỗi bến có thang Chữ Tín 4 bậc riêng. Chữ Tín tăng khi giao khế ước đúng hạn và buôn bán ở bến đó; giảm khi lỡ hẹn hoặc trả nợ trễ. Bậc cao mở: giá tốt hơn, khế ước lớn hơn, **mua chịu** (lấy hàng trước, trả sau trong hạn), nâng cấp cao ở Xưởng Thuyền. Khi người chơi cạn vốn và khoang trống, Hội Quán luôn có khế ước Ký Gửi không cần vốn.

**C. Chạm trán ba ngả và Thả Hàng (`sea-encounters`, `naval-combat`).** Gặp thuyền lạ, người chơi chọn Thương Lượng, Né Tránh hoặc Giao Chiến. Khoang càng đầy thuyền càng chậm, nên có thể Thả Hàng để thoát: hàng hoá vừa là lợi nhuận vừa là gánh nặng. Hải chiến là trận 1 đấu 1 bán tự động dài tối đa khoảng 45 giây: pháo tự bắn theo nhịp nạp, người chơi đổi giữa 3 thế trận và bấm 3 chiêu (2 chiêu chung, 1 chiêu riêng của thuyền trưởng). Thua thì Được Kéo Về Bến: mất một phần hàng và tiền, không mất thuyền, không "game over". Trận nhanh nhất (Ghe Cướp Rạn) có trung vị khoảng 17,5 giây, các trận khác khoảng 22–34 giây.

**Vì sao có trùm, và vì sao không bắt buộc phải đánh.** Chúa Sóng là hồi kết của mối đe doạ xuyên suốt Chương 2, cho chiến dịch một điểm dừng rõ ràng. Nhưng đây là game buôn bán, nên nhiệm vụ cuối `q_ch2_03` có **hai kết thúc ngang giá trị**: đánh thắng Soái Thuyền (`win`), hoặc Dàn Xếp (`settled`) khi cả 5 bến cùng đạt bậc Khách Quen trở lên, tức là cả quần đảo đứng ra bảo đảm cho mình. Không kết nào bị coi là kết phụ; thua trùm không mất hàng, không mất tiền, đánh lại bao nhiêu lần cũng được.

**D. Sổ Gió (`ui-shell`, `port-services`).** Cuốn sổ (Ledger) là giao diện trung tâm: giá đã thấy ở từng bến kèm ngày ghi, tin đồn nghe ở Hội Quán, khế ước đang nhận, nợ mua chịu, tiến độ cốt truyện.

Quy tắc cố định cho mọi tài liệu sau: một thuyền tại một thời điểm; một loại tiền (`tide_coin`); mỗi ngày trên biển tốn phí duy trì thuyền; không có giới hạn thời gian tổng của game; không có trạng thái bế tắc; game không có đồng hồ thời gian thực (không gì trôi khi người chơi đứng yên, trừ trong hải chiến); tự lưu khi nhổ neo (ghi trạng thái trước khi nhổ neo, nên tải lại giữa biển không đổi được vận may), sau mỗi giao dịch, khi cập bến, và ngay khi kết thúc chiến dịch được quyết định.

## 7. Giọng điệu và thế giới

**Quần đảo Vạn Triều** là vùng biển hư cấu lấy cảm hứng từ đời sống sông nước Việt Nam và Đông Nam Á: làng nổi, ruộng muối, lò gốm, hải đăng treo đèn lồng. Các bến từng buôn bán với nhau theo **Hải Ước** (the Sea Pact), lời hứa truyền miệng rằng ai giữ chữ tín thì bến nào cũng đón. Nay Thương Hội Sao Đồng mua dần các tuyến hàng, Bang Sóng Đen quấy phá vùng rạn phía bắc, tiểu thương bỏ nghề. Một cụ thuyền trưởng để lại cho người chơi cuốn sổ ghi gió cùng những "món nợ ân tình" chưa trả ở từng bến. Chương 1 là hành trình trả những món nợ ấy và học nghề; Chương 2 lần ra kẻ đứng sau Sóng Đen và kết thúc khi người chơi đối mặt Chúa Sóng: hạ Soái Thuyền, hoặc để năm bến cùng đứng ra dàn xếp. Giọng kể: gần gũi, dí dỏm, câu rất ngắn (vì phải dịch ra 7 ngôn ngữ), phù hợp mọi lứa tuổi.

## 8. Chỉ mục tính năng

Trạng thái: `idea` → `designed` → `in-dev` → `done`. Vai trò: BA-1 (kinh tế), BA-2 (chiến đấu và nội dung), DS-UX, DS-ART, DS-FEEL, TL (tech lead). QA là vai trò độc lập, không sở hữu tính năng; cổng chất lượng ở `qa/QUALITY_GATES.md`.

| Tính năng | Slug | Ưu tiên | Trạng thái | Vai trò sở hữu |
|---|---|---|---|---|
| Chợ và giá cả (cung cầu, mua bán, khoang hàng) | `trading-market` | MVP | designed | BA-1 |
| Lịch Gió Mùa (ngày, 3 pha, Phiên Chợ Lớn) | `monsoon-almanac` | MVP | designed | BA-1 |
| Chữ Tín và Khế Ước (4 bậc, 4 mẫu khế ước, mua chịu) | `trust-contracts` | MVP | designed | BA-1 |
| Thuyền và nâng cấp (3 thuyền, 4 nhánh × 3 cấp, sửa chữa) | `ships-upgrades` | MVP | designed | BA-1 |
| Hải đồ và hành trình (7 tuyến, số ngày, phí duy trì) | `voyage-map` | MVP | designed | BA-1 |
| Dịch vụ bến (bến cảng, tin đồn, mở khoá bến, Gia Sản) | `port-services` | MVP | designed | BA-1 |
| Chạm trán trên biển (3 lựa chọn, Thả Hàng, bảng gặp địch) | `sea-encounters` | MVP | designed | BA-2 |
| Hải chiến (thế trận, chiêu, 4 loại địch, thắng thua) | `naval-combat` | MVP | designed | BA-2 |
| Cốt truyện và nhiệm vụ (2 chương, 6 nhiệm vụ, 2 kết thúc, Buôn Tự Do) | `story-quests` | MVP | designed | BA-2 |
| Thuyền trưởng (3 người, sở trường, chiêu riêng) | `captains` | MVP | designed | BA-2 |
| Hướng dẫn người chơi mới | `onboarding-tutorial` | MVP | designed | BA-2 |
| Khung giao diện (bố cục co giãn, điều hướng, Sổ, 12 màn hình, 4 lớp phủ) | `ui-shell` | MVP | designed | DS-UX |
| Phong cách hình ảnh (bảng màu, hình SVG/canvas, ảnh bìa) | `visual-style` | MVP | designed | DS-ART |
| Âm thanh và phản hồi (12 hiệu ứng tổng hợp, chuyển động, trình diễn trận) | `audio-feedback` | MVP | designed | DS-FEEL |
| Lưu game và cài đặt (localStorage, đồng bộ tài khoản của trang) | `save-settings` | MVP | idea | TL |
| Đa ngôn ngữ (7 ngôn ngữ, tham số `?lang=`) | `localization` | MVP | idea | TL |
| Tích hợp trang web (đăng ký game, trang giới thiệu, bảng xếp hạng) | `site-integration` | MVP | idea | TL |
| Thành tựu | `achievements` | v1.0 | idea | BA-2 |
| Nhạc nền | `music` | v1.0 | idea | DS-FEEL |
| Vùng biển mới (bến thứ 6, Chương 3) | `new-waters` | v1.0 | idea | BA-2 |
| Thuyền viên chuyên môn | `officers-crew` | later | idea | BA-2 |
| Đội thuyền nhiều chiếc | `fleet-management` | later | idea | BA-1 |
| Đầu tư vào bến | `port-investment` | later | idea | BA-1 |

Đã có `design.md` cho 14 tính năng MVP của BA và DS (`designed`); 3 tính năng của TL còn `idea` cho tới khi TL viết xong. Tính năng v1.0 và later chỉ giữ chỗ trong bảng.

## 9. Ngoài phạm vi (dứt khoát)

- Godot, ứng dụng di động, phát hành lên cửa hàng, quảng cáo hay mua bán trong game.
- Nhiều người chơi, PvP, máy chủ riêng cho game (chỉ dùng lưu và bảng xếp hạng sẵn có của trang).
- Đội thuyền, thuyền viên, ngân hàng và vay lãi, đầu tư bến, chế tạo hàng.
- Hải chiến nhiều thuyền, điều khiển thuyền tự do, bản đồ thế giới mở.
- File ảnh, file âm thanh, phông chữ tải về, thư viện bên ngoài, lồng tiếng, nhạc nền, hoạt cảnh.
- Tiến trình theo thời gian thực hoặc khi vắng mặt, thông báo đẩy, phần thưởng hằng ngày.
- Chương 3 trở đi, bến thứ 6 trở đi.
- Mọi nội dung lấy từ game khác hoặc địa danh, nhân vật có thật.
