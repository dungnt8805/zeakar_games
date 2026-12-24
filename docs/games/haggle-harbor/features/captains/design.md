# captains — Thuyền trưởng

> Chủ: BA-2. Con số: `balance/COMBAT_TABLES.md` mục 2 và 4. Chữ: `narrative/DIALOGUE_SCRIPT.md` mục 7.

## 1. Mục đích

Chọn thuyền trưởng là chọn mình muốn giỏi chuyện gì: buôn, bắn, hay đi biển. Khác biệt đủ để cảm thấy, không đủ để chọn sai làm hỏng chiến dịch.

## 2. Luật

1. Chọn đúng một trong ba tại `screen_captain_select` khi bắt đầu chiến dịch mới. Không đổi giữa chừng; muốn đổi thì bắt đầu chiến dịch mới.
2. Không ai được chọn sẵn vì "tốt nhất". Mục đang sáng đầu tiên là `captain_mai` (đứng đầu GLOSSARY). [ASSUMPTION]
3. Cốt truyện, thuyền khởi đầu, vốn, bến mở đều như nhau.
4. Mỗi người có một sở trường luôn bật và một chiêu riêng. Cả ba đều có `skill_volley` và `skill_quick_patch`.
5. Sở trường nhân vào con số cuối cùng của hệ thống tương ứng, rồi mới làm tròn. Không có sở trường nào cộng dồn với chính nó.

## 3. Số liệu

Dữ liệu cần có cho mỗi thuyền trưởng: `id`, `skill`, và các hệ số dưới đây (mặc định 1).

| ID | `skill` | Sở trường | Hệ số tác động | Áp vào |
|---|---|---|---|---|
| `captain_mai` | `skill_smoke_veil` | Giữ mối | `contractRewardMul` 1,10; `tollMul` 0,90 | Tiền thưởng cả 4 mẫu khế ước (không áp vào Chữ Tín, không áp vào thưởng nhiệm vụ truyện); tiền Thương Lượng |
| `captain_khoi` | `skill_golden_shot` | Mắt pháo thủ | `firepowerMul` 1,06 | `firepower` khi vào trận; không đổi chỉ số hiện ở Xưởng Thuyền |
| `captain_ba_sau` | `skill_borrow_wind` | Thuộc luồng | `upkeepMul` 0,90; `encounterMul` 0,90 | Phí đi biển của cả chuyến; xác suất chạm trán ngẫu nhiên |

Làm tròn tại nơi dùng: `contractReward = round(gốc × 1,10)`; `upkeep = max(1, round(tổng phí chuyến × 0,90))`, nhưng nếu phí gốc bằng 0 thì vẫn 0; `toll` xem `sea-encounters`. Giá trị hiện trên màn hình (Hải đồ, khế ước) là giá trị **đã** nhân.

Không ai có thưởng trên giá mua hay giá bán. Lý do: hệ số trên giá có thể sinh vòng mua bán tại chỗ kiếm lời; hệ số trên thưởng khế ước và phí thì không. Mọi tác động lên số của BA-1 không quá 10%, trong trần của PLAN mục 7.

## 4. Trường hợp biên

- Khế ước nhận rồi mới xem thưởng: thưởng tính một lần lúc sinh khế ước và lưu cùng khế ước.
- Bản lưu có ID thuyền trưởng lạ: coi là bản lưu hỏng, theo luật của `save-settings`.
- Trận trùm: sở trường và chiêu hoạt động bình thường, không miễn nhiễm. Lối thương nhân của `q_ch2_03` giống nhau với cả ba người.
- Sở trường của Khôi cố ý nhỏ hơn 10%: phần còn lại của lợi thế nằm ở `skill_golden_shot`, chiêu duy nhất phá được phát pháo nặng.
- `encounterMul` không áp vào chạm trán theo kịch bản.

## 5. Tiêu chí nghiệm thu

1. Cùng seed, cùng ngày, cùng bến: thưởng khế ước của Mai = `round(1,10 × thưởng của Khôi)`.
2. Cùng tuyến và pha: phí của Bà Sáu = `max(1, round(0,90 × phí của Mai))`; Hải đồ hiện đúng số bị trừ.
3. Trong trận, sát thương trung bình của Khôi cao hơn Mai 6% ± 1% trên 10.000 phát (dùng `firepower` 14,3 để sai số làm tròn nhỏ) ở cùng điều kiện.
4. Mỗi trận hiện đúng 3 chiêu, chiêu thứ ba khớp bảng trên.
5. Mô phỏng cân bằng: Khôi thắng nhiều hơn người kém nhất không quá 15 điểm phần trăm ở mọi cặp trong `COMBAT_TABLES.md` mục 9.

## 6. Phụ thuộc

`naval-combat`, `sea-encounters`, `trust-contracts`, `voyage-map`, `ui-shell`, `save-settings`.
