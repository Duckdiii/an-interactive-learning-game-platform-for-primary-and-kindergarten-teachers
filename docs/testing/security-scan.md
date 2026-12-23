# Quét bảo mật API (OWASP ZAP)

Workflow `security-scan` (chạy tay hoặc hằng tuần) dựng backend E2E, đăng ký một giáo viên dùng một lần rồi cho ZAP quét theo [`openapi.yaml`](../openapi/openapi.yaml). Báo cáo HTML/JSON nằm ở artifact `zap-report`.

Đây là **quét chủ động**: chỉ đánh vào backend tạm, không bao giờ vào staging hay production.

Sau khi quét, job gọi lại một endpoint cần đăng nhập bằng chính token đó; token hết hạn giữa chừng thì job đỏ.

Cờ `-I` làm cảnh báo không khiến job đỏ. Đọc báo cáo, xử lý từng mục, rồi mới cân nhắc cho job chặn.

**Chưa chạy lần nào** (2026-12-23): image ZAP trên máy dev bị hỏng vì ổ đĩa đầy lúc tải, nên chưa thử được ở máy. Chạy tay workflow một lần sau khi file vào `main` (trước đó GitHub không hiện nút chạy), và xem URL trong báo cáo có đúng tiền tố `/api` không. Endpoint có `x-status: planned` trả 404 là bình thường.
