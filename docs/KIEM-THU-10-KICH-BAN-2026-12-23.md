# Kiểm thử 10 kịch bản game trên staging (2026-12-23)

Bản đang chạy: `c90854cd` (staging deploy từ `main`). Khung đo: 1280×800 (máy tính), 812×375 và 800×320 (điện thoại ngang). Ảnh ở `ui-snapshots/2026-12-23-kiem-10-game/`.

## 1. Kết quả theo kịch bản

| # | Kịch bản | Tạo | Xuất bản | Ghi chú chính | Mã chơi |
|---|---|---|---|---|---|
| 1 | Đếm dâu (Trắc nghiệm) | được | được | 6 câu cùng một đề, "trong giỏ" nhưng không có giỏ | 7BG2YG |
| 2 | Nghe chọn quả | được | được | Tên game là cả đoạn mục tiêu bài học | SPSTRH |
| 3 | Con vật không bay | lỗi, phải đổi dạng | **không** | Kho "Tìm vật khác loại" không có chim | — |
| 4 | Số bé hơn 5 | được | **không** | 0/5 câu sẵn sàng, chưa chọn vùng đúng | — |
| 5 | Tiếng kêu con vật | được | được | | DC629B |
| 6 | Lật thẻ đồ dùng | được (lần 2) | được | | 82K9XS |
| 7 | Kéo thả phép tính | được (lần 3) | được | Hình số trên thẻ không liên quan phép tính | 2UFDP6 |
| 8 | Điền tục ngữ | được | được | | NDQTF4 |
| 9 | Rửa tay | được | được | Thẻ hỏng bố cục trên màn thấp; thành Lớp 2 do thao tác của tôi | 4AEF7Q |
| 10 | Xếp chữ nghề nghiệp | được | được | | HPKRL2 |

## 2. Độ phủ (đọc trước khi tin kết quả)

- Trang soạn "Chơi thử": cả 10 game, chỉ xem màn đầu.
- Học sinh tự chơi bằng mã: 8 game đã xuất bản đều mở được; chỉ game 2 chơi đến màn kết quả, các game khác xem màn đầu hoặc một câu.
- Phòng thi đấu (chế độ Cá nhân, 1 học sinh giả): game 2, chơi đến kết quả.
- Chơi chung trên tivi: game 1 (một câu), game 9 (màn đầu).
- **Chưa thử:** Thi đấu nhóm, Đối kháng 2 bạn, nhiều học sinh cùng lúc, điện thoại thật, âm thanh, quét QR, in phiếu mời.

## 3. Lỗi tìm được

Mức: **A** chặn việc dạy/chơi · **B** làm trải nghiệm kém rõ rệt · **C** đánh bóng.

### Kỹ thuật và bố cục

| Mức | Lỗi | Chế độ | Nguyên nhân |
|---|---|---|---|
| A | Đáp án bị cắt, phải cuộn (`phong-thi-dau-dap-an-bi-cat.jpg`) | Phòng thi đấu, màn ngang thấp | `LiveRoomJoin.tsx` đặt dòng "Mã của em trên TV" phía trên `PlayController`, còn sân chơi cao đúng `100dvh` (`landscape.css`) nên tràn đúng bằng chiều cao dòng đó. Đã đo: 365px trên màn 320px |
| A | Sau khi trả lời sai, 5 thẻ sắp xếp bị bóp gần mất hết hình và chữ (`sap-xep-the-bi-bop-khi-phan-hoi.jpg`) | Tự chơi, màn ngang thấp | `.landscape-order-grid` được co tới 0 (`min-height: 0`) trong khi đáp án đúng và thanh phản hồi chiếm chỗ |
| A | Câu hỏi và nút trả lời nằm dưới mép khung | Chơi thử trong trang soạn (game 1, 3, 4, 8, 9) | Sân chơi nhúng `h-full overflow-y-auto` (`BeShell.tsx`, `StudentShell.tsx`) trong khung cao cố định, không thu nhỏ cho vừa |
| B | Chữ trên thẻ sắp xếp bị cắt ("Chà lòng và mu…") (`sap-xep-chu-bi-cat.jpg`) | Màn ngang thấp | 5 cột hẹp, thẻ không đủ cao |
| B | Màn kết quả cao hơn màn hình, nút "Chơi lại" dưới mép (`man-ket-qua-phai-cuon.jpg`) | Mọi chế độ, màn ngang thấp | `BeResult` chỉ giảm đệm, không co hình và trứng |
| B | Màn nhập biệt danh phải cuộn mới thấy nút "Tiếp tục" | Tự chơi, màn ngang thấp | Thẻ form không có bố cục ngang |
| B | Trên tivi, nội dung bị thu còn khoảng 75%, chữ nhỏ, 5 thẻ rớt thành 4+1 | Chơi chung trên tivi | `FitToHeight` thu toàn bộ renderer theo chiều cao thay vì dùng bố cục rộng |
| C | Nút "Nhạc nền" cao 28px (chuẩn chạm 44px) | Chơi thử | |

### Nghiệp vụ và nội dung AI

| Mức | Lỗi | Ghi chú |
|---|---|---|
| A | "Tìm đúng vật" do AI tạo không chơi được ngay: giáo viên phải tự chọn vùng đúng từng câu | Đúng theo thiết kế (`SpotTheTargetGameStrategy` cho `hitRegion` null), nhưng màn tạo vẫn gợi ý dạng này |
| A | Ảnh không khớp câu hỏi ("Chạm vào số 0" hiện quả táo) (`tim-dung-vat-hinh-khong-khop.jpg`) | Chưa truy nguyên nhân |
| A | AI đề xuất "Tìm vật khác loại" dù kho chỉ có 24 hình, không có chim; báo lỗi sau khoảng 90 giây | Kiểm tra kho trước khi đề xuất |
| A | Sinh game hay quá hạn: "Trợ lý AI trả lời quá lâu" (kéo thả 2 lần liền, lật thẻ 1 lần) | Lần thành công mất 12–47 giây |
| B | Thẻ phép tính gắn hình số sai nghĩa (30+10 hiện "10", 24−4 hiện "4") (`keo-tha-hinh-so-sai-nghia.jpg`) | Trẻ dễ tưởng đó là đáp án |
| B | Tên game là đoạn "Mục tiêu: … Trẻ sẽ: …" bị cắt cụt (`phong-cho-ten-game-la-muc-tieu.jpg`) | Nhiều khả năng AI chép mục tiêu vào `title`; `titleOf` nhận nguyên |
| B | Đếm dâu: 6 câu giống hệt đề, "trong giỏ" nhưng chỉ có hình quả, đáp án xáo trộn (4, 1, 2) cho mầm non | |
| B | "Chiếu lên tivi" nhảy vào bảng tiến độ của phòng cũ đã chơi xong | `PresentPage` vào phòng đang mở; phòng không tự đóng khi mọi bạn đã xong |
| C | Tạo thất bại xong, bấm "Tạo game mới" không làm sạch màn duyệt | |

### UX và độ hấp dẫn

- Phòng chờ của học sinh chỉ có chữ; mã "Bạn 0CWZZ2I" khó hiểu dù bé vừa nhập biệt danh. Ẩn tên là chủ đích (bảo vệ riêng tư), nhưng nên thay bằng tên con vật + hình.
- Bảng tiến độ và xếp hạng trên tivi chỉ là số và một dòng, không có chuyển động hay không khí thi đua.
- Phản hồi đúng/sai là một thanh ngang đè lên vùng đáp án; bé phải tìm nút "Câu tiếp theo (Enter)" (chữ "Enter" vô nghĩa trên điện thoại).
- Màn chào và "Chạm để bắt đầu" là hai màn liền nhau, nền trắng, không theo chủ đề.
- Trang soạn hiện chủ đề rừng nhưng học sinh thấy chủ đề đại dương (quan sát ở ảnh bạn gửi cho game 1).

## 4. Phương án cải thiện

**Đợt 1, sửa lỗi chặn (nên làm trước demo)**
1. Đưa "Mã của em trên TV" vào trong đầu sân chơi thay vì đặt ngoài (một chỗ, hết cắt đáp án ở phòng thi đấu).
2. Cho lưới sắp xếp chiều cao tối thiểu; màn thấp thì ẩn lưới cũ và chỉ hiện thứ tự đúng.
3. Khung "Chơi thử": dựng theo kích thước thiết bị cố định rồi thu nhỏ cả khung, không cuộn bên trong.
4. Màn kết quả và màn biệt danh: bố cục hai cột khi màn ngang thấp.
5. Thêm e2e đo "không nút nào nằm ngoài màn hình" ở 800×320 cho cả 10 dạng game và phòng thi đấu, để lỗi này không quay lại.

**Đợt 2, nội dung AI đúng ngay lần đầu**
1. Chỉ gợi ý dạng game mà kho hình đáp ứng được; bổ sung hình chim và con vật.
2. "Tìm đúng vật": dựng cảnh từ các hình trong kho với vị trí biết trước để vùng đúng có sẵn; chưa làm được thì ẩn khỏi gợi ý.
3. Chặn tên game bắt đầu bằng "Mục tiêu"; lấy tên ngắn từ ý tưởng.
4. Thẻ biểu thức không gắn hình số; câu đếm phải hiện đúng số lượng vật, đáp án mầm non xếp tăng dần.
5. Quá hạn AI: tự thử lại một lần, hiện tiến trình, giữ nguyên ý tưởng.

**Đợt 3, hấp dẫn hơn**
1. Gộp màn chào và chạm để bắt đầu, dùng nền chủ đề.
2. Phòng chờ có linh vật, avatar con vật cho từng bạn, tivi hiện các bạn nhảy vào.
3. Phản hồi đúng/sai ngay tại đáp án, tự chuyển câu cho mầm non.
4. Tivi: bố cục rộng riêng cho từng dạng game; bảng xếp hạng có chuyển động và bục vinh danh.
5. Phòng tự đóng khi mọi bạn đã xong.

## 5. Dữ liệu thử còn lại trên tài khoản

- 10 game ở bảng trên, 8 đã đăng.
- Bản nháp thừa do lỗi script của tôi: "Bé tìm con vật không biết bay" (`04fc13d0…`), "Bé Rửa Tay Sạch Sẽ" (`9bd2194e…`), có thể còn bản khác.
- Phòng thi đấu PIN 982594 (game 2) còn mở.

Chưa xoá hay đóng gì.
