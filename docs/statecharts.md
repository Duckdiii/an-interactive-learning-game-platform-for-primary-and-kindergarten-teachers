# Sơ đồ máy trạng thái (Statecharts) cho 2 luồng nhiều trạng thái song song

Tài liệu này mô tả các trạng thái hợp lệ, sự kiện chuyển trạng thái và **bất biến bắt buộc** (rút từ các lỗi đã ghi ở [corrections.md](corrections.md)) cho 2 luồng dễ phát sinh race condition nhất của hệ thống. Khi thêm/sửa hành vi ở 2 luồng này, đối chiếu sơ đồ trước khi sửa và bổ sung test chuyển trạng thái tương ứng.

---

## 1. Luồng Phòng chơi Live Arena & Màn Trình chiếu

Nguồn chính: `frontend/src/player/presentation/PresentationScreen.tsx`, `frontend/src/player/room/LiveRoomHost.tsx`, `backend/.../service/play/SessionService.java`.

```mermaid
stateDiagram-v2
    [*] --> NO_ROOM: Giáo viên chọn game
    NO_ROOM --> WAITING: Mở phòng (SOLO / TEAM / DUEL)

    state WAITING {
        [*] --> EmptyLobby
        EmptyLobby --> HasParticipants: Học sinh vào bằng PIN / link mời
        HasParticipants --> EmptyLobby: Giáo viên mời ra (kick) hết học sinh
    }

    WAITING --> ACTIVE: Bấm "Bắt đầu"\n[Khóa dòng phiên trên DB]\n[TEAM: đã xếp đội; DUEL: đủ 2 người]
    WAITING --> CLOSED: Đóng phòng / Đổi chế độ\n[Có người → bắt buộc hộp thoại xác nhận]

    ACTIVE --> PAUSED: Giáo viên bấm "Tạm dừng"\n[Đóng băng QuestionClock của phiên]
    PAUSED --> ACTIVE: Giáo viên bấm "Tiếp tục"\n[Tiếp tục QuestionClock]

    ACTIVE --> CLOSED: Giáo viên đóng phòng / Hết phiên
    PAUSED --> CLOSED: Giáo viên đóng phòng

    CLOSED --> [*]: Xóa open-live-room cache,\nđóng băng leaderboard cuối,\nxóa biệt danh học sinh (NFR-02)
```

### Các bất biến bắt buộc (chống hồi quy)
1. **Khóa đồng thời khi bắt đầu (`startSession`):** Backend phải khóa dòng phiên tương tự `join` và `kick` để không xảy ra việc phòng đối kháng (DUEL) bắt đầu chỉ với 1 người do đụng độ với thao tác mời ra.
2. **Đổi chế độ khi phòng đang có người:** Nếu đã có ít nhất 1 học sinh trong phòng chờ (`participants.length > 0`), thao tác rời/đổi chế độ bắt buộc hiện hộp thoại xác nhận trước khi đóng phòng.
3. **Phòng nhóm (TEAM) không kẹt khi chưa xếp đội:** Chặn bắt đầu nếu điều kiện đội chưa hợp lệ.
4. **Dọn cache khi đóng phòng:** Khi chuyển sang `CLOSED`, xóa query `['open-live-room']`, dừng polling, xóa biệt danh học sinh khỏi bộ nhớ và lưu điểm ẩn danh (`participantName = null`).
5. **Quyền đọc bảng xếp hạng & kênh STOMP:** Chỉ giáo viên chủ phòng nhận được `participantId` qua `/participants`, `/answer-status` và `GET /sessions/{id}/leaderboard`; học sinh chỉ subscribe được các đích trong danh sách cho phép (`state`, `question`, `leaderboard`, `/user/queue/kicked`).

---

## 2. Luồng Trình soạn thảo có tự lưu + AI chat sửa game

Nguồn chính: `frontend/src/pages/WorkspaceEditor.tsx`, `frontend/src/components/editor/CpfEditor.tsx`, `frontend/src/utils/draftStorage.ts`.

```mermaid
stateDiagram-v2
    [*] --> CLEAN: Tải game từ server

    CLEAN --> DIRTY: Giáo viên sửa tay\n[Hẹn giờ tự lưu + sao lưu draftStorage]
    DIRTY --> DIRTY: Sửa tiếp / Hoàn tác (Undo)\n[Reset hẹn giờ tự lưu]

    DIRTY --> SAVING: Hết hẹn giờ tự lưu / Bấm Lưu / Rời trang (Back)
    SAVING --> CLEAN: PUT thành công\n[Cập nhật queryCache bằng phản hồi PUT,\nxóa draft tạm]
    SAVING --> ERROR_UNSAVED: PUT lỗi (mạng / 409 / 400)\n[Giữ nguyên bản đang sửa, không đè bản cũ]
    ERROR_UNSAVED --> SAVING: Bấm "Thử lại" hoặc sửa tiếp

    CLEAN --> AI_REVISING: Gửi yêu cầu AI sửa game / Tạo lại câu
    DIRTY --> AI_REVISING: Gửi yêu cầu AI sửa game\n[Gắn revision token / epoch hiện tại]

    state AI_REVISING {
        [*] --> WaitingAi
        WaitingAi --> Discarded: Người dùng Hoàn tác / Tạo lại mới\n[Tăng epoch → bỏ qua phản hồi AI cũ]
    }

    AI_REVISING --> CLEAN: Phản hồi AI khớp epoch hiện tại\n[Cập nhật form + queryCache]
    AI_REVISING --> DIRTY: AI trả lỗi\n[Giữ nguyên nội dung giáo viên đang soạn]
```

### Các bất biến bắt buộc (chống hồi quy)
1. **Phản hồi AI trả trễ không được ghi đè bản mới hơn:** Mọi lượt gọi AI chat/tạo lại phải đối chiếu thế hệ (epoch/generation); nếu giáo viên đã bấm Hoàn tác, tạo lại lần khác hoặc sửa tay trong lúc chờ, phản hồi cũ trả về trễ phải bị bỏ qua.
2. **Khóa xung đột khi đang lưu (`SAVING`):** Không cho dữ liệu tải lại cũ đè lên form vừa sửa; sau `PUT` thành công phải đồng bộ cache (`setQueryData`) ngay bằng phản hồi từ `PUT`.
3. **Không mất dữ liệu khi rời trang:** Khi rời trang (kể cả bấm nút Back của trình duyệt) trong lúc đang có thay đổi chờ tự lưu (`DIRTY`), phải xả lệnh lưu ngay hoặc giữ bản sao lưu an toàn trong `draftStorage` (đã loại bỏ URL `blob:`/`data:`).
4. **Game đã xuất bản thêm nguồn media ngoài:** Khi `PUT` thêm URL ảnh/âm thanh ngoài hệ thống trên game `PUBLISHED`, trạng thái game quay về `DRAFT` để bắt buộc qua bước kiểm duyệt lúc xuất bản lại.
