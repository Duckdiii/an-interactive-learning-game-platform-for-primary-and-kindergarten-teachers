# Triển khai lên Azure (một máy ảo)

```
Trình duyệt ──HTTPS/WSS──> Caddy (web) ──> file frontend
                              └─ /api /ws /media ──> backend ──> Supabase
```

Chỉ chạy **một** bản backend: phòng chơi và bảng điểm Live Arena nằm trong RAM. Ảnh tải lên nằm trong volume `media`.

## 1. Trước khi tạo máy

1. Azure for Students: xem số credit và ngày hết hạn ở trang **Education**. Máy bật liên tục tốn khoảng 38 USD/tháng.
2. Tạo một project Supabase mới cho production (không dùng chung với database phát triển). Cần giọng đọc hoặc kho hình thì tạo bucket tương ứng (xem `backend/.env.example`).
   **Tắt Data API** của project này (Project Settings → Data API): backend nối thẳng bằng JDBC nên không cần, còn phần lớn bảng chưa bật RLS. Sau lần deploy đầu, mở **Security Advisor** để kiểm lại.
3. Chuẩn bị tên miền, SMTP, khóa OpenAI và Gemini.

## 2. Tạo máy ảo (Azure Cloud Shell, Bash)

Gói sinh viên không cho tạo ở Singapore, nên máy đặt ở **Indonesia Central**. Đừng dùng Malaysia West: Gemini từ chối yêu cầu từ đó ("User location is not supported", gặp ngày 2026-12-10) dù Malaysia có trong danh sách hỗ trợ; đổi vùng thì gọi thử Gemini từ một máy tạm trước. Tạo khóa SSH riêng cho deploy trên máy mình (không passphrase, vì GitHub Actions dùng tự động): `ssh-keygen -t ed25519 -f ~/.ssh/aigame-deploy -C aigame-deploy`.

```bash
az group create --name aigame-rg --location indonesiacentral
az vm create --resource-group aigame-rg --name aigame-id --location indonesiacentral \
  --image Canonical:ubuntu-24_04-lts:server:latest --size Standard_B2als_v2 \
  --admin-username azureuser --ssh-key-values "<nội dung file .pub, giữ dấu ngoặc kép>" \
  --storage-sku StandardSSD_LRS --public-ip-sku Standard --public-ip-address-dns-name aigame-tlcn
az vm open-port --resource-group aigame-rg --name aigame-id --port 80,443 --priority 900
```

- Tên miền miễn phí của máy: `aigame-tlcn.indonesiacentral.cloudapp.azure.com`, không cần mua.
- Cổng 22 mở cho mọi nơi vì GitHub Actions không có IP cố định; máy chỉ nhận đăng nhập bằng khóa, giữ nguyên như vậy.
- Không dùng thì tắt bằng `az vm deallocate -g aigame-rg -n aigame-id` (tắt từ trong máy vẫn bị tính tiền), bật lại bằng `az vm start`.

## 3. Cài đặt trên máy (một lần)

Đăng nhập: `ssh -i ~/.ssh/aigame-deploy azureuser@aigame-tlcn.indonesiacentral.cloudapp.azure.com`, rồi:

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2
sudo usermod -aG docker azureuser     # đăng xuất rồi vào lại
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
   | `DEPLOY_SSH_KEY` | nội dung file khóa riêng `~/.ssh/aigame-deploy` |
   | `DEPLOY_KNOWN_HOSTS` | kết quả `ssh-keyscan <tên miền>`; Windows báo lỗi KEX thì đăng nhập SSH một lần rồi dùng `ssh-keygen -F <tên miền>` (đối chiếu vân tay với `az vm run-command invoke -g aigame-rg -n aigame-id --command-id RunShellScript --scripts "ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub"`) |

   Không đặt hai giá trị này ở cấp repository: khi đó workflow trên nhánh bất kỳ đều đọc được.
2. Settings → **Rules** → thêm ruleset cho nhánh `production`: giới hạn người được đẩy, cấm force push. (Repo private gói Free có thể không có hai tính năng trên.)
3. Settings → Secrets and variables → Actions → **Variables** (cấp repository, vì điều kiện chạy job đọc ở đây):

   | Tên | Giá trị |
   |---|---|
   | `DEPLOY_HOST` | tên miền của máy |
   | `DEPLOY_USER` | `azureuser` |
   | `DOMAIN` | tên miền, không kèm `https://` |

4. Âm thanh/nhạc phát từ kho Supabase của từng môi trường. Tải lên bằng `node --env-file=backend/.env.<môi trường> scripts/assets/upload-audio.mjs` (thêm `--library <thư mục tài nguyên gốc>` để tải cả thư viện), rồi ở Settings → **Environments** → `production` (và `staging`) → **Environment variables** thêm `ASSET_STORAGE_PUBLIC_URL` = `https://<PROJECT_REF>.supabase.co/storage/v1/object/public/game-assets` của môi trường đó, cùng giá trị trong `.env` của backend. Workflow nhúng giá trị này vào web image lúc build; để trống thì web phát từ file đi kèm. Đổi giá trị thì phải build lại web image.

## 5. Deploy

Đưa thay đổi vào `main` qua PR, rồi fast-forward `production`:

```bash
git push origin origin/main:production
```

Workflow `deploy` build image, chạy lại trên server và kiểm tra `https://<DOMAIN>/api/classrooms` trả 401. Quay về bản cũ: mở lần chạy thành công trước đó và chọn **Re-run all jobs**.

Xem log trên server: `docker logs -f aigame-backend-1`.

## 6. Môi trường Staging (nhánh `main`)

Luồng phát hành đầy đủ gồm hai môi trường tách biệt hoàn toàn (mỗi môi trường có máy ảo Azure riêng, cơ sở dữ liệu Supabase riêng và cặp khóa SSH riêng):

- **`main`** → workflow `.github/workflows/deploy-staging.yml` tự động triển khai lên **Staging** (`aigame-staging.indonesiacentral.cloudapp.azure.com`).
- **`production`** → workflow `.github/workflows/deploy.yml` tự động triển khai lên **Production** (`aigame-tlcn.indonesiacentral.cloudapp.azure.com`).

Thiết lập Staging (tương tự mục 2–4 nhưng độc lập hoàn toàn với Production):

1. Tạo một project Supabase riêng cho Staging (ví dụ `aigame-staging`, tắt Data API, dùng Session Pooler cổng 5432).
2. Tạo khóa SSH riêng cho Staging (để nhánh `main` không thể truy cập máy Production):
   `ssh-keygen -t ed25519 -f ~/.ssh/aigame-staging -C aigame-staging`
3. Tạo máy ảo Staging trong cùng resource group `aigame-rg` (vùng `indonesiacentral`):
   ```bash
   az vm create --resource-group aigame-rg --name aigame-staging --location indonesiacentral \
     --image Canonical:ubuntu-24_04-lts:server:latest --size Standard_B2als_v2 \
     --admin-username azureuser --ssh-key-values "<nội dung ~/.ssh/aigame-staging.pub>" \
     --storage-sku StandardSSD_LRS --public-ip-sku Standard --public-ip-address-dns-name aigame-staging
   az vm open-port --resource-group aigame-rg --name aigame-staging --port 80,443 --priority 900
   ```
   Cài Docker, tạo swap 2 GB, thư mục `~/aigame` và tệp `~/aigame/.env` (trỏ vào `DOMAIN=aigame-staging.indonesiacentral.cloudapp.azure.com` và database Supabase Staging) giống mục 3.
4. Trên GitHub:
   - Settings → **Environments** → tạo môi trường `staging`, giới hạn **Deployment branches and tags** chỉ cho nhánh `main`, thêm hai environment secret: `DEPLOY_SSH_KEY` (khóa riêng `~/.ssh/aigame-staging`) và `DEPLOY_KNOWN_HOSTS` (kết quả `ssh-keyscan aigame-staging.indonesiacentral.cloudapp.azure.com`).
   - Settings → Secrets and variables → Actions → **Variables** (cấp repository): thêm `STAGING_DEPLOY_HOST=aigame-staging.indonesiacentral.cloudapp.azure.com`, `STAGING_DEPLOY_USER=azureuser`, `STAGING_DOMAIN=aigame-staging.indonesiacentral.cloudapp.azure.com`.

Khi không cần demo, có thể tắt tạm máy Staging để tiết kiệm credit bằng `az vm deallocate -g aigame-rg -n aigame-staging`.

## Chạy thử ở máy

Đặt `DOMAIN=localhost` trong `deploy/.env` (Caddy tự ký chứng chỉ, trình duyệt sẽ cảnh báo), rồi:

```bash
docker compose -f deploy/compose.yml up -d --build
```

## Chưa có

- Sao lưu tự động volume `media`.
- Theo dõi uptime tự động định kỳ từ bên ngoài (UptimeRobot / Azure Monitor alert).
