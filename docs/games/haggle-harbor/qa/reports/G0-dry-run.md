# G0 chạy thử: nhất quán thiết kế

> **Bản lưu lịch sử, không còn phản ánh tài liệu hiện tại.** Chạy trên thư mục cũ, với trần 320 khoá, 4 vector và các dải thắng cũ; tất cả đã được thay. G0 chính thức sẽ kiểm lại từ đầu, kể cả mọi mục O và C.

- **Ngày:** 2026-12-23. Không tính là lần chấm chính thức; nếu chấm hôm nay thì **FAIL**.
- **Phạm vi:** toàn bộ 24 file có trong `docs/games/monsoon-ledger/`. File của BA-1 và TL chưa có: ghi **pending**, không tính là lỗi.
- **Cách làm:** đọc hết `GDD`, `PLAN`, `GLOSSARY`, `features/`, `balance/`, `narrative/` và `design/`; riêng mã hình trong `ASSET_LIST.md` thì chạy thử chứ không đọc từng dòng. Các mục đếm được kiểm bằng script tạm ngoài repo.
- Tên file dưới đây tính từ thư mục game.

## 1. Kết quả theo mục

| ID | Kết quả | Ghi chú |
|---|---|---|
| G0-01 | pending | Có 8/14 `design.md` của BA và DS. Thiếu 6 của BA-1 (`trading-market`, `monsoon-almanac`, `trust-contracts`, `ships-upgrades`, `voyage-map`, `port-services`) và `balance/ECONOMY_TABLES.md`. Ba `design.md` của TL và `tech/` cũng chưa có, thuộc G1 |
| G0-02 | FAIL | Mục 2 |
| G0-03 | FAIL | Không có ID nội dung lạ. Các tên chưa được duyệt là 12 `sfx_*`, 49 `ico_*`, `game_title` và tên sự kiện (C-07, C-21) |
| G0-04 | PASS | 150 khoá giao diện, 72 khoá nội dung (36 câu thoại), 84 tên; 0 khoá nhắc mà thiếu, 0 câu quá dài, 0 chỗ điền lệch; tổng 320 đã gồm 4 mẫu tin đồn và 10 dự phòng |
| G0-05 | FAIL | C-01, C-02, C-05 |
| G0-06 | pending | Chờ BA-1. Phần của BA-2 tự nhất quán: cài lại luật độc lập khớp tuyệt đối 4/4 vector và RNG |
| G0-07 | FAIL | Mục 3 chưa có quyết định |
| G0-08 | chưa kết luận | Tài liệu cấm phỏng theo, không thấy nội dung được ghi là lấy từ nơi khác. Tên cũ đã tìm trên web, **tựa mới "Haggle Harbor" chưa có ghi chép tra trùng tên hay nhãn hiệu** |

Kiểm thêm và đạt: hai bảng tương phản trong `UI_TOKENS.md` đúng với các token đã tính lại; mã hình trong `ASSET_LIST.md` chạy được, 32 KB, mọi thực thể vẽ ra SVG hợp lệ.

## 2. Tài liệu chưa theo quyết định cuối

Không phải tranh luận, chỉ cần sửa chữ khi chuyển thư mục.

| ID | Quyết định | Còn ghi khác ở |
|---|---|---|
| O-01 | Tựa "Haggle Harbor" ở cả 7 ngôn ngữ; slug, thư mục, tiền tố lưu mới | `GLOSSARY.md` mục 1; `GDD.md` mục 1, 3; `PLAN.md` mục 1, 3, 7–9, 11; tiêu đề của `COMBAT_PRESENTATION.md`, `GAME_FEEL.md`, `AUDIO_DIRECTION.md`; `audio-feedback` mục 3; tên ảnh bìa ở `ART_DIRECTION.md` mục 7; `UI_COPY.md` mục 6; mọi `{gameTitle}` |
| O-02 | Tiếng Anh là bản gốc, 6 bản còn lại do AI dịch | `GLOSSARY.md` phần Quy tắc và `PLAN.md` mục 9.3 coi cả tiếng Việt lẫn tiếng Anh là bản gốc; `PLAN.md` mục 11.4 còn để ngỏ |
| O-03 | Phím 1–3 thế trận, 4–6 chiêu, J thả hàng | `PLAN.md` mục 9.2 giao 1–3 cho cả hai |
| O-04 | Âm thanh không được cắt | `PLAN.md` mục 10 việc (1); `audio-feedback` mục 4 dòng cuối |
| O-05 | Chương 1 là "The Old Captain's Ledger" | `GLOSSARY.md` mục 12. Kéo theo "ông nội/grandfather" ở `GDD.md` mục 2, `GLOSSARY.md` mục 6 và 8, `UI_COPY.md` mục 6 (`desc`, `intro`): PM xác nhận đổi hết sang "old captain/cụ nhà". Tên tiếng Việt của chương cũng chưa chốt; BA-2 đề xuất "Sổ Gió Của Cụ" |
| O-06 | Thêm khung 318×478 và 740×312 | `PLAN.md` mục 3 (M1, M3) và `visual-style` mục 5 tiêu chí 6, 9 |

## 3. Mâu thuẫn thật

"BA-2 thắng" nghĩa là hướng giải đã có, chỉ còn đồng bộ tài liệu màn hình và chữ.

### Cần TL quyết trước khi giao dev

| ID | Mức | Mâu thuẫn | Nguồn | Hướng QA đề nghị |
|---|---|---|---|---|
| C-01 | blocker | **Nhiệm vụ `deliver` không có nút nộp hàng.** Luật đòi bấm nộp ở Hội Quán, nộp từng phần. Màn Hội Quán ghi nhiệm vụ đang làm chỉ có "Mục tiêu, không nút"; `guild.hand_over` chỉ dành cho khế ước. Làm đúng màn hình thì kẹt ở `q_ch1_02`, `q_ch1_03`, `q_ch2_01` | `features/story-quests/design.md` mục 2; `design/SCREEN_SPECS.md` mục 6; `design/UI_COPY.md` mục 4 | Thêm trạng thái "nộp được" trên thẻ nhiệm vụ, dùng lại `guild.hand_over` |
| C-02 | major | **Có hay không nút nhận nhiệm vụ truyện.** BA-2: nhiệm vụ tự bắt đầu, không có nút nhận. DS-UX: có trạng thái "Nhiệm vụ nhận được" với `guild.accept` và dấu báo trên dock | `story-quests` mục 2; `SCREEN_SPECS.md` mục 6; `UI_COMPONENTS.md` mục 3.3; `UI_COPY.md` `guild.accept` | Theo BA-2 |
| C-03 | major | **Hàng khế ước khi gặp địch.** BA-2: hàng niêm phong không thả, không mất. DS-UX: thả được qua nút hai bước, và thua trận làm hỏng khế ước | `sea-encounters` mục 4; `SCREEN_SPECS.md` mục 9, 11; `ui-shell` mục 2 luật 7; `UI_COMPONENTS.md` mục 3.4; khoá `encounter.contract_warn` | BA-2 thắng. Bỏ nút hai bước và khoá chữ thừa |
| C-04 | major | **Thương Lượng.** BA-2: luôn thành công, thiếu tiền trả bằng hàng. Nơi khác: khoá khi thiếu tiền, hiện "70%", có cảnh thất bại. Chưa có khoá chữ nào cho phần trả bằng hàng | `sea-encounters` mục 4.1; `SCREEN_SPECS.md` mục 9; `UX_FLOWS.md` mục 2; `ui-shell` mục 7 câu 9; `COMBAT_PRESENTATION.md` mục 7; `audio-feedback` mục 2 luật 6 | BA-2 thắng. DS-UX chọn cách hiện số hàng sẽ mất |
| C-05 | major | **Trận trùm.** BA-2: Né Tránh mở, 100%, quay về bến xuất phát; Rút Lui và hết giờ cũng quay về. DS-UX: khoá Né Tránh, có thể khoá Rút Lui, và sơ đồ chỉ cho "qua an toàn" hoặc "thoát" đi tiếp hành trình. Thiếu hai đường `screen_encounter` → `screen_port` và `screen_result` → `screen_port` khi quay đầu | `sea-encounters` mục 7; `SCREEN_SPECS.md` mục 9, 10, 11; `UX_FLOWS.md` mục 1, 2 | BA-2 thắng. TL thêm hai đường chuyển và chữ "quay về bến" |
| C-06 | major | **Thả Hàng trong trận.** BA-2: đúng một lần mỗi trận, khoá ở trận trùm. DS-UX: "mỗi lần bấm thả một phần", không có trạng thái đã dùng | `naval-combat` mục 2, 7; `SCREEN_SPECS.md` mục 10 | BA-2 thắng. Thêm trạng thái khoá sau khi dùng |
| C-07 | major | **Ba bộ tên sự kiện khác nhau** cho cùng việc: `goodsBought`/`encounterResolved`, `trade_bought`/`encounter_resolved`, `shot`/`end`. Danh sách của BA-2 thiếu thứ trình diễn cần: `battle_started`, `hull_repaired`, `effect_ended`, `command_rejected`. Kết cục cũng lệch: BA-2 có `rout`, `timeout`, trình diễn gộp thành `separated` không có cảnh nhận tiền dù `rout` có thưởng | `story-quests` mục 8; `naval-combat` mục 6; `GAME_FEEL.md` mục 3; `COMBAT_PRESENTATION.md` mục 2, 10.4; `sea-encounters` mục 5 | TL chốt một bảng duy nhất ở G1-03 |
| C-08 | major | **Loạt Pháo Dồn** là một phát, rút hai số ngẫu nhiên (luật), hay ba `shot_fired` đã chia sẵn sát thương (trình diễn yêu cầu và không tự chia). Sinh ba phát trong luật sẽ làm sai vector 3 và 4 | `naval-combat` mục 2, 4; `COMBAT_PRESENTATION.md` mục 2, 6.1 | Luật giữ một phát; trình diễn vẽ ba viên cho một sự kiện |
| C-09 | major | **Nút "Speed up" trên hành trình** là công tắc nhớ trong phiên, hay bấm là nhảy thẳng tới điểm dừng kế tiếp | `SCREEN_SPECS.md` mục 8; `GAME_FEEL.md` mục 6.4 và `audio-feedback` tiêu chí 7 | Chọn nhảy thẳng, bỏ `aria-pressed` |
| C-10 | major | **Thứ tự khi trả nhiệm vụ.** GAME_FEEL: báo xong nhiệm vụ rồi mới tới hội thoại. UX_FLOWS và BA-2: hội thoại rồi mới báo xong | `GAME_FEEL.md` mục 5.4; `UX_FLOWS.md` mục 3; `story-quests` mục 2 | Theo BA-2 và UX_FLOWS |
| C-11 | major | **Thời điểm lưu quanh chuyến đi chưa rõ.** `voyageIndex` tăng lúc nhổ neo trước khi rút số; bản lưu "lúc nhổ neo hoặc giao dịch cuối". Nếu lưu sau khi tăng số hoặc sau khi tắt `encounterImmune`, tải lại sẽ đổi vận may, trái luật "tải lại không đổi được vận may". Thêm nữa, GDD và PLAN không có lần lưu ngay khi thắng trùm mà BA-2 yêu cầu | `sea-encounters` mục 2, 3; `story-quests` mục 7; `GDD.md` mục 6; `PLAN.md` mục 9.3 | Bản lưu khi trên biển luôn là trạng thái trước nhổ neo; thêm điểm lưu sau thắng trùm |

### Nhỏ hơn, cần một câu trả lời

| ID | Mức | Mâu thuẫn | Nguồn | Hướng QA đề nghị |
|---|---|---|---|---|
| C-12 | minor | Chữ của cuốn sổ in nghiêng, trong khi quy tắc phông cấm in nghiêng vì hỏng dấu tiếng Việt và chữ Thái | `DIALOGUE_SCRIPT.md` mục 2, `SCREEN_SPECS.md` mục 13; `UI_TOKENS.md` mục 4 | Không nghiêng; phân biệt bằng hình và nền |
| C-13 | minor | Nền trời mùa bão: dùng `--bg2` hay cấm dùng | `GAME_FEEL.md` mục 6.3; `ART_DIRECTION.md` mục 4 | Theo DS-ART |
| C-14 | minor | ID hình lạ phải trả bản vẽ tạm, nhưng mã mẫu ném lỗi (`draw.good('zzz')` → TypeError). Hội thoại cần hình cuốn sổ 72–96 px, danh mục chỉ có biểu tượng 24 px | `visual-style` mục 2 luật 8; `ASSET_LIST.md` mục 1, 8; `SCREEN_SPECS.md` mục 13 | Bọc hàm vẽ; phóng `ico_ledger` hoặc thêm một hình |
| C-15 | minor | Thứ tự phép tính làm tròn đổi kết quả: 110 × 1,15 trong JS ra 126, còn 110 + 16,5 ra 127. Bảng ghi 126 và 195 | `COMBAT_TABLES.md` mục 1 | TL chốt một công thức, nên dùng phần trăm số nguyên |
| C-16 | minor | Độ dài trận: PLAN đòi 20–45 giây, BA-2 đặt trung vị 12–38 giây và tự ghi chưa đạt với `reef_raider` | `PLAN.md` mục 5; `COMBAT_TABLES.md` mục 9, 10 | PM chấp nhận dải của BA-2; QA đang dùng dải này ở G5-05 |
| C-17 | minor | Tiêu chí đòi `axe` trong khi không có và không thêm phụ thuộc | `ui-shell` mục 5 tiêu chí 12 | Thay bằng G6-06 và G6-07 |
| C-18 | minor | Màn hình mới nhận bấm ngay, hay chờ 250 ms ở Hành trình, Chạm trán, Kết quả | `UX_FLOWS.md` mục 8; `GAME_FEEL.md` mục 2 luật 1 | Giữ 250 ms ở ba màn đó |
| C-19 | minor | Khoang trống: ẩn nút Thả Hàng, hay khoá nút | `SCREEN_SPECS.md` mục 9, 10; `sea-encounters` mục 8 | Khoá kèm lý do; `ui-shell` luật 6 cũng muốn nút đứng yên |
| C-20 | minor | Hải đồ phải hiện tên trùm trước khi nhổ neo; đặc tả Hải đồ không có trạng thái này | `story-quests` mục 4, `sea-encounters` mục 2; `SCREEN_SPECS.md` mục 7 | Thêm một dòng trạng thái |
| C-21 | minor | Chưa ai duyệt đề xuất GLOSSARY: 12 `sfx_*`, Hải Ước, `game_title`, tên `outcome`/`mode`. Nhãn cuốn sổ tiếng Anh là "Ledger" hay "the Monsoon Ledger" | `audio-feedback` mục 3, `WORLD_BIBLE.md` mục 1, `UI_COPY.md` mục 3, `GLOSSARY.md` mục 1 | PM duyệt; dùng "Ledger" |

## 4. Chờ BA-1 rồi kiểm lại

- `T` của ba giai đoạn, chỉ số thuyền, phần trăm nâng cấp, phí sửa: `COMBAT_TABLES.md` mục 1 đang dùng số giả định.
- `G` (điểm lên `trust_regular`) và giá trị hàng nộp nhiệm vụ không quá nửa thưởng: `story-quests` mục 5.
- Ngày 1, 3 đơn vị `fish_sauce` trở lên phải có lãi sau phí: `onboarding-tutorial` mục 6.
- Ngưỡng "thân yếu": giao diện chờ BA-1, trình diễn đang dùng 30% (`COMBAT_PRESENTATION.md` mục 3).
- Hết tiền, nhận Ký Gửi rồi vẫn thiếu phí đi biển: `ui-shell` mục 7 câu 5. Đây là khả năng bế tắc.
- Thuyền hỏng có bị cấm ra khơi không: BA-2 nói không, `SCREEN_SPECS.md` mục 7 chừa chỗ cho có.
