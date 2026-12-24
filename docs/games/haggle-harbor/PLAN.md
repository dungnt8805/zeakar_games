# PLAN — Haggle Harbor

> Đọc kèm `GDD.md` (thiết kế một trang) và `GLOSSARY.md` (tên và ID). Khi ba file mâu thuẫn: GLOSSARY thắng về tên/ID/số lượng, GDD thắng về ý đồ thiết kế, PLAN thắng về phạm vi và phân việc. Đường dẫn tài liệu tính từ `docs/games/haggle-harbor/`; đường dẫn code tính từ gốc repo.

## 1. Mục tiêu của lượt này

Một **mini game web chơi được trọn vẹn**: từ màn hình tiêu đề đến hết Chương 2 rồi vào Buôn Tự Do, chạy trong iframe của trang `/play/haggle-harbor/` trên máy tính và trình duyệt điện thoại, đủ 7 ngôn ngữ, có lưu chiến dịch. Hình ảnh ở mức khối màu và hình vẽ đơn giản là chấp nhận được. Không ước lượng theo lịch; tiến độ đo bằng mốc và tiêu chí thoát.

Slug `haggle-harbor` đã kiểm tra: chưa có trong `public/playable/` và `src/site/data/arcade.ts`. Tựa "Haggle Harbor" đã tìm trên web ngày 2026-12-23: không thấy game nào trùng tên (gần nhất là "Haggle Horror" và "Haggle Battle", khác tên và khác thể loại); chưa tra nhãn hiệu.

## 2. Phạm vi MVP — số lượng cứng

Không ai được tăng các con số này. Muốn thêm: ghi `[ĐỀ XUẤT]` trong tài liệu của mình, PM quyết.

| Hạng mục | Số lượng | Ghi chú |
|---|---|---|
| Bến cảng | 5 | 3 mở từ đầu, 1 mở trong Chương 1, 1 mở đầu Chương 2 |
| Tuyến đường biển | 7 | Đồ thị cố định trong GLOSSARY |
| Dịch vụ tại bến | 3 | Chợ Bến, Xưởng Thuyền, Hội Quán; bến nào cũng có đủ 3 |
| Hàng hoá | 10 | Mỗi bến sản xuất 2 |
| Nhóm hàng | 3 | |
| Thuyền | 3 | Sở hữu 1 chiếc tại một thời điểm |
| Chỉ số thuyền | 4 | |
| Nhánh nâng cấp | 4 (× 3 cấp) | Tổng 12 bước, dùng chung cho mọi thuyền |
| Thuyền trưởng | 3 | Khác nhau ở một sở trường và một chiêu riêng |
| Nhân vật phụ chủ chốt | 4 | |
| Phe phái | 4 | Chỉ là bối cảnh |
| Loại địch | 4 (gồm 1 trùm) | Hải chiến luôn là 1 đấu 1 |
| Tiền tệ | 1 | `tide_coin` |
| Bậc Chữ Tín | 4 | Tính riêng từng bến |
| Pha mùa gió | 3 | |
| Lựa chọn chạm trán | 3 | Cộng hành động phụ Thả Hàng |
| Thế trận | 3 | |
| Chiêu thức | 5 | 2 chung + 3 riêng; mỗi trận có 3 |
| Chương | 2 | |
| Nhiệm vụ cốt truyện | 6 | 3 mỗi chương; `q_ch2_03` có 2 kết thúc |
| Mẫu khế ước | 4 | Sinh lặp lại từ mẫu |
| Màn hình | 12 | |
| Lớp phủ | 4 | Hội thoại, hướng dẫn, Lịch Gió Mùa, tạm dừng và cài đặt |
| Token giao diện | 13 | |
| Kết cục chạm trán và trận | 7 | `passed`, `win`, `rout`, `escape`, `timeout`, `lose`, `settled` |
| Kết thúc chiến dịch | 2 | Thắng trùm hoặc dàn xếp bằng Chữ Tín; ngang giá trị |
| Hiệu ứng âm thanh | 12 | |

Giới hạn nội dung khác (vì mọi chữ phải dịch ra 7 ngôn ngữ):
- Lời thoại: mỗi câu tối đa 120 ký tự ở bản tiếng Anh. Trần khoá nội dung của BA-2 là 87 (đã gồm phần thêm cho kết thúc dàn xếp), theo `narrative/DIALOGUE_SCRIPT.md`.
- Tin đồn ở Hội Quán: sinh từ tối đa 4 mẫu câu có chỗ điền tên bến và tên hàng.
- Hướng dẫn: tối đa 6 bước, gắn với nhiệm vụ `q_ch1_01`, bỏ qua được.
- Tổng số khoá chữ của cả game: không quá **345** khoá cho mỗi ngôn ngữ (nâng từ 320 để chứa kết thúc dàn xếp). Cách chia: `design/UI_COPY.md` mục đầu.
- Âm thanh: không nhạc nền; đúng 12 hiệu ứng trong GLOSSARY mục 16, tổng hợp bằng Web Audio, không file âm thanh. Âm thanh là phần bắt buộc, không nằm trong danh sách cắt.
- Hình ảnh: không file ảnh; tất cả là SVG nội tuyến, CSS hoặc vẽ canvas.
- Dung lượng: toàn bộ thư mục game không quá 300 KB nén gzip và 750 KB chưa nén (thay trần 400 KB sau khi đo code thật; máy chủ có nén). Chia theo luồng: `tech/ARCHITECTURE.md` mục 10.

Thời lượng (theo mô phỏng của BA-1 ở `balance/ECONOMY_TABLES.md`, người chơi vừa sức đi thẳng theo truyện): chuyến buôn đầu tiên trong chưa đầy 1 phút; Chương 1 khoảng 8–12 phút; cả chiến dịch khoảng 25–40 phút; Buôn Tự Do không giới hạn. Mục tiêu ban đầu là 15–20 phút mỗi chương; đã chấp nhận con số ngắn hơn thay vì kéo dài bằng cách bắt cày.

## 3. Mốc và tiêu chí thoát

Mỗi tiêu chí phải kiểm được bằng thao tác thủ công trong trình duyệt hoặc test tự động chạy bằng Node không cần giao diện.

**QA là vai trò độc lập.** Một mốc chỉ được coi là xong khi các gate tương ứng ở `qa/QUALITY_GATES.md` có trạng thái PASS trong `qa/GATE_STATUS.md`. Các gạch đầu dòng dưới mỗi mốc là tóm tắt ý đồ; cách đo và ngưỡng chính xác nằm ở gate. Gate chạy theo thứ tự G0 → G7; khi thứ tự của mốc và của gate lệch nhau thì theo gate.

| Mốc | Gate phải PASS |
|---|---|
| M0 | G0 (nhất quán thiết kế), G1 (kiến trúc và hợp đồng) |
| M1 | G2 (khung lõi) |
| M2 | G3 (cả 10 luồng dev) |
| M3 | G4 (ghép nối và chơi trọn), G5 (cân bằng trên code thật) |
| M4 | G6 (ngôn ngữ, tiếp cận, hiệu năng, co giãn), G7 (lên trang và phát hành) |

Năm khung kiểm bắt buộc: 318×478 (iframe thật trên điện thoại dọc 360×640), 360×640, 740×312 (iframe thật trên điện thoại ngang), 740×360, 1280×720.

**M0 — Tài liệu nền.** Xong khi:
- Tồn tại đủ 17 file `features/<slug>/design.md` của tính năng MVP và mọi file ở mục 7.
- Mọi ID xuất hiện trong các tài liệu đều có trong GLOSSARY; mọi mục GLOSSARY phần 2–12 đều có số liệu cân bằng ở tài liệu của BA.
- TL đã chốt `tech/DATA_SCHEMA.md` và bảng phân luồng dev không trùng file.

**M1 — Bộ khung chạy được.** Xong khi:
- Mở `public/playable/haggle-harbor/index.html?lang=vi` → tiêu đề → chọn thuyền trưởng → Bến Lồng Đèn → mua 1 mặt hàng → đi tới một bến khác → bán → số tiền thay đổi đúng.
- Dữ liệu bến, hàng, thuyền, tuyến nằm trong module dữ liệu riêng, không viết cứng trong code giao diện.
- Tải lại trang: tiền, khoang hàng, vị trí, ngày đều giữ nguyên; mọi khoá localStorage bắt đầu bằng `milaan.haggleHarbor.`.
- Đổi `?lang=` giữa `en` và `vi` thì mọi chữ trên các màn hình đã có đổi theo; giá trị `lang` lạ rơi về `en`.
- Dùng được ở cả năm khung kiểm (318×478, 360×640, 740×312, 740×360, 1280×720); không có lỗi trong console khi chạy vòng trên.

**M2 — Đủ hệ thống.** Xong khi:
- Ngày trôi khi đi biển; pha gió xoay vòng đủ 3 pha; số ngày đi của ít nhất một tuyến đổi theo pha; Phiên Chợ Lớn làm đổi giá.
- Chữ Tín tăng và giảm được ở từng bến; mỗi bậc mở đúng quyền lợi đã thiết kế; mua chịu và trả nợ hoạt động.
- Nhận, hoàn thành, thất hạn được cả 4 mẫu khế ước.
- Mua, đổi được cả 3 thuyền; nâng đủ 12 bước nâng cấp; sửa thuyền.
- Chạm trán xảy ra trên biển; cả 3 lựa chọn và Thả Hàng đều cho kết quả; đánh thắng và đánh thua đều quay về luồng chơi (thua → Được Kéo Về Bến).
- Test tự động: bot buôn tham lam chạy 200 chuyến không gặp tiền âm, khoang âm hay trạng thái bế tắc; tốc độ kiếm tiền nằm trong dải BA-1 đặt; bot lặp một tuyến duy nhất thấy lãi giảm dần.
- Test tự động: mỗi loại địch đấu với thuyền người chơi ở cấp tương ứng cho tỉ lệ thắng trong dải BA-2 đặt.

**M3 — Đủ nội dung và ngôn ngữ.** Xong khi:
- Số mục trong các module dữ liệu khớp đúng bảng mục 2 (kiểm bằng script đếm).
- Chơi liền mạch từ đầu tới hết `q_ch2_03` rồi vào Buôn Tự Do, bằng cả 3 thuyền trưởng, không cần lệnh gỡ lỗi; cả hai kết thúc (`win` và `settled`) đều đi được tới cảnh kết và được lưu ngay khi quyết định.
- Người chơi mới bán có lãi lần đầu trong 2 phút đầu.
- Test tự động: 7 ngôn ngữ có cùng tập khoá, không khoá nào trống; không còn chữ viết cứng trong code giao diện.
- Ở cả 7 ngôn ngữ, không màn hình nào bị tràn hay cắt chữ ở cả năm khung kiểm, kể cả 318×478 và 740×312.

**M4 — Trau chuốt và lên trang.** Xong khi:
- Có hiệu ứng âm thanh và chuyển động ở các hành động chính (mua, bán, nhổ neo, cập bến, bắn, trúng đạn, thắng, thua, lên bậc Chữ Tín); có nút tắt tiếng; tôn trọng `prefers-reduced-motion`.
- Game đã đăng ký trên trang (mục 9.4) và chơi được tại `/play/haggle-harbor/` ở cả 7 ngôn ngữ; `npm run typecheck`, `npm run lint`, `npm run build` qua.
- Đăng nhập tài khoản của trang, chơi, mở ở trình duyệt khác: chiến dịch được khôi phục (đồng bộ lưu sẵn có của trang, không code riêng).
- Gia Sản cao nhất lên được bảng xếp hạng của trang; điểm vượt trần của BA-1 không bao giờ được gửi.
- Mọi nút chạm tối thiểu 44×44 px CSS; điều khiển được toàn bộ bằng bàn phím (Tab, Enter, phím 1–6, J, F, Esc; xem mục 9.2); tiêu điểm nhìn thấy rõ.
- Dung lượng thư mục game không vượt ngân sách mục 2; tải xong và chơi được trong 2 giây trên mạng 4G. [ASSUMPTION]
- Trận hải chiến giữ 60 khung hình/giây trên điện thoại tầm trung; game tự tạm dừng khi thẻ bị ẩn.
- Danh sách lỗi mức chặn (treo, mất lưu, bế tắc) bằng 0.

## 4. Lập trường kiếm tiền

Theo đúng các playable hiện có: **trong game không có quảng cáo, không mua bán, không SDK, không gọi mạng**. Trang chứa đã tự đặt ô quảng cáo quanh iframe và nút dẫn về cửa hàng nếu game có bản ứng dụng; game này không khai báo `gameId` vì chưa có bản ứng dụng. Thiết kế kinh tế không được chừa "chỗ đau" để bán thuốc.

## 5. Chỉ số thành công

Đo nội bộ, kiểm được ngay:
- Từ lúc tải xong đến lần mua hàng đầu tiên dưới 1 phút; lần bán có lãi đầu tiên dưới 2 phút.
- Một chuyến buôn không gặp địch (mua → đi → bán) mất khoảng 1 phút (BA-1 quy đổi 1,2 phút mỗi chuyến khi còn cốt truyện). Một trận hải chiến không bao giờ quá 45 giây; trung vị theo dải của BA-2 ở `balance/COMBAT_TABLES.md` mục 9: khoảng 17,5 giây với Ghe Cướp Rạn (đã chấp nhận, vì đây là trận dạy chơi), 22–34 giây với các địch còn lại.
- Người chơi thử hoàn thành Chương 1 trong một phiên (khoảng 8–12 phút nếu đi thẳng theo truyện) mà không cần hỏi "làm gì tiếp theo".
- Trong 20 chuyến đầu, tuyến lãi nhất thay đổi ít nhất 3 lần do gió, phiên chợ hoặc khế ước (chứng minh trụ cột 1).
- Không có vòng lặp kiếm tiền vô hạn không rủi ro.

Sau khi lên trang (mục tiêu, không phải cam kết; đo bằng công cụ phân tích sẵn có của trang nếu có): thời gian chơi trung vị từ 8 phút, 40% người bắt đầu hoàn thành Chương 1, 25% quay lại chơi tiếp chiến dịch đã lưu. [ASSUMPTION]

## 6. Rủi ro hàng đầu và cách giảm

| # | Rủi ro | Giảm thiểu |
|---|---|---|
| 1 | Giống game gốc tới mức vướng bản quyền | Toàn bộ tên, thế giới, nhân vật, giao diện là mới; cấm tra cứu nội dung game khác để phỏng theo; 4 cơ chế khác biệt ở GDD mục 6; tựa "Haggle Harbor" đã tìm trên web không thấy trùng, chưa tra nhãn hiệu; QA soát nguyên bản ở G0-08 và G4-09. |
| 2 | Các tác nhân làm song song tự đặt tên, ID mâu thuẫn | GLOSSARY là nguồn duy nhất; kiểm ID lạ ở M0; mỗi file một chủ (mục 7, 8). |
| 3 | Phạm vi lớn hơn một "mini game" (các playable khác chỉ 1 file) | Số lượng cứng ở mục 2; ngân sách 300 KB nén và 345 khoá chữ; không ảnh, không nhạc; cắt theo thứ tự ở mục 10 nếu trễ. |
| 4 | Kinh tế vỡ: lặp một tuyến vô hạn, hoặc bế tắc khi cạn tiền | Cung cầu làm giá sụt khi bán dồn; phí duy trì theo ngày; khế ước Ký Gửi làm lưới an toàn; bot mô phỏng ở M2. |
| 5 | Chi phí dịch 7 ngôn ngữ và chữ tràn khung (tiếng Pháp dài, tiếng Thái cao dòng) | Giới hạn câu và số khoá (345); tiếng Anh là bản gốc, 6 bản còn lại do AI dịch, không có người bản ngữ duyệt, QA dịch ngược để soát nghĩa (G6-02); mỗi luồng tự viết đủ 7 ngôn ngữ cho phần của mình; test đủ khoá; DS-UX thiết kế nhãn co giãn, không đặt chữ trong hình. |
| 6 | Tích hợp 10 luồng dev vỡ ở chỗ ghép | TL đặt hợp đồng trước: kho trạng thái, bus sự kiện, lược đồ dữ liệu, ID màn hình, cách đặt khoá chữ; mỗi luồng có file riêng; luồng 1 đi trước một nhịp. |
| 7 | Một giao diện cho cả chuột lẫn chạm, cả dọc lẫn ngang bị gượng ở một phía | Thiết kế từ khung 360×640 trước rồi nới ra hai cột; không kéo thả, không hover bắt buộc; năm khung kiểm tra bắt buộc ở M1. |
| 8 | Hải chiến trên khung nhỏ khó đọc hoặc nhàm | Chỉ 1 đấu 1, 3 thế trận, 3 chiêu, tối đa 45 giây; DS-FEEL lo nhịp và phản hồi; chơi thử sớm ở M2. |
| 9 | Mất lưu khi đổi phiên bản dữ liệu, hoặc localStorage bị chặn | Bản lưu có số phiên bản và hàm nâng cấp; mọi truy cập localStorage bọc `try/catch` như các playable khác; game vẫn chơi được khi không lưu được. |
| 10 | Cảm hứng văn hoá thể hiện hời hợt hoặc sai | Mọi địa danh hư cấu; mượn chất liệu đời sống (nghề, vật dụng, phong cảnh), không mượn nhân vật lịch sử, tôn giáo, trang phục nghi lễ cụ thể. |

## 7. Phân việc cho các vai trò kế tiếp — quyền sở hữu file

Sáu người làm **song song, không nói chuyện được với nhau**: BA-1, BA-2, DS-UX, DS-ART, DS-FEEL, TL. Vai trò thứ bảy, **QA**, độc lập với cả sáu: không sửa tài liệu thiết kế hay code sản phẩm, chỉ chấm gate và trả lỗi về chủ file. Mỗi file có đúng một chủ. Chỉ được ghi vào file của mình; được đọc mọi thứ trong repo. Ba file của PM (`GDD.md`, `PLAN.md`, `GLOSSARY.md`) là chỉ đọc. **Trong lượt này không ai tạo hay sửa file ngoài `docs/games/haggle-harbor/`, và không ai commit.**

| Vai trò | Sở hữu (chỉ người này được ghi; đường dẫn tính từ `docs/games/haggle-harbor/`) | Trách nhiệm chính |
|---|---|---|
| **BA-1** Kinh tế, buôn bán, tiến trình | `features/trading-market/design.md`, `features/monsoon-almanac/design.md`, `features/trust-contracts/design.md`, `features/ships-upgrades/design.md`, `features/voyage-map/design.md`, `features/port-services/design.md`, `balance/ECONOMY_TABLES.md` | Công thức giá và cung cầu; bảng giá gốc 10 hàng × 5 bến; số ngày và phí của 7 tuyến theo 3 pha; độ dài mỗi pha; Phiên Chợ Lớn; ngưỡng và quyền lợi 4 bậc Chữ Tín; luật và thưởng 4 mẫu khế ước; mua chịu; giá và chỉ số 3 thuyền, 12 bước nâng cấp; mẫu tin đồn; điều kiện mở bến; vốn khởi đầu; công thức Gia Sản và trần hợp lý cho bảng xếp hạng; đường cong thu nhập mong muốn theo phút chơi. |
| **BA-2** Chiến đấu, nhiệm vụ, cốt truyện | `features/sea-encounters/design.md`, `features/naval-combat/design.md`, `features/story-quests/design.md`, `features/captains/design.md`, `features/onboarding-tutorial/design.md`, `narrative/WORLD_BIBLE.md`, `narrative/DIALOGUE_SCRIPT.md`, `balance/COMBAT_TABLES.md` | Xác suất chạm trán theo tuyến và pha; luật Thương Lượng, Né Tránh, Thả Hàng; công thức hải chiến, 3 thế trận, 5 chiêu; chỉ số và hành vi 4 loại địch; chiến lợi phẩm và hình phạt Được Kéo Về Bến; 6 nhiệm vụ (điều kiện, bước, thưởng) và chuyển sang Buôn Tự Do; sở trường 3 thuyền trưởng; 6 bước hướng dẫn; tiểu sử phe, bến, nhân vật; toàn bộ lời thoại bằng tiếng Việt và tiếng Anh. |
| **DS-UX** UX/UI | `features/ui-shell/design.md`, `design/UX_FLOWS.md`, `design/SCREEN_SPECS.md`, `design/UI_COMPONENTS.md`, `design/UI_COPY.md` | Sơ đồ điều hướng 12 màn hình và 4 lớp phủ; khung dây từng màn hình ở hai bố cục (cột đơn 360×640 và hai cột từ tỉ lệ 5:4); thanh trạng thái (tiền, ngày, pha gió, khoang); cấu trúc Sổ Gió; thành phần và trạng thái (thường, nhấn, khoá, lỗi, tiêu điểm); bảng phím tắt và kích thước vùng chạm; nhãn nút và thông báo hệ thống bằng tiếng Việt và tiếng Anh; nội dung trang giới thiệu game trên trang web (`tag`, `desc`, `intro`, `howTo`, `features`) bằng tiếng Việt và tiếng Anh. Chỉ tham chiếu token theo tên trong GLOSSARY mục 14. |
| **DS-ART** Định hướng mỹ thuật | `features/visual-style/design.md`, `design/ART_DIRECTION.md`, `design/ASSET_LIST.md`, `design/UI_TOKENS.md` | Phong cách hình ảnh làm được bằng SVG, CSS và canvas, không file ảnh; giá trị 13 token (có kiểm tra tương phản) và chồng phông hệ thống hiển thị được cả 7 ngôn ngữ; nhận diện hình của 5 bến, 3 thuyền, 4 địch, 3 thuyền trưởng, 4 nhân vật phụ, 10 biểu tượng hàng, 4 huy hiệu phe, hải đồ; danh sách hình với ID, kích thước `viewBox`, số màu tối đa và bản vẽ tạm (khối màu cộng nhãn); logo trên màn hình tiêu đề; bố cục ảnh bìa `haggle-harbor.jpg`. |
| **DS-FEEL** Cảm giác chơi, âm thanh, trình diễn chiến đấu | `features/audio-feedback/design.md`, `design/GAME_FEEL.md`, `design/AUDIO_DIRECTION.md`, `design/COMBAT_PRESENTATION.md` | Thời lượng và đường cong mọi chuyển động (chuyển màn hình, nút, số tiền nhảy, lên bậc Chữ Tín); trình diễn hành trình trên biển trong vài giây; trình diễn hải chiến (nhịp bắn, trúng đạn, rung khung, đổi thế trận, thắng, thua); công thức tổng hợp tối đa 12 hiệu ứng bằng Web Audio (dạng sóng, tần số, bao hình) kèm thời điểm phát; rung thiết bị nếu trình duyệt hỗ trợ; hành vi khi `prefers-reduced-motion` và khi tắt tiếng. |
| **TL** Tech lead | `features/save-settings/design.md`, `features/localization/design.md`, `features/site-integration/design.md`, `tech/ARCHITECTURE.md`, `tech/DATA_SCHEMA.md`, `tech/DEV_STREAMS.md`, `tech/TEST_PLAN.md` | Kiến trúc JavaScript thuần (kho trạng thái, bus sự kiện, điều hướng màn hình, vòng lặp khung hình cho cảnh động); cây file trong `public/playable/haggle-harbor/`; lược đồ module dữ liệu dùng đúng ID trong GLOSSARY; định dạng bản lưu, số phiên bản và nâng cấp; cách đặt và nạp khoá chữ 7 ngôn ngữ; các bước đăng ký với trang (mục 9.4); chốt 10 luồng dev với quyền sở hữu file không trùng; kế hoạch test bằng Node và script kiểm đếm; ngân sách dung lượng và hiệu năng. |
| **QA** Kiểm thử độc lập | `qa/QUALITY_GATES.md`, `qa/GATE_STATUS.md`, `qa/TEST_STRATEGY.md`, `qa/REPORT_TEMPLATE.md`, `qa/reports/*`, `qa/reference/*`; về sau: test của QA ở `scripts/haggle-harbor/` | Định nghĩa gate G0–G7 với kết quả chỉ PASS hoặc FAIL; tự chạy lệnh kiểm trên commit ghi trong báo cáo; ghi lỗi kèm mức và người nhận; không hạ ngưỡng, không sửa code sản phẩm. Đổi ngưỡng cần điều phối viên quyết. |

Tính năng chưa làm trong lượt này (không viết `design.md`), chủ tương lai: BA-1 giữ `fleet-management`, `port-investment`; BA-2 giữ `achievements`, `new-waters`, `officers-crew`; DS-FEEL giữ `music`.

Ranh giới dễ chồng lấn, đã phân định:
- **Luật so với trình diễn hải chiến:** BA-2 quyết con số và luật; DS-UX quyết vị trí nút và thông tin trên `screen_battle`; DS-FEEL quyết chuyển động, hiệu ứng, âm thanh, nhịp. DS-FEEL không đặt lại nút; DS-UX không đặt thời lượng hiệu ứng.
- **Màu và chữ:** DS-ART quyết giá trị; DS-UX chỉ dùng tên token.
- **Hình vẽ:** DS-ART quyết hình dáng và ID hình; DS-UX quyết hình nào nằm ở đâu, kích thước hiển thị bao nhiêu.
- **Sở trường thuyền trưởng:** BA-2 quyết, kể cả sở trường có tác động kinh tế; mức tác động tối đa 10% lên bất kỳ con số nào của BA-1 để hai bên không cần đối chiếu. [ASSUMPTION]
- **Thưởng nhiệm vụ cốt truyện:** BA-2 ghi bằng tiền và Chữ Tín; không tạo vật phẩm mới. Mức thưởng mỗi nhiệm vụ không vượt 5 × `T` của giai đoạn đó (`T` ở `balance/ECONOMY_TABLES.md` mục 10). [ASSUMPTION]
- **Chiến lợi phẩm và tổn thất trong trận:** BA-2 quyết tỉ lệ phần trăm; giá trị hàng tính theo bảng giá của BA-1.
- **Văn bản:** lời thoại, tên nhiệm vụ, mô tả chiêu thuộc BA-2; nhãn nút, thông báo hệ thống, nội dung trang giới thiệu thuộc DS-UX; tên bến, hàng, thuyền, nhân vật lấy nguyên từ GLOSSARY. Bản tiếng Anh là bản gốc của mọi chuỗi; bản tiếng Việt trong tài liệu là bản dịch đã chốt.
- **Dữ liệu game:** BA viết bảng trong tài liệu, mỗi thực thể một bảng, cột đầu là ID trong GLOSSARY. Dev chép sang module dữ liệu theo lược đồ của TL. BA không viết file dữ liệu; TL không đặt số cân bằng.

Quy ước chung cho mọi tài liệu: viết tiếng Việt đủ dấu; ID bằng tiếng Anh; đánh dấu phỏng đoán bằng `[ASSUMPTION]`; mỗi `design.md` gồm các mục: mục đích, luật, số liệu, trường hợp biên, tiêu chí nghiệm thu kiểm được, phụ thuộc (theo slug).

## 8. Chia 10 luồng dev

Bảng chia luồng, phạm vi và quyền sở hữu từng file do tech lead chốt ở `tech/DEV_STREAMS.md`; đó là nguồn duy nhất, không chép lại ở đây.

Luồng 1 đi trước để dựng khung và phải qua G2; chín luồng còn lại chạy song song, QA chấm riêng từng luồng ở G3. Không luồng nào sửa file của luồng khác.

## 9. Mặc định kỹ thuật đã chốt (theo các playable hiện có)

Đã đọc `public/playable/idle-bakery`, `burger-shop`, `tower-defense`, `nightshift`, cùng `src/site/data/arcade.ts`, `src/site/data/leaderboards.ts`, `src/site/lib/player-client.ts` và trang `src/app/[lang]/(site)/play/[game]/page.tsx`.

### 9.1 Công nghệ và cây file

- HTML, CSS, JavaScript thuần chạy thẳng từ file tĩnh: không framework, không thư viện, không bước build, không gọi mạng. `index.html` có `<meta name="robots" content="noindex">` và `viewport-fit=cover` như các playable khác.
- Đa số playable là một file `index.html` (40–140 KB). Game này dùng **nhiều file ES module** để 10 luồng làm song song; tiền lệ nhiều file là `nightshift`. Đã được duyệt; QA kiểm việc chạy trong iframe sandbox của trang ở G2-02.
- Giao diện là DOM cộng SVG nội tuyến; chỉ hành trình và hải chiến vẽ bằng `<canvas>` với `requestAnimationFrame`. Phông chữ: chồng phông hệ thống, không tải phông.
- Test chạy bằng `node --test`, đặt ngoài `public/` để không bị phục vụ ra web. Test của QA nằm ở `scripts/haggle-harbor/`; test do dev viết đặt ở đâu trong thư mục đó để không trùng file với QA thì TL chốt trong `tech/DEV_STREAMS.md`.

### 9.2 Bố cục và điều khiển

- Khối gốc `position: fixed; inset: 0`, CSS grid, đệm theo `env(safe-area-inset-*)`.
- Mặc định cột đơn (điện thoại dọc): thanh trạng thái trên cùng, nội dung cuộn ở giữa, thanh hành động dưới cùng. Khi `min-aspect-ratio: 5/4` chuyển sang hai cột: cảnh (bến, hải đồ, trận đánh) bên trái, bảng thao tác bên phải. Khung thấp (điện thoại ngang) dùng bố cục hai cột với thanh trạng thái thu gọn.
- Khai báo trong `arcade.ts` với `portraitOnly: false`.
- Dùng sự kiện `click`/pointer chung cho chuột và chạm; không kéo thả, không phụ thuộc hover. Bàn phím: Tab và Enter cho mọi nút; ở `screen_encounter` phím 1–3 chọn ba ngả; ở `screen_battle` phím 1–3 đổi thế trận, 4–6 dùng chiêu, J thả hàng, F tăng tốc; Esc để tạm dừng.
- Tự tạm dừng hải chiến khi `visibilitychange` báo thẻ bị ẩn; tôn trọng `prefers-reduced-motion`.

### 9.3 Đa ngôn ngữ, lưu và điểm

- **Ngôn ngữ:** đúng cách của các playable: trang truyền `?lang=<en|vi|zh|fr|th|ja|ko>`; game tra bảng chữ nội bộ theo khoá, giá trị lạ rơi về `en`; gán `document.documentElement.lang` (`zh` → `zh-Hans`); phần tử tĩnh dùng `data-i18n` và `data-i18n-label`. Khác biệt duy nhất: bảng chữ chia thành nhiều module `i18n/<khu vực>.js`, mỗi module chứa đủ 7 ngôn ngữ và thuộc về luồng dev của khu vực đó. **Tiếng Anh là bản gốc**, do BA-2 và DS-UX viết kèm bản tiếng Việt đã chốt; zh, fr, th, ja, ko do dev của từng luồng dịch bằng AI từ tiếng Anh. Không có người bản ngữ duyệt; QA soát bằng dịch ngược (G6-02). Tựa "Haggle Harbor" không dịch. Số và tiền định dạng bằng `toLocaleString` theo ngôn ngữ.
- **Lưu:** localStorage với ba khoá trong GLOSSARY mục 1, mọi truy cập bọc `try/catch`. Tự lưu khi nhổ neo (ghi trạng thái **trước** khi nhổ neo và trước khi rút số ngẫu nhiên của chuyến, để tải lại không đổi được vận may), sau mỗi giao dịch, khi cập bến, và ngay khi kết thúc chiến dịch được quyết định (`win` hoặc `settled` ở `q_ch2_03`). Trong chuyến đi không có lần lưu nào khác. Vì mọi khoá bắt đầu bằng `milaan.haggleHarbor.`, cơ chế đồng bộ lưu theo tài khoản của trang (`startGameSync`) tự hoạt động, game không cần code gì thêm. Bản lưu giữ dưới 20 KB. [ASSUMPTION]
- **Điểm:** Gia Sản cao nhất lên bảng xếp hạng của trang (đã duyệt). Game ghi `min(net_worth, 10.000.000)` dạng số nguyên dương vào `milaan.haggleHarbor.best`; trần 10.000.000 do BA-1 đặt ở `balance/ECONOMY_TABLES.md`, và trang từ chối điểm vượt trần chứ không cắt.

### 9.4 Đăng ký với trang (làm ở M4, không làm trong lượt tài liệu)

Sửa ngoài thư mục game, phải theo `AGENTS.md` của repo:
1. `src/site/data/arcade.ts`: thêm `game('haggle-harbor', 'Haggle Harbor', 'arcade')`.
2. `src/site/i18n/messages.json`: thêm `arcade.games['haggle-harbor']` (`tag`, `desc`) cho 7 ngôn ngữ.
3. `src/site/i18n/arcade-games.json`: thêm `intro`, `howTo`, `features` cho 7 ngôn ngữ.
4. `public/media/arcade/haggle-harbor.jpg`: ảnh bìa chụp từ chính game.
5. `src/site/data/leaderboards.ts`: thêm `'haggle-harbor': best('milaan.haggleHarbor.best', 10_000_000)`.

## 10. Thứ tự cắt nếu quá sức

Cắt từ trên xuống, không cắt thứ gì khác: (1) mẫu khế ước Hàng Gấp; (2) thuyền trưởng còn 1 người, bỏ `screen_captain_select`; (3) Chương 2 chỉ còn nhiệm vụ cuối `q_ch2_03`, vẫn giữ đủ hai kết thúc. **Âm thanh và bảng xếp hạng không nằm trong danh sách cắt.**

## 11. Quyết định của khách hàng

Đã chốt:
1. **Tên game:** "Haggle Harbor" ở cả 7 ngôn ngữ. Cuốn sổ trong truyện là "Ledger" / "Sổ Gió".
2. **Game nhiều file:** dùng nhiều file ES module trong thư mục game.
3. **Bảng xếp hạng:** đưa Gia Sản lên bảng xếp hạng của trang.
4. **Bản dịch:** tiếng Anh là bản gốc; sáu ngôn ngữ còn lại do AI dịch, không có người bản ngữ duyệt.
5. **Kết truyện:** `q_ch2_03` có hai kết thúc ngang giá trị, đánh thắng Chúa Sóng hoặc dàn xếp bằng Chữ Tín.

Còn mở:
1. **Nhãn hiệu:** tựa "Haggle Harbor" mới chỉ được tìm trên web, chưa tra nhãn hiệu.
2. **Bản di động về sau:** nếu sau này muốn có bản ứng dụng, cần quyết sớm; luật chơi hiện đã tách khỏi giao diện, nhưng không cam kết gì thêm.
