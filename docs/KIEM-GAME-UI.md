# Kiểm game trên giao diện

Dành cho agent và người sửa renderer (`frontend/src/games/`, `frontend/src/player/renderers/`): sửa xong thì mở game thật và
kiểm theo file này. Code và endpoint nằm ở [FEATURE-MAP](FEATURE-MAP.md).

## Chạy tự động

Cần Docker đang chạy. Playwright tự bật backend (Postgres tạm, AI giả) ở cổng 18080 và bản build frontend ở cổng 15173,
không đụng dữ liệu thật. Chạy trong `frontend/`.

Một loại game, luồng giáo viên bấm "Chơi thử" (thay `QUIZ` bằng loại cần kiểm):

```powershell
npx playwright test renderer-gameplay.spec.ts -g "preview QUIZ:"
```

Một loại game, luồng học sinh chơi qua mã chia sẻ:

```powershell
npx playwright test student-gameplay.spec.ts -g "student completes QUIZ "
```

Ảnh màn kết quả được đính vào report của test. Muốn lưu ra thư mục thì đặt biến `STUDENT_E2E_SCREENSHOTS` trước khi chạy.

## Thao tác của từng loại

Đúng như test đang làm; hàm `answer` trong `frontend/e2e/renderer-gameplay.spec.ts` là nguồn chi tiết (tọa độ, layout).

| gameType | Thư mục renderer trong `games/` | Trả lời một câu |
|---|---|---|
| `QUIZ` | `quiz/` | Chạm một đáp án |
| `AUDIO_VISUAL_MATCH` | `audio-visual-match/` | Nghe, chạm hình khớp |
| `ODD_ONE_OUT` | `odd-one-out/` | Chạm vật khác nhóm |
| `SPOT_THE_TARGET` | (chỉ có `player/renderers/SpotTheTargetPlayable.tsx`) | Chạm đúng vùng trên tranh |
| `VISUAL_CLOZE` | `visual-cloze-image/` | Chạm đáp án điền vào chỗ trống |
| `MATCHING` | `matching/` | Chạm lần lượt ô trái rồi ô phải cho mọi cặp; chơi thử có thêm nút xác nhận |
| `MEMORY_CARD` | (chỉ có `player/renderers/MemoryCardPlayable.tsx`) | Lật từng cặp thẻ khớp nhau |
| `DRAG_DROP` | `drag-drop/` | Kéo mọi vật vào đúng ô rồi bấm xác nhận |
| `ORDERING` | `ordering/` | Chạm hai thẻ để đổi chỗ, đúng thứ tự thì bấm "Xong rồi!" |
| `WORD_SCRAMBLE` | `word-scramble/` | Chạm chữ rồi chạm ô cho đến hết từ, bấm xác nhận |

Game `CUSTOM` (CPF) kiểm bằng `frontend/e2e/cpf-gameplay.spec.ts`.

## Thế nào là đúng

- Trả lời đúng khi chơi thử: hiện "Đúng rồi!" và nút "Câu tiếp theo" (câu cuối là "Xem kết quả").
- Hết câu: có màn kết quả, bấm "Chơi lại" thì về câu 1.
- Học sinh: mỗi câu gửi `POST /api/sessions/{id}/interactions` trả `CORRECT`; kết quả cuối đếm đủ số câu.
- Trả lời sai: phản hồi nhẹ, chỉ ra đáp án đúng, không đỏ gắt hay âm thanh phạt ([quy ước](../.claude/rules/canvas-engine.md)).
- Vùng chạm tối thiểu 64px; lời đọc có nút nghe lại, bấm bao nhiêu lần cũng được.

## Phần test chưa kiểm

Sửa đụng tới các điểm này thì phải tự mở game và nhìn, vì test xanh không nói lên gì:

- Trả lời sai: test trên trình duyệt mới có cho `QUIZ` (`frontend/e2e/gameplay.spec.ts`), chín loại còn lại chỉ test đường trả lời đúng.
- Chữ đè nhau, hình bị cắt, hình sai nghĩa, màu, chuyển động, âm thanh nghe có đúng không.
- Vùng chạm 64px ở màn hình nhỏ. Test điện thoại hiện chỉ có cho `DRAG_DROP`.

Sửa giao diện thì gửi kèm ảnh chụp game đang chạy, kể cả khi test đã xanh.
