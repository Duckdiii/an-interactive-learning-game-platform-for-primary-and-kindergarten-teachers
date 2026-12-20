# Bật pipeline chọn hình trên staging

Soạn 2026-12-21. Áp dụng cho staging; production làm sau, cùng các bước, chỉ sau khi staging đạt điều kiện ở mục 5.
Các cờ nằm trong `~/aigame/.env` trên máy chủ (xem `deploy/README.md`), đọc bởi `backend/src/main/resources/application.yml`.

## 0. Điều kiện trước (không phải cờ)

| Việc | Cách kiểm |
|---|---|
| Mã mới đã nằm trên staging: bước gán hình, đồ thị 15 nhóm, V42, catalog soft-cartoon. Workflow `deploy-staging.yml` chạy khi đẩy lên `main` hoặc chạy tay (`workflow_dispatch`). | Sau deploy, `docker logs aigame-backend-1` không báo lỗi khởi động; Flyway đã áp V42. |
| `ASSET_STORAGE_PUBLIC_URL` có trong `~/aigame/.env` của backend, đúng bằng `https://<ref staging>.supabase.co/storage/v1/object/public/game-assets`. **Thiếu thì catalog 580 hình soft-cartoon không nạp**, binder chỉ thấy kho cũ. | `grep ASSET_STORAGE_PUBLIC_URL ~/aigame/.env` |
| `GEMINI_API_KEY` có trong `.env`, và `GEMINI_GAME_GENERATION_ENABLED=true` (nếu staging đang sinh game bằng AI). | như trên |
| Kho staging đã đủ hình mới (đã làm: 13.065 tệp, đường dẫn trong `graphics/manifests/soft-cartoon.json`). | `node scripts/tmp/verify-new-only.mjs .env.staging` hoặc mở thử một URL hình |

## 1. Giai đoạn A: chỉ tra nhãn và đồ thị (chưa vector)

Thêm vào `~/aigame/.env`:

```
ASSET_BINDER_ENABLED=true
ASSET_BINDER_MODE=fill-empty
ASSET_STYLE_LOCK_ENABLED=true
ASSET_STYLE_LOCK_MIN_COVERAGE=0.5
ASSET_VECTOR_ENABLED=false
```

- `fill-empty`: binder chỉ điền ô còn trống, giữ hình AI đã chọn đúng. Đừng dùng `override` ở lần đầu.
- Khởi động lại: `cd ~/aigame && docker compose up -d backend`, rồi `docker logs -f aigame-backend-1`.
- Kỳ vọng trong log: app lên bình thường; không có lỗi `ConceptGraph` (id trùng, từ trùng, hình không có trong catalog).

## 2. Giai đoạn B: chạy lại kịch bản thật (quyết định có đi tiếp không)

Mốc so sánh là "Thử nghiệm lần 5" (kịch bản 1, 3, 4) và "Thử nghiệm lần 6" (kịch bản 1), ghi ở mục 10 của `docs/wiki/Khảo sát kho asset và độ phủ.md`: kịch bản 1 và 4 đạt, kịch bản 3 đạt kèm 3 hình nhiễu sai nghĩa (nhẫn, lăn, lan). Chạy lại ba kịch bản đó trên staging bằng tài khoản giáo viên thử nghiệm (gọi Gemini thật qua backend):

```
EVAL_EMAIL=... EVAL_PASSWORD=... node scripts/eval/run-scenarios.mjs --from 1 --count 4 --api https://aigame-staging.indonesiacentral.cloudapp.azure.com/api
```

Kết quả nằm ở `docs/Kịch bản/Kịch bản tạo game/Bộ đề tự chạy/<thời điểm>/` (bang-diem.md). Đối chiếu với mốc trên, theo từng ô hình:
- Hình có đúng nghĩa với chữ không? Có lẫn họ phong cách (Fluent với soft-cartoon) trong một game không?
- Ô nào bị bỏ trống hoặc phải để AI tự chọn? Binder ghi lý do mỗi quyết định (route, score) nên đọc được vì sao.
- Mốc đi tiếp: không tệ hơn baseline ở bất kỳ kịch bản nào, và không có game lẫn họ phong cách.
Nếu tệ hơn: đặt lại `ASSET_BINDER_ENABLED=false`, khởi động lại; game trở về cách chọn cũ. Không cần sửa dữ liệu.

## 3. Giai đoạn C: bật vector

Chỉ làm khi B đạt. Thêm:

```
ASSET_VECTOR_ENABLED=true
ASSET_VECTOR_MIN_SIMILARITY=0.9
ASSET_VECTOR_MARGIN=0.03
```

- Lần khởi động đầu, backend nhúng khoảng 880 khái niệm bằng Gemini (lô 50) vào bảng `asset_concept_embeddings`, chỉ khái niệm còn thiếu; các lần sau không gọi API.
- **Giới hạn của Gemini:** khi đo, gói miễn phí chặn (429) khoảng mỗi 90 đến 100 câu một phút. Backend nghỉ `ASSET_VECTOR_BATCH_PAUSE_MS` (2 giây) giữa các lô và, khi một lô lỗi, chờ `ASSET_VECTOR_RETRY_WAIT_MS` (40 giây) rồi thử lại tối đa 4 lần. Với gói miễn phí, lần nhúng đầu mất khoảng 8 đến 10 phút (chạy sau khi app đã sẵn sàng, không chặn người dùng). Hết lượt thử mà vẫn lỗi thì bước vector bỏ cuộc nhưng các lô đã xong vẫn được lưu; khởi động lại để làm nốt, lặp tới khi log báo thêm 0 khái niệm. Game vẫn chạy bằng hai bước đầu trong lúc đó.
- Kiểm: `SELECT count(*) FROM public.asset_concept_embeddings;` phải bằng số khái niệm có hình (khoảng 870 sau khi gộp).
- Ngưỡng 0,9 và biên 0,03 đo trên 93 câu mẫu tự soạn (xem `scripts/assets/measure-vector-threshold.mjs`). Sau vài ngày dùng thật, đo lại bằng câu của giáo viên rồi chỉnh.

## 4. Đặt lại khi có sự cố

| Triệu chứng | Làm |
|---|---|
| Hình sai nghĩa hoặc lẫn phong cách | `ASSET_BINDER_ENABLED=false`, khởi động lại (về cách cũ) |
| Chỉ vector gây lỗi hoặc chọn sai | `ASSET_VECTOR_ENABLED=false`, khởi động lại (giữ hai bước đầu) |
| Backend không khởi động, log nói thiếu `GEMINI_API_KEY` | có `ASSET_VECTOR_ENABLED=true` mà thiếu khóa: đặt khóa hoặc tắt cờ |
| Không thấy hình soft-cartoon | thiếu hoặc sai `ASSET_STORAGE_PUBLIC_URL` |

## 5. Điều kiện trước khi làm tương tự ở production

- Giai đoạn B đạt trên staging và đã chạy ổn vài ngày.
- Rà giấy phép của các hình soft-cartoon (đang ghi "AI-generated (ChatGPT) - review pending").
- Bảng `asset_concept_embeddings` ở production do Flyway tạo khi triển khai mã; Gemini key của production có hạn mức đủ cho lần nhúng đầu.
- Người duyệt nhóm B của `docs/asset-concept-confusable-review.md` (không chặn việc bật, nhưng cần trước khi dùng `confusableWith` để chọn đáp án nhiễu).
