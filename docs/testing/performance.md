# Load test (k6)

Câu hỏi: một lớp 35 em cùng mở link chơi và trả lời thì API có lỗi hay chậm không?

Kịch bản: [`performance/student-play.js`](../../performance/student-play.js). 35 người dùng ảo, mỗi người chơi 3 lượt game Quiz. Đạt khi trên 99% câu gửi đi được chấm, không request lỗi, không lượt chơi bị cắt, p95 mỗi bước dưới 5 giây.

Chạy trên CI: workflow `load-test` (chạy tay hoặc hằng tuần, không chặn PR; hai cách này chỉ có sau khi file workflow vào `main`). Chỉ đánh vào backend E2E (AI giả, Postgres tạm), **không** đánh vào staging hay production.

Chạy ở máy (cần Docker), trong hai terminal:

```powershell
cd backend; .\mvnw.cmd spring-boot:test-run "-Dspring-boot.run.main-class=com.aigameplatform.backend.e2e.E2eBackendApplication" "-Dspring-boot.run.profiles=seed-review-fixtures"
```

```powershell
docker run --rm -e API=http://host.docker.internal:18080/api -v "${PWD}/performance:/scripts:ro" grafana/k6 run /scripts/student-play.js
```

Khởi động lại backend trước mỗi lần đo: app giới hạn 120 lượt mở game mỗi IP, lần chạy thứ hai sẽ bị từ chối.

## Số đo đầu tiên (2026-12-23, máy dev Windows, Docker Desktop)

Cả các lần đo: 212/212 câu được chấm, không request lỗi. Thời gian thì dao động mạnh: p95 mở game và tải câu hỏi 2,9 giây ở một lần, 11–12 giây ở lần khác (vượt ngưỡng 5 giây, job sẽ đỏ); p95 trả lời 2,5–2,6 giây. Giữ ngưỡng 5 giây thay vì nới cho xanh. Một em chờ hơn 10 giây để vào chơi là đáng tìm nguyên nhân (chưa làm), và chưa đo trên CI.
