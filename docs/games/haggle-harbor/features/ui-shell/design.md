# ui-shell — Khung giao diện

> Chủ: DS-UX. Tài liệu con: `design/UX_FLOWS.md` (luồng), `design/SCREEN_SPECS.md` (12 màn hình, 4 lớp phủ), `design/UI_COMPONENTS.md` (bố cục, thành phần, phím), `design/UI_COPY.md` (chữ, gốc tiếng Anh).

## 1. Mục đích

Một khung chung cho mọi màn hình: đọc nhanh, bấm ít, chạy được trong iframe từ điện thoại tới máy tính. Khung phục vụ thẳng ba trụ cột của GDD: thấy trước gió để quyết định, thấy lãi so với vốn trước khi bấm, và dùng Sổ như công cụ buôn chứ không phải trang thống kê.

Bản sắc riêng của giao diện: **một cuốn sổ ghi tay trên bàn thuyền trưởng**. Dải gió là hàng tiêu đề của trang, dock là gáy sổ, Sổ mở đè lên như lật trang. Không dựa theo màn hình của game nào khác.

## 2. Luật

1. Đúng 12 `screen_*` và 4 `overlay_*` trong GLOSSARY. Mọi thứ khác (khay giao dịch, khay Thả Hàng, thông báo, xác nhận) nằm **trong** một màn hình, không phải cửa sổ mới.
2. Khi đậu bến luôn có dock 5 mục, không khoá mục nào. Khi ra biển không có dock.
3. Mọi màn hình chơi luôn hiện pha gió hiện tại, số ngày còn lại và pha kế tiếp. Ngoại lệ: Tiêu đề, Chọn thuyền trưởng (chưa có chiến dịch).
4. Mỗi màn hình có nhiều nhất một nút chính. Nút chính ghi rõ con số của việc sắp làm.
5. Giao diện không tự tính luật. Giá trượt, tối đa mua được, lãi, cơ hội, phí, điều kiện khoá đều hỏi module `sys/`; giao diện chỉ trình bày.
6. Nút khoá luôn nói lý do và đứng yên ở chỗ của nó.
7. Không hộp thoại xác nhận cho mua và bán. Chỉ hai việc cần bấm hai lần: Chuyến mới đè bản lưu, Đổi thuyền.
8. Không kéo thả, không thông tin chỉ hiện khi rê chuột, không hẹn giờ để bấm trừ khi đang Hải chiến.
9. Mọi phím một ký tự tắt được; Esc xử lý theo `UI_COMPONENTS.md` mục 4 để không đụng chế độ toàn khung của trang.
10. Tiếng Anh là bản gốc của mọi chữ. Tựa game luôn lấy từ `name.game_title` ("Haggle Harbor", giống nhau ở 7 ngôn ngữ), không viết cứng trong code hay vẽ trong hình.

### Cấu trúc Sổ (`ledger`)

| Tab | Trả lời câu hỏi | Nội dung |
|---|---|---|
| `ledger.prices` | Mua gì, bán ở đâu? | Bảng 10 hàng × 5 bến: giá bến mua vào đã thấy, ngày ghi, chỗ thấp nhất, cao nhất, và bến nào có bán |
| `ledger.rumors` | Sắp có gì đáng đi? | Tin nghe ở Hội Quán, mới nhất trước |
| `ledger.promises` | Mình đang hứa gì với ai? | Khế ước đang nhận và nợ mua chịu, trộn chung, hạn gần nhất trước |
| `ledger.journey` | Mình tới đâu rồi? | Nhiệm vụ hiện tại, 6 nhiệm vụ của 2 chương, hai lối kết và tiến độ từng lối, Chữ Tín ở 5 bến, Gia Sản |

Sổ chỉ để đọc và để nhảy tới nơi liên quan; mọi hành động nằm ở dịch vụ tương ứng.

## 3. Số liệu

Chỉ có số của giao diện; số cân bằng thuộc BA-1 và BA-2.

| Mục | Giá trị |
|---|---|
| Khung kiểm | 318×478, 360×640, 740×312, 740×360, 1280×720 |
| Vùng chạm tối thiểu | 44×44 px |
| Chữ nhỏ nhất | 13 px |
| Dự phòng độ dài chữ | 1,4 lần bản tiếng Anh |
| Khoá chữ của khung | 160, đã hết phần được cấp |
| Lần bấm từ Tiêu đề tới lần mua đầu | 6–8 |
| Lần bấm một vòng buôn | 8 |
| Dòng hàng thấy được cùng lúc với khay giao dịch | ≥ 4 ở 360×640; ≥ 2 ở 318×478 (công tắc Mua chịu bớt đi khoảng 1 dòng) |

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Không lưu được | `common.save_failed` một lần, game chạy tiếp |
| Bản lưu hỏng | Tiêu đề báo `shell.save_broken`, chỉ còn Chuyến mới |
| Tải module lỗi | `common.load_error` và nút Thử lại; chữ nằm sẵn trong `index.html` vì bộ chữ có thể chưa tải |
| Số tiền rất lớn | Viết gọn từ 1 000 000, nhãn đọc giữ đủ |
| Chữ phóng 200% | Vùng nội dung cuộn; thanh trạng thái và dock được cao thêm; không mất nút |
| Khung nhỏ hơn 300 px | Khối gốc cuộn |
| Bấm liên tiếp rất nhanh | Mỗi lần bấm là một giao dịch trọn vẹn đã kiểm lại điều kiện; không mua quá tiền hay khoang |
| Kho trạng thái từ chối hành động | `common.action_failed`, vẽ lại từ trạng thái thật |
| `lang` lạ | Rơi về `en` (luật chung của PLAN) |

## 5. Tiêu chí nghiệm thu

1. Từ `screen_port`, mỗi màn hình trong dock mở được bằng một lần bấm và bằng phím 1–5.
2. Ở cả 5 khung kiểm và 7 ngôn ngữ, chạy qua 12 màn hình và 4 lớp phủ: `document.documentElement.scrollWidth <= innerWidth`, không nút nào bị cắt chữ.
3. Kéo dài mọi nhãn tiếng Anh thêm 40% bằng cờ thử nghiệm (tên cờ do TL đặt): vẫn đọc đủ và bấm được mọi nút.
4. Script đo: không phần tử bấm được nào nhỏ hơn 44×44.
5. Chơi trọn vòng mua → đi → bán, một khế ước, một trận, chỉ bằng bàn phím, luôn thấy viền tiêu điểm.
6. Mở rồi đóng từng lớp phủ và Sổ: tiêu điểm về đúng nút đã mở; Sổ trả lại đúng hàng và số lượng đang chọn ở Chợ.
7. Trong trang chơi ở chế độ toàn khung: Esc khi có lớp phủ chỉ đóng lớp phủ; Esc ở Tiêu đề thoát toàn khung.
8. Mở game trong iframe mà chưa bấm gì: trang chứa không bị cuộn, tiêu điểm không nhảy vào iframe.
9. Ở mọi màn hình chơi, tìm thấy dải gió với nhãn đọc chứa tên pha kế tiếp.
10. Trước khi bán, khay cho thấy lãi hoặc lỗ so với vốn; sau khi bán, số trong thông báo khớp.
11. Tiêu đề → lần mua đầu trong tối đa 8 lần bấm.
12. Đạt hai gate trợ năng G6-06 và G6-07 của QA ở 12 màn hình (không thêm phụ thuộc `axe`).
13. Đi hết 6 nhiệm vụ chỉ bằng các nút trong `SCREEN_SPECS.md` mục 6 và 9, bằng cả hai lối kết.
14. Tìm trong code không thấy tựa game viết cứng ngoài bộ chữ và thẻ `<title>`.

## 6. Phụ thuộc

`localization`, `save-settings`, `visual-style`, `audio-feedback` cho khung; `trading-market`, `monsoon-almanac`, `trust-contracts`, `ships-upgrades`, `voyage-map`, `port-services`, `sea-encounters`, `naval-combat`, `story-quests`, `captains`, `onboarding-tutorial` cho nội dung từng màn hình; `site-integration` cho Esc và toàn khung.

## 7. Giả định và câu hỏi mở

Không còn câu hỏi mở.

Đã chốt từ vòng trước: phím 1–3 và 4–6; thêm khung 318×478 và 740×312; trận chờ thế trận đầu tiên; Né Tránh hiện phần trăm, Thương Lượng chỉ hiện giá; Thả Hàng trong trận tự chọn, một lần; đóng thẻ trên biển thì về bến xuất phát; tựa không dịch; chữ trên nền `--accent` dùng `--bg2`. Theo BA-2: lối thương nhân cần `trust_regular` ở cả 5 bến, bấm khi gặp trùm, đủ một lần là giữ; tăng tốc trận gấp đôi. Theo BA-1: mỗi bến chỉ bán một số hàng nhưng mua cả 10; không giới hạn kho; nghe tin miễn phí, mỗi lần cập bến một tin; nợ trả ở bến cho nợ, mỗi bến một món; hết tiền và hết hàng vẫn ra khơi được.

Không cần thêm ID màn hình, lớp phủ hay token nào.
