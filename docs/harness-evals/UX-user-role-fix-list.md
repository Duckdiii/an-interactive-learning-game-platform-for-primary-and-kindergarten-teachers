# Danh sách lỗi cần sửa sau thử nghiệm đóng vai người dùng (2026-12-07)

Tổng hợp từ [kịch bản và kết quả 6 lượt](UX-user-role-test-scenario.md) (U1 đến U42). Chia theo ưu tiên; mỗi mục ghi nơi nhiều khả năng cần sửa. Nơi sửa là suy đoán từ code đã đọc, cần xác nhận trước khi làm. Sửa đổi field hay endpoint phải theo quy tắc contract trong `CLAUDE.md`.

## P0: chặn việc dùng thật

| # | Mã | Việc cần sửa | Nơi sửa (dự đoán) |
|---|---|---|---|
| 1 | U20, U27 | Phiên tự luyện (SELF) bỏ dở khóa việc sửa game: không làm lại được câu, không lưu được tên game đã xuất bản, dù mọi phòng đã kết thúc. Phiên SELF chưa hết hạn không nên tính là "chưa kết thúc" khi sửa; nếu cần khóa thì nói rõ lý do và thời điểm mở khóa (thông báo hiện nói "phòng chơi") | `GameService.requireNoUnfinishedSession` (dòng ~298), query `GameSessionRepository.hasUnfinishedSession`, `viText.ts:829` |
| 2 | U32 | **Đóng, theo thiết kế (kiểm tra mã 2026-12-07):** schema AI không có tọa độ, `QuestionIllustrationEnricher` bỏ qua SPOT_THE_TARGET vì tọa độ gắn với cảnh; bản nháp có `hitRegion` null, trình soạn đã báo "Chưa chọn vùng mục tiêu trên ảnh (cần chọn trước khi xuất bản)" và chặn xuất bản. Gốc: Game Chạm mục tiêu do AI sinh ra chưa chơi được (chưa có vùng đích, 0/1 sẵn sàng, chỉ 1 câu). Cần để AI đặt vùng đích, hoặc báo ngay sau khi sinh "cô cần chọn vùng" | `service/generation`, schema `game-ai-output` (SPOT_THE_TARGET) |
| 3 | U33, U39, U2 | Hình sai hoặc lộ đáp án: Điền hình hiện hình con bò cho "bố"; Tìm khác loại chỉ có hình ở đáp án đúng; Đếm đồ vật chỉ có một quả táo cho "3 quả táo". Cần luật Layer 2 và prompt bảo đảm hình khớp chữ, cả bốn ô cùng có hình hoặc cùng không, và số lượng đồ vật khớp số | `service/validation/rule`, prompt sinh game, bộ chọn hình (asset retriever) |
| 4 | U1 | Điện thoại ngang 812×375: canvas cao 566px, khay đồ vật và nút "Xong rồi!" nằm dưới màn hình, bé phải cuộn khi kéo thả. **Giảm một phần (2026-12-07):** rổ nay co giãn theo số vật đang nằm trong rổ (`zoneCounts` trong `computeDragDropLayout`); canvas lúc mới vào giảm 555px còn 483px, vẫn cao hơn khung 375px nên trang còn cuộn: tiêu đề + rổ tối thiểu 1 hàng + khay + nút, mỗi mục ≥64px, không thể vừa 375px nếu không bỏ cỡ chạm. Muốn hết cuộn cần đổi bố cục (vd. khay và rổ cạnh nhau ở màn ngang), chưa làm | `frontend/src/games/drag-drop/dragDropLayout.ts` |

## P1: ảnh hưởng chất lượng trải nghiệm

| # | Mã | Việc cần sửa | Nơi sửa (dự đoán) |
|---|---|---|---|
| 5 | U4, U26 | U4 là báo nhầm (khay Kéo thả đã ép vật ≥64px thật, test `dragDrop.test.ts`); U26 đã sửa. Gốc: Mục chạm dưới 64px: thẻ trong khay (~50px) và nút mũi tên ⬅️➡️ của game Sắp xếp (28px) | renderer Kéo thả, renderer Sắp xếp |
| 6 | U3, U21, U35 | U21 đã sửa (lưới Lật thẻ tự chia cột, `MemoryCardPlayable.tsx`). Gốc: Chữ "Đúng: Giỏ…" bị cắt và đè lên nhãn; thẻ Lật thẻ đè nhau theo chiều ngang; cây trang trí che chữ "T" trong Xáo chữ | renderer Kéo thả, Lật thẻ, Xáo chữ |
| 7 | U34 | Điện thoại dọc: thanh điều hướng 6 mục xếp 2 hàng (~270px) che phần dưới màn chơi; nên ẩn khi đang chơi thử | khung ứng dụng giáo viên (layout, bottom nav) |
| 8 | U10, U11, U24 | Phòng chờ Live Arena: giáo viên không thấy danh sách học sinh và QR; học sinh không thấy tên mình, tên đội, không có hình hay phản hồi | trang `/rooms/host`, `/join`, WebSocket phòng chờ |
| 9 | U12 | Menu thẻ game thiếu Nhân bản và Xóa (UC-17) | `/workspace`, menu thẻ game; endpoint nếu chưa có theo `openapi.yaml` |
| 10 | U36, U37 | Trang kết quả tự mâu thuẫn (trạm 0% mà "chưa có câu cần ôn", "về đích 0%" trong khi đúng 100%); tiêu đề "Chi tiết câu 1: Câu 1" không có đề câu | trang `/results`, dịch vụ thống kê |
| 11 | U38, U28, U41 | AI sinh quá ít câu và có lỗi chính tả (Ghép đôi 1 câu, "Ụ cục tác"); Lật thẻ không cảnh báo khi sửa chữ mà hình giữ nguyên; Back khi sinh để lại game "ma" trong danh sách | prompt và kiểm tra số câu tối thiểu, trình soạn Lật thẻ, luồng sinh game |

## P2: nên sửa

| # | Mã | Việc cần sửa |
|---|---|---|
| 12 | U14, U15, U40 | **U14, U15, U40 đã sửa (2026-12-07):** trang kết thúc Live Arena có câu khích lệ theo số câu đúng; gợi ý "thử một lần nhé" đếm lại khi bé chạm vào màn chơi. Gốc: Lời khích lệ không thống nhất: trang kết thúc học sinh trong Live Arena không khích lệ; câu "Con cứ thử một lần nhé" hiện cả khi vừa đặt đúng; Trắc nghiệm nói "Chưa đúng." cộc lốc |
| 13 | U7, U6, U16, U25 | **U7, U6, U16 đã sửa; U25 chưa (U25 là theo thiết kế: ô "số học sinh tối đa" chỉ áp cho chế độ cá nhân, chế độ đội thay bằng số đội và cách chia):** cảnh báo chọn môn và khối tự mất khi đã chọn; nhãn "N/N sẵn sàng" ẩn khi còn lỗi cấp game (vd. tên trống). Gốc: Thông báo cũ không biến mất: "Đăng ký thành công" còn trên lỗi đăng nhập; cảnh báo chọn môn và khối còn sau khi chọn; nhãn "2/2 sẵn sàng" khi tên game trống; ô "số học sinh tối đa" đổi chỗ khi đổi chế độ |
| 14 | U13, U5, U8, U29 | **U5, U13, U8, U29 đã sửa (U8, U29 bằng container query, chưa xem lại trên trình duyệt)** Gốc: Trang `/rooms/host` và `/join` không cùng phong cách; link "vẫn chơi màn dọc" nhỏ và nhạt; ô nhắn trợ lý hẹp ở 1024px; nhãn trình soạn xuống dòng ở cột hẹp |
| 15 | U23 | **Đã xử lý:** không in liên kết vì `backend/.env` đặt `MAIL_ENABLED=true` (đang gửi SMTP thật, đúng thiết kế; muốn in liên kết thì đặt `MAIL_ENABLED=false` và `MAIL_LOG_RESET_LINK=true`); cảnh báo `TaskExecutor` hết nhờ `AsyncConfig` chỉ định `applicationTaskExecutor`. Gốc: Quên mật khẩu không in liên kết dù `MAIL_LOG_RESET_LINK=true`; cần kiểm tra cấu hình hay lỗi. Cảnh báo "More than one TaskExecutor bean found" của `@Async` cần xử lý (`config/AsyncConfig`) |

## P3: ghi nhận, cần quyết định hoặc kiểm lại

| # | Mã | Nội dung |
|---|---|---|
| 16 | U9, U17 | Đối chiếu UC-08 (tên hiển thị học sinh tự luyện) và UC-16 (môn học chưa tự điền theo lớp) |
| 17 | U18 | `accessToken` còn trong `localStorage` (đã biết ở C1, vấn đề 7), kế hoạch chuyển sang cookie |
| 18 | U19 | Bảng giáo viên chậm 6 đến 10 giây ở tab nền; kiểm lại với hai thiết bị |
| 19 | U22 | Giọng đọc (FR-11) chưa kiểm được vì thiếu khóa TTS trong môi trường thử |
| 20 | U30, U31, U42 | Đăng ký bằng curl có dấu bị 400 (khả năng do mã hóa terminal), trường thừa bị 400 không nêu tên trường, Gemini 503 chưa rõ thông báo cho giáo viên |

## Chưa kiểm được (cần dữ liệu hoặc quyền)

- S9 quản trị viên (UC-12 đến UC-14): cần `APP_ADMIN_PASSWORD`; người dùng nhập, không giao cho agent.
- Tạo game ôn tập từ "Cần ôn lại": cần nhiều lượt chơi có câu sai.
- Tệp giáo án .docx thật; game Nghe-nhìn và Chạm mục tiêu ở màn chơi.
- Giọng đọc, email đặt lại mật khẩu (thiếu khóa và cấu hình).
- Thiết bị thật (cảm ứng, QR); thử nghiệm chỉ mô phỏng khung nhìn.
