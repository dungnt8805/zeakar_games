# localization — Bảy ngôn ngữ

> Chủ: TL. Nội dung chữ: `design/UI_COPY.md` (DS-UX), `narrative/DIALOGUE_SCRIPT.md` (BA-2), `features/port-services/design.md` mục 5 (BA-1), GLOSSARY (PM). Bộ nạp: luồng 1. Bản dịch: chủ của từng file chữ.

## 1. Mục đích

Cùng một game, đọc được ở `en`, `vi`, `zh`, `fr`, `th`, `ja`, `ko`, không chữ nào viết cứng trong code.

## 2. Luật

1. Ngôn ngữ lấy từ `?lang=`. Giá trị lạ hoặc thiếu dùng `en`. Không có bộ chọn trong game. `<html lang>` theo mã, riêng `zh` là `zh-Hans`.
2. **Tiếng Anh là bản gốc**, tiếng Việt là bản đã chốt; hai bản này chép nguyên từ tài liệu, sai thì sửa ở tài liệu trước. Năm bản còn lại do AI dịch từ tiếng Anh, chưa có người bản ngữ duyệt.
3. Mỗi module `i18n/<khu vực>.js` xuất `{ 'khoá': [en, vi, zh, fr, th, ja, ko] }`, đúng thứ tự `LANGS`. Để một khoá trên một dòng cho dễ so nghĩa và đỡ lặp tên khoá.
4. Khoá không đổi, không thêm sau khi chốt. Cần khoá mới: xin TL, vì trần là 345 và đang dùng 333; vòng 4 thêm hai khoá thành 335; vòng 5 thêm một, bỏ một, vẫn 335.
5. Chỗ điền `{tên}` phải có đủ ở mọi ngôn ngữ, đổi thứ tự được. Không nối chuỗi trong code.
6. Luật trả về ID và số; màn hình đổi ID thành tên bằng `fmt.name(id)` rồi gọi `t(key, vars)`.
7. Số dùng `fmt.num`, `fmt.full`, `fmt.signed`; `{days}` dùng `fmt.days`; `{result}` dùng `fmt.result`.
8. "Haggle Harbor" giống nhau ở 7 ngôn ngữ, lấy từ `name.game_title`; ngoại lệ duy nhất là thẻ `<title>`.
9. Thiếu khoá: dùng tiếng Anh, rồi tới chính tên khoá. Không ném lỗi.

### Hướng dẫn dịch

- Giọng: `UI_COPY` mục 2; thoại: `DIALOGUE_SCRIPT` mục 2. Nút là động từ ngắn. Bản dịch dài không quá 1,4 lần tiếng Anh tính theo bề rộng hiển thị.
- Tên thực thể dịch **một lần** ở `i18n/names.js` (luồng 7) và dùng đúng như thế ở mọi file. Luồng 7 làm file này trước tiên; luồng khác viết câu có `{port}`, `{good}` nên không phải chờ. Câu nào ghi thẳng tên (sáu câu hướng dẫn, vài câu thoại) thì đối chiếu lại với `names.js` khi file đó xong.
- Tên người giữ phiên âm: Mai, Khoi, Sau, Tu, Sen, Dong. Tiếng Nhật dùng katakana, tiếng Hàn dùng hangul, tiếng Thái dùng chữ Thái, tiếng Trung dùng chữ Hán phiên âm; cùng một cách viết ở mọi file.
- Tiếng Pháp: khoảng trắng không ngắt trước `:`, `!`, `?`. Tiếng Trung, Nhật: dấu câu toàn chiều rộng. Tiếng Thái: không dấu chấm cuối câu. Không viết hoa cả từ, không emoji.

## 3. Số liệu

| File | Khoá | Luồng | | File | Khoá | Luồng |
|---|---|---|---|---|---|---|
| `common` | 29 | 1 | | `guild` (gồm 4 tin đồn) | 25 | 6 |
| `names` | 84 | 7 | | `shipyard` | 13 | 7 |
| `shell` | 17 | 2 | | `encounter` | 12 | 8 |
| `market` | 26 | 3 | | `battle` (gồm `result.*`) | 14 | 9 |
| `port` (gồm `ledger.*`) | 18 | 4 | | `story` | 82 | 10 |
| `voyage` | 13 | 5 | | **Tổng** | **333** | |

## 4. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| `Intl.PluralRules` trả loại khác `one` | Dùng `common.days_other` |
| Số từ 1.000.000 | `fmt.num` viết gọn, nhãn đọc dùng `fmt.full` |
| Lãi bằng 0 | `market.even` |
| Chưa tải được bộ chữ | Khối lỗi trong `index.html` có sẵn chữ của 7 ngôn ngữ |
| `pseudo=1` (chỉ ở debug) | Tiếng Anh dài thêm 40%, giữ nguyên chỗ điền |

## 5. Tiêu chí nghiệm thu

1. 335 khoá (333 trước vòng 4), mỗi khoá đúng 7 chuỗi khác rỗng, 0 khoá trùng giữa các file.
2. Tập chỗ điền của mỗi ngôn ngữ bằng tập của tiếng Anh.
3. Tiếng Anh và tiếng Việt trùng từng chữ với tài liệu nguồn.
4. Mọi khoá mà code gọi đều tồn tại; không khoá nào thừa.
5. 7 mã và một mã lạ cho `<html lang>` đúng luật 1.
6. Tìm trong `screens/`, `ui/`, `fx/` không thấy chữ hiển thị viết cứng.
7. Dịch ngược (G6-02) không sai nghĩa ở nút, số, điều kiện, cảnh báo.

## 6. Phụ thuộc

`ui-shell`, `story-quests`, `port-services`, `site-integration` (tham số `lang`), `visual-style` (phông theo ngôn ngữ).
