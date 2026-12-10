# Kế hoạch cải thiện trình chiếu và chơi trên điện thoại

Ngày 2026-12-09 · **Đề xuất chờ duyệt.** Tài liệu này ghi yêu cầu và cách kiểm chứng. Chưa triển khai các mục dưới đây.

Giáo viên cần chiếu game đủ lớn để cả lớp nhìn rõ và chủ động chọn nội dung trên TV. Học sinh cần trả lời dễ dàng trên điện thoại, kể cả khi đổi chiều màn hình. Kế hoạch áp dụng cho ba luồng đang có trong [đặc tả giao diện](SPEC.md) và [UC-09](../srs/UC-09.md). Các mã BR-07 đến BR-09 là đề xuất để nối tiếp danh sách cải thiện giao diện.

## Bảng cải thiện

| Mã và ưu tiên | Tình huống | Hiện trạng xác nhận từ mã | Hành vi đề xuất và điều kiện nghiệm thu |
|---|---|---|---|
| **BR-06A · Khung game toàn màn hình** — trước tiên | Giáo viên bật toàn màn hình ở `/present/:gameId`, trên TV, máy tính hoặc điện thoại. | Thanh giáo viên đã được ẩn. `PresentPlay` vẫn dành chỗ cho tiến độ, nút Đọc lại và cột linh vật, lời nhắc. | Trong lúc chơi, chỉ thấy câu hỏi, nội dung và đáp án của game, cùng nút **Đọc lại** ngay cạnh đề hoặc ở góc cố định trong khung. Ẩn **Câu N**, dòng “Bạn nào biết nào?” và linh vật bên ngoài game. TV dùng **→**. Điện thoại giáo viên hiện **Câu sau** sau khi trả lời và **Xem kết quả** ở câu cuối. Cô có thể thoát toàn màn hình mà giữ nguyên câu hiện tại. Khi trình duyệt từ chối toàn màn hình, vẫn dùng được bố cục gọn trong trang. |
| **BR-07 · Tự chuyển câu khi học sinh tự chơi** — kế tiếp | Học sinh hoàn thành một câu trong luồng tự chơi trên điện thoại. | `QuestionStage` hiển thị phản hồi và **Câu tiếp theo** sau kết quả cuối của câu. Phản hồi có cờ `retryable` để xác định câu còn lượt thử. | Hiện phản hồi đủ lâu để bé thấy hoặc nghe, rồi tự chuyển đúng một lần. Câu cuối chuyển tới kết quả. Còn lượt thử hoặc đang lỗi gửi đáp án thì ở lại câu hiện tại. Nếu tự chuyển và bấm tay trùng nhau, chỉ đi một bước. Tạm dừng hoặc rời câu thì hủy lịch chuyển đang chờ. |
| **BR-08 · Đổi chiều khi học sinh tự chơi** — cùng đợt với BR-07, nghiệm thu riêng | Học sinh xoay điện thoại khi đang chọn, kéo, nghe hoặc xem phản hồi. | Có `PLAYABLE_ORIENTATION`, lời nhắc xoay cho một số game và canvas tự đo chiều rộng. Chưa xác nhận mọi renderer giữ trạng thái thao tác khi xoay. | Dùng được theo cả hai chiều. Nhắc xoay ngang cho game cần không gian nhưng vẫn cho tiếp tục theo chiều dọc. Giữ câu, tiến độ, lượt thử và đáp án đang chọn. Nếu đang kéo đúng lúc đổi chiều, đưa vật về ô trước khi kéo và giữ các vật đã đặt. Không gửi đáp án hoặc phát lại âm thanh chỉ vì xoay máy. |
| **BR-09 · Tiến độ và bảng xếp hạng trên TV** | Giáo viên mở phòng, học sinh tham gia và làm bài theo nhịp riêng trên thiết bị của mình. | Luồng mở phòng thật có số lượt trả lời, điểm cá nhân và điểm trung bình đội. | Tab TV có **Tiến độ** và **Bảng xếp hạng**. Bảng cập nhật theo dữ liệu máy chủ, hiển thị tối đa 5 mã cá nhân hoặc đội. Đổi màn trên TV giữ nguyên câu trên điện thoại. Khi cập nhật lỗi, TV giữ dữ liệu mới nhất đã nhận và cho thử lại. |

## Quyết định đề xuất và đánh đổi

- **Tiến độ theo chế độ chơi.** Giáo viên trình chiếu điều khiển từng câu. Học sinh tự chơi trên điện thoại tự chuyển sau phản hồi. Học sinh chơi trong phòng chờ máy chủ chuyển câu. Áp dụng theo luồng chơi và thiết bị, không suy ra từ việc trình duyệt có đăng nhập giáo viên.
- **Phản hồi trước khi chuyển.** Mốc thử ban đầu **1,5 giây, chưa đo với học sinh**. Nếu có âm thanh phản hồi, ưu tiên chờ đoạn đang phát kết thúc với giới hạn tối đa đề xuất **4 giây** để lỗi âm thanh không làm kẹt game. Giữ nút chuyển tay để bé có thể đi tiếp. Hai mốc này sẽ được duyệt qua clip và thử thực tế.
- **Phóng lớn trong phạm vi bố cục.** Dùng lại renderer và vùng chạm của game. Nút Đọc lại là nút HTML trong vùng game để vẫn dùng được bằng bàn phím và trình đọc màn hình. Các nội dung cần đọc hoặc phản hồi đúng/sai vẫn có chỗ trong khung game. Khi chơi dọc, ưu tiên đọc rõ và đủ chỗ chạm. Khi chơi ngang, ưu tiên vùng tranh hoặc thao tác rộng hơn.
- **Bảng hạng trực tiếp.** Giáo viên đã chọn giữ nhịp riêng của mỗi em. TV cập nhật tiến độ và bảng hạng của cả phiên khi có dữ liệu mới. Hạng đội dùng điểm trung bình do máy chủ tính.
- **Ranh giới.** Đợt này tập trung vào trình chiếu, tự chơi và hiển thị phòng thi đấu. Các thay đổi về luật chấm, dữ liệu học sinh, điều khiển TV từ điện thoại khác, hợp đồng REST/WebSocket hoặc DSL cần quyết định riêng. Nếu dữ liệu hiện có thiếu cho BR-09, ghi rõ khoảng trống và xin duyệt trước khi mở rộng hợp đồng.

## Kế hoạch chi tiết

Base khảo sát là `95783802` trên `everyone/UI`, cùng các thay đổi giao diện đã có trong cây làm việc. Trước mỗi đợt, xác nhận lại base và phần thay đổi liên quan để giữ được công việc đang dở.

| Task | Đầu vào, phạm vi file dự kiến và đầu ra | Phụ thuộc | Kiểm chứng và tiêu chí xong |
|---|---|---|---|
| [ ] **T01 · Khung trình chiếu gọn** (BR-06A) | `player/present/PresentPlay.tsx`, `player/shells/PresentShell.tsx`, `player/pages/PresentPage.tsx` và các test tương ứng. Dùng trạng thái toàn màn hình hiện có để dành chiều rộng cho renderer. Đưa nút Đọc lại vào vùng game và gọi lại thao tác phát âm đang dùng. | Duyệt BR-06A. | Vitest: Đọc lại gọi đúng hành vi, phím → và nút chạm giữ đúng nhịp của giáo viên. Chromium 1920×1080, 1366×768, 390×844, 844×390: ảnh trước và sau trả lời, nút nghe không đè đề hoặc đáp án, thoát chế độ giữ đúng câu. Thử cả QUIZ và Nghe chọn hình. |
| [ ] **T02 · Tự chuyển sau phản hồi** (BR-07) | `player/play/PlayController.tsx`, `QuestionStage.tsx`, `playReducer.ts` nếu cần; mở rộng `PlayFlow.test.tsx`. Nhận diện tự chơi trên thiết bị cảm ứng kể cả khi xoay ngang, dùng cùng lối chuyển hiện có để tránh gửi đáp án lần nữa. | Duyệt BR-07 và thời gian phản hồi thử nghiệm. Có thể thực hiện độc lập với T01. | Fake timers: đúng hoặc hết lượt thử chuyển một câu; câu cuối mở Kết quả; lỗi mạng, còn lượt thử, tạm dừng hoặc trạng thái chờ phòng không chuyển; chạm liên tiếp và timer trùng không nhảy câu. Chromium chạm đáp án và chạy đến kết quả bằng API mô phỏng. |
| [ ] **T03 · Dọc và ngang trong cùng phiên** (BR-08) | `player/device/RotatePrompt.tsx`, `player/renderers/index.ts`, `PlayController.tsx`, `PlayFlow.test.tsx`; chỉ sửa renderer có lỗi xác nhận. Dùng màn hình ngang như gợi ý và tránh dựng lại phiên khi resize. | Duyệt BR-08. Kiểm hồi quy chung với T02 trước khi chốt. | Xoay dọc → ngang → dọc ngay giữa QUIZ, Nghe chọn hình và Kéo thả. Kiểm thêm đại diện cho kiểu bố cục rộng: Nối cặp hoặc Sắp xếp. Kiểm tọa độ chạm canvas, dữ liệu đang chọn, số lượt thử và phản hồi không phát lại. Lưu clip xoay máy. |
| [x] **T04 · Xác minh đường đi từ mở phòng tới TV** (BR-09) | Đọc `RoomHostPage`, `TeacherControlPanel`, `RoomTeacherScreen`, `PresentationScreen`, `useLiveArenaSocket` và phần leaderboard trong [hợp đồng WebSocket](../websocket-message-format-v1.0.0.md). Lần một phiên cá nhân và một phiên đội, ghi rõ route TV thật, tín hiệu chốt câu và dữ liệu có sau reconnect. | Duyệt BR-09. Có thể khảo sát độc lập với T01–T03. | Bảng đối chiếu route, pha, dữ liệu và test hiện có. Nếu thiếu bảng đã chốt, tiến độ hoặc dữ liệu đội, báo rõ phần thiếu trước T05. |
| [x] **T05 · Chuyển màn trên TV** (BR-09) | Nối `LiveRoomHost` với `PresentationScreen`. Màn TV có Tiến độ và Bảng xếp hạng trực tiếp, đồng bộ dữ liệu phiên hiện có. | Phương án giữ nhịp chơi riêng của học sinh được duyệt ngày 2026-12-09. | Mock hai điện thoại và một TV. Kiểm tra số lượt trả lời, hạng cá nhân và hạng đội, đổi màn chỉ cập nhật lựa chọn của TV, dữ liệu gần nhất được giữ khi mất kết nối. |

### Đối chiếu luồng mở phòng (T04)

| Thành phần | Dữ liệu và hành vi đã xác minh |
| --- | --- |
| [Mở phòng](../../frontend/src/player/pages/RoomHostPage.tsx) · [Quản lý phòng](../../frontend/src/player/room/LiveRoomHost.tsx) | Cả SOLO và TEAM mở từ `/rooms/host/:gameId`. Giáo viên bật, tạm dừng, tiếp tục hoặc đóng cả phiên qua REST. Tab TV dùng `/presentation/:sessionId`. |
| [Điện thoại học sinh](../../frontend/src/player/room/LiveRoomJoin.tsx) | Sau khi phiên mở, mỗi em tải bộ câu hỏi và tiến độ của chính mình. Nút chuyển câu ở máy học sinh dùng trạng thái cục bộ của lượt chơi. |
| [Dữ liệu phiên và bảng hạng](../../backend/src/main/java/com/aigameplatform/backend/service/play/SessionService.java) | Chi tiết phiên có trạng thái, số lượt trả lời và điểm từng em. Hạng đội dùng điểm trung bình do server tính. Sự kiện WebSocket sau khi chấm giúp TV yêu cầu dữ liệu mới. REST cho phép tải lại khi nối mạng. Hiện chưa có câu đang chiếu, đồng hồ chung hoặc ảnh chụp bảng điểm đã chốt từng câu. |
| [Màn phòng mô phỏng](../../frontend/src/player/room/RoomTeacherScreen.test.tsx) | Kiểm thử có pha câu hỏi và chốt câu bằng `createMockRoom`. Route mở phòng đang dùng `LiveRoomHost`. |

Phương án thực hiện giữ nhịp chơi hiện tại. Tab TV hiển thị tổng quan tiến độ và tối đa 5 hạng cập nhật trực tiếp. Hạng cá nhân dùng mã riêng được báo trên điện thoại vì trường tên trong dữ liệu phiên có thể lấy từ danh sách lớp. Điều khiển phiên vẫn đặt ở trang quản lý phòng.
| [ ] **T06 · Kiểm thử liên luồng và duyệt** | Đối chiếu TV, điện thoại giáo viên, học sinh tự chơi và học sinh thi đấu. Cập nhật đặc tả sau khi hành vi được duyệt, lưu ảnh/clip và kết quả lệnh theo từng BR. | Các task của từng BR đã xong. | Chạy Vitest chọn lọc, build, lint, depcruise và reviewer. Sau khi thử mock, kiểm phòng qua E2E với môi trường backend kiểm thử. Tivi/điện thoại thật hoặc môi trường thiếu điều kiện ghi riêng, không tính là đã đạt. |

### Lệnh kiểm chứng dự kiến

Chạy trong `frontend/` và chọn nhóm theo đợt:

```powershell
npm.cmd test -- --pool=threads --maxWorkers=1 src/player/pages/PresentPage.test.tsx src/player/present/PresentPlay.test.tsx src/player/present/PresentPlayNarration.test.tsx src/player/shells/PresentShell.test.tsx
npm.cmd test -- --pool=threads --maxWorkers=1 src/player/play/PlayFlow.test.tsx src/player/play/playReducer.test.ts
npm.cmd test -- --pool=threads --maxWorkers=1 src/player/presentation/PresentationScreen.test.tsx src/player/room/RoomTeacherScreen.test.tsx src/player/room/RoomStudentScreen.test.tsx src/teacher/TeacherControlPanel.test.tsx
npm.cmd run lint
npm.cmd run depcruise
npm.cmd run build
```

Kiểm phòng đa thiết bị qua Playwright với backend kiểm thử và Docker. Nếu chỉ chạy trình duyệt với API mô phỏng, ghi rõ phép kiểm nào đang dùng fixture. Đối chiếu nhóm `frontend` và `browser` trong [harness](../harness-evals/README.md) theo phạm vi được giao.

## Điểm duyệt

1. **Duyệt kế hoạch:** bố cục chỉ hiện game, nhịp tự chuyển dự kiến và bảng hạng sau khi chốt câu.
2. **Sau T01:** gửi ảnh game toàn màn hình trên desktop, điện thoại dọc và ngang. Duyệt chỗ đặt nút Đọc lại.
3. **Sau T02–T03:** gửi clip học sinh tự chơi, tự chuyển câu và xoay máy giữa câu. Duyệt thời gian phản hồi và các game cần tối ưu chiều dọc tiếp.
4. **Sau T04–T05:** gửi clip TV chuyển giữa Tiến độ và Bảng xếp hạng, kèm kiểm chứng điện thoại vẫn ở câu của từng em.

Chỉ đánh dấu mỗi mục hoàn tất khi có bằng chứng tương ứng trên mã cuối. Việc commit hoặc push cần yêu cầu riêng.
