# Kiểm thử 10 kịch bản, đợt 3 (2026-12-23)

Staging sau PR #181 (`3f5ab95c`), đã có ba nhóm sửa. Thử trên trang soạn, khung 1280×800.

## 1. Kết quả

8/10 tạo được. 3 kịch bản đạt gần đúng yêu cầu (#2, #4, #7).

| # | Kịch bản | Đúng | Sai hoặc thiếu |
|---|---|---|---|
| 1 | Lật thẻ phép cộng ↔ kết quả, 6 cặp | Ghép hai mặt được, 1 màn, không đếm ngược | **Chỉ có 3 cặp**; thẻ số có hình dù cấm; chữ trên thẻ rất nhỏ; không tải được giọng đọc phản hồi |
| 2 | Lật thẻ hình ↔ từ tiếng Anh, 6 con | Đủ 6 cặp, một mặt hình một mặt chữ, 90 giây | Hình lẫn ba bộ vẽ; thẻ ý tưởng ghi "khoảng 1 phút" |
| 3 | Nối đồ dùng ↔ từ tiếng Anh, 6 cặp | 6 cặp, 1 màn, cột phải chỉ chữ | Cột hình vẫn kèm chữ tiếng Việt |
| 4 | Kéo 8 món vào 2 giỏ, mầm non | Đúng 8 món, đúng giỏ, 1 màn; báo rõ việc làm thay | Phải tự chọn môn; hình và chữ nhỏ dù xin "hình to" |
| 5 | Điền từ trong đoạn văn cho sẵn | Giữ nguyên đoạn văn, đúng 3 chỗ trống | **Đáp án nhiễu cũng đúng** ("chăm", "đẹp", "tươi", "bay nhảy"); không có ngân hàng từ và không báo |
| 6 | Tìm con vịt giữa 5 con, 4 lượt | Chọn đúng game tự do | **3 lượt, 3 con; lượt 2 và 3 hỏi gà và bò**; vịt đúng nằm ở vị trí đầu; cây che vịt |
| 7 | Sắp xếp 5 bước rửa tay | Đúng 5 bước, 1 màn, đủ hình | Thẻ ý tưởng ghi "5 câu · 5 phút"; nút mũi tên nhỏ |
| 8 | Đúng/sai giao thông, 6 câu | 6 câu, đáp án đúng, có hình, không đếm ngược | **Đúng/Sai đổi chỗ** giữa các câu; báo "chưa hỗ trợ giải thích" trong khi DSL trắc nghiệm có `explanation`; hình quả bóng không minh họa được câu |
| 9 | Nghe tiếng Anh chọn màu, 8 lượt | Thẻ ý tưởng đúng | **Không tạo được** (3 lần): lần đầu `AI_GENERATION_TIMEOUT` ở bước kiểm YCCĐ, sau đó `GENERATED_CONTENT_UNVERIFIED` |
| 10 | Xếp chữ tên nghề, 6 từ có khoảng trắng | | **Không tạo được** (2 lần, `GENERATED_CONTENT_UNVERIFIED`); trước đó AI tự đổi xếp chữ sang trắc nghiệm |

## 2. Lỗi theo mức

**A (sai bài học hoặc không chơi được)**
1. Số cặp không được kiểm sau khi sinh (#1). Bước hiểu ý liệt kê kết quả trùng (5, 5, 6, 6, 7, 7), luật cấm trùng mặt thẻ, game còn 3 cặp. Luật trùng mặt là phần mới của đợt sửa nhóm 3. Nguyên nhân sinh ra 3 cặp là suy đoán, chưa xem log server.
2. Nghe chọn màu bị người duyệt AI từ chối (#9). Suy đoán: prompt duyệt bắt `answerCorrect=false` khi đáp án phụ thuộc hình không đính kèm, còn mảng màu không nằm trong danh mục hình.
3. Xếp chữ tên nghề bị từ chối (#10). Chưa rõ nguyên nhân; đợt trước xếp chữ đồ vật tạo được.
4. Đáp án nhiễu cũng đúng (#5); người duyệt AI không bắt.
5. Game tự do không giữ mục tiêu "tìm con vịt", số lượt, số con (#6).

**B**
- Đúng/Sai đổi vị trí (#8).
- Câu "chưa hỗ trợ" sai với giải thích sau câu (#8); đổi kiểu chơi giáo viên đã nêu (#10).
- Ảnh trang trí trên thẻ số dù giáo viên cấm hình (#1).
- Số câu trên thẻ ý tưởng khác số màn thật (#1 ghi 1 nhưng thiếu cặp; #7 ghi 5, ra 1).

**C**
- Chữ và hình nhỏ ở khung Chơi thử (#1, #4, #8).

## 3. Đề xuất

1. Kiểm số cặp/vật giáo viên yêu cầu ngay sau khi sinh, thiếu thì sinh lại; cặp phép tính phải có kết quả khác nhau.
2. Xem log server cho #9 và #10 rồi nới đúng luật duyệt.
3. Đúng/Sai luôn theo một thứ tự; đáp án nhiễu điền từ không được thay được vào câu.
4. Game tự do: giữ nguyên vật cần tìm qua mọi lượt.

## 4. Phạm vi

- Chơi thử màn đầu: #1 đến #4, #6 đến #8. Lật hết thẻ: #1, #2.
- Chưa thử: học sinh chơi bằng mã, phòng thi đấu, điện thoại thật, nghe âm thanh.
- 8 game nháp còn trên tài khoản, chưa đăng, chưa xoá.
