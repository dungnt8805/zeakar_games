# Báo cáo <Gate hoặc luồng>, lần <n>

> Chép file này thành `qa/reports/<G2|S3|…>-run<n>.md`. Ảnh và nhật ký đặt trong `qa/reports/evidence/<cùng tên>/`. Dòng không có bằng chứng tính là FAIL.

- **Kết luận:** PASS / FAIL
- **Ngày:** YYYY-MM-DD
- **Commit:** `<hash>`, cây làm việc sạch: có / không (`git status --short`)
- **Môi trường:** Node `<bản>`, trình duyệt `<bản>`, hệ điều hành
- **Mục đã chạy:** x/y (thiếu một mục là FAIL)
- **Còn mở cho người dùng, chưa đạt:** U-01 nhãn hiệu, U-02 điện thoại thật và trình duyệt khác, U-03 nghe bằng tai (luôn ghi trạng thái từng mục, lấy từ `qa/GATE_STATUS.md`)

## Kết quả

| ID | PASS/FAIL | Bằng chứng (lệnh và dòng kết quả, hoặc đường dẫn ảnh) |
|---|---|---|
| | | |

## Lỗi

### <ID mục>-<số>: <một câu>
- **Mức:** blocker / major / minor
- **Trả về:** <luồng hoặc vai trò>, file `<đường dẫn:dòng>`
- **Lặp lại:** <URL kèm seed và ngôn ngữ, khung, các bước>
- **Mong đợi:** <kèm file và mục tài liệu>
- **Thực tế:** <kèm bằng chứng>

## Hồi quy (từ lần 2)

`node scripts/haggle-harbor/gate.mjs regress`: <dòng tổng kết>. Gate cũ bị hỏng lại: <không / ID>.

## Chưa kiểm được và rủi ro còn lại

<Nêu thẳng. Để trống chỉ khi thật sự không có.>
