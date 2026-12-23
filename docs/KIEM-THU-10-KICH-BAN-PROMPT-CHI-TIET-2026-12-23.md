# Kiểm thử 10 kịch bản với prompt chi tiết (2026-12-23)

Staging, bản `ef46189d`. Mỗi prompt nêu số câu, thứ tự, hình, phản hồi và thời gian. Ảnh ở `ui-snapshots/2026-12-23-kiem-prompt-chi-tiet/`.

## 1. Kết quả theo kịch bản

10/10 tạo được (kịch bản 9 phải thử lại). **Chưa kịch bản nào đúng hết yêu cầu.**

| # | Kịch bản | Làm đúng | Sai hoặc thiếu |
|---|---|---|---|
| 1 | Cộng trong phạm vi 10, lớp 1, 8 câu | 8 câu, 3 đáp án, không số 0, tổng đúng khoảng | Hình chỉ hiện số hạng đầu (2 củ cho "2 + 1"), giải thích không đếm từng củ |
| 2 | Nghe chọn quả, mầm non, 6 lượt | 6 lượt đúng thứ tự, 3 hình | Tên game là đoạn "Mục tiêu: …"; đọc "Bé hãy tìm" thay vì "Con hãy tìm"; không báo là không đọc chậm được |
| 3 | Con vật khác nhóm, lớp 2, 5 câu | 5 câu đúng chủ đề từng câu, 30 giây | **Không có hình**, chỉ chữ; không có giải thích (đã báo trước) |
| 4 | Tìm vật trong tranh nông trại, 4 cảnh | Đúng 4 vật cần tìm | **Mỗi cảnh chỉ có đúng một vật, to, ở giữa**; 0/4 câu sẵn sàng |
| 5 | Nối nghề nghiệp, lớp 3, 6 cặp | Đủ 6 từ | **6 câu × 3 cặp, mỗi từ lặp 3 lần**; hai cột cùng một hình; cột phải ghi tiếng Việt dù cấm |
| 6 | Lật thẻ bảng nhân 2, 8 cặp | Đủ 2×1 đến 2×8 | **Không ghép phép tính với kết quả**; **thẻ không xáo**; 8 màn thay vì 1; lời dẫn đọc luôn đáp án; thẻ số có hình dù cấm |
| 7 | Phân loại rác, lớp 1, 9 vật | 3 thùng, phân loại đúng (đã xem 3 câu đầu) | **9 câu × 3 vật = 27 lượt kéo**; túi nylon dùng hình chai nhựa, gốm vỡ dùng hình đá |
| 8 | Điền từ trong đoạn văn cho sẵn | 3 chỗ trống | **Tự bịa 2 trong 3 câu** dù yêu cầu không đổi đoạn văn; không có ngân hàng 5 từ |
| 9 | Vòng đời bướm, 4 bước | 4 bước đúng thứ tự | Thiếu câu mô tả mỗi bước; lần đầu lỗi `CURRICULUM_UNAVAILABLE` |
| 10 | Xếp chữ đồ trong nhà, lớp 4 | 6 từ, ngắn trước | 40 giây thay vì 45; tên game ghi "đồ dùng phòng học" |

Mã đã xuất bản: #1 `28XCYZ`, #6 `WNYTWR`, #8 `TGL4M3`.

## 2. Lỗi theo nhóm

Mức: **A** sai bài học hoặc không chơi được · **B** kém rõ rệt · **C** đánh bóng.

### Kỹ thuật

| Mức | Lỗi | Nguyên nhân |
|---|---|---|
| A | Lật thẻ không xáo: thẻ 1 và thẻ 9 luôn giống nhau, cặp nào cũng thẳng hàng. Ảnh hưởng **mọi** game lật thẻ | `MemoryCardPlayable.tsx:56`: khóa sắp xếp chỉ dùng ký tự đầu (`p`, giống nhau) và ký tự cuối (`a`/`b`) của id, nên mọi thẻ `-a` đứng trước mọi thẻ `-b` |
| B | Tên game vẫn là "Mục tiêu: …" (đợt 2 sửa sót) | `AudioVisualMatchGameDslFactory` và `OddOneOutGameDslFactory` tự cắt tên từ chủ đề, không gọi `titleOf` |
| B | Lỗi tra chương trình học làm hỏng cả lượt tạo (1/11 lượt) | Không tự thử lại với `CURRICULUM_UNAVAILABLE` (503) |

### Logic nghiệp vụ và nội dung AI

| Mức | Lỗi | Ghi chú |
|---|---|---|
| A | "N cặp / N vật" bị hiểu thành N câu (#5, #6, #7) | Prompt của bước hiểu ý đã dặn không làm vậy nhưng model không theo; bước sinh bị ép đúng N câu. Chưa có kiểm tra bằng code |
| A | Lật thẻ chỉ ghép hai thẻ giống hệt nhau | DSL chỉ có một `content` mỗi cặp. Yêu cầu "phép tính ↔ kết quả" không làm được mà thẻ ý tưởng không báo |
| A | Nối cặp: hai cột cùng hình nên nối theo hình, không cần đọc tiếng Anh | |
| A | Sửa nội dung giáo viên cho sẵn (đoạn văn) | Thẻ ý tưởng lại khẳng định "đúng theo yêu cầu" |
| A | "Tìm đúng vật" hứa "ít nhất 4 vật gây nhiễu, gợi ý sau 2 lần sai" nhưng cảnh chỉ có 1 hình | DSL chỉ có một ảnh nền mỗi câu |
| B | Yêu cầu bị bỏ mà không báo: câu lệnh đọc nguyên văn, giọng chậm, giải thích bằng cách đếm, ngân hàng từ, phát âm khi nối đúng | Danh sách "Làm thay" không đầy đủ, giáo viên tưởng đã làm |
| B | Đếm ngược tự bật khi không yêu cầu (#5, #7, #8, #9) | Mặc định bật cho lớp 1 trở lên |

### UI/UX

| Mức | Lỗi | Chỗ thấy |
|---|---|---|
| B | Nút "Bắt đầu" nằm dưới mép (vị trí 420px trên màn cao 375px) | Màn hướng dẫn, điện thoại ngang |
| B | Chơi thử hiện chủ đề nông trại/vũ trụ, học sinh thấy đại dương | #6, #8 |
| B | Chơi thử khi chưa chọn vùng: chạm đâu cũng sai, bảo "nhìn vị trí khoanh xanh" nhưng không có | #4 |
| B | Đồng hồ chạy trong lúc thẻ còn đang hiện ra | #6 |
| C | Chữ trong ô đáp án rất nhỏ ở khung Chơi thử; hàng đáp án bị cắt đáy | #1, #3, #8 (trên điện thoại chữ đọc được) |

## 3. Đề xuất sửa

**Đợt A (nhỏ, sửa ngay được)**
1. Xáo thẻ lật bằng hàm xáo theo hạt giống đúng, kèm test.
2. Cho hai factory dùng `titleOf`.
3. MATCHING, MEMORY_CARD, DRAG_DROP: gom số cặp/vật vào một câu bằng code, không tin model.
4. Tự thử lại một lần khi tra chương trình học lỗi.
5. Màn hướng dẫn điện thoại ngang: ghim nút "Bắt đầu".

**Đợt B (nội dung đúng yêu cầu)**
1. Nối cặp: cột chữ không kèm hình khi cột kia là hình.
2. Điền từ: giáo viên cho đoạn văn thì mọi câu phải là trích đoạn đó, kiểm bằng code.
3. Yêu cầu không làm được phải liệt kê đủ ở "Làm thay".
4. Khác loại: luôn có hình, không đủ hình thì báo.

**Đợt C (đổi contract, cần bạn quyết)**
1. Lật thẻ hai mặt khác nhau (đổi DSL v1.0.0).
2. "Tìm đúng vật" ghép cảnh nhiều hình từ kho, có sẵn vùng đúng.

## 4. Phạm vi đã thử

- Tạo: 10/10. Đọc dữ liệu game: 10/10.
- Chơi thử trong trang soạn: 10/10, chỉ màn đầu (trả lời thử ở #1, #4).
- Học sinh chơi bằng mã trên khung 812×375: #6 (lật 9 cặp lượt), #8 (màn đầu).
- **Chưa thử:** phòng thi đấu, tivi, nhiều học sinh, điện thoại thật, nghe âm thanh, trò chuyện sửa game.

Dữ liệu thử còn lại trên tài khoản: 10 game, 3 đã đăng. Chưa xoá gì.
