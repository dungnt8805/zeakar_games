# GATE_STATUS: Haggle Harbor

> Chỉ QA sửa file này. Trạng thái: `PENDING` (chưa bắt đầu), `RUNNING`, `PASS`, `FAIL`. Luật: `qa/QUALITY_GATES.md` mục 1. Cột "Lần" là số lần FAIL liên tiếp; tới 3 thì chuyển điều phối viên.

## Việc còn mở cho người dùng (chưa làm, không tính là đạt)

| ID | Việc | Trạng thái | Chặn |
|---|---|---|---|
| U-01 | Tra nhãn hiệu "Haggle Harbor" (tìm trùng tên trên web đã làm, không thấy) | OPEN | G7-11 |
| U-02 | Chơi thử trên điện thoại thật và một trình duyệt không phải Chromium | OPEN | G6-12, G7-11 |
| U-03 | Nghe đủ 12 tiếng bằng tai, cả trên loa điện thoại | OPEN | G7-11 |

## Gate

| Gate | Trạng thái | Lần | Ngày | Mục FAIL | Báo cáo |
|---|---|---|---|---|---|
| G0 Nhất quán thiết kế | PASS | 0 | 2026-12-23 | (lần 1 FAIL, lần 2 PASS) | [G0](reports/G0.md), [chạy thử](reports/G0-dry-run.md) |
| G1 Kiến trúc và hợp đồng | PASS | 0 | 2026-12-23 | (lần 1 FAIL, lần 2 PASS) | [G1](reports/G1.md) |
| G2 Khung lõi | PASS | 0 | 2026-12-23 | (lần 1 FAIL, lần 2 PASS) | [G2](reports/G2.md) |
| G3 Từng luồng dev | PASS | 0 | 2026-12-24 | Trên `d9655d6e0c97174b`: S6, S9, S10 và hồi quy S1, G2 chạy lại, đạt. S3, S5, S7 giữ từ `f4fd8dc0de74b00d`, S2, S4, S8 giữ từ `a1f18d8b49f72f3f`; file của sáu luồng này không đổi từ đó | theo luồng, bảng dưới |
| G4 Ghép nối và chơi trọn | PASS | 0 | 2026-12-24 | `d9655d6e0c97174b`. G4-09 giữ từ vòng 6. G4-07 đạt theo chữ của gate; người đọc hết mọi dòng mua lần đầu ở khoảng 1:15 tới 1:20, xem báo cáo. Lần chấm trước, `f4fd8dc0de74b00d`, là FAIL. Bản người dùng đang có (`bfba5ac9d3cc7e99`) còn cả G4-j4 và j5 | [G4](reports/G4.md) |
| G5 Cân bằng trên code thật | PASS | 0 | 2026-12-24 | `d9655d6e0c97174b`, cả chín mục | [G5](reports/G5.md) |
| G6 Ngôn ngữ, tiếp cận, hiệu năng, co giãn | FAIL | 3 | 2026-12-24 | Chỉ còn G6-12, chờ người dùng. Mười một mục khác đạt trên `f4fd8dc0de74b00d` | [G6](reports/G6.md) |
| G7 Lên trang và phát hành | PENDING | 0 | | | |

## G3 theo luồng

| Luồng | Trạng thái | Lần | Ngày | Mục FAIL | Báo cáo |
|---|---|---|---|---|---|
| S1 Lõi và khung | PASS | 0 | 2026-12-23 | | [S1](reports/G3-S1.md) |
| S2 Thời gian, lưu game, vỏ ngoài | PASS | 1 | 2026-12-23 | | [S2](reports/G3-S2.md) |
| S3 Kinh tế và chợ | PASS | 1 | 2026-12-23 | | [S3](reports/G3-S3.md) |
| S4 Thư viện hình và bến | PASS | 1 | 2026-12-23 | | [S4](reports/G3-S4.md) |
| S5 Hải đồ và hành trình | PASS | 1 | 2026-12-23 | | [S5](reports/G3-S5.md) |
| S6 Chữ Tín và khế ước | PASS | 1 | 2026-12-23 | | [S6](reports/G3-S6.md) |
| S7 Thuyền và xưởng | PASS | 1 | 2026-12-23 | | [S7](reports/G3-S7.md) |
| S8 Luật chạm trán và hải chiến | PASS | 1 | 2026-12-23 | | [S8](reports/G3-S8.md) |
| S9 Trình diễn chiến đấu và âm thanh | PASS | 0 | 2026-12-23 | | [S9](reports/G3-S9.md) |
| S10 Cốt truyện và người chơi mới | PASS | 0 | 2026-12-23 | | [S10](reports/G3-S10.md) |

Bản vòng 7, mã `d9655d6e0c97174b`, ngày 2026-12-24: S6, S9, S10 và hồi quy S1, G2 đạt. QA thứ hai chạy S9.

Bản vòng 6, mã `f4fd8dc0de74b00d`, ngày 2026-12-24: S3, S5, S6, S7 và hồi quy S1, G2 đạt. S9 chưa từng chạy trọn trên bản này: hai lượt hỏng vì trang tải chậm, lượt thứ ba bị dừng theo yêu cầu.

Bản vòng 5, mã `a1f18d8b49f72f3f`, ngày 2026-12-24: cả 10 luồng và hồi quy S1, G2 chạy lại đủ gate trên bản này, đều đạt. QA thứ hai chạy S8, S9.

Bản vòng 4, mã `bfba5ac9d3cc7e99`, ngày 2026-12-24: S3, S5, S6, S9 đạt trên bản này. S4, S7, S8, S10 và hồi quy S1, G2 đạt trên `645a763b4bb3c69e`; bản cuối chỉ khác ba file CSS và một chữ tiếng Pháp. S9 FAIL một lần trên `645a` (nút thế trận nhảy 5 px khi chọn Rút Lui ở trận trùm), đã sửa.

Bản vòng 3, mã `f9ec14e6c7580a5b`: S1, S3, S4, S6, S10 đạt toàn bộ gate. File của S2 và S5 không đổi từ lần đạt trước và hồi quy đạt. S7, S8, S9: QA thứ hai chạy lại gate, đạt ngay lần đầu.

## Lỗi còn mở

| ID | Từ gate | Mô tả | Chủ | Quyết định |
|---|---|---|---|---|
| S10-m3 | S10, vòng 2 | Ở 318×478, bước 3 của hướng dẫn che khoảng 63% dòng hàng duy nhất đang thấy. Mua 18 thùng đặt sẵn xong còn 18 xu nên khay hiện thêm dòng mua chịu và cao lên. Đích, nút chính, khay và dock không bị che, không trái tài liệu | Luồng 10, Điều phối viên | Điều phối viên chấp nhận ngày 2026-12-23, để mở cho bản sau. Kiểm tra chỉ bỏ qua đúng ca này, chỗ khác vẫn FAIL |
| S6-m4 | G3 S6, vòng 7 | Bến mới mở thì bảng ở các bến khác rút lại, quay lại trong cùng 6 ngày có thể thấy thẻ khác | Luồng 6 | Điều phối viên chấp nhận ngày 2026-12-24; ghi trong `trust-contracts/design.md` |
| S7-m2 | G3 S7, vòng 6 | Nút đổi thuyền đang chờ cao lên; nằm sát mép dưới thì dòng hai của lời báo hết tiền phí bị che tới khi cuộn | Luồng 7 | Điều phối viên chấp nhận ngày 2026-12-24, để bản sau, cùng S6-m3 |
| G4-n1 tới G4-n8 | Người thử thứ sáu | (1) Bộ đếm nhiệm vụ đếm hàng đã nộp, không đếm hàng trên thuyền: 0/6 khi đã chở sáu chiếc chiếu. (2) Hải đồ bỏ qua hàng chưa biết giá mà không nói. (3) Tin đồn đã cũ. (4) Không nói số khế ước tối đa. (5) "Promise kept at" ghi bến giao việc. (6) Không gợi ý nâng cấp trước trận với Cutter. (7) Trên điện thoại, tuyệt kỹ chỉ được giải thích ở lần dùng đầu. (8) Nhổ Neo không cần bấm lần hai sau "Too late" | Điều phối viên | Điều phối viên chấp nhận ngày 2026-12-24, để bản sau |
| G4-n9 | Người thử thứ bảy, điều họ muốn sửa nhất | Thẻ ở bến và lượt bán chọn sẵn không nói rằng Hội Quán cùng bến trả cao hơn cho hàng đang chở, khi khế ước chưa nhận. Gặp bốn lần | Điều phối viên | Điều phối viên chấp nhận ngày 2026-12-24. **Đứng đầu danh sách cho bản sau** |
| G4-n10 tới G4-n15 | Người thử thứ bảy | (10) Hàng nhiệm vụ được chọn sẵn ở bến bán đắt, một lần đắt hơn khoảng 70 đồng. (11) Hải đồ chọn sẵn Blue Kiln mà không có số lãi và không nói vì sao. (12) Mua thuyền không báo còn lại ít vốn. (13) "Press again" khi đổi thuyền không nói lý do; "Too late" trên thẻ mời không nêu tên khế ước kia. (14) Động từ số ít với hàng số nhiều ("Pearls sells here"). (15) Không rõ hàng nào thuộc hội chợ nào | Điều phối viên | Điều phối viên chấp nhận ngày 2026-12-24, để bản sau |
| S6-m3 | G3 S6, vòng 5 | 740×312, tiếng Pháp: dòng hai của lý do trên nút nộp nằm dưới mép tới khi cuộn | Luồng 6 | Điều phối viên chấp nhận ngày 2026-12-24, để bản sau |
| G6-m1 tới G6-m4 | G6 | Bốn lỗi trình bày nhỏ, xem báo cáo G6 | Luồng 3, 9 | Điều phối viên chấp nhận ngày 2026-12-24, để bản sau |
| S10-m4 | S10, vòng 2 | Ở 318×478, vòng sáng bước 2 có thể vẽ đè thanh trạng thái khi danh sách cuộn làm Fish Sauce khuất | Luồng 10 | Điều phối viên chấp nhận, để bản sau |
| S10-m2 | G3 S10 | Khung hướng dẫn che dock và một phần dòng hàng khi chữ dài thêm 40% ở 318×478 | Luồng 10 | Điều phối viên chấp nhận |

Đã đóng ngày 2026-12-24: G5-j1, G5-m1 (BA-1 ghi luật giữ tiền và cách giữ Chữ Tín vào `ECONOMY_TABLES.md`).

Đã đóng ở vòng 7, ngày 2026-12-24: G4-j10, G4-m10, S9-m4 (sửa ở vòng 6; phần "cut" của QA thứ hai đạt 16/16, trên `a1f18d8b49f72f3f` hỏng cả 16).

Đã đóng ở vòng 6, ngày 2026-12-24: G4-j6, G4-j7, G4-j8, G4-j9, S3-m3, G6-m8, G0-m10, G0-m11. RULE (nộp nhiệm vụ bị từ chối) là lỗi của phép kiểm, không phải của game.

Đã đóng ở vòng 5, ngày 2026-12-24: G4-j4, G4-j5, S9-m3, G6-j5, G6-j6, G6-m5, G6-m6, G6-m7. S9-?1 là lỗi của phép kiểm, không phải của game: máy chậm nên script nhìn trễ hơn 2,2 giây; phép kiểm đã sửa.

Đã đóng ở vòng 4, ngày 2026-12-24: G4-m1 tới G4-m9, S9-m1, S6-m2 (ghi vào `ARCHITECTURE.md` mục 8.4), G6-j1, G6-j2, G6-j3. G6-j4 đóng bằng ngoại lệ đặt ra sau khi đo, không đổi code (xem báo cáo G6).

Đã đóng ngày 2026-12-23: G0-m4, G0-m5, G0-m6, G1-m7, G1-m8, G0-m9, G2-m1 tới G2-m7, G4-k1, G4-k2, G4-k3, S1-m1, S2-j1, S3-j1, S3-m1, S3-m2, G4-j1, G4-j2, G4-j3, S4-j1, S4-m1, S5-j1, S5-m1, S5-m2, S8-M1, S8-M2, S8-m1, S9-j1, S9-j2, S10-m1, S6-j1, S6-m1, S7-j1, S7-m1. G2-m6 theo quyết định của điều phối viên: thông báo nằm dưới dải báo.

## Chuyển sang G4

Không còn việc nào. G4-s5 (`save-settings` mục 5) đã đóng: tiêu chí 3 và 4 ở `reload.mjs`, 5 ở `dev/s1.test.mjs`, 7 ở `unit/store.test.mjs`.
