# Test trợ năng (axe)

[`frontend/e2e/a11y.spec.ts`](../../frontend/e2e/a11y.spec.ts) quét WCAG 2 A/AA bằng `@axe-core/playwright` trên: đăng nhập, đăng ký, quên mật khẩu, vào phòng, trình soạn game, tổng quan, tạo game, thư viện game, và màn mở đầu, màn câu hỏi của học sinh.

Chỉ lỗi mức `serious` và `critical` làm test đỏ. Danh sách đầy đủ (cả mức nhẹ) đính kèm trong Playwright report. Test chạy cùng job E2E của CI; ở máy: `cd frontend; npx playwright test a11y` (cần Docker).

Giới hạn: công cụ tự động chỉ bắt được một phần lỗi trợ năng; chữ và nút vẽ trong canvas của trò chơi không được quét; chưa thử bằng bàn phím hay trình đọc màn hình.
