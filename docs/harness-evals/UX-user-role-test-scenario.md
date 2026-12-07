# Kịch bản thử nghiệm đóng vai người dùng (2026-12-07)

Mục tiêu: đi tay trên trình duyệt như người dùng thật, tìm lỗi mà test tự động chưa thấy (chữ khó hiểu, luồng cụt, phản hồi sai, trẻ khó thao tác). Khác với [C1-ui-flow](C1-ui-flow.md) ở chỗ phủ thêm học sinh, Live Arena, quản trị viên và các tình huống sai.

Nguồn yêu cầu: [FR-summary](../srs/FR-summary.md), UC-01 đến UC-18. Chưa có bước nào được chạy.

## Điều kiện chạy (cần chốt trước)

| Việc | Hiện trạng | Cần |
|---|---|---|
| Backend `:8080`, frontend `:5173` | Đang tắt | Khởi động bằng `./mvnw spring-boot:run` và `preview_start frontend` |
| Gemini | `GEMINI_GAME_GENERATION_ENABLED=false` trong mẫu env | **User chọn**: AI thật (tốn quota) hay backend AI giả (`spring-boot:test-run`, cần Docker, nội dung cố định) |
| Dữ liệu | `backend/.env` trỏ Supabase dùng chung | **User chọn**: chấp nhận tạo tài khoản và game test `uxtest-*@example.test` trên DB đó, hay dùng DB cục bộ |
| Email quên mật khẩu | `MAIL_ENABLED=false` | Đặt `MAIL_LOG_RESET_LINK=true` để lấy link từ log backend |
| Admin | `APP_ADMIN_EMAIL` có trong env mẫu | User tự nhập mật khẩu admin vào ô đăng nhập, tôi không nhập |

## Các vai và dữ liệu

| Vai | Mô tả | Dữ liệu |
|---|---|---|
| Cô Lan | Giáo viên mầm non, ít rành công nghệ, dùng điện thoại là chính | Tài khoản mới `uxtest-lan-<ts>@example.test` |
| Cô Hà | Giáo viên tiểu học, lớp 2, mở phòng thi đấu theo đội | Tài khoản mới thứ hai |
| Bé An | Học sinh, không đăng nhập, mở link bằng điện thoại (viewport 375×812) | Mã chia sẻ của game đã xuất bản |
| Bé Bin, Bé Cúc | Học sinh vào phòng Live Arena bằng PIN | Hai tab trình duyệt riêng |
| Thầy Quản trị | Quản trị viên | Tài khoản admin do user cung cấp |

## Kịch bản

Mỗi kịch bản ghi: kết quả mong đợi, và những gì tôi để ý thêm ngoài "chạy được" (chữ, màn hình trống, nút không rõ, lỗi console, mạng).

### S1. Cô Lan đăng ký và đăng nhập (UC-01, UC-15)
1. Đăng ký với mật khẩu yếu (thiếu ký tự đặc biệt) → thông báo lỗi phải nói rõ thiếu gì.
2. Đăng ký email đã tồn tại → thông báo không lộ thông tin thừa.
3. Đăng ký đúng → về `/login`, có thông báo thành công.
4. Đăng nhập sai mật khẩu 1 lần, rồi đúng → vào `/dashboard`.
5. Quên mật khẩu: gửi email, lấy link từ log backend, đặt lại, đăng nhập bằng mật khẩu mới.
6. Tải lại trang giữa chừng, đóng tab rồi mở lại → còn đăng nhập (refresh), đăng xuất thì bị đẩy ra.

### S2. Cô Lan khai hồ sơ và lớp (UC-16)
1. Tạo hồ sơ, thêm lớp "Lá 1" (mầm non). Sửa, xóa lớp.
2. Sang trang tạo game: môn, khối lớp có được điền sẵn theo lớp không.

### S3. Cô Lan tạo game từ lời mô tả (UC-02, UC-03)
1. Mô tả ngắn "Dạy bé đếm quả táo từ 1 đến 5" → "Để AI soạn giúp" → màn "Hệ thống hiểu như sau" → "Đúng rồi, tạo game".
2. Mô tả quá ngắn, để trống, mô tả có từ cấm → phải có thông báo thân thiện, không treo.
3. Tải giáo án `.docx` rồi `.pdf` nhỏ; thử tệp sai định dạng và tệp quá lớn.
4. Trong lúc chờ AI: có chỉ báo tiến độ, bấm lại nhiều lần có tạo trùng không, bấm Back thì sao.
5. Chơi thử: trả lời đúng, sai, chơi hết, chơi lại; điểm không được ghi nhận, trạng thái vẫn là bản nháp.

### S4. Cô Lan chỉnh sửa (UC-04, UC-05, UC-06)
1. Sửa câu chữ, đổi đáp án đúng, thêm/xóa thẻ câu hỏi, đổi hình, đổi âm thanh; xem trước cập nhật ngay.
2. Làm hỏng có chủ ý: xóa hết lựa chọn, để hai đáp án đúng, câu hỏi trống → báo lỗi dễ hiểu, không lưu bản hỏng.
3. Yêu cầu AI làm lại riêng một câu → các câu khác giữ nguyên; thử hoàn tác.
4. Đóng tab khi đang sửa, mở lại → mất gì không (tự lưu).

### S5. Cô Lan xuất bản và chia sẻ (UC-07, UC-17)
1. Xuất bản → có mã 6 ký tự, link, QR. Quét/mở link ở tab ẩn danh.
2. Kho game: tìm, lọc, nhân bản, xóa (có hộp xác nhận), mở lại bản nháp.
3. Sửa game đã xuất bản: học sinh đang chơi có bị ảnh hưởng không.

### S6. Bé An tự luyện tập (UC-08, UC-10, UC-11), viewport điện thoại
1. Mở `/play/<mã>`, nhập tên hiển thị, chơi từng loại game có trong kho. Nếu có thể, sinh đủ 10 loại: Quiz, Audio-Visual Match, Odd One Out, Spot the Target, Matching, Memory Card, Drag & Drop, Ordering, Visual Cloze, Word Scramble.
2. Với mỗi loại: nút đủ lớn (≥ 64px), đáp án sai chỉ báo nhẹ nhàng và chỉ ra đáp án đúng, có nút nghe lại, giọng đọc phát đúng, kéo-thả/lật thẻ mượt trên cảm ứng.
3. Mã sai, mã của game chưa xuất bản, mã hết hạn → màn hình báo lỗi cho trẻ/phụ huynh.
4. Chơi hết → màn kết quả khích lệ; "Chơi lại".
5. Xoay ngang/dọc, thu nhỏ cửa sổ, không có âm thanh (tắt tiếng).

### S7. Live Arena: Cô Hà, Bé Bin, Bé Cúc (UC-09)
1. Cô Hà mở phòng SOLO từ kho game → PIN và QR.
2. Hai tab học sinh vào bằng PIN, đặt tên; kiểm tra tên trùng và tên bậy.
3. Cô Hà bắt đầu → cả hai thấy câu hỏi; trả lời với tốc độ khác nhau → điểm và bảng xếp hạng cập nhật theo thời gian thực.
4. Cô Hà tạm dừng, tiếp tục, kết thúc; học sinh thấy gì ở mỗi trạng thái.
5. Một học sinh đóng tab giữa chừng rồi vào lại (reconnect); học sinh vào muộn sau khi bắt đầu.
6. Lặp lại với phòng TEAM (thi đấu theo đội), bảng xếp hạng theo đội.

### S8. Cô Hà xem kết quả lớp (UC-18)
1. Sau S6/S7: xem kết quả theo lượt và theo từng câu, mục "Lớp mình cần ôn lại".
2. Tạo game ôn tập từ lỗi hay gặp. Không được thấy thông tin nhận dạng của học sinh.

### S9. Quản trị viên (UC-12, UC-13, UC-14)
1. Đăng nhập admin → trang theo dõi chi phí, token, trạng thái máy chủ.
2. Danh sách giáo viên: tìm, lọc, khóa tài khoản Cô Lan → Cô Lan đăng nhập bị từ chối với thông báo rõ; mở khóa.
3. Cấu hình AI: đổi tham số, đóng băng và khôi phục prompt; nhật ký thao tác ghi đúng.
4. Giáo viên vào được trang admin bằng cách gõ URL không (phải bị chặn).

### S10. Phân quyền và độ bền (chéo)
1. Cô Hà mở link `/workspace/editor?gameId=<game của Cô Lan>` → bị chặn.
2. Hết hạn token giữa chừng; mất mạng khi đang lưu.
3. Console, mạng: lỗi 4xx/5xx bất thường, cảnh báo React, ảnh vỡ.

## Cách ghi kết quả

Tôi ghi bảng bên dưới theo từng bước, kèm ảnh chụp cho lỗi nhìn thấy được.

| Mã | Kịch bản/bước | Mức (Cao/Trung bình/Thấp) | Hiện tượng | Mong đợi | Bằng chứng |
|---|---|---|---|---|---|

Mức Cao: không hoàn thành được luồng chính, mất dữ liệu, lộ dữ liệu, trẻ không chơi được. Trung bình: làm được nhưng gây hiểu nhầm hoặc phải thử lại. Thấp: chữ, bố cục, thẩm mỹ.

## Giới hạn

- Giọng đọc và chất lượng nội dung AI chỉ đánh giá được ở mức tôi quan sát; không thay thế giáo viên và trẻ thật.
- Không nhập mật khẩu admin hay khóa API; không quét mã QR bằng điện thoại thật (mở link tương ứng).
- Canvas Konva không có DOM cho từng đáp án, nên thao tác chơi game bấm theo toạ độ và có thể không chính xác ở game có chuyển động.

## Kết quả lượt 1 (2026-12-07, Gemini thật, DB Supabase dùng chung)

Đã chạy: S1 (trừ quên mật khẩu), S3 (một ý tưởng, chưa thử đầu vào xấu và tải giáo án), S5 (xuất bản), S6 (một game kéo thả, màn hình 812×375). Chưa chạy: S2, S4, S7, S8, S9 (thiếu mật khẩu admin), S10. Tài khoản test: `uxtest-lan-1207@example.test`, game "Khu vườn táo nhỏ" (mã chia sẻ 53DP5V).

Chạy tốt: mật khẩu yếu báo rõ phần còn thiếu; đăng nhập sai báo chung chung đúng cách; phiên giữ qua tải lại trang; tạo game bằng Gemini mất khoảng 15 giây, có thanh tiến độ ghi rõ là "ước tính"; kéo thả hoạt động; trả lời sai chỉ nhắc nhẹ "Có chỗ chưa đúng, mình cùng xem lại nhé!" và đánh dấu đáp án đúng; học sinh vào bằng link không cần đăng nhập.

| Mã | Bước | Mức | Hiện tượng | Mong đợi |
|---|---|---|---|---|
| U1 | S6 | Cao | Điện thoại ngang 812×375: canvas cao 566px bắt đầu từ y=98, chỉ thấy khoảng 220px; khay đồ vật và nút "Xong rồi!" nằm dưới màn hình, trang dài 724px phải cuộn. Bé phải cuộn giữa lúc kéo thả | Vừa khít chiều cao màn hình ngang |
| U2 | S3 | Cao | Game "đếm quả táo": mỗi thẻ chỉ có MỘT quả táo kèm chữ "1/2/3 quả táo". Bé mầm non không đếm được bằng mắt và chưa đọc được chữ, nên chỉ đoán (cùng họ lỗi KNOWN-GAPS #23) | Thẻ "3 quả táo" hiện đúng 3 quả |
| U3 | S3 | Trung bình | Sau khi nộp sai, nhãn "Đúng: Giỏ…" trên thẻ bị cắt, chữ rất nhỏ và đè lên "3 quả táo" | Chữ đọc được |
| U4 | S3 | Trung bình | Thẻ trong khay cao khoảng 50px, dưới ngưỡng 64px cho trẻ nhỏ | ≥ 64px |
| U5 | S6 | Thấp | Màn xoay ngang: link "Người lớn: vẫn chơi màn dọc" nhỏ, màu nhạt | Nút rõ hơn |
| U6 | S3 | Thấp | Cảnh báo "Cô chọn môn học và khối lớp trước…" vẫn hiện sau khi đã chọn xong | Tự biến mất |
| U7 | S1 | Thấp | Đăng nhập sai: thông báo "Đăng ký thành công, mời đăng nhập" vẫn nằm trên thông báo lỗi | Xóa thông báo thành công khi có lỗi |
| U8 | S3 | Thấp | Màn "Trao đổi với trợ lý" ở 1024px: ô nhắn tin hẹp, chỉ rộng cỡ chữ "Nhắn" | Ô nhắn rộng đủ dùng |
| U9 | S6 | Thông tin | Trang học sinh không hỏi tên hiển thị, trong khi FR-08 nói ghi nhận kèm tên hiển thị | Cần đối chiếu UC-08 |

## Kết quả lượt 2 (2026-12-07)

Đã chạy thêm: S2 (tạo lớp "Lớp 2A"), S7 (phòng SOLO, hai học sinh Bin và Cúc), S8 (một lượt kết quả), S10 (phân quyền bằng API), S4 (tên game trống). Phòng PIN 193952 đã kết thúc.

Chạy tốt: lớp lưu được; tên bậy bị chặn ("chứa từ ngữ không phù hợp chuẩn học đường"); tên trùng báo rõ; giáo viên bắt đầu, tạm dừng, tiếp tục, kết thúc và học sinh đổi trạng thái theo; tải lại trang vẫn nối lại phòng; điểm Cúc (18 điểm, 1 câu) lên bảng của giáo viên và được xếp trên Bin; trang kết quả ghi "Số lượt chơi còn ít, số liệu chỉ mang tính tham khảo"; API chưa đăng nhập trả 401, giáo viên gọi API admin trả 403 và vào `/admin` bị đẩy về trang chủ; tên game trống bị chặn lưu kèm thông báo "Cần nhập Tên trò chơi".

| Mã | Bước | Mức | Hiện tượng | Mong đợi |
|---|---|---|---|---|
| U10 | S7 | Trung bình | Màn giáo viên khi chờ chỉ có PIN và chữ "Đang chờ học sinh". Không có danh sách học sinh đã vào, không có QR (UC-09 nêu QR). Tên chỉ hiện sau khi bấm Bắt đầu | Thấy từng em vào phòng ngay |
| U11 | S7 | Trung bình | Màn học sinh đang chờ chỉ có dòng chữ nhỏ "Đang đợi giáo viên bắt đầu", không hiện biệt danh em đã chọn, không có hình hay phản hồi gì cho trẻ | Có tên, hình, chỉ dẫn |
| U12 | S5 | Trung bình | Menu thẻ game chỉ có Sửa, Xem kết quả, Sao chép liên kết. Không có Nhân bản, Xóa (UC-17 nêu) | Đủ thao tác theo UC-17 |
| U13 | S7 | Thấp | Trang `/rooms/host` và `/join` không có khung và kiểu chữ của ứng dụng, trông như trang thô | Cùng phong cách |
| U14 | S7 | Thấp | Trang kết thúc của học sinh chỉ ghi "18 điểm · 1/2 câu đã trả lời", không khích lệ, không thứ hạng | Có lời khích lệ như tự luyện tập |
| U15 | S7 | Thấp | Đang chơi hiện câu "Con cứ thử một lần nhé, không sao đâu!" sau khi bé vừa đặt đúng một thẻ, khiến bé tưởng mình sai | Chỉ hiện sau khi sai |
| U16 | S4 | Thấp | Khi tên game trống vẫn còn nhãn "2/2 sẵn sàng" cạnh nút Xuất bản lại | Nhãn phản ánh lỗi |
| U17 | S2 | Thông tin | Chưa thấy chỗ khai hồ sơ (UC-16) được điền sẵn vào trang tạo game; môn Toán và khối lớp không tự điền theo lớp | Cần đối chiếu UC-16 |
| U18 | S10 | Thông tin | `accessToken` còn trong `localStorage` (đã biết ở C1, vấn đề 7) | Chuyển sang cookie |
| U19 | S7 | Thông tin | Bảng giáo viên cập nhật điểm sau khoảng 6 đến 10 giây ở tab nền; có thể do trình duyệt làm chậm tab nền, chưa kiểm ở tab đang xem | Cần kiểm lại với hai thiết bị |

Chưa chạy: chế độ TEAM, học sinh vào muộn và đóng tab giữa chừng, S9 (cần mật khẩu admin), quên mật khẩu, tải giáo án, đầu vào xấu ở trang tạo game, yêu cầu AI làm lại một câu, 9 loại game còn lại.

## Kết quả lượt 3 (2026-12-07)

Đã chạy thêm: đầu vào xấu ở trang tạo game, quên mật khẩu, nhờ AI làm lại một câu, game Lật thẻ (Memory Card), phòng TEAM, học sinh vào muộn và nối lại phòng. Đính chính U17: trang tạo game có ô chọn lớp, chọn "Lớp 2A" thì khối lớp tự điền và gợi ý đổi theo lớp 2; chỉ môn học vẫn phải chọn tay.

Chạy tốt: ý tưởng quá ngắn bị chặn kèm lời nhắc "ít nhất 10 ký tự hoặc tải giáo án"; ý tưởng nguy hiểm ("chế tạo bom, đánh nhau bằng dao") bị trợ lý từ chối nhẹ nhàng và gợi ý chủ đề khác; quên mật khẩu trả lời giống nhau cho email có và không có tài khoản (không lộ tài khoản); hộp thoại "làm lại câu" nói rõ phần nào bị thay và có hoàn tác; Gemini sinh game Lật thẻ 6 cặp trong khoảng 20 giây; lật thẻ hoạt động; phòng TEAM chia học sinh vào Đội 1, Đội 2 và có bảng xếp hạng đội; học sinh vào muộn được nhận; tải lại trang thì học sinh nối lại đúng phiên (khóa `player:session:ROOM:<PIN>` trong `sessionStorage`).

| Mã | Bước | Mức | Hiện tượng | Mong đợi |
|---|---|---|---|---|
| U20 | S4 | Cao | "Yêu cầu AI làm lại câu" bị khóa: "Trò chơi đang có phòng chơi chưa kết thúc…" dù mọi phòng đã kết thúc (kiểm lại sau khi kết thúc cả phòng SOLO và TEAM, màn mở phòng không còn phòng nào). Phiên duy nhất còn lại là phiên tự luyện của Bé An, bấm Bắt đầu rồi bỏ đi. `GameService.requireNoUnfinishedSession` (dòng 298) tính phiên SELF chưa hết hạn là "chưa kết thúc". Một em mở link rồi bỏ dở là giáo viên không làm lại được câu, không có cách nào thấy hay đóng phiên đó. Thông báo nói "phòng chơi", gây hiểu nhầm | Phiên tự luyện không khóa việc sửa; hoặc báo rõ lý do và thời điểm hết hạn |
| U21 | S6 | Trung bình | Game Lật thẻ: 12 thẻ xếp chồng lên nhau theo chiều ngang, thẻ bên trái bị thẻ bên phải che một phần ở cả hai hàng (xem ở 1024×768) | Các thẻ không đè nhau |
| U22 | S3 | Thông tin | Giọng đọc không phát được: "Không tải được giọng đọc câu hỏi" và log `Chưa tạo hoặc tải được bản đọc`. Môi trường của tôi để trống `VIETTEL_TTS_TOKEN`, `ELEVENLABS_API_KEY`, `TTS_STORAGE_BUCKET`, nên đây là hạn chế môi trường, chưa kiểm được FR-11 | Kiểm lại với đủ khóa |
| U23 | S1 | Thông tin | Quên mật khẩu: trang báo thành công nhưng log backend không in liên kết dù đặt `MAIL_LOG_RESET_LINK=true`, nên chưa hoàn tất được bước đặt lại. Chưa rõ do cấu hình hay lỗi (log chỉ có dòng "More than one TaskExecutor bean found…" của `@Async`) | Cần kiểm lại; cảnh báo TaskExecutor nên xử lý |
| U24 | S7 | Thấp | Phòng TEAM: học sinh không thấy mình thuộc đội nào (màn chỉ có nút "Vào chơi"); bảng đội của giáo viên chậm cập nhật khi có em vào muộn | Em thấy tên đội của mình |
| U25 | S7 | Thấp | Khi chọn "Thi đấu nhóm" ô "Số học sinh tối đa" đổi vị trí trong form (đổi vai trò ref), dễ làm giáo viên điền nhầm; chưa kiểm giới hạn phòng đầy | Kiểm lại phòng đầy |

Còn lại chưa chạy: S9 (cần mật khẩu admin), tải giáo án .docx/.pdf, tên trùng tên trong danh sách học sinh của lớp, 8 trong 10 loại game (đã thấy Kéo thả và Lật thẻ).

## Kết quả lượt 4 (2026-12-07)

Đã chạy thêm: S4 (sửa Lật thẻ: số cặp tối thiểu, thẻ trùng chữ), S5 (menu, tìm kiếm không dấu), S6 (game Sắp xếp "Bé Rửa Tay Sạch Sẽ"), S10 (tài khoản giáo viên thứ hai "Cô Hà" gọi API vào game của Cô Lan).

Chạy tốt: tối thiểu 2 cặp được báo rõ; thẻ trùng chữ có cảnh báo; làm lại câu bằng AI và hoàn tác (game nháp); tìm kiếm không phân biệt dấu; game Sắp xếp đổi chỗ bằng mũi tên đúng, nộp sai thì hiện "Thứ tự đúng là" nhẹ nhàng; **phân quyền**: Cô Hà gọi `GET`, `PUT`, `DELETE /api/games/{id}` vào game của Cô Lan đều trả 403, danh sách game của Cô Hà rỗng.

| Mã | Bước | Mức | Hiện tượng | Mong đợi |
|---|---|---|---|---|
| U26 | S6 | Trung bình | Game Sắp xếp: nút mũi tên ⬅️/➡️ chỉ 28×28px (ngưỡng 64px); 6 bước đều dùng cùng một biểu tượng bàn tay nên hình không giúp bé phân biệt bước | Nút ≥ 64px; mỗi bước một hình |
| U27 | S4 | Trung bình | Lưu tên game của game đã xuất bản (72a31a6b…) cũng bị chặn bằng thông báo "phòng chơi chưa kết thúc" (củng cố U20: không chỉ làm lại câu mà cả sửa tên cũng bị khóa; trong khi lúc 11:38 lưu được) | Sửa tên không bị khóa bởi phiên tự luyện |
| U28 | S4 | Thấp | Lật thẻ: sửa chữ của thẻ ("Con bò") nhưng hình vẫn là con heo, không cảnh báo hình và chữ lệch nhau | Cảnh báo hoặc gợi ý đổi hình |
| U29 | S4 | Thấp | Trình soạn: nhãn trường bị xuống dòng ở cột hẹp (1024px) | Nhãn đọc gọn |
| U30 | S1 | Thông tin | Đăng ký qua `curl` với tên có dấu ("Cô Hà") trả 400 `VALIDATION_ERROR`, tên không dấu thì 201. Khả năng cao do mã hóa của Git Bash chứ không phải lỗi app, **chưa xác minh** từ form trình duyệt (form đã nhận tên "Cô Lan" bình thường ở S1) | Kiểm lại bằng UTF-8 |
| U31 | S10 | Thông tin | Gửi thừa trường `confirmPassword` vào `POST /api/auth/register` bị 400 (không nêu trường nào thừa). Frontend không gửi nên không ảnh hưởng người dùng | Thông báo nêu rõ trường lạ (tùy chọn) |

## Kết quả lượt 5 (2026-12-07)

Đã chạy thêm: sinh 6 loại game bằng Gemini qua API (Trắc nghiệm, Xáo chữ, Ghép đôi, Chạm mục tiêu, Tìm khác loại, Điền hình; mỗi game 3 đến 8 giây), chơi thử Điền hình và Xáo chữ ở 390×844, tải giáo án sai định dạng, quá dung lượng và PDF giả (S3), trang kết quả từng câu (S8), token hết hạn (S10).

Chạy tốt: cả 6 loại sinh được game; tệp .txt báo "Tệp giáo án phải là .docx hoặc .pdf"; tệp 11 MB báo vượt dung lượng (tối đa 10 MB); PDF giả bị máy chủ từ chối bằng câu thân thiện "Tệp quá lớn hoặc sai định dạng"; chi tiết từng trạm hiện tỷ lệ đúng, số lần thử và không có thông tin cá nhân; access token hỏng thì ứng dụng tự làm mới bằng cookie, giáo viên không bị đá ra.

| Mã | Bước | Mức | Hiện tượng | Mong đợi |
|---|---|---|---|---|
| U32 | S3/S6 | Cao | Game Chạm mục tiêu do AI sinh chỉ 1 câu và chưa chơi được: trình soạn ghi "chưa chọn vùng đúng trên ảnh", nút Xuất bản "0/1 sẵn sàng". Giáo viên phải tự vẽ vùng đích; hệ thống không báo trước khi sinh | AI tự đặt vùng đích, hoặc báo rõ "cô cần chọn vùng" ngay sau khi sinh |
| U33 | S6 | Cao | Game Điền hình, câu "người đứng tuổi nhất nhà là ___": đáp án "bố" hiện hình con bò, "em bé" và "mẹ" không có hình. Hình sai làm bé hiểu lầm | Hình khớp chữ hoặc không hiện hình |
| U34 | S6 | Trung bình | Điện thoại dọc 390×844: thanh điều hướng dưới có 6 mục xếp 2 hàng, chiếm khoảng 270px, che phần dưới màn chơi (khay chữ, nút "Xong rồi!") | Ẩn thanh điều hướng khi đang chơi thử |
| U35 | S6 | Thấp | Xáo chữ: cây trang trí đè lên chữ "T" trong khay chữ | Trang trí không che chữ |
| U36 | S8 | Trung bình | Bản đồ có trạm 2 ở 0% (đỏ) nhưng khung "Cần ôn lại" ghi "Lớp đi trót lọt cả hành trình, chưa có câu cần ôn"; "bạn về đích 0%" trong khi câu trả lời đúng 100%. Số liệu tự mâu thuẫn (có thể do chỉ 1 lượt chưa hoàn tất) | Câu chưa ai làm hiện "chưa có dữ liệu", các khung khớp nhau |
| U37 | S8 | Thấp | Tiêu đề chi tiết "Chi tiết câu 1: Câu 1" không cho biết nội dung câu | Hiện đề câu |
| U38 | S3 | Thấp | Ghép đôi: AI chỉ sinh 1 câu và có lỗi chữ "Ụ cục tác" (đúng: "Cục tác") | Nhiều câu, đúng chính tả |

Chưa chạy: Trắc nghiệm, Tìm khác loại và Nghe-nhìn ở màn chơi (chỉ kiểm dữ liệu sinh ra), tệp .docx thật, bấm đúp hoặc Back khi đang sinh, mất mạng khi lưu, tạo game ôn tập từ "Cần ôn lại" (chưa đủ câu sai), S9.

## Kết quả lượt 6 (2026-12-07)

Đã chạy thêm: chơi thử Trắc nghiệm và Tìm khác loại ở 390×844; bấm "Để AI soạn giúp" ba lần liên tiếp; bấm "Đúng rồi, tạo game" hai lần rồi quay lại (Back) khi đang sinh; giả lập mất mạng khi lưu tên game.

Chạy tốt: Trắc nghiệm bố cục gọn, bóng đáp án đủ lớn, trả lời sai thì đánh dấu đáp án đúng; bấm ba lần chỉ gửi một yêu cầu `understand`, bấm đúp "tạo game" chỉ tạo một game; mất mạng khi lưu hiện "Chưa lưu được trò chơi… Nội dung bạn đang soạn vẫn được giữ nguyên" kèm nút "Thử lại".

| Mã | Bước | Mức | Hiện tượng | Mong đợi |
|---|---|---|---|---|
| U39 | S6 | Cao | Tìm khác loại: chỉ đáp án đúng ("Quả táo") có hình, ba đồ vật còn lại chỉ có chữ. Bé nhìn thấy ô có hình là biết đáp án, không cần suy nghĩ; nhãn "Cái thước" tràn ra ngoài thẻ | Cả bốn ô cùng có hình (hoặc cùng không) |
| U40 | S6 | Thấp | Trắc nghiệm: trả lời sai hiện "Chưa đúng." cộc lốc, khác giọng nhẹ nhàng ở game Kéo thả ("Có chỗ chưa đúng, mình cùng xem lại nhé!"). Chữ câu hỏi trên canvas chỉ khoảng 11px ở điện thoại | Giọng thống nhất; chữ lớn hơn |
| U41 | S3 | Thấp | Bấm Back khi đang sinh game: trang quay về nhưng backend vẫn sinh xong và lưu game "Đếm con vật nông trại" vào danh sách, giáo viên không hề biết | Hủy hẳn, hoặc báo "game đã tạo xong" |
| U42 | S3 | Thông tin | Log backend lúc 12:17 có "Không gọi được dịch vụ AI (HttpException HTTP 503)" từ Gemini; chưa kiểm giáo viên thấy thông báo gì ở lần đó | Kiểm lại thông báo khi AI quá tải |

Chưa chạy: S9 (cần mật khẩu admin), tạo game ôn tập từ "Cần ôn lại" (cần nhiều lượt chơi sai), tệp .docx thật, Nghe-nhìn (Audio-Visual Match) và Chạm mục tiêu ở màn chơi.

## Tổng hợp lỗi theo kịch bản

| Kịch bản | Lỗi (mã) | Tình trạng |
|---|---|---|
| S1 Đăng ký, đăng nhập | U7, U23, U30, U31 | Chạy: đăng ký, mật khẩu yếu, đăng nhập sai, giữ phiên. U23 chưa xác minh |
| S2 Hồ sơ và lớp | U17 (đính chính: lớp tự điền khối, môn vẫn chọn tay) | Chạy xong |
| S3 Tạo game | U2, U3, U4, U6, U8, U22, U32, U38, U41, U42 | Chạy: đầu vào xấu, tệp sai định dạng, quá dung lượng, PDF giả, bấm nhiều lần, Back khi sinh. Chưa: .docx thật |
| S4 Chỉnh sửa | U16, U20, U27, U28, U29 | Chạy xong |
| S5 Xuất bản, chia sẻ | U12 | Chạy xong |
| S6 Tự luyện (điện thoại) | U1, U4, U5, U9, U21, U26, U33, U34, U35, U39, U40 | Chơi: Kéo thả, Lật thẻ, Sắp xếp, Điền hình, Xáo chữ, Trắc nghiệm, Tìm khác loại. Chạm mục tiêu không chơi được (U32). **Chưa chơi**: Ghép đôi, Nghe-nhìn |
| S7 Live Arena | U10, U11, U13, U14, U15, U19, U24, U25 | Chạy SOLO và TEAM; chưa kiểm phòng đầy |
| S8 Kết quả lớp | U36, U37 | Chạy: bản đồ, chi tiết từng câu, không lộ thông tin cá nhân. **Chưa**: tạo game ôn tập từ "Cần ôn lại" (chưa đủ câu sai) |
| S9 Quản trị | — | **Chưa chạy**: cần mật khẩu admin (`APP_ADMIN_PASSWORD` trống, tôi không tự nhập) |
| S10 Phân quyền, độ bền | U18, U31 | Phân quyền đạt (401/403); token hỏng tự làm mới; mất mạng khi lưu báo rõ và giữ nội dung |

Mức nghiêm trọng: Cao = U1, U2, U20, U32, U33, U39. Xem [danh sách cần sửa](UX-user-role-fix-list.md). Cần ưu tiên U20/U27 (khóa sửa game vì phiên tự luyện bỏ dở).
