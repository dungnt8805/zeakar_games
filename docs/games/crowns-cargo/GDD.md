# GDD — Crowns & Cargo

> Một trang. Số liệu ghi `[ASSUMPTION]` là đề xuất đầu tiên, sẽ chỉnh bằng mô phỏng và chơi thử. Slug `crowns-cargo`, khoá lưu `milaan.crownsCargo.`

## 1. Game là gì

*"Buy in one world, sell in another."* Bạn là một thuyền trưởng châu Âu khoảng năm 1650, bắt đầu với một tàu nhỏ và ít tiền. Mua rẻ, bán đắt, đánh hải tặc, lấy lòng các thống đốc, rồi dong buồm sang châu Mỹ và châu Á.

Game **nguyên bản**, cùng thể loại với các game buôn bán đường biển đã có. Không dùng tên, nhân vật, cốt truyện, câu chữ, hình, nhạc, bản đồ hay bố cục màn hình của chúng.

- **Nền tảng:** web mini game trong trang `/play/crowns-cargo/`, chuột và chạm, dọc và ngang. Không thư viện, không gọi mạng. Tối đa 14 MB hình, mỗi cảng chỉ tải khi ghé; tải lần đầu tối đa 1,5 MB `[ASSUMPTION]`.
- **Ngôn ngữ:** viết bằng tiếng Anh; vi, zh, fr, th, ja, ko dịch sau khi bản tiếng Anh được duyệt.
- **Độ dài:** chiến dịch 2 đến 3 giờ mỗi thuyền trưởng `[ASSUMPTION]`, chia thành phiên 10 đến 15 phút, tự lưu.

## 2. Trụ cột

1. **Chênh lệch giá là niềm vui.** Đi càng xa lãi càng lớn, và càng nguy hiểm.
2. **Đội tàu là của tôi.** Người chơi thấy đội tàu lớn dần, từ một chiếc nhỏ tới bốn chiếc có vũ trang.
3. **Thế giới mở dần.** Mỗi vùng biển mới là một phần thưởng.
4. **Trận đánh ngắn, có quyết định.** Dưới 90 giây `[ASSUMPTION]`; luôn tạm dừng được.
5. **Không có ngõ cụt.** Thua trận mất hàng chứ không mất ván; hết tiền luôn có đường gỡ.

## 3. Vòng lặp

- **Một chuyến:** xem chợ → mua → chọn cảng trên hải đồ → đi (có thể gặp hải tặc, bão, người cần giúp) → bán, thấy lãi.
- **Một phiên:** vài chuyến, một nhiệm vụ của thống đốc, một món nâng cấp hoặc một tàu mới.
- **Cả chiến dịch:** châu Âu → châu Mỹ → châu Á, xong truyện của thuyền trưởng, rồi buôn tự do và đua bảng xếp hạng theo tổng tài sản.

## 4. Thế giới

| Vùng | Cảng | Hàng sản xuất |
|---|---|---|
| Châu Âu | Lisbon, Seville, London, Amsterdam, Venice | wine, salt, olive oil, saffron, wool cloth, clocks, glassware |
| Châu Mỹ | Havana, Cartagena, Veracruz, Salvador | tobacco, emeralds, cocoa, sugar |
| Trên đường | Table Bay (trạm tiếp tế; Cape Town lập năm 1652) | — |
| Châu Á | Goa, Malacca, Macau, Nagasaki | pepper, nutmeg, tea, silk, porcelain, copperware |

Tổng cộng 17 món. Giá đổi theo cảng, theo lượng mua bán và theo sự kiện (lễ hội, mất mùa, tàu bè tắc cảng). Tên thành phố dùng tên tiếng Anh quen thuộc ngày nay.

**Giới hạn nội dung:** thương nhân châu Mỹ và châu Á là đối tác ngang hàng, có tên và tính cách. Không buôn người, không có nhiệm vụ chinh phạt hay cướp phá thành phố. Bốn thuyền trưởng và mọi nhân vật đều hư cấu.

## 5. Bốn thuyền trưởng

| Thuyền trưởng | Quê | Lợi thế `[ASSUMPTION]` | Cốt truyện |
|---|---|---|---|
| Inês Duarte | Lisbon | tàu nhanh hơn 10% | tìm con tàu mất tích của cha |
| Thomas Hale | London | pháo mạnh hơn 10% | rửa oan sau khi bị hải quân đuổi |
| Annika de Wit | Amsterdam | mua rẻ hơn 4% | trả nợ để giữ hãng tàu gia đình |
| Marco Bellini | Venice | thấy trước giá ở cảng kế và loại kẻ địch | vẽ trọn bản đồ thế giới |

## 6. Hệ thống

| Tính năng | Nội dung | Bước | Trạng thái |
|---|---|---|---|
| Chợ | mua bán, giá theo cung cầu, sổ ghi giá đã thấy | 2 | idea |
| Hải đồ và hành trình | chọn cảng, số ngày đi, rủi ro; vùng chưa mở bị che | 2 | idea |
| Hải chiến | thời gian thực, tạm dừng được: chọn mục tiêu và loại đạn, sửa, cướp hàng, rút lui | 2 | idea |
| Xưởng tàu và đội tàu | 6 loại tàu, tối đa 4 chiếc; sửa và nâng cấp | 2 (một tàu), 3 | idea |
| Thống đốc | nhiệm vụ, giấy phép buôn, truy nã hải tặc có tên | 3 | idea |
| Quán rượu | tin đồn giá, thuê thuỷ thủ | 3 | idea |
| Nhà kho | cất hàng chờ giá, mỗi cảng một kho | 3 | idea |
| Người cho vay | vay có lãi, trả bất cứ lúc nào; đường gỡ khi hết tiền | 3 | idea |
| Truyện | nhiệm vụ riêng của từng thuyền trưởng | 2 (mở đầu của Inês), 3, 4 | idea |
| Buôn tự do, bảng xếp hạng | sau khi xong truyện | 4 | idea |

**Sáu loại tàu** (tên loại tàu có thật): Pinnace, Caravel, Fluyt, Brigantine, Frigate, Galleon. Fluyt chở nhiều, Frigate đánh giỏi, Galleon mạnh cả hai nhưng chậm và tốn phí.

**Ba loại đạn:** round shot phá thân tàu, chain shot phá buồm để địch chậm lại, grapeshot làm địch dễ đầu hàng để cướp hàng.

## 7. Hình và tiếng

- **Hình:** tranh màu ấm kiểu hải đồ cổ và tranh khắc màu thế kỷ 17: giấy da, mực nâu, đỏ son, xanh biển sâu, vàng đồng. Mỗi thành phố một cảnh nhận ra được ngay. Phải khác hẳn nét viền dày, màu phẳng của Haggle Harbor.
- **Tiếng:** ba bản nhạc nền tự soạn cho ba vùng, hiệu ứng tổng hợp.

## 8. Quyết định

- 24/12/2026: thành phố thật, nhân vật hư cấu. Người dùng duyệt plan mà không đổi đề xuất.
- 24/12/2026: hải chiến thời gian thực, tạm dừng được. Như trên.
- 24/12/2026: Haggle Harbor vẫn ở trên site; đây là game mới. Như trên.
- 24/12/2026: tên tạm Crowns & Cargo. Tìm trên web không thấy game trùng tên; chưa tra nhãn hiệu.
- 24/12/2026: người dùng duyệt phong cách của ba hình mẫu. Chân dung giữ kiểu này, Inês sửa cho trưởng thành hơn (điều phối đề xuất).
- Chi tiết bước 2: `STEP2.md`.
- 24/12/2026: người dùng bảo làm liền bước 3 rồi bước 4, không dừng chờ chơi thử giữa các bước. Bước 2 qua gate ở bản freeze 2. Chi tiết: `STEP3.md`, `STEP4.md`.
- 24/12/2026: nâng trần dung lượng hình từ 6 lên 14 MB vì có 14 cảng (điều phối đề xuất).
