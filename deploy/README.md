# Triển khai lên AWS (một máy EC2)

```
Trình duyệt ──HTTPS/WSS──> Caddy (web) ──> file frontend
                              └─ /api /ws /media ──> backend ──> Supabase
```

Chỉ chạy **một** bản backend: phòng chơi và bảng điểm Live Arena nằm trong RAM. Ảnh tải lên nằm trong volume `media`.

## 1. Trước khi tạo máy

1. AWS Console → Billing → **Budgets**: tạo cảnh báo chi phí. Xem trang **Credits** để biết số credit và ngày hết hạn.
2. Tạo một project Supabase mới cho production (không dùng chung với database phát triển). Cần giọng đọc hoặc kho hình thì tạo bucket tương ứng (xem `backend/.env.example`).
   **Tắt Data API** của project này (Project Settings → Data API): backend nối thẳng bằng JDBC nên không cần, còn phần lớn bảng chưa bật RLS. Sau lần deploy đầu, mở **Security Advisor** để kiểm lại.
3. Chuẩn bị tên miền, SMTP, khóa OpenAI và Gemini.

## 2. Tạo EC2

- Region **ap-southeast-1** (Singapore, cùng vùng Supabase).
- Ubuntu Server 24.04 LTS, kiến trúc **x86_64** (image build ra amd64), loại `t3.small`, ổ gp3 30 GB.
- Key pair ED25519 dùng riêng cho deploy.
- Security group: 80/tcp, 443/tcp, 443/udp mở cho mọi nơi; 22/tcp mở cho mọi nơi vì GitHub Actions không có IP cố định (Ubuntu trên EC2 mặc định chỉ nhận đăng nhập bằng khóa, giữ nguyên như vậy).
- Gắn **Elastic IP**, rồi tạo bản ghi DNS `A` trỏ tên miền về IP đó.

## 3. Cài đặt trên máy (một lần)

Cài Docker Engine và Compose plugin theo [hướng dẫn chính thức](https://docs.docker.com/engine/install/ubuntu/), rồi:

```bash
sudo usermod -aG docker ubuntu        # đăng xuất rồi vào lại
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
mkdir -p ~/aigame
```

Tạo `~/aigame/.env` theo [.env.example](.env.example), rồi `chmod 600 ~/aigame/.env`.

## 4. Khai báo trên GitHub

Làm theo thứ tự này. Khóa SSH mở được toàn bộ máy (kể cả `.env`), nên phải khóa nó vào nhánh `production`.

1. Settings → **Environments** → `production`: ở **Deployment branches and tags** chỉ cho nhánh `production`, rồi thêm hai **environment secret**:

   | Tên | Giá trị |
   |---|---|
   | `DEPLOY_SSH_KEY` | private key của key pair |
   | `DEPLOY_KNOWN_HOSTS` | kết quả `ssh-keyscan <Elastic IP>` (đối chiếu vân tay với System log của EC2) |

   Không đặt hai giá trị này ở cấp repository: khi đó workflow trên nhánh bất kỳ đều đọc được.
2. Settings → **Rules** → thêm ruleset cho nhánh `production`: giới hạn người được đẩy, cấm force push. (Repo private gói Free có thể không có hai tính năng trên.)
3. Settings → Secrets and variables → Actions → **Variables** (cấp repository, vì điều kiện chạy job đọc ở đây):

   | Tên | Giá trị |
   |---|---|
   | `DEPLOY_HOST` | Elastic IP |
   | `DEPLOY_USER` | `ubuntu` |
   | `DOMAIN` | tên miền, không kèm `https://` |

## 5. Deploy

Đưa thay đổi vào `main` qua PR, rồi fast-forward `production`:

```bash
git push origin origin/main:production
```

Workflow `deploy` build image, chạy lại trên server và kiểm tra `https://<DOMAIN>/api/classrooms` trả 401. Quay về bản cũ: mở lần chạy thành công trước đó và chọn **Re-run all jobs**.

Xem log trên server: `docker logs -f aigame-backend-1`.

## Chạy thử ở máy

Đặt `DOMAIN=localhost` trong `deploy/.env` (Caddy tự ký chứng chỉ, trình duyệt sẽ cảnh báo), rồi:

```bash
docker compose -f deploy/compose.yml up -d --build
```

## Chưa có

- Môi trường staging (cần database riêng và thêm RAM hoặc thêm máy).
- Sao lưu volume `media`.
- Theo dõi uptime: đăng ký một dịch vụ ping `https://<DOMAIN>/` để lấy số liệu cho báo cáo.
