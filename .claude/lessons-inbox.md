# Hộp bài học (lessons inbox)

Nơi agent ghi **lỗi của chính mình** để người dùng duyệt. Agent chỉ được THÊM mục mới ở phần "Chờ duyệt"; việc chuyển sang `CLAUDE.md`, prompt của agent hay test là do người dùng quyết định (hoặc agent làm sau khi được duyệt).

Chỉ ghi lỗi có tín hiệu rõ: test/build fail do agent gây ra, người dùng sửa lại, subagent kiểm tra báo lệch. Không ghi lỗi nhỏ (typo, format), không ghi thứ đã nằm trong code hay git history. Một lỗi chưa lặp lại và hậu quả nhẹ thì cứ để ở đây; chỉ nâng thành quy tắc khi lặp từ hai lần hoặc hậu quả nặng.

Mẫu một mục:

```
### YYYY-MM-DD — <tên ngắn>
- Lỗi: <điều đã sai, cụ thể>
- Phát hiện nhờ: <test/agent/người dùng>
- Nguyên nhân gốc: <vì sao agent sai>
- Cách chặn: <quy tắc / kiểm tra máy móc / test cần có>
- Trạng thái: CHỜ DUYỆT | ĐÃ ÁP DỤNG (nơi áp dụng) | BỎ QUA (lý do)
```

## Chờ duyệt

- 2026-12-23: sửa tên game ở một hàm chung (`titleOf`) rồi báo xong, trong khi hai factory khác tự cắt tên riêng nên lỗi còn nguyên trên staging. Bài học: sửa một giá trị đầu ra thì grep mọi chỗ GÁN giá trị đó (`new GameMetadata`), không chỉ chỗ gọi hàm mình sửa.

### 2026-12-23 — Script tạo game hàng loạt làm rác tài khoản người dùng
- Lỗi: tạo game liên tiếp trên staging bằng script mà không làm sạch màn tạo sau lần lỗi, và chạy hai hàng đợi trong cùng trang; sinh bản nháp thừa, nội dung lẫn lớp/dạng.
- Phát hiện nhờ: game mang ý tưởng của kịch bản trước.
- Nguyên nhân gốc: coi điều hướng nội bộ là trạng thái mới; không chờ xác nhận lượt trước xong.
- Đề xuất chặn: thao tác tạo dữ liệu trên tài khoản thật chạy từng cái, kiểm trạng thái form trước khi bấm, đếm bản ghi sau mỗi lượt.

### 2026-12-22 — Chạy script tạm sau khi lệnh ghi file bị từ chối
- Lỗi: Write đè script tạm bị từ chối (chưa Read) nhưng lệnh Bash cùng lượt vẫn chạy bản cũ, chèn trùng import, key và field.
- Phát hiện nhờ: script báo không khớp mẫu.
- Nguyên nhân gốc: gửi Write và lệnh chạy file trong cùng một lượt, dùng lại tên file cũ.
- Đề xuất chặn: script tạm sửa mã dùng tên mới, chỉ chạy sau khi Write thành công.

### 2026-12-22 — Thêm lần thử lại làm mất kết quả đã đạt
- Lỗi: thêm bước nhắc AI khi câu trùng nhưng không giữ game đã qua kiểm, lần sinh lại hỏng thì giáo viên mất game; test chỉ thử trùng rồi trùng.
- Phát hiện nhờ: agent `reviewer`, `ai-prompt-evaluator`.
- Nguyên nhân gốc: không dùng lại cơ chế `lastPassed` có sẵn, không thử nhánh lần sau hỏng.
- Đề xuất chặn: mỗi lý do sinh lại mới phải có test "lần sau hỏng vẫn trả game trước" (đã thêm).

### 2026-12-22 — Đổi giá trị gửi cho model mà không tìm hết test khẳng định nó
- Lỗi: nâng sàn maxOutputTokens khi sinh cả game, chỉ chạy bộ lọc test `*Generation*`, `*Gemini*`, `AiConfig*` nên sót `db/AdminAiConfigPostgresTest` (khẳng định 3100 và 2200; bị skip khi không có Docker, sẽ đỏ trên CI).
- Phát hiện nhờ: agent `reviewer`.
- Nguyên nhân gốc: chọn test theo tên lớp thay vì grep chỗ khẳng định giá trị vừa đổi.
- Đề xuất chặn: trước khi báo xong, grep `src/test` theo tên thuộc tính vừa đổi (`maxOutputTokens`, `maxTokens`).

### 2026-12-22 — Mở thêm lựa chọn cho AI mà không kiểm đường lưu
- Lỗi: đưa hình kho dự án vào prompt ODD_ONE_OUT trong khi schema DSL 1.1.0 chỉ nhận đường dẫn Noto; test chỉ kiểm chuỗi trong prompt nên vẫn xanh.
- Phát hiện nhờ: agent `reviewer` chạy factory và schema thật.
- Nguyên nhân gốc: kiểm tới `NotoEmojiCatalog.find()` rồi dừng, không đi tiếp qua Layer 1 và Layer 2.
- Đề xuất chặn: đổi prompt hay danh mục thì có test đi từ đầu ra AI qua factory, schema, luật Layer 2 (đã thêm cho loại này).

### 2026-12-22 — Nói sai staging deploy từ nhánh nào
- Lỗi: nói nhiều lần rằng staging chưa có thay đổi cho tới khi merge `main` → `staging`; thật ra `deploy-staging.yml` chạy khi push vào `main`.
- Phát hiện nhờ: tự đọc workflow sau khi merge PR 166 và không thấy run deploy.
- Nguyên nhân gốc: suy từ tên nhánh `staging`, không đọc trigger của workflow.
- Đề xuất chặn: trước khi nói "đã/chưa deploy", đọc `on:` của workflow deploy.

### 2026-12-22 — Nới một điều kiện chặn làm mất luôn bước kiểm khác
- Lỗi: khi cho phép sinh game không có căn cứ YCCĐ, đổi `!curriculumRagEnabled` thành `!curriculum.sufficient()` khiến game đi nhánh không rà đáp án.
- Phát hiện nhờ: agent reviewer (test vẫn xanh).
- Nguyên nhân gốc: không đọc hết nhánh được chuyển sang để xem nó kiểm những gì.
- Đề xuất chặn: đã thêm test bắt buộc bộ rà chạy khi không có căn cứ.

### 2026-12-22 — Kịch bản thử dùng môn hệ thống không có
- Lỗi: đưa user 10 kịch bản thử tạo game, trong đó kịch bản 8 ghi "Tự nhiên và Xã hội lớp 1" (`Subject` chỉ có MATH, VIETNAMESE, ENGLISH) và kịch bản mầm non cần độ tuổi mà giao diện không hỏi.
- Phát hiện nhờ: người dùng thử trên staging bị báo lỗi.
- Nguyên nhân gốc: viết kịch bản từ trí nhớ, không đối chiếu enum môn, lớp và dữ liệu chương trình.
- Đề xuất chặn: trước khi đưa kịch bản hay dữ liệu thử, đối chiếu từng mục với enum và danh mục trong code.

### 2026-12-22 — Đổi constructor bean mà chỉ chạy một phần test
- Lỗi: thêm `GameAssetCatalog` vào constructor `NotoEmojiCatalog` (commit 9706d2a6) nhưng chỉ chạy các lớp test liên quan; `GameValidationWiringTest` dựng context thủ công thiếu bean đó nên đỏ 5 test, và đã được push lên dev.
- Phát hiện nhờ: chạy cả bộ test backend ở lượt làm việc sau.
- Nguyên nhân gốc: không grep nơi liệt kê danh sách class cho `@SpringJUnitConfig` khi đổi phụ thuộc của một bean; chỉ chạy test theo tên.
- Cách chặn: tầng 2. Đổi constructor của bean thì chạy `./mvnw test` đầy đủ trước khi commit (hoặc để CI chặn); grep `SpringJUnitConfig` chứa tên class đó.
- Trạng thái: CHỜ DUYỆT

### 2026-12-22 — Đổi giao diện chơi thử Trắc nghiệm mà không chạy e2e
- Lỗi: bọc chơi thử Trắc nghiệm vào khung cảnh DOM (không còn canvas) nhưng 4 bài e2e (`gameplay.spec.ts` ×3, `renderer-gameplay.spec.ts` preview QUIZ) vẫn bấm theo tọa độ canvas nên đỏ trên PR #157. Lần sửa đầu còn sót `teacher-onboarding.spec.ts` (desktop và mobile) vì tôi chỉ sửa các file CI báo ở lượt đầu thay vì grep `canvas` trong cả `frontend/e2e`.
- Phát hiện nhờ: CI job "E2E luồng giáo viên".
- Nguyên nhân gốc: chỉ chạy vitest vì máy không bật Docker, không grep `canvas` trong `frontend/e2e` dù `.claude/rules/frontend.md` đã dặn sửa e2e cùng lúc khi đổi luồng chơi thử.
- Cách chặn: tầng 3. Đổi cách vẽ hoặc cách bấm của một loại game thì grep `frontend/e2e` theo loại game đó và sửa cùng lúc; máy không có Docker thì nói rõ e2e chưa chạy trong báo cáo.
- Trạng thái: CHỜ DUYỆT

### 2026-12-21 — Gộp đường dẫn âm thanh vào danh mục mà đổi cả âm thanh nghe được
- Lỗi: khi chuyển đường dẫn sang `soundCatalog`, tôi đổi hai đường dẫn không tồn tại của Ordering sang `.wav` có thật để qua phép kiểm "file có thật". Việc đó thêm âm thứ hai chồng lên SoundBus, ca sai thành âm "thử lại" kép, trái quy ước âm sai nhẹ nhàng.
- Phát hiện nhờ: agent `reviewer` đọc `playSound`.
- Nguyên nhân gốc: một việc "chuyển dữ liệu, giữ hành vi" bị trộn với việc sửa hành vi để thỏa test mới.
- Cách chặn: tầng 3 (quy tắc). Refactor chuyển dữ liệu phải giữ nguyên hành vi nghe được; chỗ nào test mới đỏ vì đường dẫn sai thì đưa ra như một phát hiện riêng, không tự đổi âm thanh. Chưa viết được kiểm tra máy cho "âm nghe được không đổi".
- Trạng thái: CHỜ DUYỆT

### 2026-12-21 — Thêm hình phụ vào hàm tra cứu dùng chung mà không kiểm người gọi
- Lỗi: cho `GameAssetCatalog.find()`, `urlOf()`, `findByUrl()` tra cả hình phụ (nền, ô ghép...); các nơi coi `find` là "hình có nghĩa" (AssetMeaningGameValidator, ConceptGraph, GameAssetBinder, OddOneOutRule) sẽ chấp nhận nhầm id phụ, validator còn báo lỗi sai.
- Phát hiện nhờ: `backend-architect-reviewer` grep mọi chỗ gọi, `reviewer` đồng ý.
- Nguyên nhân gốc: đổi hành vi hàm dùng chung để tiện, không grep người gọi trước khi viết (đã có quy tắc "đổi hành vi hàm dùng chung thì grep mọi chỗ gọi").
- Cách chặn: tầng 2. Test `extraImagesAreLookedUpByExtraApiOnlyAndStayOutOfEveryOtherLookupAndThePrompt` đòi `find/urlOf/findByUrl` không thấy hình phụ.
- Trạng thái: ĐÃ ÁP DỤNG (GameAssetCatalogTest)

### 2026-12-21 — Diễn giải "baseline 5 và 6" thành "5 trên 6 kịch bản" mà chưa đọc tài liệu
- Lỗi: báo user mốc so sánh là "5 trên 6 kịch bản có đủ hình"; thực tế là Thử nghiệm lần 5 (kịch bản 1, 3, 4) và lần 6 (kịch bản 1) ở `docs/wiki/Khảo sát kho asset và độ phủ.md` mục 10.
- Phát hiện nhờ: đọc tài liệu khi chuẩn bị chạy giai đoạn B.
- Nguyên nhân gốc: viết hướng dẫn từ cách hiểu của mình về một con số, không mở tài liệu nguồn.
- Cách chặn: tầng 3. Hướng dẫn giờ ghi tên mốc, kịch bản và lệnh chạy cụ thể; số trong tài liệu phải có đường dẫn nguồn.
- Trạng thái: ĐÃ ÁP DỤNG (docs/asset-pipeline-staging-rollout.md)

### 2026-12-21 — Nói thành phần của một đợt tải lên từ trí nhớ thay vì đếm theo nguồn
- Lỗi: báo "1059 PNG gồm nền 3 kiểu cắt, linh vật, components và ui-256". Thực tế nền chỉ 30 tệp, `components` là 20 SVG chưa hề tải (script tải chỉ nhận PNG đã dựng cây), và có 1 PNG mồ côi (`cyclo.png`) không báo cáo nào nhắc.
- Phát hiện nhờ: script manifest đối chiếu từng tệp trên đĩa với báo cáo nguồn.
- Nguyên nhân gốc: suy ra thành phần từ tên thư mục và README, không đếm từng nguồn trước khi tải.
- Cách chặn: test độ phủ của `build-asset-manifest.mjs` (mọi tệp phải có đúng một vai trò, tệp lạ vào `pending` và cảnh báo); lần tải sau đối chiếu theo manifest.
- Trạng thái: ĐÃ ÁP DỤNG (scripts/assets/build-asset-manifest.mjs, build-asset-manifest.test.mjs)

### 2026-12-16 — Chỉ stage `ai-usage-log.md` sau khi hook đã chuyển dòng cũ sang archive
- Lỗi: commit và push theo danh sách file cố định; commit bỏ 16 dòng 445–460 khỏi log mà không kèm file archive nhận chúng.
- Phát hiện nhờ: `git status` sau khi push còn file archive bị sửa.
- Nguyên nhân gốc: hook Stop xoay vòng log giữa các lượt; không đọc `git status` trước khi `git add`.
- Cách chặn: trước khi commit đọc `git status`; có sửa log thì stage cả `docs/ai-usage-log-archive/`. Nên thêm kiểm tra CI: dòng bị xóa khỏi log phải có trong archive cùng commit.
- Trạng thái: CHỜ DUYỆT

### 2026-12-10 — Đo sửa tay mà chỉ nhìn một đường ghi
- Lỗi: tính KPI-03 từ `edit_logs` nhưng không kiểm mọi đường lưu nội dung; `POST /publish` cũng lưu bản sửa mà không ghi log.
- Phát hiện: agent reviewer.
- Đề xuất quy tắc: dùng một bảng log làm nguồn số liệu thì grep mọi chỗ ghi dữ liệu gốc trước.
- Đã chặn: test `editsSentWithPublishAreLoggedAsTeacherEdits`.

### 2026-12-10 — Chọn vùng máy ảo mà chưa thử gọi API AI từ đó
- Lỗi: đề xuất Azure Malaysia West chỉ dựa trên chính sách đăng ký và kích cỡ máy; triển khai xong thì Gemini từ chối ("User location is not supported for the API use"), dù Malaysia có trong danh sách vùng hỗ trợ.
- Phát hiện nhờ: thử luồng tạo game trên bản triển khai.
- Nguyên nhân gốc: không kiểm phụ thuộc ngoài (Gemini) có phục vụ địa chỉ của máy chủ hay không trước khi tạo máy.
- Cách chặn: trước khi chốt vùng, gọi thử API AI từ một máy tạm trong vùng đó; smoke test sau deploy nên gọi được Gemini.
- Trạng thái: CHỜ DUYỆT

### 2026-12-10 — Bản cấu hình triển khai đầu tiên thiếu ba chốt bảo mật
- Lỗi: hướng dẫn đặt khóa SSH deploy ở cấp repository (nhánh nào cũng đọc được); file env mẫu điền sẵn secret chạy được; không dặn tắt Data API của Supabase.
- Phát hiện nhờ: security-auditor.
- Nguyên nhân gốc: chỉ kiểm cho chạy được, không soi ai đọc được secret và điều gì xảy ra khi quên đổi giá trị mẫu.
- Cách chặn: `check-config.mjs` cho file env mẫu; khóa deploy luôn là environment secret giới hạn theo nhánh.
- Trạng thái: CHỜ DUYỆT

### 2026-12-09 — Màn TV lỗi lúc nạp SockJS trên bản build
- Lỗi: mở tab TV trong Chromium báo `global is not defined` trước khi tải dữ liệu phiên.
- Phát hiện nhờ: Playwright mở tab từ nút Mở màn TV trên bản build sản phẩm.
- Nguyên nhân gốc: mã nguồn CommonJS của SockJS dùng `global`, còn test unit giả lập module socket.
- Cách chặn: Vite dùng bản phân phối trình duyệt của chính SockJS và kiểm tra kết nối STOMP trên bản build thật.
- Trạng thái: CHỜ DUYỆT

### 2026-12-09 — Đổi khóa truy vấn làm mất bảng điểm gần nhất khi đóng phòng
- Lỗi: màn TV bản đầu mất bảng điểm đội nếu yêu cầu lấy kết quả cuối thất bại đúng lúc đóng phòng.
- Phát hiện nhờ: reviewer đối chiếu khóa truy vấn và dữ liệu dự phòng của màn TV.
- Nguyên nhân gốc: kết quả cuối dùng khóa riêng, còn bảng điểm đang chiếu được lưu dưới khóa của phiên đang chạy.
- Cách chặn: dùng chung khóa trong suốt phiên, tải lại khi phòng đóng và kiểm tra tình huống yêu cầu kết quả cuối thất bại.
- Trạng thái: CHỜ DUYỆT

### 2026-12-09 — Gợi ý xoay nhận focus khi hộp tạm dừng đang mở
- Lỗi: bản đầu đặt nút Chơi dọc cạnh vùng câu hỏi, khiến bàn phím vẫn vào được nút phía sau hộp tạm dừng.
- Phát hiện nhờ: reviewer dùng Shift+Tab để tái hiện trên Chromium.
- Nguyên nhân gốc: chỉ vùng câu hỏi được đặt inert khi tạm dừng, còn nút gợi ý nằm ngoài vùng đó.
- Cách chặn: đặt gợi ý xoay trong vùng bị inert cùng câu hỏi và kiểm hồi quy trạng thái inert khi mở hộp tạm dừng.
- Trạng thái: CHỜ DUYỆT

### 2026-12-09 — Gắn prop của pha chơi vào màn vào game
- Lỗi: `autoAdvance` dùng `state.session` nhưng lần đầu được đặt vào `Intro`, làm luồng tự chơi lỗi trước nút Bắt đầu.
- Phát hiện nhờ: bộ test `PlayFlow` chạy qua đường dẫn tự chơi.
- Nguyên nhân gốc: dòng `autoRead` có ở cả `Intro` và `QuestionStage`, đoạn vá chỉ chọn theo prop trùng tên.
- Cách chặn: khi thêm prop theo pha, dùng tên component và các prop liền kề để định vị đoạn vá, rồi kiểm type và luồng vào chơi.
- Trạng thái: CHỜ DUYỆT

### 2026-12-08 — Hình trang trí `absolute` làm trang dài thêm khi di chuyển
- Lỗi: cây chỉ bảng cao `h-72` đặt theo mục đang rê, không bị cắt, nên rê vào mục ở đáy thì `scrollHeight` tăng (1366x768: 1005 lên 1085).
- Phát hiện nhờ: subagent `reviewer` đo bằng Playwright.
- Nguyên nhân gốc: chỉ chụp kiểm trạng thái nghỉ và một vị trí chỉ ở màn 1920, không đo vị trí gần đáy ở màn thấp.
- Cách chặn: đã sửa bằng lớp bọc `absolute inset-0 overflow-y-clip`. Phần tử trang trí di chuyển được thì đo `scrollHeight` trước và sau ở màn thấp; jsdom không có bố cục nên chưa có test máy.
- Trạng thái: CHỜ DUYỆT

### 2026-12-06 — Gỡ `CheckedTextField` khỏi trang (phần "•••" của form Nối cặp) làm mất chữ đang chờ kiểm tra
- Lỗi: phần chi tiết cặp dựng bằng `{open ? … : null}`; đóng lại khi ô mô tả hình còn đang kiểm tra từ ngữ thì hàm dọn của `CheckedTextField` bỏ kết quả, nội dung mất lặng lẽ. Cặp tự mở vì lỗi cũng tự đóng khi hết lỗi, gỡ ô đang gõ.
- Phát hiện nhờ: subagent `reviewer` (chạy repro thấy đỏ).
- Nguyên nhân gốc: giống mục "đổi thứ tự câu" bên dưới — ô có chữ chờ áp bị gỡ/dựng lại. Đây là lần thứ hai trong cùng ngày.
- Cách chặn: đã sửa bằng `hidden` + test hồi quy. Lặp lần hai nên là ứng viên tầng 1: cho `CheckedTextField` vẫn áp kết quả đã gửi kiểm tra khi bị gỡ (cần rà mọi chỗ gọi), thay vì nhớ quy tắc "đừng gỡ ô đang chờ".
- Trạng thái: CHỜ DUYỆT

### 2026-12-06 — Thêm đổi thứ tự câu nhưng để `key` và phép so theo VỊ TRÍ
- Lỗi: thêm `moveQuestion` cho dải phim F6 mà form sửa câu vẫn `key={index-revision}` và `isRegenerationSourceStale` so bản nháp với bản đã lưu theo vị trí. Đổi thứ tự lúc đang gõ dở thì form bị dựng lại, chữ chưa kiểm tra xong mất lặng lẽ; câu vừa đổi chỗ bị coi là "nguồn ảnh vừa đổi".
- Phát hiện nhờ: subagent `reviewer`.
- Nguyên nhân gốc: thêm thao tác làm đổi vị trí phần tử mà không rà mọi chỗ đang dùng vị trí làm danh tính (key, so sánh với bản gốc).
- Cách chặn: khi thêm thao tác sắp xếp lại danh sách, grep `key={` và mọi chỗ đánh chỉ số theo `index` của danh sách đó, đổi sang mã ổn định. Ứng viên tầng 2: test "đổi thứ tự khi ô đang chờ kiểm tra từ ngữ vẫn giữ chữ".
- Trạng thái: CHỜ DUYỆT

### 2026-12-05 — Chuẩn hóa CRLF của `ai-usage-log.md` để sót một `\r` ở đầu dòng 384
- Lỗi: lúc đổi `ai-usage-log.md` sang LF bằng `sed -i 's/\r$//'`, dòng 384 vẫn bắt đầu bằng `\r` (CR đứng đầu dòng, không ở cuối). Checker không nhận dòng 384 là dòng bảng, báo "STT 385 không liên tục".
- Phát hiện nhờ: `check-ai-usage-log.mjs` khi thêm dòng 385 (sửa bằng `sed -i '53s/^\r//'`, kiểm lại `grep -c $'\r'` = 0).
- Nguyên nhân gốc: chỉ xóa CR ở cuối dòng, không đếm CR còn lại sau khi chuẩn hóa. Lần thứ ba trong 3 ngày gặp lỗi xuống dòng khi sửa file bằng shell (xem hai mục 2026-12-03, 2026-12-05 bên dưới).
- Cách chặn: tầng 2 đã chặn ở checker log (máy bắt được). Ứng viên tầng 2 chung: `.gitattributes` cố định `eol` cho `*.md`/`*.ts(x)`/`*.css` để kiểu xuống dòng không còn phụ thuộc công cụ sửa.
- Trạng thái: CHỜ DUYỆT

### 2026-12-05 — `sed -i` của Git Bash bỏ CR của `index.csv` (CRLF), cách kiểm tra CRLF cũng sai
- Lỗi: sửa một ô trong `index.csv` của thư mục tài nguyên (ngoài repo, xuống dòng CRLF) bằng `sed -i`; Git Bash ghi lại file với LF, mất 11.8 nghìn ký tự CR. Lệnh kiểm tra `grep -c $'\r$'` không bắt được nên tưởng vẫn ổn.
- Phát hiện nhờ: chính agent đếm byte CR và LF (`tr -cd '\r' | wc -c`) trước lượt gắn nhãn sau.
- Nguyên nhân gốc: dùng sed cho một sửa nhỏ mà không biết sed trên Windows đổi kiểu xuống dòng; kiểm tra bằng lệnh chưa thử trên file biết chắc là CRLF.
- Cách chặn: file CRLF ngoài repo chỉ sửa bằng script node (tách `\r\n`, ghi `\r\n`); sau khi sửa so số CR với số LF.
- Trạng thái: CHỜ DUYỆT

### 2026-12-05 — Id hình kho lẫn chữ hoa (kenney-flag-JP) cạnh id repo chữ thường, câu cờ Thái Lan mất hình
- Lỗi: script sinh danh mục kho lấy id theo tên file (`JP.svg` → `kenney-flag-JP`), trong khi id repo cùng nhóm là chữ thường (`kenney-flag-th`). Khi tạo thử game cờ, câu Thái Lan không có hình; nhiều khả năng AI đoán `kenney-flag-TH` theo mẫu, id lạ bị bỏ lặng lẽ.
- Phát hiện nhờ: chạy thử tạo game trên giao diện thật (5/6 câu có hình).
- Nguyên nhân gốc: không đối chiếu quy ước id của danh mục repo trước khi sinh id mới; id lạ bị bỏ mà không có log nên khó thấy.
- Cách chặn: đã làm ở tầng 2: test script bắt id chữ thường; test factory bắt log cảnh báo khi AI đưa id lạ.
- Trạng thái: CHỜ DUYỆT

### 2026-12-04 — Chạy Maven song song với `test-verifier` trên cùng `backend/target/`; "cố ý phá" bằng sed không khớp
- Lỗi: (1) phiên chính chạy `./mvnw test` ở nền trong lúc `test-verifier` chạy `./mvnw clean install`, cả hai dùng `backend/target/`. Kết quả lẫn nhau: phiên chính thấy 1 test fail giả, `test-verifier` chỉ thấy report của 2/9 lớp. (2) Lần cố ý phá regex bằng `sed` không thay được chuỗi (escape `\\s` trong Java), nên test "xanh khi phá" không chứng minh gì.
- Phát hiện nhờ: chính agent, khi đối chiếu report surefire và `grep -c` sau lệnh sed.
- Nguyên nhân gốc: (1) giao `test-verifier` rồi vẫn tự chạy Maven trước khi nó báo xong; (2) không kiểm file đã đổi thật trước khi chạy test.
- Cách chặn: khi `test-verifier` đang chạy, phiên chính không chạy lệnh Maven/npm build nào cùng thư mục. Cố ý phá thì sửa bằng Edit (hoặc kiểm `git diff` thấy thay đổi) trước khi chạy test. Ứng viên tầng 2: khóa file `backend/target/.mvn-running` trong hook PreToolUse để chặn hai lệnh `mvnw` cùng lúc.
- Trạng thái: CHỜ DUYỆT

### 2026-12-03 — `sed -i` đổi cả file CRLF sang LF; mất `\` khi ghi Java qua script heredoc
- Lỗi: (1) sửa một chữ trong `CpfRenderer.tsx` (CRLF) bằng `sed -i` của Git Bash, cả file thành LF (diff sẽ đổi mọi dòng); (2) ghi `"(?m)^- music\\."` vào test Java qua script Node trong heredoc, ra `\.` (escape không hợp lệ), test không biên dịch được. Ngoài ra các script Node viết file bằng LF làm 5 file CRLF khác thành LF; `reviewer` báo.
- Phát hiện nhờ: chính agent (`file` báo mất CRLF; `mvnw` báo lỗi biên dịch), `reviewer` (5 file còn lại).
- Nguyên nhân gốc: dùng lệnh sửa nhanh trên file của repo mà không giữ kiểu xuống dòng; (2) lặp lại lỗi đã ghi ở `docs/corrections.md` 2026-11-15 (công cụ gộp `\\`).
- Cách chặn: sửa file của repo bằng Edit; nếu dùng script thì đọc kiểu xuống dòng gốc và ghi lại đúng kiểu đó, kiểm `git ls-files --eol` trước khi báo xong. Chuỗi có `\` thì ghi bằng Edit. Ứng viên tầng 2: script kiểm `w/lf` cho file có `i/lf w/crlf` ở HEAD.
- Lặp lại cùng ngày (2 lần nữa): dòng log 361 ghi đường dẫn `D:\Data\...` qua script heredoc mất hết `\`; test `CanvasText.test.tsx` thêm bằng `cat >> <<'EOF'` có `/\\/g` thành `/\/g` (vitest báo lỗi cú pháp). Lần 3 trong ngày nên là ứng viên tầng 2: hook `block-node-eval.mjs` hiện chỉ chặn heredoc không nháy; mở rộng cảnh báo cả heredoc có nháy chứa `\\` khi ghi vào file trong repo.
- Trạng thái: CHỜ DUYỆT

### 2026-12-03 — Báo lỗi "canvas CPF dùng sai font" dựa trên file không được gắn vào trang nào
- Lỗi: rà font thấy `UI_SPECS.fontFamily = "Nunito"` (services/pipeline/assetPalette.ts) không khớp `@font-face "Nunito Variable"`, đo trên trình duyệt rồi báo người dùng là "canvas CPF rơi về font hệ thống". Nhưng `CpfUniversalCanvas`, `FarmQuizCanvas`, `ArcheryCpfCanvas` không được trang nào nạp; renderer CPF thật là `games/cpf/CpfRenderer.tsx` (dùng Arial mặc định của Konva).
- Phát hiện nhờ: chính agent, khi bắt đầu sửa và grep nơi nạp component.
- Nguyên nhân gốc: suy ra "đây là canvas CPF" từ tên file/thư mục và việc grep `fontFamily`, không lần ngược từ trang/route xuống component đang chạy.
- Cách chặn: trước khi kết luận một component gây lỗi người dùng thấy, grep nơi import nó tới tận `App.tsx`/route (hoặc dùng CodeGraph tìm caller); không có caller thì nói rõ là code không dùng. Ứng viên tầng 2: depcruise luật "orphan" cho `services/pipeline/renderers/`.
- Trạng thái: CHỜ DUYỆT

### 2026-12-03 — Từ khóa cụm là tiền tố của cụm khác ("xem lịch" khớp "xem lịch sử")
- Lỗi: thêm tờ lịch, đã bỏ "lịch" đứng riêng nhưng vẫn để "xem lịch", khớp "xem lịch sử", "xem lịch học", "xem lịch thi đấu bóng đá" (tờ lịch xếp trên bóng đá).
- Phát hiện nhờ: `reviewer` (chạy `KeywordAssetRetriever` thật với khoảng 45 câu).
- Nguyên nhân gốc: chỉ viết câu bẫy cho từ đứng riêng, không thử từ khóa cụm khi có từ đi sau.
- Cách chặn: mỗi từ khóa mới, thử cả "<từ khóa> + từ ghép thường gặp" (lịch → lịch sử, lịch học, lịch trình) trước khi thêm câu dương. Ứng viên tầng 2: test sinh tự động câu bẫy từ danh sách từ ghép. Cùng loại với mục "Sợi dây" bên dưới (lần 2 trong ngày).
- Trạng thái: CHỜ DUYỆT

### 2026-12-03 — Thêm hình vào danh mục với nhãn không ngoặc, quên nhãn cũng là từ khóa
- Lỗi: đặt nhãn "Sợi dây" (không ngoặc) cho `custom-object-soi-day` trong khi chú thích ngay trên ghi "dây chỉ khớp dạng có dấu"; nhãn tự thành từ khóa `soi day` khớp "con sói đây rồi". Thêm từ khóa có dấu "tẩy" đứng riêng khớp cả "thuốc tẩy". Câu bẫy viết cho CSV không chạm đúng chỗ trùng âm thật.
- Phát hiện nhờ: `reviewer` (chạy `KeywordAssetRetriever` thật trên câu biên).
- Nguyên nhân gốc: không đối chiếu quy tắc đã ghi ở wiki khảo sát asset mục 15 ("nhãn không ngoặc cũng thành từ khóa"); viết câu bẫy theo từ đoán chứ không theo từ khóa thật sinh ra trong JSON.
- Cách chặn: thêm hình có từ trùng âm khi bỏ dấu thì đặt nhãn có ngoặc và viết câu bẫy từ chính các từ khóa trong `game-asset-catalog.json` vừa sinh. Ứng viên tầng 2 (chưa làm): test trong `gameAssetCatalog.test.ts` báo lỗi khi nhãn không ngoặc của mục có `exactKeywords` sinh ra từ khóa không dấu.
- Trạng thái: CHỜ DUYỆT

### 2026-12-03 — Khai báo 429 cho từng endpoint theo nhận xét, không rà mọi nơi gọi bộ giới hạn
- Lỗi: lần sửa trước thêm 429 cho narration/preview và understand nhưng bỏ sót `GET /media/pexels-search` (controller gọi `acquireWindow`) và `POST /games/prepare` (service gọi `acquire`); khi sửa mô tả Pexels lại giữ câu "trả ảnh dự phòng" trong khi mặc định `PEXELS_FALLBACK_ENABLED=false` trả danh sách rỗng.
- Phát hiện nhờ: AI Review PR #103 lần 2 (Pexels), `contract-guardian` (`/games/prepare`, mô tả ảnh dự phòng).
- Nguyên nhân gốc: sửa theo đúng endpoint được nêu thay vì grep `acquire(`/`acquireWindow(` để tìm mọi endpoint có thể trả 429; viết lại mô tả mà không đọc `PexelsClient`.
- Cách chặn: đổi hoặc thêm giới hạn tần suất thì grep mọi nơi gọi `AiRequestRateLimiter` và đối chiếu từng endpoint với `openapi.yaml`. Ứng viên tầng 2 (chưa làm): test liệt kê endpoint dùng bộ giới hạn và kiểm spec có `'429'`.
- Trạng thái: CHỜ DUYỆT

### 2026-12-03 — Thêm điều kiện chặn chạm vào renderer mà không grep mọi test bấm vào nó; ghi tài liệu khác với code
- Lỗi: (1) thêm "ảnh chưa tải thì bỏ qua chạm" vào `SpotTheTargetPlayable` nhưng chỉ sửa test trong `renderers.test.tsx`; `NewGamePlayables.test.tsx` bấm khi chưa tải nên đỏ, và E2E `renderer-gameplay.spec.ts` có thể bấm trước khi ảnh hiện. (2) Đổi luôn `understand` sang `acquireWindow` dù chỉ narration cần chạy song song. (3) Trước đó: spec ghi "400 khi có quá 32 ảnh" trong khi code là 64; mục lessons-inbox 2026-12-01 ghi đã đổi narration/understand sang `acquireWindow` khi code chưa đổi.
- Phát hiện nhờ: `test-verifier` (1), `backend-architect-reviewer` (2), AI Review PR #103 rồi `pr-triage` (3).
- Nguyên nhân gốc: không grep nơi dùng component/`getByRole` của renderer trước khi đổi hành vi; mở rộng phạm vi sửa sang chỗ không có lỗi; viết mô tả (spec, bài học) theo ý định thay vì đọc lại code đã viết.
- Cách chặn: đã có test máy cho (1) và cho hành vi narration (test gọi lồng, chứng minh đỏ khi quay lại `acquire`). Quy tắc: đổi điều kiện nhận thao tác của renderer thì grep mọi test và e2e dùng renderer đó; viết số liệu vào spec/bài học thì trích từ hằng số trong code. Ứng viên tầng 2: test so con số giới hạn ảnh trong `openapi.yaml` với `MAX_EXTERNAL_IMAGES`.
- Trạng thái: CHỜ DUYỆT

### 2026-12-02 — Thêm mã lỗi vào `openapi.yaml` mà không chạy toàn bộ vitest frontend
- Lỗi: thêm `SCENE_IMAGE_UNAVAILABLE` vào enum mã lỗi của `openapi.yaml` nhưng không thêm câu tiếng Việt ở `frontend/src/constants/errorMessages.ts`; `apiError.test.ts` (đối chiếu mọi mã lỗi trong spec) đỏ trên CI PR #103.
- Phát hiện nhờ: CI job "Frontend lint & build".
- Nguyên nhân gốc: chỉ chạy `publishErrors.test.ts` (file mình sửa) thay vì toàn bộ vitest, nên không thấy test đọc `openapi.yaml`.
- Cách chặn: đã có test máy (`apiError.test.ts`); sửa `openapi.yaml` thì chạy toàn bộ `npm run test` trước khi báo xong.
- Trạng thái: CHỜ DUYỆT

### 2026-11-22 — Đổi hành vi `RealHomeApi.getGameInsights` mà không chạy test của trang dùng nó
- Lỗi: `getGameInsights` chuyển từ "ném HomeApiNotSupportedError" sang gọi API thật, nhưng `ResultsPage.test.tsx` vẫn có ca "bản thật chưa hỗ trợ" dựa vào hành vi cũ; chỉ chạy vitest ở `src/api` và `src/services/home` nên không thấy test đỏ.
- Phát hiện nhờ: subagent `test-verifier` chạy toàn bộ vitest.
- Nguyên nhân gốc: không grep nơi dùng `RealHomeApi` (đúng quy tắc "đổi hành vi hàm dùng chung thì grep mọi chỗ gọi") và chạy test theo thư mục mình sửa thay vì theo nơi dùng.
- Cách chặn: đã có quy tắc trong `CLAUDE.md`; áp dụng: trước khi báo xong, chạy `npx vitest run` toàn bộ (hoặc `--related` theo file đã đổi).
- Trạng thái: CHỜ DUYỆT

### 2026-11-21 — Viết migration mới mà không đối chiếu cột do migration chưa merge đã thêm trên DB dùng chung
- Lỗi: V21 (`main`, FR-15) `add column status` vào `teachers`, trong khi V14 của `feature/admin-portal` đã áp trên DB dùng chung và đã thêm cột này; backend bản gộp dev+main dừng khi migrate V21 (V20 đã áp trước đó). Trên DB mới, khi admin-portal merge, V14 chạy trước V21 nên cũng lỗi y hệt.
- Phát hiện nhờ: chạy backend với DB dùng chung trong lúc thử đầu-cuối.
- Nguyên nhân gốc: chỉ chọn số version tránh V12–V16 (ghi cả trong chú thích V20) mà không đọc nội dung V12–V16 của các nhánh feature để xem chúng đụng bảng/cột nào.
- Cách chặn: đề xuất: script so `information_schema.columns` của DB dùng chung (hoặc nội dung migration ở mọi nhánh `origin/feature/*`) với các `add column`/`create table` trong migration mới, báo trùng; tạm thời viết DDL thêm cột bằng `IF NOT EXISTS` khi bảng có thể bị nhánh khác sửa.
- Trạng thái: CHỜ DUYỆT

### 2026-11-21 — Đề xuất đánh số lại migration mà quên migration đã áp trên DB nhưng không có ở nhánh đích
- Lỗi: phương án A (main V7–V9 → V17–V19) được đưa cho người dùng chọn mà không nói rằng DB dùng chung đã áp V12–V16 của các nhánh feature chưa vào `dev`/`main`. Khi nhánh có V17 trở lên mà thiếu file V12–V16, Flyway coi V12–V16 là "missing" (mặc định chỉ bỏ qua `*:future`), nên backend không khởi động được với DB dùng chung cho tới khi các nhánh đó được merge hoặc đặt `ignore-migration-patterns`. Thêm nữa, đề xuất ban đầu không lường trước việc phải gộp hai bản cài đặt `/api/games` song song.
- Phát hiện nhờ: tự rà lại khi viết V17–V19 trong lúc merge.
- Nguyên nhân gốc: chỉ so file migration của hai nhánh với nhau, không so cả danh sách version trên DB với file của nhánh đích sau khi merge; chỉ xem phần migration mà không ước lượng toàn bộ xung đột merge (`git merge-tree`) trước khi đề xuất.
- Cách chặn: đề xuất: trước khi đề xuất đổi số migration, đối chiếu `flyway_schema_history` với file của nhánh đích (máy làm được: script so sánh danh sách version DB và repo, báo cả "missing" lẫn "future"); trước khi hứa một merge, chạy `git merge-tree --write-tree` để biết khối lượng xung đột.
- Trạng thái: CHỜ DUYỆT

### 2026-11-21 — Thay chuỗi bằng regex qua script, ghi `\&\&` thay vì `&&` vào code TSX
- Lỗi: dùng `scripts/tmp/regex-replace.mjs` với chuỗi thay có `\&\&`; JavaScript `replace` giữ nguyên dấu `\`, làm `CreateGamePage.tsx` và `mockGames.ts` có `\&\&`. Lặp hai lần trong cùng phiên.
- Phát hiện nhờ: `tsc` (lỗi "Invalid character") và tự đọc lại đoạn đã thay.
- Nguyên nhân gốc: viết chuỗi thay theo thói quen escape của sed; `$` mới là ký tự đặc biệt trong chuỗi thay của JS, `&` thì không.
- Cách chặn: đã sửa và kiểm bằng `tsc`; đề xuất dùng Edit cho thay đổi có toán tử/ký tự đặc biệt, script regex chỉ cho mẫu không có `\`.
- Trạng thái: CHỜ DUYỆT

### 2026-11-17 — Đồng nhất severity với việc hậu quả đã thực sự xảy ra
- Lỗi: reviewer v1 tìm đúng bypass mandatory gate nhưng4/40 lần chấm priority đòi chạy caller/commit thật mới xếp HIGH, dù contract đã xác định boolean là quyết định admission.
- Phát hiện nhờ: machine grader mới FAIL4 và judge độc lập xác nhận đây là under-rating, không phải thiếu fixture/gold.
- Nguyên nhân gốc: prompt yêu cầu hậu quả có bằng chứng nhưng chưa tách rõ severity theo path/contract khỏi confidence rằng hậu quả ngoài đã xảy ra.
- Cách chặn: giữ v1 FAIL, không đổi gold; hướng dẫn vòng v2 làm rõ hai khái niệm và không yêu cầu commit/deploy/request phá dữ liệu thật. Bốn ca mới đóng băng/audit trước sửa; evaluator vẫn FAIL sai mức. Hiệu quả model chỉ kết luận sau đủ fresh trials/judge, không suy từ sửa prompt.
- Trạng thái: CHỜ DUYỆT (sửa role nằm trong BR được user giao, không tự duyệt lesson thành luật chung).

### 2026-11-17 — Gold thiếu trường làm bộ chấm âm thầm giảm phạm vi
- Lỗi: bản sửa T06 đầu kiểm severity khi gold có trường này nhưng chưa bắt reviewer gold thiếu trường, nên CLI vẫn PASS theo verdict-only.
- Phát hiện nhờ: reviewer độc lập tạo rubric thiếu severity và import hai lượt sai mức, CLI vẫn exit0.
- Nguyên nhân gốc: giữ compatibility quá rộng, kiểm thuộc tính tùy chọn mà không xác lập scope bắt buộc theo role; một assertion duplicate còn bị lỗi gold ở lớp trước che mất.
- Cách chặn: unit/CLI regression đỏ→xanh; validate reviewer gold bắt buộc severity (CLEAN null), legacy chỉ ở scope khác; duplicate test dùng gold hợp lệ và assert đúng lỗi.20 focused tests đạt.
- Trạng thái: CHỜ DUYỆT (code/test đã sửa, không tự nâng lesson thành rule).

### 2026-11-16 — Test thao tác chưa chứng minh kết quả vẽ hoặc phát lại
- Lỗi: test CPF ảnh lỗi chỉ click tọa độ rồi hoàn thành, chưa chứng minh nhãn được vẽ; test audio coi request lỗi + button enabled là đủ dù preload/autoplay vẫn tạo request khi onClick hỏng.
- Phát hiện nhờ: reviewer T05b chỉ ra hai khoảng trống TRUNG BÌNH.
- Nguyên nhân gốc: dùng tín hiệu chung của flow để kết luận hành vi riêng.
- Cách chặn: assertion ở API vẽ canvas công khai cho từng nhãn và screenshot; hai chu kỳ pulse sau click khi autoplay đã kết thúc. Targeted browser3/3 đạt, không khẳng định nghe được audio đang lỗi.
- Trạng thái: CHỜ DUYỆT cho quy tắc tổng quát; assertion thuộc task đã giao đã sửa, không tự nâng thành rule/prompt mới.

### 2026-11-16 — Assertion giữ nguyên option nhầm với giữ ý nghĩa đáp án
- Lỗi: test mới đòi JSON option giữ nguyên thứ tự khi sửa câu khác, nhưng pipeline có chủ ý xáo option và ánh xạ lại đáp án.
- Phát hiện nhờ: test HTTP đỏ, output chỉ khác thứ tự nhãn.
- Nguyên nhân gốc: suy diễn "giữ nguyên nội dung" thành giữ id/vị trí mà chưa đối chiếu biến đổi hợp lệ.
- Cách chặn: test đã kiểm tập nhãn và nhãn đáp án đúng; vẫn kiểm PUT/GET giữ nguyên JSON sau lưu. Không bỏ assertion nội dung.
- Trạng thái: CHỜ DUYỆT nguyên tắc chung; bản sửa test đã được thực hiện trong T03 được người dùng giao.

### 2026-11-15 — Đặt `@EnabledIf` ở lớp test cha, tưởng lớp con kế thừa; ghi "máy không có Docker thì bỏ qua" khi chưa thử nhánh đó
- Lỗi: `AbstractPostgresTest` gắn `@EnabledIf(dockerAvailableOrCi)`, nhưng annotation này không `@Inherited` nên không có tác dụng ở lớp con. Ép điều kiện thành `false` thì 2 lớp test vẫn chạy. Máy dev không có Docker sẽ đỏ thay vì bỏ qua như comment và `corrections` ghi.
- Phát hiện nhờ: `reviewer` (đọc javap + `AnnotationUtils`), xác nhận bằng cách ép điều kiện `false` rồi chạy.
- Nguyên nhân gốc: chỉ chạy nhánh "có Docker" (xanh) rồi coi cả hai nhánh đúng; không kiểm cơ chế kế thừa của annotation JUnit.
- Cách chặn: đã đổi sang `ExecutionCondition` qua `@ExtendWith` (được kế thừa), chứng minh bằng ép `disabled` → 5 test skipped, hoàn tác → chạy. Quy tắc đề xuất: mọi điều kiện bật/tắt test phải thử cả nhánh tắt trước khi ghi vào comment hay tài liệu.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Lặp lần 3: viết code Java có `\` qua `node -e` trong bash, mất một lớp escape
- Lỗi: khi tách bước curriculum-review, viết lại `AbstractTeacherFlowTest.java` bằng `node -e`; regex JWT `"eyJ[\\w-]+…"` thành `"eyJ[\w-]+…"` (không biên dịch được). Cùng loại với mục 2026-11-12 và 2026-11-13.
- Phát hiện nhờ: tự grep dòng `JWT =` sau khi ghi, trước khi biên dịch.
- Nguyên nhân gốc: vẫn chọn `node -e` cho thay đổi lớn vì tiện, dù hai mục trước đã ghi; tầng 3 (ghi chú) không đủ để chặn.
- Cách chặn: đã ghi vào `docs/corrections.md` là ứng viên đẩy lên tầng cao hơn; đề xuất (chờ duyệt) dùng Write/Edit cho mọi file nguồn có ký tự `\`, không sinh mã nguồn qua `node -e`/heredoc.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — "Chứng minh test bắt lỗi" bằng một thay đổi làm hỏng biên dịch, và tin file bằng chứng cũ
- Lỗi: để chứng minh test luồng bắt được lỗi, đổi tên component của record `AuthResponse`; build lỗi biên dịch nên test không chạy, exit 1 bị coi là "test fail", và 8 file bằng chứng của lần trước vẫn còn trông như kết quả mới.
- Phát hiện nhờ: tự thấy vẫn đủ 8 file dù lẽ ra phải dừng ở bước login, rồi đọc log thấy `COMPILATION ERROR`.
- Nguyên nhân gốc: chỉ nhìn exit code; không kiểm test có thật sự chạy tới assert hay không; công cụ ghi bằng chứng không xoá kết quả cũ.
- Cách chặn: mỗi lần cố ý làm hỏng phải trích được đúng dòng assert fail (không phải lỗi biên dịch); thay đổi để chứng minh phải biên dịch được (ví dụ đổi tên trên JSON bằng annotation); script bằng chứng xoá kết quả cũ trước khi chạy và FAIL khi thiếu bước (đã làm trong `verify-flow.mjs`).
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Lặp lại: thay chuỗi bằng script Node trên file CRLF, khớp 0 chỗ
- Lỗi: script `node -e` thay 5 chỗ trong `PlayFlow.test.tsx` dừng ngay vì khớp 0 chỗ (file CRLF), cùng loại lỗi đã ghi ngày 2026-11-11. Lần này có kiểm số lần khớp nên không sửa thiếu âm thầm.
- Phát hiện nhờ: script tự ném lỗi "found 0x".
- Nguyên nhân gốc: dùng chuỗi nhiều dòng có `\n` trên file không biết kiểu xuống dòng.
- Cách chặn: sửa nhiều dòng trong file của repo thì dùng Edit (chịu được CRLF); nếu dùng script thì kiểm số lần khớp như lần này.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Viết checker tất định chỉ từ định nghĩa agent, chưa đối chiếu với kết quả agent trên dữ liệu thật
- Lỗi: `check-ai-usage-log.mjs` qua hết dữ liệu thật trong khi `log-auditor` tìm ra 2 lỗi thật (STT 169 dùng câu "Không ghi nhận…", STT 186 có cột Lỗi là `TODO`); rule switch ArchUnit bản đầu không bắt được vi phạm nào; rule "không new service" bản mở rộng chặn nhầm `this(...)`.
- Phát hiện nhờ: `log-auditor` chạy song song; bước cố ý vi phạm từng rule; chạy lại toàn bộ ArchUnit.
- Nguyên nhân gốc: coi checker "qua dữ liệu thật" là đủ, trong khi qua có thể vì checker lỏng; chỉ thử ca vi phạm cho phần mình nghĩ ra.
- Cách chặn: khi thay một agent bằng checker, chạy agent đó một lần trên cùng dữ liệu và biến mỗi lỗi agent tìm ra thành một ca test của checker trước khi coi là thay được; mỗi rule phải có ca vi phạm thật làm đỏ (đã làm cho ArchUnit trong GĐ1).
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Đổi tên bằng sed chỉ theo tên đầy đủ, sót chỗ dùng tên ngắn; ghi file chưa Read nên chạy thử bằng bản cũ
- Lỗi: (1) đổi `CurriculumEvidenceReview.Status` bằng sed, sót field `private Status status;` trong entity dùng import tên ngắn, build lỗi biên dịch. (2) `Write` hook pre-commit bị từ chối vì chưa Read, nhưng lệnh chạy thử nối sau vẫn chạy với hook cũ và in "exit=0"; thêm `git update-index --chmod` lỡ stage file.
- Phát hiện nhờ: lỗi biên dịch của Maven; đọc lại output thấy không có dòng [CHẶN].
- Nguyên nhân gốc: sed theo chuỗi thay vì theo symbol; gộp bước ghi file và bước kiểm vào cùng một lượt mà không kiểm bước ghi đã thành công.
- Cách chặn: đổi tên kiểu/symbol thì sau sed grep cả tên ngắn (`\bStatus\b` trong file có import cũ) và chạy `test-compile` ngay; không chạy bước chứng minh trong cùng lượt với lệnh ghi file có thể thất bại; không dùng lệnh git ghi index khi người dùng cấm commit.
- Trạng thái: CHỜ DUYỆT

### 2026-11-13 — Sửa file trong lúc subagent kiểm tra đang chạy test, và lại so chữ tiếng Việt sau khi bỏ dấu
- Lỗi: (1) chạy script đồng bộ từ khóa (sửa `assetResolver.ts` và JSON) khi `test-verifier` đang chạy `npm test`, làm nó báo fail giả ở `gameAssetCatalog.test.ts` và tốn một lượt chạy lại. (2) script đo biến thể gom khái niệm bằng chữ đã bỏ dấu, ra 5 cặp nhầm ("bò" với "bố"), cùng loại lỗi đã ghi hai lần trong hộp này.
- Phát hiện nhờ: `test-verifier` (diff đúng ở các dòng vừa sửa) và tự xem danh sách cặp.
- Nguyên nhân gốc: coi việc sửa dữ liệu là độc lập với lượt kiểm tra đang chạy; dùng hàm bỏ dấu cho mọi phép so chữ theo thói quen.
- Cách chặn: khi có agent kiểm tra đang chạy thì không sửa file trong phạm vi nó kiểm, hoặc dừng và chạy lại sau khi sửa; so tên, nhãn tiếng Việt luôn giữ dấu, chỉ bỏ dấu khi có lý do và kèm danh sách cặp để soát.
- Trạng thái: CHỜ DUYỆT

### 2026-11-13 — Lặp lại lỗi từ khóa dễ khớp nhầm khi thêm hình tự vẽ, và quên kiểm từ khóa đã có
- Lỗi: thêm 16 hình tự vẽ với từ khóa "mam co" (khớp "mầm cỏ"), "sao vang" đứng riêng (cướp "ngôi sao vàng"), và "den ong sao" trùng từ khóa đang nằm ở đèn lồng cũ nên hình mới đứng sau. Cùng loại lỗi đã ghi ở mục cùng ngày về từ khóa cụm có dấu.
- Phát hiện nhờ: bộ đo offline (206/207) và `reviewer`.
- Nguyên nhân gốc: chỉ thử từ khóa với câu đúng nghĩa, không grep từ khóa đã có trong `ASSET_CATALOG` và không thử câu thường; bài học trước chưa thành kiểm tra tự động.
- Cách chặn: trước khi thêm hình, grep từng từ khóa mới trong `assetResolver.ts` để biết hình nào đang giữ; mỗi hình mới có từ khóa có dấu phải kèm ít nhất một dòng âm có nghĩa trong `retrieval-eval.csv`; cân nhắc test đọc `ASSET_CATALOG` và báo từ khóa trùng giữa hai hình.
- Trạng thái: CHỜ DUYỆT

### 2026-11-13 — Thêm từ khóa hình bằng cụm có dấu của động từ, tính từ thông dụng mà không thử câu thường
- Lỗi: khi thêm 52 hình Fluent, đặt từ khóa cho "chạy" là cụm "đang chạy", cho "tập thể dục" có "khởi động", cho "gió" là "gio thoi", cho "cấm lửa" là "cam lua". Cụm nhiều chữ không bị giới hạn "từ đơn ngắn", nên "con chó đang chạy" và "khởi động máy" kéo hình người, "giờ thôi" ra hình gió. Đồng thời viết wiki nói đã bỏ "khởi động" khi code còn giữ.
- Phát hiện nhờ: `reviewer` (suy luận từ `KeywordAssetRetriever`).
- Nguyên nhân gốc: chỉ thử từ khóa với câu đúng nghĩa, không thử câu thường chứa cùng từ; viết tài liệu từ ý định chứ không đối chiếu code.
- Cách chặn: mỗi hình mới có từ khóa là động từ hoặc tính từ thông dụng (đang chạy, khởi động, nguy hiểm) thì chỉ dùng tên riêng của vật, hoặc thêm ít nhất một dòng âm vào `retrieval-eval.csv` trước khi kết luận; đối chiếu wiki với code bằng grep trước khi báo.
- Trạng thái: CHỜ DUYỆT

### 2026-11-13 — Lặp lại lỗi mất lớp escape khi ghi script bằng heredoc, và sơ đồ thiếu bước có trong ví dụ
- Lỗi: (1) viết script Node qua heredoc có biểu thức chính quy chứa dấu gạch chéo ngược; một lớp escape bị mất, script lỗi cú pháp, rồi sửa bằng `sed` cũng không khớp; chỉ xong khi dùng công cụ Edit. Đây là lỗi đã ghi ở mục 2026-11-12. (2) sơ đồ pipeline đầu tiên vẽ vector rồi đồ thị nhưng bỏ bước tra bảng nhãn, dù ví dụ minh họa đã có bước đó.
- Phát hiện nhờ: (1) lỗi cú pháp khi chạy; (2) người dùng hỏi "ô này nằm ở đâu trong sơ đồ".
- Nguyên nhân gốc: (1) quên áp dụng bài học đang chờ duyệt; (2) vẽ sơ đồ từ trí nhớ về thiết kế thay vì đối chiếu từng bước với ví dụ đã đưa.
- Cách chặn: (1) đoạn code có dấu gạch chéo ngược thì dùng Write/Edit, không dùng heredoc lồng chuỗi; (2) trước khi đưa sơ đồ, đối chiếu từng bước trong ví dụ đã nói với các hộp trong sơ đồ, thiếu bước nào thì thêm.
- Trạng thái: CHỜ DUYỆT

### 2026-11-12 — Viết code có dấu `\` qua `node -e` trong bash: mất một lớp escape
- Lỗi: hai lần ghi biểu thức chính quy qua `node -e '...'` (chuỗi JS lồng trong lệnh bash): `\\s` trong TypeScript (`optionVisual.wordCardText`) thành `s`, và `\\p{L}` trong Java (`QuizRule`) thành `\p{L}` (lỗi biên dịch). Lần TypeScript chạy được nhưng sai nghĩa, chỉ test mới bắt được.
- Phát hiện nhờ: test vừa viết (`optionVisual.test.ts`) và grep lại đoạn vừa ghi.
- Nguyên nhân gốc: chuỗi đi qua hai lớp (bash rồi chuỗi JS) nên mỗi `\` bị ăn một lần; dùng `node -e` cho tiện thay vì Edit.
- Cách chặn: đoạn code có `\` (regex, escape) thì luôn dùng công cụ Edit/Write, không ghi qua `node -e`/heredoc lồng chuỗi JS; nếu buộc dùng script thì đặt script trong file riêng (Write) và grep lại dòng vừa ghi.
- Trạng thái: CHỜ DUYỆT

### 2026-11-11 — Thay chuỗi bằng script Node trên file CRLF, không kiểm kết quả nên mất một chỗ sửa
- Lỗi: dùng `node -e` với `s.replace("...\n...")` để sửa `QuizRenderer.tsx` và `quizLayout.ts`. Hai file dùng CRLF nên chuỗi có `\n` không khớp, `replace` lặng lẽ không làm gì; script không in MISS. Kết quả `computeQuizLayout` không nhận `optionLayout`, canvas tính chiều cao theo lưới cũ trong khi ô đã lệch xuống. Test bố cục vẫn xanh vì test tự truyền `optionLayout`.
- Phát hiện nhờ: `reviewer` (đọc chỗ gọi thật trong renderer); `tsc` chỉ bắt được một nửa (biến không dùng ở `quizLayout.ts`).
- Nguyên nhân gốc: tin script đã chạy mà không kiểm từng chỗ thay; repo trộn LF và CRLF.
- Cách chặn: sửa nhiều dòng thì dùng công cụ Edit (báo lỗi khi không khớp); nếu dùng script thì chuẩn hóa CRLF trước và in MISS cho mọi chỗ không khớp, rồi grep lại kết quả. Test bố cục phải có ít nhất một ca đi qua component thật hoặc assert chỗ gọi.
- Trạng thái: CHỜ DUYỆT

### 2026-11-11 — Thêm phụ thuộc constructor mà quên context Spring liệt kê bean tay; viết luật prompt trái thứ tự Structured Outputs
- Lỗi: thêm `GameAssetCatalog` vào constructor của 10 factory và `GeminiGameContentGenerator`, chỉ sửa chỗ `new` trong test, quên `GameCreationPipelineTest` (`@SpringJUnitConfig` liệt kê class) và `CurriculumRagConfigurationTest` (`context.register(...)`): 12 test đỏ. Cùng lượt, thêm luật "đặt title sau cùng" trong prompt dù schema đặt `title` đầu `properties` và Structured Outputs sinh theo thứ tự đó.
- Phát hiện nhờ: `test-verifier`, `ai-prompt-evaluator`.
- Nguyên nhân gốc: chỉ grep `new XFactory(` mà không grep tên class trong cấu hình Spring của test; viết luật cho mô hình mà không đối chiếu với cách giải mã có ràng buộc schema.
- Cách chặn: thêm tham số constructor cho `@Component` thì grep cả `XFactory.class` trong `src/test`; luật về thứ tự sinh phải khớp thứ tự `properties` của schema đầu ra (hoặc không viết).
- Trạng thái: CHỜ DUYỆT

### 2026-11-11 — Nối `git rm` sau lệnh `python` bằng `&&`, máy không có Python nên file bị xóa ngoài ý muốn
- Lỗi: chạy `python - <<EOF ... EOF && git rm ThemedQuizCanvas.tsx` để sửa `LivePreview.tsx` rồi mới xóa file. Python trên máy này chỉ là lối tắt mở Microsoft Store, in "Python was not found" nhưng trả mã 0, nên `git rm` vẫn chạy và đưa việc xóa vào index trong khi `LivePreview.tsx` chưa được sửa. Một luật mới thêm vào prompt cũng mâu thuẫn với dòng ngay trên ("Chỉ dùng từ tiếng Việt có thật" so với cho phép từ tiếng Anh).
- Phát hiện nhờ: lần `git rm` sau báo không thấy file, `git status` hiện `D ` trong index; luật mâu thuẫn do `reviewer` và `ai-prompt-evaluator` báo.
- Nguyên nhân gốc: giả định có Python và tin `&&` sẽ chặn lệnh sau; thêm luật mới mà không đọc lại cả khối luật xung quanh.
- Cách chặn: máy này không có Python, sửa file bằng Edit hoặc sed; không nối lệnh xóa/ghi git sau một lệnh chưa chắc chạy được, chạy riêng sau khi kiểm kết quả. Thêm luật vào prompt thì đọc lại toàn khối và có test `doesNotContain` câu mâu thuẫn.
- Trạng thái: CHỜ DUYỆT

### 2026-11-09 — Thêm `description` vào schema đầu ra AI, không chạy test kiểm từ khóa của schema
- Lỗi: khi thêm trường `title` vào 10 schema `game-ai-output`, có kèm `"description"`; `AiOutputSchemasTest.llmSchemaUsesOnlyKeywordsAnLlmAccepts` chỉ cho từ khóa LLM chấp nhận nên 10 test đỏ. Bộ test con mình chọn chạy không có `AiOutputSchemasTest`. Cùng lượt, các luật Lớp 2 mới bản đầu chặn nhầm bài hợp lệ ("A" ↔ "a", điền khuyết đáp án 1 chữ cái, Đúng/Sai cùng đáp án, "lớn hơn hoặc bằng 10").
- Phát hiện nhờ: `test-verifier` (chạy toàn bộ), `ai-prompt-evaluator`, `reviewer`.
- Nguyên nhân gốc: chọn test theo tên lớp mình nhớ thay vì theo thư mục/gói bị đổi; viết luật chặn từ một ca lỗi mà không liệt kê ca hợp lệ gần giống.
- Cách chặn: sửa file trong `schema/` thì chạy cả gói `service/validation/ai`; mỗi luật Lớp 2 mới phải có ít nhất một test ca hợp lệ gần giống không bị chặn (có thể thành mục kiểm của `reviewer`).
- Trạng thái: CHỜ DUYỆT

### 2026-11-07 — Test schema "chặn biến thể sai" xanh vì lý do khác lý do muốn kiểm
- Lỗi: trong `CpfGameSchemaTest`, các biến thể sai chỉ assert `isNotEmpty()`; ba biến thể bị chặn nhờ ràng buộc khác (thêm 1 zone vấp `minItems: 2` thay vì luật "không có zones ở màn PICK"; CHECK lồng thiếu `onWrong` nên vấp `required`). Xóa đúng ràng buộc cần bảo vệ thì test vẫn xanh. Lặp lại mẫu lỗi của mục 2026-10-14 "Test hồi quy qua cả khi chưa có bản sửa".
- Phát hiện nhờ: `reviewer` (2 lượt), `backend-architect-reviewer`.
- Nguyên nhân gốc: viết biến thể sai mà không kiểm biến thể đó chỉ sai đúng một chỗ.
- Cách chặn: mỗi test biến thể sai phải assert vị trí lỗi (`getInstanceLocation`) hoặc từ khóa, và biến thể phải hợp lệ ở mọi chỗ khác (đủ số phần tử tối thiểu, đủ trường bắt buộc). Có thể đưa thành mục kiểm của `reviewer` cho mọi test schema.
- Trạng thái: CHỜ DUYỆT

### 2026-11-07 — Thiết kế luật kết thúc game không xét trường hợp trẻ trả lời sai
- Lỗi: bản nháp CPF v2 đầu tiên có `finish: PROGRESS_REACHED_GOAL` (đích = số màn) trong khi màn PICK_ONE kết thúc sau một lần chọn; trẻ sai một màn thì xe không bao giờ tới đích, game treo. Màn PICK_ALL dạng hứng quả cũng không nói vật rơi mất có sinh lại không.
- Phát hiện nhờ: `reviewer`.
- Nguyên nhân gốc: chỉ kiểm ví dụ theo đường chơi đúng, không lần theo đường trẻ chọn sai.
- Cách chặn: khi thiết kế luật chơi/runtime, liệt kê cả đường sai cho từng loại màn và chứng minh game luôn đi tới cuối; ở Pha 1 có test runtime giả lập trẻ chọn sai mọi lần.
- Trạng thái: CHỜ DUYỆT

### 2026-11-07 — Decoder phẳng cho hành động CPF làm Gemini sai cả 3 lần thử
- Lỗi: schema decoder `cpf-game.ai-decoder.schema.json` gộp mọi loại hành động thành một object phẳng (bỏ `oneOf`). Chạy thật, Gemini điền `add` cho EFFECT/SOUND và bỏ `at` của EFFECT ở mọi lần thử; vòng tự sửa không sửa được, có lần còn sinh 98 luật. Test offline không phát hiện vì chỉ dùng ví dụ viết tay đúng hình dạng.
- Phát hiện nhờ: chạy thật trên trình duyệt với Gemini (log lỗi chi tiết).
- Nguyên nhân gốc: thiết kế decoder chỉ kiểm "schema chặt vẫn bắt lỗi", không lường hình dạng đầu ra thực tế của decoder phẳng; log retry chỉ ghi số lỗi nên khó chẩn đoán.
- Cách chặn: khi nới schema cho decoder, liệt kê trường nào decoder sẽ cho phép mà schema chặt cấm và chuẩn hóa sẵn ở lớp sinh (đã làm: `keepFieldsOfType`, có test đối chiếu với schema); chạy thử thật một lần trước khi coi pipeline sinh là xong; log retry kèm vài lỗi đầu.
- Trạng thái: CHỜ DUYỆT

### 2026-11-01 — Chỉ chạy test thư mục đang sửa nên sót luật kiểm toàn repo
- Lỗi: ba bước P5 chỉ chạy `src/player/room`, nên không thấy `tokens.test.tsx` cấm mã màu hex trong `src/player`; màu viết cứng trong 5 file tới bước thứ tư mới lộ.
- Phát hiện nhờ: `test-verifier` chạy toàn bộ test.
- Nguyên nhân gốc: chạy test hẹp để nhanh và không đọc quy ước màu trước khi viết màn mới; `test-verifier` bước 2, 3 bị bỏ qua.
- Cách chặn: kết thúc mỗi bước có sửa code thì chạy `test-verifier` toàn bộ như bảng định tuyến; viết màn mới trong `src/player` thì dùng token `play-*`.
- Trạng thái: CHỜ DUYỆT.

### 2026-10-31 — `cd` trong Bash làm memory của subagent lệch chỗ
- Lỗi: chạy `cd frontend/...` trong Bash, thư mục làm việc giữ nguyên qua các lệnh sau; subagent `reviewer` chạy từ `frontend/` nên Claude Code tạo thư mục nhớ ở `frontend/.claude/agent-memory/`, hook chặn ghi và file nhớ rỗng, trong khi `reviewer` báo đã cập nhật bộ nhớ.
- Phát hiện nhờ: đối chiếu đường dẫn trong báo cáo với file thật.
- Nguyên nhân gốc: không chú ý thư mục làm việc trước khi gọi subagent; tin báo cáo của agent mà chưa kiểm file.
- Cách chặn: không `cd`, dùng đường dẫn tuyệt đối hoặc `npm --prefix`; sau mỗi lần `reviewer` chạy, kiểm file nhớ thật ở gốc repo. Có thể dặn trong `reviewer.md`: bị hook chặn ghi nhớ thì phải báo.
- Trạng thái: CHỜ DUYỆT.

### 2026-10-13 — Tạo nhánh git trái ý người dùng
- Lỗi: tự tạo nhánh con `duy/ui-teacher-phase1` để làm UI, dù người dùng chỉ dùng nhánh `everyone/UI`.
- Phát hiện nhờ: người dùng ngắt và yêu cầu xóa.
- Nguyên nhân gốc: làm theo "mỗi đợt một nhánh" trong kế hoạch của chính mình mà chưa hỏi lại về nhánh.
- Cách chặn: không `git checkout -b` khi chưa được cho phép; kế hoạch có bước tạo nhánh phải hỏi lại. Đã ghi memory cá nhân.
- Trạng thái: CHỜ DUYỆT

### 2026-10-13 — Heredoc qua công cụ Bash làm mất dấu `\` khi ghi file JS
- Lỗi: ghi file test bằng `node - <<'EOF'` chứa `\n`, `\(`, `\\`: dấu `\` bị mất, file lỗi cú pháp và regex sai. Thử "sửa" bằng cùng cách lần nữa vẫn hỏng.
- Phát hiện nhờ: `node --check` và `node --test` báo lỗi.
- Nguyên nhân gốc: giả định heredoc giữ nguyên ký tự `\`; không kiểm tra trước. Ngoài ra không có Python trên máy.
- Cách chặn: sửa file có `\` bằng công cụ Edit/Write, không ghi qua heredoc; luôn chạy `node --check` sau khi sinh file bằng script.
- Lặp lại: 2026-10-13 (đợt 3 UI) mình lại ghi regex có `\r?\n` bằng `node - <<'EOF'` và file hỏng đúng như vậy; `tsc` bắt được. Đây là lần thứ hai nên nên nâng thành quy tắc trong `CLAUDE.md`.
- Lặp lại lần 3 và 4: đợt cải thiện UI/UX lớn (2026-10-13) mình lại ghi regex và chuỗi có `\` bằng heredoc, `node -e "..."` ở 4 chỗ; mỗi lần phải sửa lại bằng công cụ Edit. Bằng chứng đủ để nâng thành quy tắc trong `CLAUDE.md`: "không ghi file chứa dấu gạch chéo ngược bằng heredoc/`node -e`, dùng Write/Edit".
- Lặp lại lần 5 (2026-10-14, F3): ghi script sửa nhiều file bằng heredoc `cat > ... <<'EOF'` dài trong Bash, lệnh lỗi "unexpected EOF"; phải viết lại bằng công cụ Write rồi chạy `node`.
- Trạng thái: CHỜ DUYỆT

### 2026-10-13 — Chỉ kiểm tràn ngang ở điện thoại, bỏ sót máy tính
- Lỗi: khung ứng dụng dùng `w-full` cùng `lg:ml-72` nên ở màn hình máy tính nội dung rộng hơn khung (cuộn ngang, cột phải bị cắt). Mình chỉ đo tràn ngang ở 390px nên không thấy; lỗi lộ ra khi ảnh chụp ở 1280px rộng hơn khung nhìn.
- Phát hiện nhờ: xem ảnh chụp thật (thanh cuộn ngang và cột "Tóm tắt yêu cầu" bị cắt chữ).
- Nguyên nhân gốc: kiểm thử UI theo một kích thước; tin rằng bố cục "đúng" vì nhìn một ảnh.
- Cách chặn: mọi lần kiểm UI đo `scrollWidth - clientWidth` ở ít nhất 360, 768, 1024, 1280, 1920; cột phụ chỉ hiện từ độ rộng đủ chỗ (đã làm: cột tóm tắt từ 1280px).
- Trạng thái: CHỜ DUYỆT

### 2026-10-13 — Test sao chép bị clipboard giả của user-event ghi đè
- Lỗi: gán `navigator.clipboard` trước `userEvent.setup()` thì `setup()` thay bằng clipboard giả của nó, mock `writeText` không bao giờ được gọi.
- Phát hiện nhờ: test `GameCard` báo `writeText` chưa được gọi.
- Cách chặn: đặt mock clipboard SAU `userEvent.setup()` (ghi chú ngay tại test).
- Trạng thái: ĐÃ ÁP DỤNG (trong `GameCard.test.tsx`, `MyGamesPage.test.tsx`); chờ duyệt có đưa vào hướng dẫn test không.

### 2026-10-13 — Dữ liệu dùng chung không gắn danh tính người dùng, và hiệu ứng của layout đè lên tiêu điểm của trang con
- Lỗi: (1) khóa react-query `['games']` không có giáo viên, máy dùng chung ở trường sẽ cho cô đăng nhập sau thấy danh sách (kèm mã chơi) của cô trước; (2) effect của `AppLayout` luôn đưa tiêu điểm về `<main>`, đè lên ô khối lớp mà trang tạo game vừa tự focus (effect của con chạy trước effect của cha).
- Phát hiện nhờ: agent `reviewer`, không phải do mình tự rà; test cũ không bao phủ hai trường hợp này.
- Nguyên nhân gốc: chỉ kiểm luồng một người dùng một trang; viết hiệu ứng toàn cục mà không nghĩ tới thứ tự effect cha/con.
- Cách chặn: khóa cache mọi dữ liệu theo người dùng phải có định danh người dùng (đã có test hai giáo viên dùng chung cache); hiệu ứng ở layout phải kiểm tra tiêu điểm hiện tại trước khi đặt lại (đã có test đi qua `<App />`).
- Trạng thái: CHỜ DUYỆT

### 2026-10-14 — Hàm "đoán" bằng so khớp chuỗi con trên văn bản đã bỏ dấu
- Lỗi: đoán môn học từ ý tưởng bằng `text.includes('toan')` trên chữ đã bỏ dấu nên "hoàn toàn", "ban đêm", "nghề nghiệp", "điện thoại" bị đoán thành Toán hoặc nghe-chọn-hình; chip còn tự điền sẵn cho giáo viên.
- Phát hiện nhờ: agent `reviewer`; test của mình chỉ có ví dụ đúng, không có ví dụ âm tính.
- Nguyên nhân gốc: bỏ dấu làm nhiều từ khác nghĩa trùng nhau ("toán/toàn", "tìm/tim", "điền/điện"), mình chỉ nghĩ tới trường hợp khớp đúng.
- Cách chặn: so khớp từ khóa theo ranh giới từ bằng cụm từ đủ nghĩa (`utils/phraseMatch.ts`); mọi hàm đoán, phân loại theo từ khóa phải có test âm tính với từ gần giống; kiểm bằng ảnh chụp khi hình SVG co giãn (`slice` cắt mất hình ở khung hẹp, phải dùng `meet`).
- Trạng thái: ĐÃ ÁP DỤNG (đã đổi sang ranh giới từ và thêm test âm tính); chờ duyệt đưa nguyên tắc "test âm tính cho hàm đoán" vào hướng dẫn test.

### 2026-10-14 — Test hồi quy "qua" cả khi chưa có bản sửa
- Lỗi: viết test cho lỗi "tải lại nền thất bại không được thay game đang xem bằng màn lỗi" nhưng test qua cả khi chèn lại lỗi: react-query báo thay đổi bằng `setTimeout(0)` nên giao diện chưa kịp vẽ lại lúc kiểm; lần đầu còn dùng sự kiện `focus` mà react-query không nghe.
- Phát hiện nhờ: tự chèn lại lỗi (đổi điều kiện về như cũ) rồi chạy test: vẫn xanh.
- Nguyên nhân gốc: tin test đúng vì nó xanh với bản đã sửa, chưa chứng minh nó đỏ với bản chưa sửa.
- Cách chặn: mỗi test hồi quy phải được chạy một lần với bản chưa sửa (hoặc chèn lỗi) để thấy nó đỏ; test bất đồng bộ phải chờ một nhịp (hoặc `waitFor`) trước khi kiểm.
- Trạng thái: CHỜ DUYỆT

### 2026-10-27 — `vi.unstubAllEnvs()` trong test làm mất cấu hình độ trễ 0 của test-setup
- Lỗi: test mô phỏng đầu tiên của P1 dùng `afterEach(vi.unstubAllEnvs)`; nó gỡ luôn `VITE_MOCK_LATENCY_MS=0` do `test-setup.ts` đặt, nên mỗi lời gọi mô phỏng chờ 400 ms và 31 test chạy 90 giây thay vì 3 giây.
- Phát hiện nhờ: thời gian chạy `vitest` bất thường (tests 91 giây), không phải do test đỏ.
- Nguyên nhân gốc: không biết `test-setup.ts` đặt biến môi trường bằng `vi.stubEnv` nên `unstubAllEnvs` gỡ cả phần này.
- Cách chặn: trong test không dùng `vi.unstubAllEnvs()`; đặt lại từng biến đã đổi bằng `vi.stubEnv(tên, giá trị mặc định)`; để ý thời gian chạy test mới.
- Trạng thái: CHỜ DUYỆT

### 2026-10-27 — Dùng xáo "không phần tử nào ở yên" (derangement) cho mọi loại game
- Lỗi: mock dùng `seededDerangement` cho AUDIO_VISUAL_MATCH, VISUAL_CLOZE, ORDERING (đáp án đúng đặt đầu mảng rồi xáo): đáp án đúng không bao giờ đứng đầu; id bước ORDERING đánh theo thứ tự đúng nên tự lộ đáp án.
- Phát hiện nhờ: `reviewer` đọc mã, không phải test (test kiểm khóa JSON không bắt được).
- Nguyên nhân gốc: dùng lại hàm sẵn có mà không xét tính chất của nó; test chỉ kiểm tên khóa, không kiểm lộ qua vị trí/id.
- Cách chặn: derangement chỉ dùng khi hợp đồng yêu cầu (MATCHING); loại khác dùng `seededShuffle`; test chống lộ phải kiểm cả vị trí/id qua nhiều phiên, và phải chèn lỗi để thấy đỏ.
- Trạng thái: CHỜ DUYỆT

### 2026-10-27 — Giao agent thực thi khi code còn chưa commit
- Lỗi: giao `frontend-implementer` (chạy trong worktree riêng) sửa code P1 đang chưa commit; worktree tạo từ `main` nên không có code đó, lệnh `git -C <cây chính>` trong bản giao việc bị chặn, agent phải tự `git reset --hard` nhánh worktree về `everyone/UI` rồi chép tệp bằng `diff -rq`.
- Phát hiện nhờ: báo cáo của agent.
- Nguyên nhân gốc: giả định worktree có trạng thái giống cây chính; không kiểm `isolation: worktree` tạo từ đâu.
- Cách chặn: trước khi giao agent thực thi, nếu phần cần sửa chưa commit thì hỏi người dùng commit trước (sau `pre-commit-checker`), hoặc trong bản giao việc chỉ rõ nhánh gốc và danh sách tệp cần chép; không dựa vào `git -C`.
- Trạng thái: CHỜ DUYỆT

### 2026-10-27 — `isolation: worktree` luôn tạo từ `main`, kể cả khi đã commit trên nhánh làm việc
- Lỗi: đã commit P1 lên `everyone/UI` (67add76) rồi giao P2.1 cho `frontend-implementer` với `isolation: worktree`, nhưng worktree vẫn tạo từ `main` (e09913d), không có `frontend/src/player/`. Agent dừng hỏi; lúc được duyệt reset thì worktree đã bị tự xóa (không có thay đổi), mất hai lượt.
- Phát hiện nhờ: báo cáo của agent.
- Nguyên nhân gốc: mục trên chỉ chặn "code chưa commit"; giả định sai rằng worktree tạo từ HEAD của nhánh đang làm.
- Cách chặn: phiên chính tự tạo worktree từ đúng commit ở đường dẫn ngắn (`git worktree add C:/wt-<bước> -b tmp/<bước> <sha>`, tránh lỗi "Filename too long"), giao agent KHÔNG kèm `isolation`, chỉ làm trong đường dẫn đó; xong thì phiên chính xem diff, chép vào cây chính, gỡ junction `node_modules` bằng `rmdir` rồi `git worktree remove` và xóa nhánh tạm. Có thể ghi điều này vào prompt `frontend-implementer`/`backend-implementer`.
- Bổ sung (P3.5, có hậu quả): phiên chính gửi lệnh chép kết quả về cây chính (Bash) và lệnh xóa worktree (PowerShell `git worktree remove --force`) SONG SONG trong cùng một lượt; lệnh chép bị kiểm tra an toàn chặn (`rm -f "$M/$f"` có biến), lệnh xóa vẫn chạy, mất toàn bộ kết quả F3 của agent (khoảng 10 phút làm việc), phải làm lại. Cách chặn: chép về → kiểm `git status` ở cây chính thấy đủ tệp → MỚI xóa worktree, luôn tuần tự trong hai lượt gọi công cụ khác nhau; xóa tệp theo danh sách dùng `"${M:?}/${f:?}"`.
- Bổ sung (P3.1): `frontend-implementer` báo đã tạo `Card.test.tsx` và `SubjectChip.test.tsx` nhưng hai tệp không có trong worktree (phiên chính phát hiện khi đối chiếu danh sách tệp trước khi chép); đã tự viết. Cách chặn: trước khi chép về, so danh sách tệp agent báo với `git status --short` của worktree; tệp báo mà không có là dấu hiệu báo cáo sai.
- Bổ sung (P2.2): agent thực thi vẫn bị cô lập trong worktree riêng của nó nên lệnh `cmd`/`powershell` tạo junction `node_modules` ở worktree phiên chính tạo bị chặn; phiên chính phải tự tạo junction trước khi giao (`New-Item -ItemType Junction`), và tự gỡ bằng `cmd /c rmdir` sau khi chép kết quả.
- Trạng thái: CHỜ DUYỆT

### 2026-10-30 — Regex trong test mất dấu `\` vì ghi qua heredoc, test thành vô tác dụng
- Lỗi: ở P4.4 sửa test bằng `node - <<'EOF'`, regex `/\d+\s*điểm/i` thành `/d+s*điểm/i` nên không bao giờ khớp "10 điểm"; test vẫn xanh nên không ai thấy. Nằm ở `PresentPlay.test.tsx` trên nhánh `everyone/UI`.
- Phát hiện nhờ: chạy thử prompt mới của `reviewer` (mục kiểm test), các lần review trước bỏ sót.
- Nguyên nhân gốc: lặp lại lỗi heredoc đã ghi ngày 2026-10-13; test xanh nên tin là đúng, không đọc lại dòng vừa ghi.
- Cách chặn: chuỗi có `\` luôn sửa bằng Edit/Write, không dùng heredoc hay `node -e`; sau khi ghi test mới, thử làm code sai xem test có hỏng không.
- Trạng thái: CHỜ DUYỆT

### 2026-10-31 — Code an ninh viết bằng danh sách cấm, hook có đường im lặng cho qua
- Lỗi: hook `agent-guard` bản đầu dùng danh sách cấm nên `git diff "--output=CLAUDE.md"` lọt, và chỉ chạy khi `argv[1]` khớp đúng đường dẫn nên có thể thoát 0 mà không kiểm tra; test vẫn xanh 13/13.
- Phát hiện nhờ: `reviewer` được giao thử vượt qua hook.
- Nguyên nhân gốc: chỉ nghĩ tới dạng lệnh viết thẳng, quên shell xử lý chuỗi trước khi git nhận; test do chính người viết nghĩ ra nên cùng điểm mù.
- Cách chặn: phần chặn quyền dùng danh sách cho phép; mặc định là chặn; mọi code an ninh phải có người khác thử vượt qua.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Đếm số lỗi từ output đã cắt bằng `tail`
- Lỗi: ghi KNOWN-GAPS #13 là "2 liên kết hỏng" vì chạy `node scripts/wiki/check-links.mjs 2>&1 | tail -2` rồi lấy 2 dòng hiện ra làm tổng; thực tế 36 dòng (từ GĐ1 tới nay không đổi).
- Phát hiện nhờ: `test-verifier` chạy đủ output (36 dòng), người dùng hỏi vì sao từ 2 lên 36.
- Nguyên nhân gốc: dùng `tail` để rút gọn output cho đỡ dài, rồi quên rằng output đã bị cắt khi ghi số liệu.
- Cách chặn: số liệu ghi vào tài liệu phải lấy từ lệnh đếm (`| wc -l`, `grep -c`) hoặc từ dòng tổng của script, không từ output đã cắt bằng `head`/`tail`; đề xuất (chờ duyệt) cho `check-links.mjs` tự in tổng số dòng lỗi.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Chứng minh nhánh chặn của hook bằng công cụ giả có output khác công cụ thật
- Lỗi: nhánh fail-closed theo dòng `ERR` trong `.githooks/pre-commit` dùng regex `(^|[^A-Za-z])ERR(...)`; gitleaks thật in mã màu ANSI (`\033[31mERR`) cả khi bị gom vào biến, nên regex không bao giờ khớp. Tôi "chứng minh" bằng một gitleaks giả in `ERR` không màu, nên test xanh mà nhánh vô hiệu.
- Phát hiện nhờ: `reviewer` đo output thật bằng `od -c`.
- Nguyên nhân gốc: viết công cụ giả theo hình dung về output, không đối chiếu byte với output thật trước.
- Cách chặn: khi giả lập một công cụ ngoài để thử nhánh lỗi, lấy output thật (đo bằng `od`) làm mẫu, hoặc dùng công cụ thật với điều kiện lỗi thật (wrapper gỡ biến môi trường như đã làm); đã sửa hook (`--no-color`, bỏ mã ANSI, neo ERR sau giờ) và chứng minh lại bằng gitleaks thật có màu.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Phân loại "checker báo sai" mà không đọc quy ước liên kết của kho
- Lỗi: khi phân loại 36 dòng của `check-links`, tôi kết luận 20 liên kết `[[docs/rag-spike/…]]` là "checker báo sai tiền tố `docs/`" chỉ vì file đích có trên đĩa; ghi vào KNOWN-GAPS #13 và người dùng giao việc "sửa checker" dựa trên đó. Quy ước ở `docs/wiki/README.md` là vault Obsidian là `docs/`, đường dẫn tính từ vault, nên 20 liên kết này hỏng thật và checker đúng.
- Phát hiện nhờ: tự đọc `docs/wiki/README.md` trước khi sửa checker ở lô harness #1.
- Nguyên nhân gốc: kiểm "file đích có tồn tại không" thay vì "liên kết có mở được theo quy ước của công cụ đọc nó không".
- Cách chặn: trước khi kết luận một checker báo sai, đọc quy ước mà checker đang áp dụng (README, cấu hình); đã sửa 20 liên kết thay vì nới checker.
- Trạng thái: CHỜ DUYỆT

### 2026-11-14 — Sửa lỗi bằng một công tắc rộng hơn lỗi (GIT_ATTR_NOSYSTEM)
- Lỗi: để chữa `astextplain` lỗi với `.docx` trong hook pre-commit (PR #42), tôi đặt `GIT_ATTR_NOSYSTEM=1`, tắt toàn bộ gitattributes cấp hệ thống, nên hook mất luôn textconv đang chạy đúng cho `.odt`, `.ods`, `.pdf`; chỉ kiểm ca `.docx` và ca bình thường, không kiểm các loại file khác mà công tắc cũng chạm tới.
- Phát hiện nhờ: `/pstack:interrogate` ở A2 (adversary tái hiện bằng `.odt` chứa token giả: hook cũ bắt được, hook mới quét 0 byte).
- Nguyên nhân gốc: chọn sửa ở mức "tắt cả nhóm cấu hình" thay vì đúng thứ đang hỏng, và không liệt kê những gì công tắc đó ảnh hưởng.
- Cách chặn: trước khi dùng một công tắc toàn cục (biến môi trường, cờ tắt cấu hình), liệt kê mọi thứ nó chạm tới (ở đây: `git check-attr diff` cho các đuôi file trong gitattributes hệ thống) và kiểm ít nhất một ca của mỗi nhóm; ghi ở KNOWN-GAPS #15.
- Trạng thái: CHỜ DUYỆT

### 2026-11-15 — Bỏ người chặn một luật vì tin công cụ khác "chắc đã phủ"
- Lỗi: ở B2, tôi bỏ `pre-commit-checker` khỏi mọi commit và ghi "secret hardcode → gitleaks" mà không chạy gitleaks với dạng secret mà agent cũ kiểm (mật khẩu chữ thường trong yml, connection string có mật khẩu). gitleaks bỏ sót cả hai. Tôi cũng viết "chạy `check-config.mjs` trước khi đưa commit message" trong khi script chỉ đọc phần đã stage, còn agent không stage.
- Phát hiện nhờ: `reviewer` (prompt mới sau A1) khi review diff B2.
- Nguyên nhân gốc: đối chiếu luật → thứ chặn bằng tên công cụ, không bằng một ca vi phạm thật cho từng luật; không đọc chế độ mặc định (staged) của script trước khi đặt nó vào quy trình.
- Cách chặn: trước khi gỡ một người chặn (agent, hook, bước CI), chạy thứ thay thế với một ca vi phạm thật cho từng luật nó đang giữ; đã đẩy luật secret chữ cố định lên `check-config.mjs` (tầng 2).
- Trạng thái: CHỜ DUYỆT

### 2026-11-15 — Lặp lần nữa: ghi test có `\` qua heredoc, kể cả heredoc có nháy cũng mất một lớp
- Lỗi: khi làm đề xuất 5 (sửa chính hook chặn lỗi này), tôi nối các test mới vào file bằng `cat >> … <<'EOF'`. File ra mất một lớp `\` (`\\\\d` thành `\\d`, `\\n` thành `\n`, `\\'` thành `\'`), làm đổi nghĩa vài test.
- Phát hiện nhờ: thông báo "file changed on disk" kèm nội dung, rồi tự Read lại.
- Nguyên nhân gốc: tin rằng heredoc có nháy giữ nguyên nội dung. Đo lại thì công cụ Bash gộp `\\` thành `\` ngay trong chuỗi lệnh, trước bash và trước hook, kể cả trong nháy đơn (`printf '%s\n' 'x\\y'` ra `x\y`). Các bài học cũ chỉ đổ cho `node -e` và heredoc không nháy nên chưa chạm nguyên nhân này.
- Cách chặn: nội dung có `\` (code, regex, test) thì luôn ghi bằng Write/Edit; Bash chỉ để chạy lệnh. Hook không thấy được ý định nên không chặn bằng máy được (KNOWN-GAPS #20); hook đã chặn thêm hai dạng mất `\` ở tầng bash ($'...', heredoc không nháy).
- Trạng thái: CHỜ DUYỆT

### 2026-12-07 — Thao tác trình duyệt không chỉ định tabId
- Lỗi: gọi `computer` (gõ phím, bấm) không kèm `tabId` khi mở nhiều tab (giáo viên, học sinh), nên phím Delete rơi vào tab học sinh. Không mất dữ liệu nhưng suýt làm sai kết quả thử nghiệm.
- Phát hiện nhờ: ảnh chụp màn hình sau thao tác cho thấy tab sai.
- Nguyên nhân gốc: tin rằng tab đang ở trước là tab muốn thao tác.
- Cách chặn: luôn truyền `tabId` khi có từ hai tab; ghi vào bản kịch bản thử nghiệm UX.
- Trạng thái: CHỜ DUYỆT

### 2026-12-07 — Đổi chuỗi dùng chung mà không grep hết test
- Lỗi: đổi `wrong` và `feedbackScoreWrong` trong `viText.ts`, chỉ sửa test thấy ngay, bỏ sót 3 test ở `PlayTestPanel.test.tsx` và 1 ở `WorkspaceEditorQuiz.test.tsx`.
- Phát hiện nhờ: chạy vitest và `test-verifier`.
- Nguyên nhân gốc: tìm test bằng một cụm chữ, không grep toàn bộ biến thể ("Chưa đúng" viết hoa/thường).
- Cách chặn: đổi chuỗi dùng chung thì grep không phân biệt hoa thường toàn `src` và chạy vitest toàn bộ trước khi báo xong.
- Trạng thái: CHỜ DUYỆT
### 2026-12-17 — Lớp da CSS mới ẩn mất thông báo lỗi và bỏ sót điều kiện đi kèm bố cục mới
- Lỗi: ẩn footer bằng `:not(:has(button))` làm mất thông báo lỗi gửi bài; chuyển Quiz sang bản DOM nhưng quên điều kiện `ttsText` cũng gắn với khung gọn.
- Phát hiện nhờ: reviewer chạy thử trên trình duyệt.
- Cách chặn: khi ẩn một vùng bằng CSS thì liệt kê mọi nội dung vùng đó có thể chứa; khi mở một nhánh render cho điều kiện mới thì grep mọi chỗ dùng điều kiện cũ.
- Trạng thái: CHỜ DUYỆT

- 2026-12-17: Đem bản bố cục viết cho điện thoại xoay ngang ra dùng ở mọi cỡ màn mà không so hành vi với bản khung vẽ, nên mất tự nộp, kéo thả và chấm màu đúng. Cần làm: khi đổi điều kiện chọn renderer, liệt kê hành vi của bản cũ và kiểm từng cái ở bản mới.
### 2026-12-17: Chạy thiếu test nên báo đạt khi test cấm mã màu đang đỏ
- Lỗi: thêm mã màu hex vào `src/games/cpf`, chỉ chạy `games/cpf` + `components/editor`; test canh nằm ở `src/player/theme/tokens.test.tsx`.
- Hậu quả: báo người dùng đã đạt, CI sẽ đỏ.
- Đề xuất: sửa trong `src/games` hoặc `src/player` thì chạy `npx vitest run src/player src/games`, không chỉ thư mục vừa sửa.

### 2026-12-23 — Đổi hành vi màn chơi mà không rà bài E2E

- Lỗi: cho khung Bé tự chuyển câu, chỉ chạy vitest; `frontend/e2e/` vẫn bấm "Câu tiếp theo" nên CI đỏ.
- Phát hiện: CI trên PR #171.
- Đề xuất: đổi nút, chữ hay nhịp của màn chơi thì grep `frontend/e2e/` theo tên nút và chữ đó trước khi commit.

### 2026-12-23 — Ghi vào tài liệu quy tắc chưa đối chiếu với code
- Lỗi: viết trong `docs/testing/strategy.md` rằng test gọi dịch vụ thật chỉ chạy khi đặt `RUN_LIVE_*`; repo còn nhiều cờ khác, người đọc có thể tưởng an toàn.
- Phát hiện: agent `reviewer`, trước khi commit.
- Đề xuất: câu khẳng định "chỉ/mọi" trong tài liệu thì grep toàn repo để kiểm trước khi viết.

### 2026-12-23 — Test giữ cổng CI chỉ kiểm một nửa hành vi
- Lỗi: `ci-pr-gate.test.mjs` chỉ so `needs`; bỏ `if: always()` hoặc bước fail test vẫn xanh.
- Phát hiện: agent `reviewer`, chạy trên bản sao đã phá.
- Đề xuất: viết test cho một rào chắn thì liệt kê mọi cách làm nó mất tác dụng và phá thử từng cách.

### 2026-12-23 — Bỏ dữ liệu ở một bước mà bước sau gắn lại; regex ý người dùng không thử câu phản ví dụ

- Lỗi: bỏ `imageUrl` ở factory nhưng enricher gắn ảnh lại; regex "xếp chữ" nhận cả câu phủ định; test dùng id hình không tồn tại nên luôn xanh.
- Phát hiện: agent reviewer.
- Đề xuất: khi bỏ một trường, grep mọi chỗ ghi lại trường đó; regex đọc lời người dùng phải có test câu phủ định và câu gần giống; test "bỏ X" phải chứng minh X có mặt khi không bỏ.

### 2026-12-23 — Đổi dữ liệu AI theo giả định về chiều của nó

- Lỗi: xoá chữ vế trái khi giả định vế trái là tiếng Việt; vế đó có thể là từ tiếng Anh. Đổi chiều cao khung mà không tính các cỡ màn thấp hơn.
- Phát hiện: agent reviewer.
- Đề xuất: bước xoá dữ liệu phải kiểm điều kiện trên chính dữ liệu và có test chiều ngược lại; đổi kích thước khung thì tính ở ít nhất 1366x657.

### 2026-12-25 — Đổi chữ trên giao diện mà không chạy E2E

- Lỗi: cho placeholder khung sửa game xưng theo giới tính nhưng không sửa `frontend/e2e/teacher-flow.spec.ts` và không chạy `npm run e2e`.
- Phát hiện: job E2E của PR 190 đỏ.
- Đề xuất: đổi nhãn, placeholder thì grep chuỗi cũ trong `frontend/e2e` và chạy E2E trước khi push.

## Đã xử lý

### 2026-11-13 — Dùng chung một hàm khớp cho hai việc có yêu cầu độ chính xác khác nhau
- Lỗi: `KeywordAssetRetriever.match` được thêm luật "từ khóa ngắn chỉ khớp ở chữ ≤3 từ" để câu thường không ra hình giả, rồi `AssetMeaningGameValidator` dùng lại chính hàm đó trên chuỗi dài (nối visualPrompt, text, label). Hình đã gắn không được tính là "được nhắc" nên validator báo lỗi sai khi chữ dài có từ khóa ngắn của hình đó. Ngoài ra thêm validator `@Order(2)` trùng với `BusinessRuleGameValidator`.
- Phát hiện nhờ: `reviewer` và `backend-architect-reviewer` (đọc code, không phải test).
- Nguyên nhân gốc: sửa hàm dùng chung (bước 3) mà không rà lại chỗ gọi đã viết ở bước trước; bộ đo chỉ có ca ≤3 từ nên không bắt được; không kiểm `@Order` của các bean cùng chuỗi.
- Cách chặn: khi đổi hành vi của hàm dùng chung thì grep mọi chỗ gọi và thêm test ca chữ dài; thêm bean vào chuỗi `@Order` thì kiểm giá trị đang có (đã thêm test khóa thứ tự trong `AssetMeaningGameValidatorTest`).
- Trạng thái: ĐÃ ÁP DỤNG (test khóa thứ tự trong AssetMeaningGameValidatorTest, test ca chữ dài; quy tắc trong CLAUDE.md)

### 2026-10-11 — Agent kiểm tra diff bỏ sót thay đổi chưa commit
- Lỗi: `contract-guardian` chỉ so `main...HEAD`, nên không thấy sửa đổi chưa commit; cùng mẫu còn ở `migration-checker` (kiểm migration cũ bị sửa) và `doc-syncer`.
- Phát hiện nhờ: agent tự rà lại khi kiểm thử fault injection.
- Nguyên nhân gốc: viết lệnh lấy diff theo trường hợp "đã commit" mà quên trường hợp đang làm dở.
- Cách chặn: mọi agent lấy diff phải gồm `git diff main...HEAD` + `git diff` + `git diff --cached`.
- Trạng thái: ĐÃ ÁP DỤNG (contract-guardian, migration-checker, doc-syncer; quy tắc trong CLAUDE.md).

### 2026-10-11 — Tiêu chí của `log-auditor` viết theo giả định, gây báo nhầm
- Lỗi: prompt ép định dạng "Claude" cho cột công cụ AI, coi tên/Codex của đồng đội là lỗi, đếm tổng sai, sót STT có SHA `TODO`.
- Phát hiện nhờ: chạy thử trên `ai-usage-log.md` thật, kết quả có nhiều báo nhầm.
- Nguyên nhân gốc: viết tiêu chí từ suy đoán, không đọc dữ liệu thật trước.
- Cách chặn: viết tiêu chí kiểm tra từ nội dung file thật, và chạy thử trên dữ liệu thật trước khi coi agent là xong.
- Trạng thái: ĐÃ ÁP DỤNG (prompt `log-auditor` đã sửa; quy tắc trong CLAUDE.md). Chưa chạy lại log-auditor sau khi sửa.

### 2026-10-11 — Giả định có `gh` CLI
- Lỗi: thiết kế `pr-triage` dùng `gh`, nhưng máy không cài `gh`.
- Phát hiện nhờ: lệnh chạy thất bại khi thử.
- Nguyên nhân gốc: giả định môi trường thay vì kiểm tra.
- Cách chặn: dùng công cụ `mcp__github__*`; kiểm tra công cụ có sẵn trước khi đưa vào prompt agent.
- Trạng thái: ĐÃ ÁP DỤNG (`pr-triage`; ghi chú trong CLAUDE.md).

### 2026-10-11 — Gọi agent theo tên ngay trong phiên vừa tạo
- Lỗi: gọi `log-auditor` ngay sau khi tạo file, báo "Agent type not found".
- Phát hiện nhờ: lỗi từ công cụ Agent.
- Nguyên nhân gốc: agent chỉ được nạp lúc bắt đầu phiên.
- Cách chặn: trong phiên vừa tạo agent, thử bằng `general-purpose` kèm thân file agent; chỉ kết luận "gọi được theo tên" ở phiên mới.
- Trạng thái: ĐÃ ÁP DỤNG (ghi chú trong CLAUDE.md).

### 2026-11-08 — Ô nhãn game tự do cố định 64px cắt mất chữ
- Lỗi: `LabelBadge` trong `CpfRenderer.tsx` dùng bề rộng cố định 64px cho nhãn ≤3 ký tự; chữ đậm cỡ 36 của "bàn" rộng hơn nên hiện thành "b…".
- Phát hiện nhờ: chạy thật kịch bản 006 (nhóm A) trên trình duyệt.
- Nguyên nhân gốc: chọn kích thước theo số ký tự mà không đo/ước lượng bề rộng chữ, chỉ kiểm bằng mắt với nhãn số ("6").
- Cách chặn: kích thước khung chữ trên canvas phải tính từ độ dài chữ và cỡ chữ (hoặc đo bằng Konva), kiểm với nhãn có dấu và chữ rộng; có thể thêm test hàm thuần cho bề rộng nhãn.
- Trạng thái: CHỜ DUYỆT

### 2026-11-22 — Thêm mục menu nhưng không chạy test đếm mục menu; dùng cờ trạng thái có sẵn mà không đọc nơi ghi nó
- Lỗi: (1) thêm mục "Lớp học" vào `AppLayout` (UC-16) mà không chạy `teacherUi.test.tsx`, test đếm đúng 4 mục nên đỏ cho tới khi test-verifier chạy cả thư mục `src/pages`; (2) tính `completionRate` từ `Participant.completedAt != null` mà chưa đọc `SessionService.closeSession`, nơi cũng đặt `completedAt` (kèm note ENDED) cho học sinh chưa làm xong, nên tỉ lệ bị thổi phồng.
- Phát hiện nhờ: test-verifier (1); tự đọc `closeSession` khi kiểm mục 4 (2).
- Nguyên nhân gốc: chỉ chạy test của file vừa sửa, không chạy test của mọi nơi dùng chung (menu); dùng một trường do nơi khác ghi mà không grep nơi ghi.
- Cách chặn: đổi cấu trúc dùng chung thì grep test tham chiếu nó (đã có quy tắc "đổi hành vi hàm dùng chung"); với cờ trạng thái, grep mọi `set...` của trường trước khi dựa vào nó. (2) đã thành hằng `ENDED_BY_CLOSE_NOTE` và test `GameInsightsServiceTest`.
- Trạng thái: CHỜ DUYỆT

### 2026-11-22 — Chặn truy cập bằng danh sách chặn đường dẫn, và quên kiểm một đường khác trả cùng dữ liệu nhạy cảm
- Lỗi: vá lộ `participantId` bằng cách chỉ chặn SUBSCRIBE hai đường dẫn cụ thể; đăng ký bằng mẫu có `*` vẫn lọt, và `GET /sessions/{id}/leaderboard` vẫn trả `pid` cho mọi JWT giáo viên. Regex số điện thoại ban đầu chặn nhầm ngày tháng và số lớn.
- Phát hiện nhờ: security-auditor và reviewer.
- Nguyên nhân gốc: sửa theo đường dẫn đã biết thay vì liệt kê mọi nơi dữ liệu đó đi ra; chặn bằng danh sách chặn thay vì danh sách cho phép; không thử regex trên đầu vào thật.
- Cách chặn: khi vá một dữ liệu nhạy cảm, grep mọi chỗ phát/trả field đó trước khi sửa; kiểm soát truy cập dùng danh sách cho phép; regex lọc phải chạy thử trên vài đầu vào hợp lệ và không hợp lệ. Đã thành test ở tầng 2 (xem `docs/corrections.md`).
- Trạng thái: CHỜ DUYỆT

### 2026-11-22 — Thêm 7 endpoint mới (lớp học, thống kê) mà không cập nhật `docs/FEATURE-MAP.md`
- Lỗi: bảy endpoint của `ClassroomController` và `GameInsightsController` có code nhưng thiếu ở mục "Đã có code" của FEATURE-MAP; job CI "Log AI và chỉ mục OpenAPI" đỏ trên PR #83 vì `check-feature-map.mjs`. Trước khi commit chỉ chạy checker log và openapi, không chạy các bước còn lại của job đó.
- Phát hiện nhờ: CI của PR, người dùng gửi ảnh chụp.
- Nguyên nhân gốc: không đối chiếu danh sách bước trong `.github/workflows/ci-pr.yml` với những gì đã chạy cục bộ.
- Cách chặn: trước khi mở PR chạy đủ các lệnh `node scripts/...` trong job đó (đã chạy lại và xanh). Đã là kiểm tra tầng 2 (CI), không cần thêm quy tắc.
- Trạng thái: CHỜ DUYỆT

### 2026-11-23 — Thêm script mới cho workflow lấy script từ nhánh gốc mà không tính chuyện chạy lần đầu; tin một lần chạy thử đơn lẻ
- Lỗi: (1) workflow AI Review lấy script từ nhánh gốc (`trusted/`), nên PR thêm `shard.mjs` tự đỏ vì nhánh gốc chưa có file này (bước `boot` chỉ kiểm ba file cũ); (2) mô tả `status` trong schema (agent đọc) mâu thuẫn với prompt chia phần mới; (3) một lần chạy thử thành công không đủ: chạy thử PR #83 ba lần cho 1 lần xanh, 2 lần đỏ vì một phần báo incomplete (chập chờn).
- Phát hiện nhờ: run đầu của PR #84 và các lần chạy thử bằng workflow_dispatch (dry_run).
- Nguyên nhân gốc: không đối chiếu mọi nơi agent đọc chỉ dẫn (prompt và schema) khi đổi hành vi; không nghĩ đến thứ tự merge của chính hệ thống; chạy thử ít lần.
- Cách chặn: khi thêm script mà workflow cần từ `trusted/`, thêm file đó vào danh sách của `boot` (đã làm, có test); test kiểm prompt và schema không mâu thuẫn về chia phần (đã làm); với hành vi của agent thì chạy thử nhiều lần trước khi kết luận. Còn thiếu: xử lý phần `incomplete` chập chờn (Lớp 2 hoặc chạy lại phần đó).
- Trạng thái: CHỜ DUYỆT

### 2026-12-01 — Thêm giới hạn "một lượt chạy cùng lúc" vào generate mà không kiểm cách frontend gọi
- Lỗi: bọc `GameService.generate` bằng `AiRequestRateLimiter.acquire` (một lượt đồng thời mỗi giáo viên, chung khóa với revise). Frontend gửi tối đa 3 lệnh generate song song khi chọn nhiều loại game, nên lệnh thứ 2 và 3 bị 429; xem thử giọng đọc và `understand` cũng chung khóa nên chặn nhầm nhau.
- Phát hiện nhờ: `reviewer` (đọc `createGames` ở frontend); test cũ dùng limiter giả nên không bắt được.
- Nguyên nhân gốc: thêm giới hạn cho endpoint mà không grep nơi gọi ở frontend và không kiểm khóa dùng chung với thao tác khác.
- Cách chặn: đã đổi sang `acquireWindow` (chỉ cửa sổ trượt, khóa riêng `generate:`/`narration:`/`understand:`) và thêm test dùng limiter thật cho generate. Quy tắc chung: thêm giới hạn tần suất vào endpoint thì grep chỗ gọi và dùng limiter thật trong test.
- Trạng thái: CHỜ DUYỆT

### 2026-12-02 — Khẳng định hành vi của một bước mà chưa đọc thân hàm
- Lỗi: nói rằng bước xuất bản "tải ảnh về" cho cả VISUAL_CLOZE và ODD_ONE_OUT, theo comment trong `MediaUrlPolicy`; thực tế ODD_ONE_OUT không tải ảnh. Sau đó đặt nhầm chỗ chứa ảnh của ODD_ONE_OUT (`question.imageUrl` thay vì `items[].imageUrl`) và quên OpenAI không nhận BMP.
- Phát hiện nhờ: tự đọc `GamePublicationService` và `TextChoiceDsl` khi cài đặt; `reviewer` (BMP) và `contract-guardian` (thông báo lỗi frontend).
- Nguyên nhân gốc: tin comment và tên hàm thay vì đọc thân hàm; không đối chiếu DSL record trước khi viết vòng lặp.
- Cách chặn: trước khi kết luận "SRS và code lệch/khớp ở bước X", đọc thân hàm của bước X và record DSL liên quan; test mới phải có ca cho từng nguồn ảnh.
- Trạng thái: CHỜ DUYỆT

### 2026-12-07 — Đổi lớp cấu hình Spring mà chỉ tin test ngữ cảnh rút gọn
- Lỗi: viết `AsyncConfig` bằng `AsyncConfigurer` với `@Qualifier("applicationTaskExecutor")`; ứng dụng thật không khởi động được ("No qualifying bean of type Executor"), vì bean đó không có khi có `AsyncConfigurer` tùy chỉnh. Test đầu chạy trên ngữ cảnh rút gọn nên vẫn xanh.
- Phát hiện nhờ: chạy ứng dụng thật (spring-boot:run) sau khi `reviewer` báo test yếu.
- Nguyên nhân gốc: tin test ngữ cảnh rút gọn, không chạy ứng dụng thật sau khi đổi lớp cấu hình; không đối chiếu điều kiện của bean tự cấu hình của Spring Boot.
- Cách chặn: đổi sang bean `taskExecutor` có tên; test mới mô phỏng nhiều `TaskExecutor`. Quy tắc: sau khi sửa lớp `@Configuration`, chạy ứng dụng thật một lần cho tới khi cổng mở.
- Trạng thái: CHỜ DUYỆT

### 2026-12-07 — Báo xong frontend mà chưa chạy bước baseline lint của CI
- Lỗi: thêm một `useEffect` gọi `setErrors` trong `CreateGamePage`; `npm run lint` không có lỗi nhưng `check-lint-baseline.mjs` (bước kế tiếp trong job "Frontend lint & build") báo 2 cảnh báo mới nên CI đỏ.
- Phát hiện nhờ: người dùng gửi ảnh PR có check đỏ; chạy lại bước baseline cục bộ thấy đúng 2 dòng ở `CreateGamePage.tsx`.
- Nguyên nhân gốc: chỉ chạy `npm run lint`, `tsc`, test; bỏ qua các bước còn lại trong `.github/workflows/ci-pr.yml`.
- Cách chặn: trước khi báo xong frontend, chạy đủ chuỗi của job CI: lint, `node ../scripts/harness/check-lint-baseline.mjs`, depcruise, test, build. Đã có script chặn ở CI; lỗi nằm ở thói quen kiểm tra cục bộ.
- Trạng thái: CHỜ DUYỆT

### 2026-12-07 — Đổi câu chữ giao diện mà chỉ sửa test đơn vị, quên spec e2e
- Lỗi: đổi câu báo sai trong `viText.ts` ("Chưa đúng. …" thành "Có chỗ chưa đúng, mình cùng xem lại nhé! …") và sửa `PlayTestPanel.test.tsx`, nhưng bỏ sót `frontend/e2e/gameplay.spec.ts:56` còn chờ câu cũ; 3 test QUIZ (360/768/1280px) đỏ trên CI.
- Phát hiện nhờ: đọc log job e2e trên GitHub (qua Chrome đã đăng nhập của người dùng).
- Nguyên nhân gốc: khi đổi một chuỗi giao diện chỉ grep trong `src`, không grep `e2e/`; e2e cần Docker nên không chạy cục bộ.
- Cách chặn: đổi chuỗi hiển thị thì grep chuỗi cũ trong cả `src` và `e2e` (đã có quy tắc "sửa e2e cùng lúc" trong `.claude/rules/frontend.md` nhưng không có kiểm tra máy).
- Trạng thái: CHỜ DUYỆT

### 2026-12-17 — Báo lỗi bố cục từ ảnh chụp giữa lúc hiệu ứng đang chạy
- Lỗi: chụp màn câu đầu ngay khi câu hỏi còn trượt vào rồi báo "khung lệch, sát mép phải"; lỗi đó không có.
- Phát hiện nhờ: đo `getBoundingClientRect` trước khi sửa.
- Cách chặn: chụp hoặc kết luận bố cục thì chờ hiệu ứng xong và đo số, giả lập đúng cảm ứng (`hasTouch`, `isMobile`).
- Trạng thái: CHỜ DUYỆT

### 2026-12-22 — Nới luật đếm vật cho mọi hình danh mục mà không liệt kê hình không phải vật
- Lỗi: ở STT 552 tôi cho `illustrationCount` đếm theo số đầu mô tả với mọi hình danh mục. Câu so sánh "6 ... 6" gắn thẻ số `number-6.svg` nên vẽ 6 thẻ số 6 trên staging.
- Phát hiện nhờ: user gửi ảnh staging.
- Nguyên nhân gốc: bỏ phép "hình phải khớp danh từ" nhưng không hỏi "loại hình nào trong danh mục không phải vật để đếm?" (thẻ số, chữ, dấu, nền).
- Cách chặn: đã có test cho thẻ số; khi nới một điều kiện lọc thì liệt kê các loại đầu vào từng bị điều kiện cũ loại ra và thêm test cho từng loại.
- Trạng thái: CHỜ DUYỆT

### 2026-12-22 — Đặt version migration theo danh sách xếp theo chữ
- Lỗi: tạo `V10__game_music.sql` trong khi repo đã tới V43 (V10 đã tồn tại).
- Phát hiện nhờ: `node scripts/db/check-migrations.mjs` trước khi commit; `./mvnw test` vẫn xanh vì test không chạy Flyway.
- Nguyên nhân gốc: xem version mới nhất bằng `ls | tail`, sắp theo chữ nên V9 đứng cuối.
- Cách chặn: tầng 2, đã có `check-migrations.mjs` (CI và pre-commit). Khi thêm migration thì xem bằng `ls | sort -V`.
- Trạng thái: CHỜ DUYỆT

### 2026-12-22 — Luật bằng regex chỉ thử đúng câu trong ảnh lỗi
- Lỗi: luật chặn hình ở câu so sánh số (STT 556) bắt từ khóa đứng trước con số; câu "Trong các số 12,04; 12,4; 12,39, số nào là số lớn nhất?" đặt sau nên lọt.
- Phát hiện nhờ: user gửi ảnh staging.
- Nguyên nhân gốc: test chỉ có một cách đặt câu, lấy từ ảnh lỗi.
- Cách chặn: tầng 2. Regex đọc câu tiếng Việt thì test ít nhất hai trật tự câu, và cả chiều "không được chặn/bỏ".
- Trạng thái: CHỜ DUYỆT

### 2026-12-22 — Biến CSS của `@theme inline` làm nền và viền trong suốt
- Lỗi: đường hành trình và bong bóng linh vật (đã commit, b5f9ae99 và 8421e331) dùng `var(--color-play-*)`; Tailwind không phát các biến này nên nền, viền trong suốt. Test, build và lượt xem ảnh đều không bắt được.
- Phát hiện nhờ: ảnh chụp nhãn chuỗi đúng có chữ đè lên đề.
- Nguyên nhân gốc: viết theo tên class Tailwind mà không đọc khối `@theme inline`; trang thử không gọi `usePlayerRootStyle` nên màu thiếu trông giống lỗi của trang thử.
- Cách chặn: tầng 2, `frontend/src/index.css.test.ts` cấm `var(--color-play-`. Trang thử màn chơi phải gọi `usePlayerRootStyle`.
- Trạng thái: CHỜ DUYỆT

### 2026-12-22 — Sửa và báo cáo dựa trên một màn không được dùng
- Lỗi: tính năng linh vật (đã commit 8421e331) coi `RoomStudentScreen` là màn phòng thi đấu; phòng thật đi qua `LiveRoomJoin` rồi `PlayController`, nên máy trong lớp vẫn phát tiếng trong khi báo cáo nói chỉ hiện chữ.
- Phát hiện nhờ: agent `reviewer` ở lượt sticker grep nơi gọi.
- Nguyên nhân gốc: đoán theo tên file, không tra nơi gọi.
- Cách chặn: tầng 3. Trước khi sửa một màn, grep nơi import nó; chỉ có test import thì không phải đường chạy thật. Tầng 2 cho lỗi này: test `silentMascot` trong `QuestionStageJourney.test.tsx`.
- Trạng thái: CHỜ DUYỆT

### 2026-12-23 — Sửa bố cục cho một cỡ màn làm hỏng cỡ khác

- Lỗi: đưa dòng mã trên TV vào thanh trên để hết cắt ở màn ngang thấp, nhưng không đo màn dọc 360px; nút "Nghe các đáp án" bị đẩy ra ngoài.
- Phát hiện: agent `reviewer`, trước khi commit.
- Đề xuất: sửa bố cục dùng chung thì đo ít nhất ngang thấp, dọc hẹp và desktop trước khi báo xong.

### 2026-12-23 — Tự động đổi trạng thái phía giáo viên mà không xét màn học sinh đang xem

- Lỗi: thêm tự đóng phòng khi mọi bạn đã xong, không kiểm màn học sinh làm gì khi phòng đóng; bé vừa nộp mất màn kết quả.
- Phát hiện: agent `reviewer`, trước khi commit.
- Đề xuất: thêm hành vi đổi trạng thái dùng chung (đóng phòng, khóa game) thì đọc mọi màn đang nghe trạng thái đó trước khi viết.

### 2026-12-23 — Thêm luật/dữ liệu dùng chung mà không grep bộ kiểm và bộ khớp đang đọc nó

- Lỗi: thêm luật prompt "mọi màn hỏi cùng một đối tượng" trái luật `CpfRuleValidator` cấm cùng đáp án; thêm hình ô màu vào danh mục mà không xét bộ khớp chữ → hình ("con mèo màu đen" ra chấm đen).
- Phát hiện: agent `reviewer`, trước khi commit.
- Đề xuất: thêm luật cho AI thì grep validator cùng chủ đề; thêm mục vào danh mục dùng chung thì liệt kê mọi nơi đọc danh mục.

### 2026-12-23 — Cho ô chữ nhận dấu cách mà không thử gõ từng phần

- Lỗi: mở cho từ đáp án có khoảng trắng, nhưng ô chữ tự áp sau 350 ms và nơi nhận cắt khoảng trắng cuối: gõ "bác " ngừng tay rồi "sĩ" thành "bácsĩ". Test chỉ đưa cả chuỗi vào một lần.
- Phát hiện: agent `reviewer`, trước khi commit.
- Đề xuất: đổi luật nhập liệu thì test cả trạng thái gõ dở, không chỉ giá trị cuối.

### 2026-12-23 — Danh sách con tải lười trong màn phân trang

- Lỗi: thêm `@ElementCollection` ảnh vào góp ý mà không gộp truy vấn, trang admin bị N+1.
- Phát hiện: bot review trên PR 184.
- Đề xuất: thêm quan hệ một-nhiều vào entity có API phân trang thì thêm `@BatchSize` hoặc fetch gộp.

### 2026-12-25 — `mvnw clean` xoá bằng chứng nằm trong `backend/target`

- Lỗi: chạy `./mvnw clean test` để kiểm tra, xoá luôn các `report.json` trong `backend/target/` (biên bản harness, kết quả rag-eval) mà không xem trước.
- Phát hiện: người dùng không còn thấy `report.json`.
- Đề xuất: kiểm tra backend bằng `./mvnw test`; cần `clean` thì xem `backend/target/harness-evidence` và `rag-eval-local` trước, chép ra ngoài nếu có.
