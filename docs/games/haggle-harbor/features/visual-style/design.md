# Phong cách hình ảnh (`visual-style`)

> Chủ: DS-ART. Ưu tiên MVP. Tài liệu này là hợp đồng và tiêu chí nghiệm thu; chi tiết ở `design/ART_DIRECTION.md` (luật vẽ, mẫu), `design/ASSET_LIST.md` (mã từng hình), `design/UI_TOKENS.md` (token).

## 1. Mục đích

Cho game một bộ mặt riêng, vẽ hoàn toàn bằng code, và cho người chơi đọc trạng thái bằng mắt: đang ở bến nào, pha gió gì, thuyền nào là địch, món hàng nào. Hướng: tranh in mộc bản trên men ngọc, nét chàm dày, màu in lệch, thuyền có mắt.

## 2. Luật

1. Không file ảnh, phông tải về hay thư viện trong thư mục game. Ngoại lệ duy nhất nằm ngoài thư mục game: ảnh bìa trên trang.
2. Mọi hình lấy từ một thư viện chung, gọi theo ID trong GLOSSARY. Không màn hình nào tự vẽ lại hình đã có.
3. Màu giao diện chỉ qua 13 token. Màu trong hình chỉ qua bảng mực và bảng pha gió.
4. Pha gió đổi: đặt `data-phase` trên `<html>` để đổi `--bg`, `--bg2`, và dựng lại cảnh bến, hải đồ với pha mới.
5. Mọi phân biệt bằng màu phải kèm khác biệt về hình hoặc chữ.
6. Thuyền trong `phase_storm` vẽ với viền vỏ sò.
7. Không chữ trong hình. Tựa "Haggle Harbor" là chữ DOM, phông hệ thống, giống nhau ở cả 7 ngôn ngữ.
8. ID hình không có trong thư viện: trả về bản vẽ tạm có ghi ID, không ném lỗi.

## 3. Số liệu

| Hạng mục | Giá trị |
|---|---|
| Tổng số hình | 92 (bảng ở ASSET_LIST mục 1) |
| Màu mực / màu pha gió / token màu | 15 / 5 cho mỗi pha / 12 |
| Mã thư viện hình | khoảng 32 KB, trần 45 KB chưa nén |
| Chuỗi SVG lớn nhất | hải đồ, khoảng 18 KB; cảnh bến tối đa 8 KB |
| Tương phản chữ thấp nhất | 4,63:1 trên mọi nền, cả ba pha |
| Cỡ nhỏ nhất đã xem | hàng 24, cuốn sổ 40, huy hiệu 20, dấu bến 28, chân dung 40, thuyền 48×36 |

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Khung cảnh bến rất dẹt (318×96) hoặc gần vuông | `meet` và nền tràn; công trình không bị cắt |
| Đổi pha gió khi đang ở bến | Dựng lại một lần, không chuyển màu từng khung hình |
| Bến chưa mở trên hải đồ | Dấu bến xám, có khoá, vẫn chọn được để đọc lý do |
| Khung không đủ chỗ cho tựa một dòng | Ngắt thành "Haggle / Harbor", không ngắt giữa từ |
| Chế độ tương phản cao của hệ điều hành | Nút giữ viền thật bằng `border`; nghĩa không nằm ở nền |
| `Image` của canvas chưa tải xong | Vẽ khối `ink` đặc đúng khung thuyền, thay khi có `onload`; trận không chờ hình |
| In đen trắng hoặc mù màu | Khung huy hiệu, dáng thuyền, mũi tên giá vẫn phân biệt |

## 5. Tiêu chí nghiệm thu

1. Script: thư mục game không có file `.png`, `.jpg`, `.webp`, `.svg`, `.woff2`; không URL ngoài, trừ không gian tên `http://www.w3.org/2000/svg`.
2. Script: với mọi ID hàng, thuyền, địch, thuyền trưởng, nhân vật phụ, bến, phe trong GLOSSARY, hàm vẽ trả về chuỗi bắt đầu bằng `<svg`, không chứa `undefined` hay `NaN`; `draw.face('ledger')` cũng vậy. Với ID lạ (`zzz`, `toString`, rỗng) mọi hàm trả về bản vẽ tạm, không ném lỗi.
3. Script: mọi mã màu trong thư viện hình thuộc bảng mực, bảng pha gió hoặc màu nền chân dung (cũng lấy từ bảng mực).
4. Script: tính lại hai bảng tương phản ở UI_TOKENS từ giá trị trong CSS; token chữ từ 4,5:1, `--line` từ 3:1, trên mọi nền và cả ba pha.
5. Script: file CSS và màn hình không có mã màu viết cứng ngoài phần khai báo token.
6. Mắt: ở 360×640, 318×478, 740×360, 740×312 và 1280×720, cảnh của cả 5 bến hiện đủ công trình chính, không lộ mép trời, đồi, nước.
7. Mắt: đặt 7 thuyền ở 72×48 trong ảnh xám, người chưa xem tài liệu chỉ đúng thuyền Sóng Đen, thuyền Sao Đồng và ba thuyền người chơi.
8. Mắt: nhìn cảnh bến không có chữ, nói đúng pha gió ở cả ba pha.
9. Mắt: ở 360×640, 318×478, 740×360 và 740×312, tựa "Haggle Harbor" trên màn hình tiêu đề hiện trọn, tối đa 2 dòng, không ngắt giữa từ, không đè dấu hiệu hay nút.
10. Mắt: ở 24 px, người chưa xem tài liệu phân biệt được `agarwood` với `cinnamon_bark`.
11. Thư viện hình không quá 45 KB; ảnh bìa `haggle-harbor.jpg` 1200×630, không quá 110 KB.

## 6. Phụ thuộc

- Cần từ: `ui-shell` (ô chứa và kích thước), `monsoon-almanac` (pha hiện tại), `localization` (khoá chữ của tựa, thuộc tính `lang`).
- Cung cấp cho: `port-services`, `trading-market`, `voyage-map`, `ships-upgrades`, `trust-contracts`, `sea-encounters`, `naval-combat`, `story-quests`, `captains`, `onboarding-tutorial`, `audio-feedback` (mốc thuyền), `site-integration` (ảnh bìa).

## 7. Giả định và việc mở

- [ASSUMPTION] Người chơi dùng trình duyệt có `text-wrap: balance`; thiếu thì tựa vẫn xuống dòng, chỉ kém cân.
- [ASSUMPTION] Trần 45 KB cho hình; TL có thể đổi khi chia ngân sách 600 KB.
- Cảnh bến ở `phase_storm` là ban ngày u ám, không phải ban đêm. MVP không có ngày đêm.
- Tựa dùng phông hệ thống theo quyết định của khách hàng, nên nét chữ khác nhau đôi chút giữa các máy.
- Phông của năm ngôn ngữ ngoài Anh và Việt chưa kiểm trên máy thật.
