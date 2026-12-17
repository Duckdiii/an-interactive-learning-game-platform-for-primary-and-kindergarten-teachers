# 41_hocsinh_cauhoi · Màn chơi của học sinh

[Tab kiểm thử 41](https://docs.google.com/spreadsheets/d/1D_vYilLBjHj3QLq4_OsDlNXED9j642bO/edit?gid=658270402#gid=658270402) gồm 9 ca. Nhánh local `fix/student-quiz-enter-esc` dựa trên `b8511601`.

## 0005 · Enter chuyển câu và Esc tạm dừng

- [x] BR-01 · Khi Quiz đã chấm và cho phép chuyển, một lần Enter chuyển đúng một câu. Câu chưa chấm, đang chờ hoặc được thử lại phải giữ nguyên. Giữ hành vi mặc định khi focus nằm trên nút hoặc liên kết.
- [x] BR-02 · Khi câu 2 đang mở, một lần Esc hiện hộp Tạm dừng. Esc lần nữa trở về cùng câu. Trong lúc dừng, đồng hồ dừng và không gửi đáp án.
- [x] Kiểm tra thời điểm đổi câu trong `frontend/src/player/play/usePlayerHotkeys.test.ts`. Đã tái hiện mất phím trước khi effect chạy. Đồng bộ listener và trạng thái trước khi trình duyệt vẽ trong `usePlayerHotkeys.ts`. Kiểm tra từng lần nhấn trong `PlayFlow.test.tsx`.
- [x] 78 test liên quan và TypeScript đạt. Chrome với MockPlayerApi chuyển tới câu 2, dừng rồi tiếp tục đúng câu. Nguyên nhân trên môi trường của tester vẫn cần xác nhận.
- [ ] Kiểm tra phiên SELF với backend thử nghiệm qua `frontend/e2e/student-gameplay.spec.ts`. Cần Docker và Java. Lưu trace nếu lỗi, kiểm tra số câu đã nộp và kết quả cuối.

## Kế hoạch và kết quả kiểm tra local cho tám ca còn lại

Thứ tự thực hiện là kiểm tra hiển thị và âm thanh Quiz, sau đó kiểm tra kéo thả, lật thẻ và xoay màn hình. Các kết quả dưới đây dùng dữ liệu giả lập. Trạng thái trên bảng của tester được giữ nguyên.

- **0001** · Đã sửa khung Quiz theo chiều cao khả dụng. Chrome 1280×720 hiển thị đủ các đáp án trong một màn hình, chiều cao trang giảm từ 992 xuống 720 px. Đã kiểm tra thêm 390×844 và 844×390. Bổ sung hình đếm cho hai câu mẫu.
- **0002–0004** · Nút Nghe lại và R dùng chung hàm phát, có giọng trình duyệt dự phòng. Test xác nhận nội dung đề, thứ tự đọc đáp án và số lần nộp bằng 0. Tăng gain nền từ 0,05 lên 0,10, giữ gain khi đọc ở 0,0125. Cần nghe thử trên loa thiết bị thật.
- **0006–0009** · Đã sửa màu khi chưa chấm và nút Xong rồi trên màn ngang. Chrome mô phỏng cảm ứng đã kéo cá vào vùng sai rồi sửa, xoay dọc và ngang giữa lượt, giữ các vị trí đã đặt, chấm đúng bốn vật và chuyển sang câu 2. Test lật thẻ kiểm tra ghép sai rồi ghép đúng. Còn bước 0009 trên điện thoại thật.

| Ca | Cách kiểm tra và kết quả mong đợi |
|---|---|
| 0001 | Kiểm tra Quiz có ảnh và đáp án dài trên desktop và điện thoại. Thanh phím tắt không che đáp án. Đối chiếu góp ý các khối giao diện xếp chồng trong QuizRenderer và ShellFooter. |
| 0002 | Bấm Nghe lại rồi nhấn R. Cả hai lần đọc đúng đề và giữ câu hiện tại. |
| 0003 | Bấm Nghe các đáp án, kiểm tra thứ tự đọc và xác nhận không phát sinh lượt nộp. |
| 0004 | Bật/tắt nhạc hai lần, kiểm tra biểu tượng và âm thanh trở về ban đầu. Nghe thử cùng giọng đọc trước khi chỉnh gain trong backgroundMusic.ts. |
| 0006 | Kéo sai rồi đúng. Chỉ vùng đúng giữ vật và ghi nhận kết quả. |
| 0007 | Lật cặp sai rồi đúng. Cặp sai úp lại, cặp đúng giữ nguyên, chơi được tới cuối. |
| 0008 | Xoay dọc và ngang giữa lượt. Kiểm tra nhắc xoay và giữ nguyên tiến độ. |
| 0009 | Dùng điện thoại thật kéo thả tới vùng đích, kiểm tra thao tác chạm và hoàn tất lượt. |

## Lệnh kiểm tra từ frontend

```powershell
npm test -- PlayFlow.test.tsx usePlayerHotkeys.test.ts keyboard.test.ts QuizRenderer Playable.test.tsx DragDropRenderer.test.tsx MusicToggle.test.tsx backgroundMusic.test.ts optionSpeech.test.ts shells.test.tsx useQuestionAudio.test.ts --maxWorkers=2
npm run e2e -- student-gameplay.spec.ts
```

Ghi kết quả theo từng mã ca, thiết bị và build. Chỉ nghiệm thu sau khi kiểm tra đúng môi trường của từng ca.
