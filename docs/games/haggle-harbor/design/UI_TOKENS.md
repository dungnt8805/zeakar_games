# UI_TOKENS

> Chủ: DS-ART. Giá trị của 13 token trong GLOSSARY mục 14, chồng phông và công thức bề mặt. Vị trí, kích thước, trạng thái thuộc `design/UI_COMPONENTS.md`. Phong cách hình: `design/ART_DIRECTION.md`.

## 1. Giá trị

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--bg` | `#D5E9E1` | Nền khung ngoài: men ngọc nhạt |
| `--bg2` | `#BDDCD4` | Nền vùng phụ, thanh trạng thái, dock; chữ trên nút chính |
| `--panel` | `#F6FAF4` | Mặt thẻ: giấy phủ vỏ sò, trắng hơi lạnh |
| `--panel-hi` | `#FFE9B3` | Hàng đang chọn hoặc rê chuột: nghệ nhạt |
| `--line` | `#48697C` | Đường kẻ, viền thẻ, viền nút phụ |
| `--text` | `#16233F` | Chữ chính, viền nút chính, nét mực: chàm đêm |
| `--muted` | `#3F5068` | Chữ phụ, nhãn khoá |
| `--accent` | `#1D4890` | Nút chính, liên kết, mục đang chọn, tiêu điểm: lam men |
| `--accent-dark` | `#143568` | Cạnh dưới và trạng thái nhấn của nút chính |
| `--good` | `#155A3B` | Lãi, đúng hẹn |
| `--bad` | `#A32413` | Lỗ, thiếu, trễ hẹn |
| `--warn` | `#7A4300` | Cảnh báo, sắp hết hạn, dòng lý do khoá |
| `--font` | mục 4 | Mọi chữ, kể cả tựa Haggle Harbor |

Dán vào `css/base.css`:

```css
:root {
  --bg: #D5E9E1;
  --bg2: #BDDCD4;
  --panel: #F6FAF4;
  --panel-hi: #FFE9B3;
  --line: #48697C;
  --text: #16233F;
  --muted: #3F5068;
  --accent: #1D4890;
  --accent-dark: #143568;
  --good: #155A3B;
  --bad: #A32413;
  --warn: #7A4300;
}
/* Chỉ hai token nền đổi theo pha gió. Đặt data-phase trên <html>. */
:root[data-phase="phase_south_wind"] { --bg: #D5E9E1; --bg2: #BDDCD4; }
:root[data-phase="phase_north_wind"] { --bg: #D6E4F0; --bg2: #BFD4E7; }
:root[data-phase="phase_storm"] { --bg: #DAD9E8; --bg2: #CBCAE0; }
```

Màn hình chưa có chiến dịch (`screen_title`, `screen_captain_select`) dùng giá trị của `phase_south_wind`. Không có chế độ tối: khai báo `color-scheme: light`.

## 2. Tương phản đã tính

Tính bằng script theo công thức độ sáng tương đối của WCAG 2.x, làm tròn hai chữ số. Ngưỡng: chữ thường 4,5; nét và viền giao diện 3.

Màu ở cột đầu đặt trên nền:

| Chữ hoặc nét | `phase_south_wind` `--bg` | `phase_south_wind` `--bg2` | `phase_north_wind` `--bg` | `phase_north_wind` `--bg2` | `phase_storm` `--bg` | `phase_storm` `--bg2` | `--panel` | `--panel-hi` |
|---|---|---|---|---|---|---|---|---|
| `--text` | 12,31 | 10,66 | 12,04 | 10,24 | 11,19 | 9,70 | 14,78 | 13,04 |
| `--muted` | 6,48 | 5,61 | 6,34 | 5,39 | 5,89 | 5,11 | 7,78 | 6,86 |
| `--accent` | 6,96 | 6,03 | 6,81 | 5,79 | 6,33 | 5,48 | 8,35 | 7,37 |
| `--accent-dark` | 9,53 | 8,25 | 9,32 | 7,93 | 8,67 | 7,51 | 11,44 | 10,10 |
| `--good` | 6,48 | 5,61 | 6,34 | 5,39 | 5,89 | 5,11 | 7,78 | 6,87 |
| `--bad` | 5,88 | 5,09 | 5,75 | 4,89 | 5,35 | 4,63 | 7,06 | 6,23 |
| `--warn` | 6,30 | 5,46 | 6,16 | 5,24 | 5,73 | 4,97 | 7,57 | 6,68 |
| `--line` | 4,62 | 4,00 | 4,52 | 3,84 | 4,20 | 3,64 | 5,55 | 4,89 |

Chữ sáng đặt trên nền đậm:

| Nền | `--bg2` `phase_south_wind` | `--bg2` `phase_north_wind` | `--bg2` `phase_storm` | `--panel` | `--panel-hi` |
|---|---|---|---|---|---|
| `--accent` | 6,03 | 5,79 | 5,48 | 8,35 | 7,37 |
| `--accent-dark` | 8,25 | 7,93 | 7,51 | 11,44 | 10,10 |
| `--good` | 5,61 | 5,39 | 5,11 | 7,78 | 6,87 |
| `--bad` | 5,09 | 4,89 | 4,63 | 7,06 | 6,23 |
| `--warn` | 5,46 | 5,24 | 4,97 | 7,57 | 6,68 |
| `--text` | 10,66 | 10,24 | 9,70 | 14,78 | 13,04 |

Kết quả: mọi token chữ đạt từ 4,63:1 trên **mọi** nền ở cả ba pha, nên dev không phải nhớ cặp cấm nào giữa chữ và nền. `--line` đạt từ 3,64:1, đủ cho viền, **không dùng làm chữ**. Đổi bất kỳ giá trị nào thì phải tính lại cả hai bảng.

Màu mực dùng trong hình (ART_DIRECTION mục 3) **không phải token** và không được dùng cho chữ.

## 3. Không chỉ dựa vào màu

Người mù màu đỏ lục thấy `--good` và `--bad` gần như cùng một màu. Vì vậy:

| Nghĩa | Màu | Hình bắt buộc đi kèm | Dấu chữ |
|---|---|---|---|
| Lãi, giá lên | `--good` | `ico_trend_up` | `+` |
| Lỗ, giá xuống | `--bad` | `ico_trend_down` | `−` |
| Giá vừa | `--muted` | `ico_trend_flat` | |
| Xong, đúng hẹn | `--good` | `ico_ok` | |
| Trễ, thiếu | `--bad` | `ico_bad` | |
| Sắp hết hạn, đầy khoang | `--warn` | `ico_warn` | |
| Khoá | `--muted` | `ico_lock`, viền đứt | |

Mũi tên trong danh sách giá chỉ hướng giá, không chỉ tốt xấu: khi người chơi đang **mua**, giá lên là tin xấu. Ở tab Mua tô mũi tên bằng `--muted`; ở tab Bán mới dùng `--good` và `--bad`.

## 4. Chồng phông

Không tải phông. Trình duyệt chọn phông theo từng ký tự, nên thứ tự phông Đông Á quyết định chữ Hán hiện theo lối nào; phải đổi theo `lang` của trang.

```css
:root { --font: "Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Noto Sans", "Leelawadee UI", Thonburi, "Noto Sans Thai", "Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif; }
:root:lang(ja) { --font: "Segoe UI", -apple-system, BlinkMacSystemFont, "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", Roboto, sans-serif; }
:root:lang(ko) { --font: "Segoe UI", -apple-system, BlinkMacSystemFont, "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", Roboto, sans-serif; }
:root:lang(zh) { --font: "Segoe UI", -apple-system, BlinkMacSystemFont, "Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", Roboto, sans-serif; }
```

- Độ đậm: 400 cho nội dung, 700 cho nhãn và số, 800 cho tựa. Phông không có 800 tự rơi về 700.
- Số trong bảng và thanh trạng thái: `font-variant-numeric: tabular-nums`.
- Dòng cao và cỡ chữ theo UI_COMPONENTS (Thái 1,6). `letter-spacing` âm chỉ dùng cho tựa, mức `-0.02em`.
- Không in nghiêng, không viết hoa toàn bộ: hai thứ này hỏng với dấu tiếng Việt và chữ Thái. Lời của cuốn sổ (người nói `ledger`) cũng không nghiêng: phân biệt bằng hình cuốn sổ và nền `--panel-hi`.
- Mới kiểm bằng mắt tiếng Anh và tiếng Việt trên Windows; năm ngôn ngữ còn lại và máy Apple, Android phải kiểm ở M3.

## 5. Bề mặt

Hai đặc điểm nhận ra ngay: **góc chéo** (hai góc đối nhau bo tròn, hai góc kia gần vuông, như thân ghe nhìn từ trên) và **màu in lệch** 3 px dưới viền ở nút chính.

```css
.panel { background: var(--panel); border: 2px solid var(--line); border-radius: 2px 12px 2px 12px; }

/* Dải cói đan: chỉ đặt ở đỉnh thẻ chính của màn hình, tối đa một dải mỗi màn hình */
.panel--woven { position: relative; padding-top: 26px; }
.panel--woven::before {
  content: ""; position: absolute; inset: 0 0 auto; height: 12px;
  border-bottom: 2px solid var(--line); border-radius: 0 9px 0 0;
  background: repeating-linear-gradient(135deg, var(--warn) 0 3px, var(--panel-hi) 3px 9px);
}

.btn { min-height: 44px; border: 2px solid var(--line); border-radius: 2px 10px 2px 10px;
  background: var(--panel); color: var(--text); font: 700 1rem/1.35 var(--font); }
.btn--primary { min-height: 48px; border-color: var(--text); border-bottom: 5px solid var(--accent-dark); color: var(--bg2);
  background: linear-gradient(var(--accent), var(--accent)) 3px 3px no-repeat, var(--panel); }
.btn--primary:active { border-bottom-width: 2px; transform: translateY(2px); }
.btn[aria-disabled="true"] { border: 2px dashed var(--line); background: var(--panel); color: var(--muted); }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.btn--primary:focus-visible { outline-color: var(--text); }
```

- Không bóng mờ, không kính mờ, không chuyển màu mềm, không viền sáng. `linear-gradient` ở trên chỉ để đặt một mảng màu phẳng lệch 3 px.
- Khung cảnh (bến, hải đồ, trận): viền 2 px `--text`, cùng kiểu góc chéo, `overflow: hidden`.
- Thẻ lồng thẻ: thẻ trong không viền, chỉ có đường kẻ 1 px `--line` giữa các hàng.
- Nền trang là `--bg` phẳng, không hoa văn: hình đã đủ nhiều chi tiết.
