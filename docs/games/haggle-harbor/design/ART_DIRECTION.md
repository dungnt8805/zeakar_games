# ART_DIRECTION

> Chủ: DS-ART. Quy tắc vẽ và mẫu neo phong cách. Danh sách hình, cách dựng và mã từng hình: `design/ASSET_LIST.md`. Token: `design/UI_TOKENS.md`. Tựa game là **Haggle Harbor**, giữ nguyên ở cả 7 ngôn ngữ.

## 1. Quan điểm

**Cả thế giới là một bộ tranh in mộc bản trên men sứ: nền men ngọc sáng và mát, nét mực chàm dày, màu phẳng in lệch khỏi nét.** Mượn từ nghề, không mượn từ một tranh hay tác giả nào: ván khắc cho nét và vết đục, sơn mài cho đỏ son và đen chàm, gốm men cho nền và lam, cói đan cho dải hoa văn. Không giấy da nâu, không la bàn đồng cổ, không đầu lâu, không dây thừng quấn khung.

Bốn dấu hiệu để nhận ra một hình thuộc game này:

1. **In lệch bản.** Mảng màu lệch xuống phải so với nét, chừa một khe hở ở mép trên trái và tràn ra ở mép dưới phải.
2. **Mắt thuyền.** Thuyền nào cũng có mắt ở mũi. Mắt là tính cách: tròn mở là phe ta, sụp mí vàng là hải tặc, hình thoi là Sao Đồng.
3. **Vết đục.** Bóng là vài vệt mực nhọn đầu đục từ mép phải vào, không bao giờ là màu tối trong suốt.
4. **Một đĩa trời.** Mỗi cảnh có đúng một đĩa lớn (mặt trời hoặc trăng); màu và cách che đĩa cho biết pha gió.

## 2. Luật vẽ chung

| Luật | Giá trị |
|---|---|
| Hướng sáng | Từ trên bên trái, mọi hình. Bóng và vết đục nằm ở mép phải và mép dưới |
| Nét ngoài / độ lệch màu | 48: 2,4 / 1,6 · 96: 3 / 2 · 160×120 và 240×180: 3,2 / 2,6 · cảnh bến và hải đồ: 2,2 / 2 (đơn vị viewBox) |
| Nét trong | 0,64 lần nét ngoài |
| Đầu nét, chỗ gấp | `round` / `round`. Khối do người làm có góc gãy rõ; vật tự nhiên dùng cung `Q` |
| Nét mỏng nhất trên màn hình | 1 px với nét trong, 1,5 px với nét ngoài. Dưới cỡ đó dùng bản nhỏ (`mark`) |
| Thứ tự vẽ | Từng mảnh một: màu lệch trước, nét sau; mảnh sau đè mảnh trước |
| Màu trong hình | Chỉ 15 màu mực ở mục 3; cảnh bến và hải đồ thêm 5 màu của pha gió. Không độ trong suốt, không `filter`, không gradient |
| Số màu tối đa | Hàng và huy hiệu 6 · thuyền 8 · chân dung 9 · đảo 8 · cảnh bến 14 (gồm nền) |
| Chi tiết | Hình 48 không có chi tiết nhỏ hơn 3 đơn vị; hình 160 không nhỏ hơn 5 |
| Chữ | Không có chữ trong hình |
| Mặt người | Hai chấm mắt, một nét mũi, một nét miệng. Nhận người bằng thứ đội trên đầu, không bằng nét mặt |

Thuyền địch trong trận quay trái bằng `transform="translate(160 0) scale(-1 1)"` (Soái Thuyền: 240). Hướng sáng bị lật theo; chấp nhận.

## 3. Mực in

Hằng số trong code hình, không phải biến CSS: SVG đưa vào canvas qua `data:` không đọc được biến CSS của trang.

| Khoá | Hex | Tên | Dùng cho |
|---|---|---|---|
| `ink` | `#16233F` | Mực chàm | Mọi nét, bóng, tóc, buồm Bang Sóng Đen |
| `lam` | `#1F4E9C` | Lam men | Gốm, mái, Thương Hội Sao Đồng |
| `ngoc` | `#9FD0C6` | Men ngọc | Mặt khuất của vật trắng, lưới |
| `vo` | `#F6FAF4` | Vỏ sò | Vật trắng, mắt thuyền, sương |
| `son` | `#D8402A` | Sơn son | Điểm nhấn nóng, đèn, mũi ghe |
| `den` | `#F6B23C` | Lửa đèn | Ánh đèn, tiền, mắt dữ |
| `sen` | `#EE9CA7` | Cánh sen | Lụa, hoa sen |
| `la` | `#3F8F63` | Lá chuối | Đồi, cây, thân ghe nhà |
| `que` | `#A8623A` | Vỏ quế | Gỗ, chum |
| `coi` | `#E8CB7A` | Cói khô | Chiếu, mái lá, cát |
| `may` | `#6E7299` | Mây tối | Đá, vải sẫm, thân thuyền cướp |
| `bien` | `#3E8E9B` | Nước sâu | Thân ghe bầu, vỏ trai |
| `dong` | `#DE8E52` | Đồng đỏ | Vỏ thuyền bọc đồng, cổ áo |
| `da1` | `#E0A578` | Da sáng | Chân dung |
| `da2` | `#C2814F` | Da sạm | Chân dung |

## 4. Ba pha gió

Cùng một cảnh, chỉ thay lớp trời và nước. Công trình giữ nguyên màu.

| Pha | `sky` | `band` | `disc` | `sea` | `deep` | Vẻ | Dấu hiệu bằng hình |
|---|---|---|---|---|---|---|---|
| `phase_south_wind` | `#FFE2AE` | `#FBC98F` | `#F08A3C` | `#8FCCC1` | `#5FAFA9` | Trời nghệ, đĩa cam có ba vệt mây đục ngang, nước men ngọc | Nét cong bay lên, mũi tên hướng bắc trên hải đồ |
| `phase_north_wind` | `#DCE9F3` | `#BCD3E8` | `#F6FAF4` | `#86ADD3` | `#4F7FB5` | Trời lam nhạt, đĩa trắng viền mực, nước lam | Vệt nhọn đổ chéo xuống, mũi tên hướng nam |
| `phase_storm` | `#8A8DB2` | `#6E7299` | `#F6B23C` | `#4C6595` | `#33487A` | Trời tím xám, đĩa vàng bị mây mực che nửa, nước chàm | Mây đặc, mưa vệt nhọn, vòng xoáy |

Đĩa ở `phase_south_wind` là màu cam với vệt mây ngang. Không vẽ tia toả quanh đĩa và không đổi đĩa sang đỏ: đĩa đỏ có tia gợi một lá cờ thời chiến gây tổn thương với người chơi ở Đông Á, trong đó có hai ngôn ngữ của game.

Tương phản của mực `ink` với nước: `phase_south_wind` 8,60 và 6,08; `phase_north_wind` 6,63 và 3,74; `phase_storm` 2,68 và 1,74 (nước nông và nước sâu). Ở `phase_storm` nét mực chìm vào nước, nên **mọi thuyền trong `phase_storm` phải vẽ với viền vỏ sò** (`draw.ship(id, true)`): viền `vo` đạt 8,47:1. Tuyến trên hải đồ cũng đổi sang `vo` ở pha này.

Nền canvas của hành trình và hải chiến dùng bảng màu pha ở trên, không dùng `--bg2`: `--bg2` là màu giao diện, quá nhạt để làm trời bão.

## 5. Khung và cắt

- **Cảnh bến** `viewBox="0 0 360 220"`. Công trình chính nằm trọn trong khung; nền trời, đồi, nước tràn ra hai bên 360 đơn vị và lên trên 600. Đặt `preserveAspectRatio="xMidYMax meet"`, `overflow="visible"` trên `<svg>` và `overflow: hidden` trên thẻ chứa; quên thẻ chứa này thì nền tràn đè cả trang, kể cả với ảnh nhỏ. Đã kiểm ở 328×140, 318×96, 448×274, 260×240: không mất đầu công trình, không lộ mép.
- **Hải đồ** `viewBox="0 0 480 360"` (4:3), nước tràn quanh, cùng cách đặt nhưng `xMidYMid`. Nhãn bến và vùng chạm 44 px là DOM đè lên theo toạ độ `NODES`, không nằm trong SVG.
- **Thuyền** mũi hướng phải. Bảng mốc để ghép hiệu ứng ở ASSET_LIST mục 3.
- **Chân dung** nền kín ô vuông 96×96, thẻ chứa bo góc chéo. Mỗi người một màu nền riêng.

## 6. Dấu hiệu tiêu đề và tựa Haggle Harbor

Dấu hiệu là **thuyền cán cân**: cột buồm là trụ cân, hai cánh buồm treo ở hai đầu đòn như hai đĩa cân; một bên là đồng tiền sóng, một bên là kiện hàng. Nó nói "buôn bán trên biển" mà đi cùng tựa mặc cả ở bến cảng mà không cần chữ nào trong hình. Mã: `LOGO` trong ASSET_LIST mục 8.

- "Haggle Harbor" là chữ DOM trong `<h1>`, phông `--font`, đậm 800, màu `--text`. Dùng phông hệ thống, không vẽ chữ riêng. Tựa lấy từ khoá chữ, cùng một giá trị ở cả 7 ngôn ngữ; thêm `lang="en"` cho `<h1>` để trình đọc phát âm đúng.
- `text-wrap: balance; line-height: 1.02`. Một dòng khi đủ chỗ, không thì ngắt thành "Haggle / Harbor"; không bao giờ ngắt giữa từ, không quá 2 dòng.
- **Khung cao:** dấu hiệu trên, tựa dưới, căn giữa. Dấu hiệu rộng 180–240 px, khoảng cách bằng 0,08 bề rộng dấu hiệu.
- **Khung rộng:** dấu hiệu trái, tựa phải căn trái, căn giữa theo chiều dọc.
- **Dạng nhỏ:** dấu hiệu 48×36 cạnh tựa một dòng. Dưới 48 px chỉ dùng dấu hiệu, không chữ.
- Cỡ chữ ở `screen_title`: `clamp(1.75rem, 11cqi, 3rem)`, đã được duyệt; thẻ chứa cần `container-type: inline-size`. Màn hình khác giữ cỡ `<h1>` của DS-UX. Đã xem ở 318×478 (35 px, một dòng) và 740×312 (48 px, hai dòng, dấu hiệu bên trái).
- Không thêm khẩu hiệu vào dấu hiệu.

## 7. Ảnh bìa `haggle-harbor.jpg`

1200×630 JPEG như các bìa hiện có, tối đa 110 KB. Dựng từ hình của game (`draw.cover()`), chụp bằng trình duyệt ở M4.

| Vùng (px) | Nội dung |
|---|---|
| x 64–624, y 56–300 | "Haggle / Harbor", căn trái, 2 dòng, cỡ 122, dòng cao 0,98. Nền vùng này là trời phẳng, không vệt gió |
| x 90–490, y 330–610 | `reed_skiff` chạy sang phải, mắt nhìn về hải đăng |
| x 600–1180, y 20–610 | `lantern_wharf` ở `phase_south_wind`, đĩa cam sau hải đăng |
| Mép 40 px | Không đặt thứ quan trọng; thẻ trên trang có thể cắt |

Không nút, không giá, không giao diện giả.

## 8. Dùng trong code

- Hàm trả về chuỗi SVG; gán bằng `innerHTML` hoặc phân tích một lần rồi `cloneNode`. Chuỗi không có `id`, nên lặp bao nhiêu lần cũng không đụng nhau.
- ID lạ trả về khối tạm ghi ID, pha lạ rơi về `phase_south_wind`; hàm vẽ không ném lỗi.
- Hình trang trí thêm `aria-hidden="true"`; hình mang nghĩa lấy nhãn từ khoá chữ.
- Canvas: thêm `width` và `height` vào thẻ `<svg>`, tạo `Image` với `data:image/svg+xml,` + `encodeURIComponent(chuỗi)`, đợi `onload`, vẽ sẵn ra canvas phụ ở đúng cỡ nhân `devicePixelRatio` rồi mới dùng trong vòng lặp. Đã thử vẽ `black_wave_cutter` theo cách này trong Chrome.
- Chỉ dựng lại cảnh khi đổi bến, đổi pha hoặc đổi cỡ. Hải đồ nặng nhất (khoảng 18 KB chuỗi), chỉ dựng một lần mỗi lần mở.
- Ngân sách: phần hình không quá **45 KB** trong 600 KB của PLAN. Mã trong ASSET_LIST hiện nặng khoảng 32 KB.

## 9. Điều tránh

- Trang phục, đồ thờ, hoa văn có nghĩa nghi lễ; cờ và phù hiệu có thật. Nón lá, khăn, áo vải thô là đồ lao động thường ngày.
- Hải tặc không đầu lâu, không vũ khí kề người, không máu.
- Khuôn mặt nhại theo sắc tộc: mắt là chấm hoặc nét cười, màu da có hai tông dùng cho cả phe ta lẫn phe địch.
- Biểu tượng cảm xúc của hệ điều hành thay cho hình.

## 10. Mẫu neo phong cách

Năm mẫu dưới đây là đầu ra nguyên văn của mã trong ASSET_LIST. Dán vào file `.svg` hoặc trang HTML là xem được. Hình mới phải đặt cạnh năm mẫu này mà không lạc.

### 10.1 Cảnh bến: `lantern_wharf`, `phase_south_wind`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" preserveAspectRatio="xMidYMax meet" overflow="visible">
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M-400 -600h1160v820h-1160z" fill="#FFE2AE"/>
<path d="M-360 92q45 -14 90 0t90 0t90 0t90 0t90 0t90 0t90 0t90 0t90 0t90 0t90 0t90 0V220H-360z" fill="#FBC98F"/>
<path d="M212 58a30 30 0 1 0 60 0a30 30 0 1 0 -60 0z" fill="#F08A3C"/>
<path d="M210 66l64 1.56l-64 1.04zM214 73l64 1.56l-64 1.04zM218 80l64 1.56l-64 1.04z" fill="#FBC98F"/>
<path d="M209 55a30 30 0 1 0 60 0a30 30 0 1 0 -60 0z" fill="none" stroke="#16233F" stroke-width="2"/>
<path d="M40 62q26 -10 40 -2t30 -8M58 74q18 -6 28 -1M250 26q24 -9 36 -2t28 -6" fill="none" stroke="#F6FAF4" stroke-width="4"/>
<path d="M-360 168h1080v400h-1080z" fill="#8FCCC1"/>
<path d="M-360 190q30 -9 60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0v400h-1080z" fill="#5FAFA9"/>
<path d="M-360 168H720" stroke="#16233F" stroke-width="2.2"/>
<path d="M14 180q17 -6 34 0q-17 -2.0999999999999996 -34 0zM92 177q13 -6 26 0q-13 -2.0999999999999996 -26 0zM236 179q17 -6 34 0q-17 -2.0999999999999996 -34 0zM312 177q14 -6 28 0q-14 -2.0999999999999996 -28 0zM40 204q20 -6 40 0q-20 -2.0999999999999996 -40 0zM140 210q22 -6 44 0q-22 -2.0999999999999996 -44 0zM224 206q18 -6 36 0q-18 -2.0999999999999996 -36 0zM300 211q21 -6 42 0q-21 -2.0999999999999996 -42 0z" fill="#16233F"/>
<path d="M26 186q11 -4 22 0q-11 -1.4 -22 0zM104 183q9 -4 18 0q-9 -1.4 -18 0zM248 185q11 -4 22 0q-11 -1.4 -22 0zM322 183q9 -4 18 0q-9 -1.4 -18 0zM52 211q13 -4 26 0q-13 -1.4 -26 0zM156 217q14 -4 28 0q-14 -1.4 -28 0zM236 213q12 -4 24 0q-12 -1.4 -24 0zM314 217q13 -4 26 0q-13 -1.4 -26 0zM190 186q10 -4 20 0q-10 -1.4 -20 0zM8 212q9 -4 18 0q-9 -1.4 -18 0z" fill="#F6FAF4"/>
<path d="M-360 168 L-360 150 Q-260 130 -150 148 Q-70 158 0 146 Q40 128 84 146 L108 168Z" fill="#3F8F63" transform="translate(2 2)"/>
<path d="M-360 168 L-360 150 Q-260 130 -150 148 Q-70 158 0 146 Q40 128 84 146 L108 168Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M252 168 Q290 126 360 142 Q450 158 540 144 Q640 130 720 150 L720 168Z" fill="#3F8F63" transform="translate(2 2)"/>
<path d="M252 168 Q290 126 360 142 Q450 158 540 144 Q640 130 720 150 L720 168Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M18 152l9 1.5l-9 1zM32 153.5l9 1.5l-9 1zM46 155l9 1.5l-9 1zM60 156.5l9 1.5l-9 1zM284 152l9 1.5l-9 1zM298 153l9 1.5l-9 1zM312 154l9 1.5l-9 1zM326 155l9 1.5l-9 1zM340 156l9 1.5l-9 1zM296 160l9 1.5l-9 1zM310 160l9 1.5l-9 1zM324 160l9 1.5l-9 1zM338 160l9 1.5l-9 1z" fill="#16233F"/>
<path d="M180 44 Q110 104 34 128 M180 44 Q250 104 326 128 M180 74 Q128 118 82 140 M180 74 Q232 118 278 140M34 122v18M326 122v18M82 134v18M278 134v18" fill="none" stroke="#16233F" stroke-width="1.41"/>
<path d="M154 168 L166 60 L194 60 L206 168Z" fill="#F6FAF4" transform="translate(2 2)"/>
<path d="M154 168 L166 60 L194 60 L206 168Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M163.5 84 L196.5 84 L199 106 L161 106Z" fill="#D8402A" transform="translate(2 2)"/>
<path d="M163.5 84 L196.5 84 L199 106 L161 106Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M158.5 128 L201.5 128 L204 150 L156 150Z" fill="#D8402A" transform="translate(2 2)"/>
<path d="M158.5 128 L201.5 128 L204 150 L156 150Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M196 78l-11 1.2l11 0.8zM196.7 82l-11 1.2l11 0.8zM200 112l-14 1.2l14 0.8zM200.7 117l-14 1.2l14 0.8zM201.4 122l-14 1.2l14 0.8zM204 156l-12 1.2l12 0.8zM204 161l-12 1.2l12 0.8z" fill="#16233F"/>
<path d="M148 62 Q164 58 164 52 L196 52 Q196 58 212 62 Z" fill="#1F4E9C" transform="translate(2 2)"/>
<path d="M148 62 Q164 58 164 52 L196 52 Q196 58 212 62 Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M168 30 L192 30 L194 52 L166 52Z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M168 30 L192 30 L194 52 L166 52Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M156 32 Q174 28 180 12 Q186 28 204 32Z" fill="#1F4E9C" transform="translate(2 2)"/>
<path d="M156 32 Q174 28 180 12 Q186 28 204 32Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M180 12v-8M176 30v22M184 30v22" fill="none" stroke="#16233F" stroke-width="1.41"/>
<path d="M174 168 L174 154 Q180 147 186 154 L186 168Z" fill="#16233F"/>
<path d="M143.6 69h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#D8402A" transform="translate(2 2)"/>
<path d="M143.6 69h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M207.6 69h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M207.6 69h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M113.6 92h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M113.6 92h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M237.6 92h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#D8402A" transform="translate(2 2)"/>
<path d="M237.6 92h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M81.6 109h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#D8402A" transform="translate(2 2)"/>
<path d="M81.6 109h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M269.6 109h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M269.6 109h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M47.6 122h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M47.6 122h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M303.6 122h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="#D8402A" transform="translate(2 2)"/>
<path d="M303.6 122h8.8q7.2 8 0 16h-8.8q-7.2 -8 0 -16z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M138.425 107.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M138.425 107.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M214.425 107.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M214.425 107.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M108.425 126.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M108.425 126.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M244.425 126.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M244.425 126.5h7.15q5.8500000000000005 6.5 0 13h-7.15q-5.8500000000000005 -6.5 0 -13z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M100 162 L260 162 L268 172 L92 172Z" fill="#A8623A" transform="translate(2 2)"/>
<path d="M100 162 L260 162 L268 172 L92 172Z" fill="none" stroke="#16233F" stroke-width="2.2"/>
<path d="M112 172v20M146 172v22M180 172v22M214 172v22M248 172v20" fill="none" stroke="#16233F" stroke-width="1.41"/>
</g>
</svg>
```

### 10.2 Thuyền: `reed_skiff`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" >
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M92 82 L92 10" fill="none" stroke="#16233F" stroke-width="2.05"/>
<path d="M66 24 L112 13 Q122 38 116 64 L72 68 Q78 46 66 24Z" fill="#E8CB7A" transform="translate(2.6 2.6)"/>
<path d="M66 24 L112 13 Q122 38 116 64 L72 68 Q78 46 66 24Z" fill="none" stroke="#16233F" stroke-width="3.2"/>
<path d="M72 37 L117 28 M75 51 L118 45" fill="none" stroke="#16233F" stroke-width="2.05"/>
<path d="M95 47 L108 45 L108 57 L95 59Z" fill="#1F4E9C" transform="translate(2.6 2.6)"/>
<path d="M95 47 L108 45 L108 57 L95 59Z" fill="none" stroke="#16233F" stroke-width="3.2"/>
<path d="M32 82 Q34 56 54 56 Q72 56 74 84Z" fill="#A8623A" transform="translate(2.6 2.6)"/>
<path d="M32 82 Q34 56 54 56 Q72 56 74 84Z" fill="none" stroke="#16233F" stroke-width="3.2"/>
<path d="M42 60 Q38 70 39 82 M54 56 L54 83 M65 60 Q69 70 68 83" fill="none" stroke="#16233F" stroke-width="2.05"/>
<path d="M16 76 Q40 84 80 84 Q120 84 148 64 Q142 100 106 104 L56 104 Q28 102 16 76Z" fill="#3F8F63" transform="translate(2.6 2.6)"/>
<path d="M16 76 Q40 84 80 84 Q120 84 148 64 Q142 100 106 104 L56 104 Q28 102 16 76Z" fill="none" stroke="#16233F" stroke-width="3.2"/>
<path d="M24 88 Q60 96 110 94" fill="none" stroke="#16233F" stroke-width="2.05"/>
<path d="M104 99l-14 1.7999999999999998l14 1.2000000000000002zM86 99l-14 1.7999999999999998l14 1.2000000000000002zM68 99l-14 1.7999999999999998l14 1.2000000000000002z" fill="#16233F"/>
<path d="M148 64 Q142 100 106 104 Q112 92 113 80 Q132 76 148 64Z" fill="#D8402A" transform="translate(2.6 2.6)"/>
<path d="M148 64 Q142 100 106 104 Q112 92 113 80 Q132 76 148 64Z" fill="none" stroke="#16233F" stroke-width="3.2"/>
<path d="M120 86a7 5 0 1 0 14 0a7 5 0 1 0 -14 0z" fill="#F6FAF4" transform="translate(2.6 2.6)"/>
<path d="M120 86a7 5 0 1 0 14 0a7 5 0 1 0 -14 0z" fill="none" stroke="#16233F" stroke-width="3.2"/>
<path d="M125.9 86a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0z" fill="#16233F"/>
</g>
</svg>
```

### 10.3 Chân dung: `captain_mai`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" >
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M0 0h96v96H0z" fill="#EE9CA7"/>
<path d="M22 66 Q14 10 48 10 Q82 10 74 66 L62 70 L34 70Z" fill="#16233F"/>
<path d="M8 98 Q12 76 38 70 L58 70 Q84 76 88 98Z" fill="#3F8F63" transform="translate(2 2)"/>
<path d="M8 98 Q12 76 38 70 L58 70 Q84 76 88 98Z" fill="none" stroke="#16233F" stroke-width="3"/>
<path d="M39 58 L39 76 L57 76 L57 58Z" fill="#E0A578" transform="translate(2 2)"/>
<path d="M39 58 L39 76 L57 76 L57 58Z" fill="none" stroke="#16233F" stroke-width="3"/>
<path d="M57 66l-12 1.2l12 0.8zM57 69.5l-12 1.2l12 0.8zM57 73l-12 1.2l12 0.8z" fill="#16233F"/>
<path d="M24.5 46a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0zM62.5 46a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z" fill="#E0A578" transform="translate(2 2)"/>
<path d="M24.5 46a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0zM62.5 46a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z" fill="none" stroke="#16233F" stroke-width="3"/>
<path d="M29 40 Q29 18 48 18 Q67 18 67 40 Q67 62 48 68 Q29 62 29 40Z" fill="#E0A578" transform="translate(2 2)"/>
<path d="M29 40 Q29 18 48 18 Q67 18 67 40 Q67 62 48 68 Q29 62 29 40Z" fill="none" stroke="#16233F" stroke-width="3"/>
<path d="M28 42 Q28 18 50 17 Q68 18 68 42 Q56 38 48 28 Q42 38 28 42Z" fill="#16233F"/>
<path d="M37.6 47a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0zM53.6 47a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0z" fill="#16233F"/>
<path d="M36 40 Q40 37 43 40 M53 40 Q56 37 60 40" fill="none" stroke="#16233F" stroke-width="1.92"/>
<path d="M48 45 L45 52 L49 53" fill="none" stroke="#16233F" stroke-width="1.92"/>
<path d="M39 56 Q48 60 57 55 Q55 65 48 65 Q41 65 39 56Z" fill="#F6FAF4" transform="translate(2 2)"/>
<path d="M39 56 Q48 60 57 55 Q55 65 48 65 Q41 65 39 56Z" fill="none" stroke="#16233F" stroke-width="3"/>
<path d="M26 72 Q48 84 70 72 L76 82 Q48 98 20 82Z" fill="#F6FAF4" transform="translate(2 2)"/>
<path d="M26 72 Q48 84 70 72 L76 82 Q48 98 20 82Z" fill="none" stroke="#16233F" stroke-width="3"/>
<path d="M34 76 L30 87 M44 79 L42 91 M54 79 L56 91 M63 76 L68 87 M24 77 Q48 91 73 77" fill="none" stroke="#16233F" stroke-width="1.92"/>
<path d="M66 40 L82 22 L85 25 L70 43Z" fill="#F6B23C" transform="translate(2 2)"/>
<path d="M66 40 L82 22 L85 25 L70 43Z" fill="none" stroke="#16233F" stroke-width="3"/>
</g>
</svg>
```

### 10.4 Hàng hoá: `fish_sauce`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" >
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M17 15 L31 15 Q43 21 41 32 Q39 42 31 42 L17 42 Q9 42 7 32 Q5 21 17 15Z" fill="#A8623A" transform="translate(1.6 1.6)"/>
<path d="M17 15 L31 15 Q43 21 41 32 Q39 42 31 42 L17 42 Q9 42 7 32 Q5 21 17 15Z" fill="none" stroke="#16233F" stroke-width="2.4"/>
<path d="M10 15 Q12 5 24 4 Q36 5 38 15Z" fill="#E8CB7A" transform="translate(1.6 1.6)"/>
<path d="M10 15 Q12 5 24 4 Q36 5 38 15Z" fill="none" stroke="#16233F" stroke-width="2.4"/>
<path d="M8 25 L40 25 L40 33 L8 33Z" fill="#D8402A" transform="translate(1.6 1.6)"/>
<path d="M8 25 L40 25 L40 33 L8 33Z" fill="none" stroke="#16233F" stroke-width="2.4"/>
<path d="M24 26 Q30 29 24 33 Q18 29 24 26Z" fill="#F6B23C" transform="translate(1.6 1.6)"/>
</g>
</svg>
```

### 10.5 Huy hiệu phe: `silver_net_guild`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" >
<g stroke-linejoin="round" stroke-linecap="round">
<path d="M24 2 L46 24 L24 46 L2 24Z" fill="#9FD0C6" transform="translate(1.6 1.6)"/>
<path d="M24 2 L46 24 L24 46 L2 24Z" fill="none" stroke="#16233F" stroke-width="2.4"/>
<path d="M13 13 L35 35 M35 13 L13 35 M24 2.5 L45 24 M7.5 18.5 L29.5 40.5 M18.5 7.5 L40.5 29.5 M40.5 18.5 L18.5 40.5 M29.5 7.5 L7.5 29.5" fill="none" stroke="#16233F" stroke-width="1.54"/>
<path d="M10 24 Q20 13 31 23 L39 17 L39 31 L31 25 Q20 35 10 24Z" fill="#F6FAF4" transform="translate(1.6 1.6)"/>
<path d="M10 24 Q20 13 31 23 L39 17 L39 31 L31 25 Q20 35 10 24Z" fill="none" stroke="#16233F" stroke-width="2.4"/>
<path d="M15.3 22.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0z" fill="#16233F"/>
</g>
</svg>
```
