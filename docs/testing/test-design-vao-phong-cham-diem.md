# Test design: vào phòng và chấm điểm

Kết quả mong đợi lấy từ [statecharts](../statecharts.md), [FLD](../srs/FLD.md) (FLD-08, FLD-16) và [UC-09](../srs/UC-09.md) và [openapi](../openapi/openapi.yaml) (dung sai 1 giây). Chỗ tài liệu không nói (giới hạn trên của `timeSpentMs`, gọi lặp một hành động, vào phòng khi PAUSED) lấy theo code.

## 1. State transition: trạng thái phòng

```text
WAITING ──start──► ACTIVE ◄──resume── PAUSED
   │                  └──────pause──────►│
   └──close──► CLOSED ◄──close── ACTIVE, PAUSED
```

Kỹ thuật: lập bảng **mọi trạng thái × mọi hành động**, không chỉ đường đúng. Ô "409" là chuyển bị cấm. Gọi lại hành động đã làm rồi (ví dụ start khi đang ACTIVE) thì giữ nguyên, không lỗi.

Bảng cho phòng SOLO. DUEL chưa đủ 2 người, hoặc TEAM tự xếp đội còn em chưa có đội, thì `start` từ WAITING cũng 409.

| Trạng thái | start | pause | resume | close | học sinh vào |
|---|---|---|---|---|---|
| WAITING | ACTIVE | 409 | 409 | CLOSED | được |
| ACTIVE | ACTIVE | PAUSED | ACTIVE | CLOSED | được (vào muộn) |
| PAUSED | 409 | PAUSED | ACTIVE | CLOSED | được |
| CLOSED | 409 | 409 | 409 | CLOSED | 409 |

Test: `SessionStateTransitionTest`.

## 2. Giá trị biên (BVA)

Kỹ thuật: với mỗi giới hạn, kiểm ngay tại biên và sát hai bên.

| Đầu vào | Giới hạn | Giá trị kiểm | Test |
|---|---|---|---|
| Biệt danh (sau khi cắt khoảng trắng) | 1 đến 20 ký tự | 0, 1, 20, 21 | `JoinBoundaryTest` |
| Mã PIN | đúng 6 chữ số | 5, 6, 7 chữ số, có chữ cái | `JoinBoundaryTest` |
| Sĩ số phòng SOLO | tối đa N, bỏ trống (lưu là 0) là không giới hạn | N−1, N, 0 | `JoinBoundaryTest` |
| `timeSpentMs` (theo code) | 0 đến 3 600 000 | −1, 0, 3 600 000, 3 600 001 | `AnswerTimeBoundaryTest` |
| Điểm theo thời gian (10 điểm, 10 giây) | giảm đến một nửa | 0, 5 000, 10 000, 11 000 ms | `ScoringDesignTest` |
| Hết giờ (dung sai 1 giây) | quá 11 000 ms | 11 000, 11 001 | `ScoringDesignTest` |

## 3. Decision table: kết quả một lượt trả lời

Kỹ thuật: liệt kê các điều kiện, mỗi cột là một tổ hợp cho ra kết quả khác nhau. Dấu `–` là điều kiện không ảnh hưởng.

| Điều kiện | R1 | R2 | R3 | R4 | R5 | R6 |
|---|---|---|---|---|---|---|
| Game có đếm giờ | có | không | – | có | có | – |
| Đã quá giờ | có | (quá lâu) | không | không | không | không |
| Client khai `outcome` | bất kỳ | không khai | TIMEOUT | SKIPPED | không khai | không khai |
| Đáp án đúng | – | đúng | – | – | đúng | sai |
| **Trạng thái** | TIMEOUT | CORRECT | TIMEOUT | SKIPPED | CORRECT | INCORRECT |
| **Điểm** | 0 | trọn | 0 | 0 | theo thời gian | 0 |

Test: `ScoringDesignTest`.

## Phát hiện khi thiết kế (chưa sửa)

Biệt danh 20 ký tự có thêm khoảng trắng ở đầu hoặc cuối: `SessionService` cắt khoảng trắng rồi chấp nhận, nhưng `@Size(max = 20)` trên `JoinRequest` kiểm chuỗi **chưa cắt** nên API từ chối. Test hiện gọi thẳng service nên không thấy chỗ lệch này. Giao diện đã cắt khoảng trắng trước khi gửi, nên chỉ lời gọi API trực tiếp mới gặp.

## Đã có sẵn, không viết lại

Tên trùng, từ cấm, danh sách lớp, phòng DUEL đủ 2 người, xếp đội (`SessionServiceTest`); giới hạn dò PIN (`PinLookupRateLimiterTest`); game tắt đếm giờ (`PlayRecorderTimerTest`).
