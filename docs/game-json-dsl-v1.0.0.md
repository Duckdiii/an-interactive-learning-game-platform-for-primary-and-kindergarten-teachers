# Game JSON DSL v1.0.0

> **Đặc tả Kỹ thuật**: [[Game JSON DSL]]



Trạng thái: **đặc tả đã duyệt, chờ đóng băng** (2026-09-26).

Tài liệu này là hợp đồng dữ liệu giữa AI (sinh nội dung), Backend (kiểm duyệt, lưu trữ) và Frontend (Konva.js vẽ và chạy game). Mọi thay đổi trường phải cập nhật tài liệu này và đồng bộ cả Backend lẫn Frontend.

## 1. Nguyên tắc thiết kế

- AI chỉ lo **nội dung và quan hệ sư phạm**. AI không sinh tọa độ pixel, kích thước, màu, URL hay id.
- Frontend tự tính bố cục theo kích thước màn hình và số phần tử trong JSON.
- Backend là chốt chặn: JSON của AI phải qua 3 lớp kiểm duyệt trước khi lưu. JSON lỗi không bao giờ tới Frontend.
- Mỗi `question` là **một màn chơi trọn vẹn** cho cả 10 loại game. Các loại nhiều phần tử (MATCHING, MEMORY_CARD, DRAG_DROP) chứa danh sách cặp/vật/vùng bên trong một màn.

## 2. Hai dạng dữ liệu

| Dạng | Ai tạo | Khác biệt |
|---|---|---|
| **Đầu ra của AI** | LLM (Structured Outputs) | Đơn giản: không có `id`, `points`, `timeLimitSeconds`, `hitboxScale`, `scrambledLetters`, `imageUrl`, `audioUrl` |
| **DSL hoàn chỉnh** | Backend bổ sung sau khi AI trả về | Có `id`, điểm và thời gian mặc định theo khối lớp, đáp án đã xáo trộn, media đã gắn URL. Đây là dạng lưu trữ và dạng Frontend nhận |

Giáo viên chỉnh sửa (`PUT`) gửi lại dạng hoàn chỉnh, và Backend chạy lại đủ 3 lớp kiểm duyệt.

### Dạng đầu ra của AI (Game AI Output v1.0.0)

- Gốc có `{ "questions": [...] }`, `presentation` tùy chọn (xem `metadata.presentation`) và `title` tùy chọn (tên game ngắn 1-60 ký tự do AI đặt; factory ghi vào `metadata.title`, thiếu thì lấy chủ đề cắt ở ranh giới từ). Loại game, khối lớp, chủ đề đã biết từ yêu cầu nên AI không lặp lại. Không có vỏ, không có `id`, `points`, `timeLimitSeconds`, `hitboxScale`, `imageUrl`, `audioUrl`, `scrambledLetters`.
- Chọn đáp án bằng **chỉ số** (bắt đầu từ 0) thay cho id, theo phong cách của spike Gemini cho Quiz (`text`, `options`, `correctIndex`).
- Chỗ nào có `visualPrompt` thì có thêm `asset` tùy chọn: id hình AI chọn trong danh mục `backend/src/main/resources/assets/game-asset-catalog.json` (prompt liệt kê danh mục), cộng `game-asset-store-catalog.json` (hình trên kho Supabase Storage, `imageUrl` là URL tuyệt đối dưới `app.assets.storage.public-base-url`) khi đã cấu hình kho. Factory đổi `asset` thành `imageUrl` của DSL; id lạ hoặc trống thì không gán `imageUrl` (frontend hiện chữ hoặc tự đoán hình). DSL v1.0.0 không đổi. Riêng lựa chọn của Trắc nghiệm và Tìm vật khác loại chỉ là chữ nên chưa có `asset`.
- Schema: `backend/src/main/resources/schema/game-ai-output/1.0.0/*.schema.json` (tự chứa, chỉ dùng từ khóa đơn giản để LLM chấp nhận); record Java: `dto/dsl/ai`; `GameContentStrategy.getStructuredSchema()` trả schema này (đã bỏ `$schema` và `title` tiêu đề của schema; trường `title` trong `properties` vẫn giữ).
- Kiểm tra bằng `AiOutputValidator`: đúng schema, rồi các chỉ số phải nằm trong phạm vi (`correctIndex`, `oddOneOutIndex`, `zoneIndex`), lỗi báo kèm vị trí để gửi lại cho AI.

| Loại game | Mỗi màn chơi gồm |
|---|---|
| QUIZ | `text`, `options` (2–4), `correctIndex`; tùy chọn `visualPrompt`, `audioText`, `explanation` (lời giải thích hiện sau khi trả lời) |
| AUDIO_VISUAL_MATCH | `audioText`, `correct{visualPrompt}`, `distractors[{visualPrompt}]` (1–3) |
| ODD_ONE_OUT | `items` (3–5 chuỗi), `oddOneOutIndex`; tùy chọn `audioText` |
| SPOT_THE_TARGET | `visualPrompt`, `targetDescription`; tùy chọn `audioText` (vùng bấm do giáo viên chọn) |
| WORD_SCRAMBLE | `correctWord`; tùy chọn `visualPrompt`, `audioText` |
| MATCHING | `pairs[{left{text,visualPrompt?}, right{text,visualPrompt?}}]` (3–6) |
| MEMORY_CARD | `pairs[{visualPrompt, text?, match?{visualPrompt, text?}}]` (2–8) |
| DRAG_DROP | `dropZones[{label}]` (2–4), `items[{text, visualPrompt?, zoneIndex}]` (3–8) |
| ORDERING | `steps[{text, visualPrompt?}]` (2–6) **liệt kê theo thứ tự đúng**, Backend tự xáo và gán `correctPosition` |
| VISUAL_CLOZE | `sentenceTemplate`, `visualPrompt`, `correctAnswer`, `distractors` (1–3 chuỗi) |

## 3. Vỏ chung (Envelope)

```json
{
  "schemaVersion": "1.0.0",
  "gameType": "QUIZ",
  "metadata": {
    "title": "Đếm con vật",
    "subject": "MATH",
    "gradeLevel": "GRADE_1",
    "topic": "Đếm số lượng"
  },
  "gameplaySettings": { "hitboxScale": 1.5 },
  "questions": []
}
```

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `schemaVersion` | string | Luôn `"1.0.0"`. Lưu ở cột `games.schema_version` |
| `gameType` | enum | `QUIZ`, `AUDIO_VISUAL_MATCH`, `ODD_ONE_OUT`, `SPOT_THE_TARGET`, `WORD_SCRAMBLE`, `MATCHING`, `MEMORY_CARD`, `DRAG_DROP`, `ORDERING`, `VISUAL_CLOZE` |
| `metadata.title`, `topic` | string | |
| `metadata.subject` | enum | `MATH`, `VIETNAMESE`, `ENGLISH` |
| `metadata.gradeLevel` | enum | `KINDERGARTEN`, `GRADE_1`, `GRADE_2`, `GRADE_3`, `GRADE_4`, `GRADE_5` |
| `metadata.timerEnabled` | boolean, tùy chọn (mặc định `true`) | `false` = cả game không đếm ngược: player ẩn đồng hồ, backend không tính hết giờ (`TIMEOUT` do quá giờ) và không trừ điểm theo tốc độ. `timeLimitSeconds` từng câu vẫn giữ để bật lại không mất giá trị. Lưu ở cột `games.timer_enabled` (migration V43). Mầm non mặc định tắt khi tạo qua bước "hiểu ý" (`allowCountdownTimer` trong hồ sơ tuổi). Không nằm trong đầu ra của AI |
| `metadata.presentation` | object, tùy chọn | Cách trình bày: `world` (`farm`, `ocean`, `jungle`, `space`), `carrier` vật mang đáp án (`balloon`, `bubble`, `planet`, `fruit`, `card`, `fish`, `flower`), `layout` (`scatter`, `row`, `arc`), `music` nhạc nền (`music.happy`, `music.cute`, `music.calm`, `music.playful`, `music.energetic`, `none`; chỉ giáo viên chọn, AI không sinh). Trường nào cũng tùy chọn; thiếu thì frontend tự chọn theo game. AI đề xuất khi sinh (đầu ra AI có `presentation` cùng tên, giá trị lạ bị bỏ), giáo viên đổi trong trình soạn. Lưu ở cột `games.presentation_world`, `presentation_carrier`, `presentation_layout` (migration V9), `presentation_music` (migration V44) |
| `gameplaySettings.hitboxScale` | number | **Backend tự gán** theo khối lớp (ví dụ 1.5 cho `KINDERGARTEN` và `GRADE_1`, 1.0 cho các lớp lớn). AI không sinh |
| `questions[]` | array | Mỗi phần tử là một màn chơi |

### Trường chung của mỗi màn (`questions[]`)

| Trường | Ghi chú |
|---|---|
| `id` | Backend gán, dạng `q1`, `q2`... |
| `timeLimitSeconds`, `points` | Backend đặt mặc định theo khối lớp, giáo viên có thể sửa |
| `audioText` | (tùy chọn) câu đọc bằng TTS |
| `explanation` | (tùy chọn, FLD-13, tối đa 300 ký tự) giải thích hoặc gợi ý sư phạm do giáo viên nhập; bị loại khỏi bản học sinh trước khi trả lời và chỉ trả trong `InteractionResult.explanation` sau khi chấm |

## 4. Quy ước chung

- **Media**: AI chỉ sinh `visualPrompt` (từ khóa tiếng Anh để Backend gọi Pexels lấy ảnh) và `audioText` (để TTS đọc). Sau khi Backend xử lý, dạng hoàn chỉnh có thêm `imageUrl`, `audioUrl` cạnh các trường đó.
  - **Nguồn URL** (Layer 2, `MediaUrlPolicy`): `imageUrl`/`audioUrl`/`sceneImageUrl` luôn phải là đường dẫn của hệ thống (`/assets/...`, `/media/...`, kho tệp `media.storage.base-url`, kho hình game trên Supabase Storage `app.assets.storage.public-base-url` khi đã cấu hình; giá trị phải là URL công khai của đúng một bucket, sai dạng thì backend không khởi động) hoặc https hợp lệ (không `javascript:`, `data:`, `http:`, `//host`, userinfo, `..`). Khi `app.media.restrict-external-urls=true` (profile prod) chỉ nhận nguồn của hệ thống và ảnh Pexels (`images.pexels.com`); VISUAL_CLOZE và ODD_ONE_OUT được thêm https tùy ý cho ảnh vì xuất bản có tải và kiểm ảnh; âm thanh luôn chỉ từ kho tệp. Sửa game ĐÃ xuất bản mà thêm ảnh/âm thanh từ nguồn ngoài hệ thống (không phải tệp tải lên, danh mục hình, Pexels) thì game về DRAFT; xuất bản lại để chạy đủ các bước kiểm (mã chia sẻ cũ được giữ).
- **Id của đáp án/phần tử**: cấp theo vị trí `a`, `b`, `c`, `d`, `e` (tối đa 5). Với cặp, vùng, bước: `p1`, `z1`, `s1`...
- **Trường đáp án, ký hiệu [ĐA]**: là trường lộ đáp án đúng. Bản dành cho học sinh (làm sau) sẽ **bỏ** các trường này.
- **Xáo trộn**: Backend xáo thứ tự lựa chọn ngay khi tạo (AI thường đặt đáp án đúng ở đầu). Không tin thứ tự do AI trả về.
- **Nội dung văn bản** (`text`, `label`, `audioText`...) có giới hạn độ dài theo khối lớp; con số cụ thể ghi trong JSON Schema.

## 5. Đặc tả 10 loại game

Các ví dụ chỉ trình bày một phần tử của `questions[]`, ở dạng hoàn chỉnh (dành cho giáo viên).

### 5.1 QUIZ

| Trường | Ghi chú |
|---|---|
| `questionText` | Câu hỏi |
| `visualPrompt` | (tùy chọn) ảnh minh họa |
| `options[{id, text}]` | 2–4 đáp án (chỉ có chữ ở v1.0.0) |
| `correctOptionId` **[ĐA]** | `id` của đáp án đúng |

Layer 2: đúng 1 đáp án đúng; `correctOptionId` thuộc `options`; `text` không trùng nhau.
Trả lời: `selectedOptionId`.

```json
{ "id": "q1", "timeLimitSeconds": 30, "points": 10,
  "audioText": "Có mấy con mèo?", "questionText": "Có mấy con mèo?", "visualPrompt": "three cats",
  "options": [ { "id": "a", "text": "2" }, { "id": "b", "text": "3" }, { "id": "c", "text": "4" } ],
  "correctOptionId": "b" }
```

### 5.2 AUDIO_VISUAL_MATCH (nghe âm thanh, chọn hình đúng)

| Trường | Ghi chú |
|---|---|
| `audioText` | Từ/câu cần đọc |
| `correct{visualPrompt}` **[ĐA]** | Hình đúng |
| `distractors[{visualPrompt}]` | 1–3 hình sai |

Layer 2: 1–3 hình nhiễu; các hình không trùng nhau.
Trả lời: `selectedOptionId` (id lựa chọn do Backend cấp khi phục vụ bản học sinh).

```json
{ "id": "q1", "audioText": "Quả táo",
  "correct": { "visualPrompt": "apple" },
  "distractors": [ { "visualPrompt": "banana" }, { "visualPrompt": "orange" } ] }
```

### 5.3 ODD_ONE_OUT

| Trường | Ghi chú |
|---|---|
| `items[{id, text}]` | 3–5 phần tử (chỉ có chữ ở v1.0.0) |
| `oddOneOutId` **[ĐA]** | `id` của phần tử khác loại |

Layer 2: `oddOneOutId` thuộc `items`; các phần tử không trùng nhau.
Trả lời: `selectedItemId`.

```json
{ "id": "q1", "audioText": "Con nào khác loại?",
  "items": [ { "id": "a", "text": "mèo" }, { "id": "b", "text": "chó" }, { "id": "c", "text": "thỏ" }, { "id": "d", "text": "xe hơi" } ],
  "oddOneOutId": "d" }
```

### 5.4 SPOT_THE_TARGET

| Trường | Ghi chú |
|---|---|
| `visualPrompt` | Ảnh nền |
| `targetDescription` | Mô tả vật cần tìm (AI sinh) |
| `hitRegion{x, y, radius}` **[ĐA]** | Vùng đúng, **tỉ lệ 0–1**, có thể `null` khi còn là bản nháp. Giáo viên chạm lên ảnh trong Workspace để chọn |

Layer 2: nếu có, `x`, `y` trong [0,1] và `radius` trong (0,1]. **Chưa có `hitRegion` thì không cho xuất bản.**
Trả lời: `x`, `y` (0–1). Backend so khoảng cách với `radius`.

```json
{ "id": "q1", "audioText": "Tìm con mèo", "visualPrompt": "a garden with a cat",
  "targetDescription": "con mèo", "hitRegion": { "x": 0.62, "y": 0.41, "radius": 0.08 } }
```

### 5.5 WORD_SCRAMBLE

| Trường | Ghi chú |
|---|---|
| `correctWord` **[ĐA]** | Từ đúng |
| `audioText` / `visualPrompt` | (tùy chọn) gợi ý |
| `scrambledLetters` | **Backend tự xáo**, AI không sinh |

`correctWord` dài 2–14 ký tự; từ nhiều tiếng ("bác sĩ") cách nhau đúng một khoảng trắng. Layer 2: 2–10 chữ cái (không tính khoảng trắng), `scrambledLetters` không chứa khoảng trắng; chuỗi xáo khác chuỗi gốc. Mỗi phần tử là một chữ cái (giữ nguyên dấu tiếng Việt).
Trả lời: `word`.

```json
{ "id": "q1", "audioText": "Sắp xếp thành con vật", "visualPrompt": "cow",
  "correctWord": "BÒ", "scrambledLetters": ["Ò", "B"] }
```

### 5.6 MATCHING

| Trường | Ghi chú |
|---|---|
| `pairs[{pairId, left, right}]` **[ĐA: quan hệ cặp]** | 3–6 cặp. `left`, `right` đều có dạng `{text?, visualPrompt?}` |

Layer 2: `pairId` không trùng; nội dung mỗi phía không trùng; quan hệ 1-1.
Trả lời: `matches[{leftPairId, rightPairId}]`, đúng khi hai id bằng nhau.

```json
{ "id": "q1", "audioText": "Nối từ với nghĩa",
  "pairs": [
    { "pairId": "p1", "left": { "text": "apple", "visualPrompt": "apple" }, "right": { "text": "táo" } },
    { "pairId": "p2", "left": { "text": "dog" }, "right": { "text": "chó" } },
    { "pairId": "p3", "left": { "text": "cat" }, "right": { "text": "mèo" } } ] }
```

### 5.7 MEMORY_CARD

| Trường | Ghi chú |
|---|---|
| `pairs[{pairId, content{text?, visualPrompt?}, match?{text?, visualPrompt?}}]` | 2–8 cặp, mỗi cặp 2 thẻ nên tổng số thẻ luôn chẵn. Không có `match` thì hai thẻ giống nhau (`content`); có `match` thì thẻ thứ hai hiện `match` (phép tính ↔ kết quả, hình ↔ chữ) |

Layer 2: `pairId` không trùng; một mặt thẻ (`content` hoặc `match`) không xuất hiện ở hai cặp.
Trả lời: `matchedPairIds[]`, `flips`.

```json
{ "id": "q1", "audioText": "Tìm các thẻ giống nhau",
  "pairs": [ { "pairId": "p1", "content": { "visualPrompt": "apple" } },
             { "pairId": "p2", "content": { "visualPrompt": "banana" } } ] }
```

### 5.8 DRAG_DROP

| Trường | Ghi chú |
|---|---|
| `dropZones[{id, label}]` | 2–4 vùng thả |
| `items[{id, text?, visualPrompt?, targetZoneId}]` **[ĐA: `targetZoneId`]** | 3–8 vật |

Layer 2: mọi `targetZoneId` tồn tại trong `dropZones`; mỗi vùng có ít nhất 1 vật; `id` không trùng.
Trả lời: `placements[{itemId, zoneId}]`.

```json
{ "id": "q1", "audioText": "Xếp vào đúng rổ",
  "dropZones": [ { "id": "z1", "label": "Trái cây" }, { "id": "z2", "label": "Đồ chơi" } ],
  "items": [ { "id": "i1", "text": "táo", "visualPrompt": "apple", "targetZoneId": "z1" },
             { "id": "i2", "text": "gấu bông", "visualPrompt": "teddy bear", "targetZoneId": "z2" },
             { "id": "i3", "text": "chuối", "visualPrompt": "banana", "targetZoneId": "z1" } ] }
```

### 5.9 ORDERING

| Trường | Ghi chú |
|---|---|
| `steps[{id, text?, visualPrompt?, correctPosition}]` **[ĐA: `correctPosition`]** | 2–6 bước |

Layer 2: `correctPosition` là các số 1..n không trùng và đủ dãy. Backend xáo thứ tự hiển thị.
Trả lời: `order[]` (các `id` theo thứ tự trẻ sắp xếp).

```json
{ "id": "q1", "audioText": "Sắp xếp các bước trồng cây",
  "steps": [ { "id": "s1", "text": "Gieo hạt", "correctPosition": 1 },
             { "id": "s2", "text": "Tưới nước", "correctPosition": 2 },
             { "id": "s3", "text": "Cây lớn lên", "correctPosition": 3 } ] }
```

### 5.10 VISUAL_CLOZE

| Trường | Ghi chú |
|---|---|
| `sentenceTemplate` | Câu có đúng 1 chỗ trống ký hiệu `___` |
| `visualPrompt` | Ảnh minh họa |
| `correctAnswer` **[ĐA]** | Từ đúng |
| `distractors[text]` | 1–3 từ sai |

Layer 2: đúng 1 chỗ trống; đáp án đúng không trùng từ nhiễu.
Trả lời: `answer` (so sánh sau khi chuẩn hóa chữ hoa/thường và khoảng trắng).

```json
{ "id": "q1", "audioText": "Con gì kêu meo meo?", "sentenceTemplate": "Con ___ kêu meo meo.",
  "visualPrompt": "a cat", "correctAnswer": "mèo", "distractors": ["chó", "gà"] }
```

## 6. Chấm điểm

- Mỗi màn chỉ có một kết quả: **`CORRECT` khi đúng toàn bộ**, ngược lại `INCORRECT`. Ghi `attemptsCount` (số lần thử).
- Phản hồi cho Frontend: `{ "isCorrect": true, "correctAnswer": ... }`, `correctAnswer` có cấu trúc riêng theo từng loại game.
- Chấm điểm từng phần **để dành cho phiên bản sau**.

## 7. Bộ kiểm duyệt và xử lý lỗi

| Lớp | Việc kiểm tra | Công cụ |
|---|---|---|
| 1. Cú pháp | JSON khớp JSON Schema của từng `gameType`, đủ trường, đúng kiểu, đúng enum | Jackson + `json-schema-validator` |
| 2. Logic | Luật cứng theo bảng ở mục 5 | Chuỗi validator (`AbstractGameValidator`) |
| 3. An toàn | Từ cấm học đường + OpenAI Moderation cho mọi trường văn bản | Danh sách từ cấm trong bộ nhớ + API (mock khi test) |

- Luật chung của Lớp 2 (ngoài luật riêng từng loại ở mục 5): `id` các màn không trùng; không chuỗi nào rỗng hoặc chỉ gồm khoảng trắng; `id` đáp án/phần tử dạng chữ (QUIZ, ODD_ONE_OUT) phải theo vị trí `a`, `b`, `c`...; nội dung các lựa chọn/phần tử cùng danh sách không được trùng nhau (so sánh không phân biệt hoa thường và khoảng trắng thừa, giữ nguyên dấu tiếng Việt). Riêng ORDERING: `correctPosition` trong khoảng 1..n và không trùng; DRAG_DROP: nhãn vùng thả không trùng; WORD_SCRAMBLE: `scrambledLetters` là hoán vị đúng các chữ cái của `correctWord` và khác thứ tự gốc.
- SPOT_THE_TARGET không có luật riêng ở Lớp 2. Việc bắt buộc có `hitRegion` chỉ kiểm khi **xuất bản**, không kiểm khi sinh hay lưu bản nháp.
- Nếu Lớp 1 hoặc 2 lỗi: tự gọi lại LLM tối đa **2 lần**, đính kèm thông báo lỗi cụ thể (có vị trí) để AI sửa.
- Vẫn lỗi: trả `504 AI_GENERATION_TIMEOUT` theo REST API Contract. Không nạp game mẫu.
- Lớp 3 phát hiện nội dung không an toàn: `422 UNSAFE_CONTENT`, **không** cho AI sinh lại (sinh lại cùng chủ đề dễ lặp lại nội dung xấu). Cách hoạt động: gom mọi đoạn chữ trong game (bỏ id, URL, giá trị kỹ thuật; `visualPrompt` được kiểm vì nó quyết định ảnh lấy về), đối chiếu danh sách từ cấm (`moderation/blocked-words-vi.txt`, khớp theo ranh giới từ và đúng dấu) rồi mới gửi một lần lên OpenAI Moderation (chia lô 20 đoạn). Từ cấm phát hiện được thì không gọi API. Thiếu `OPENAI_API_KEY` thì chỉ dùng danh sách từ cấm (bật `MODERATION_REQUIRED=true` để bắt buộc có key khi triển khai). Nếu OpenAI lỗi hoặc hết thời gian thì **chặn** (loại lỗi `UNAVAILABLE`, báo thử lại sau) chứ không coi là an toàn.
- Mỗi Strategy (`QuizGameStrategy`...) cung cấp schema riêng cho loại game của nó và hàm `parseToQuestions`. Strategy **không** chứa logic kiểm duyệt.

## 8. Ánh xạ sang entity và thay đổi database (migration V4)

| Thay đổi | Chi tiết |
|---|---|
| `games.schema_version` | Cột mới, lưu `1.0.0` |
| `GradeLevel` | Đổi thành `KINDERGARTEN`, `GRADE_1`..`GRADE_5`; đổi ràng buộc `CHECK` của `games.grade` |
| MATCHING, MEMORY_CARD | Bỏ cột cũ; thêm danh sách cặp (thành phần nhúng, composition) |
| DRAG_DROP | Bỏ cột cũ; thêm danh sách vùng thả và danh sách vật (thành phần nhúng) |
| SPOT_THE_TARGET | Vùng bấm đổi sang số thực 0–1, cho phép rỗng; thêm `target_description` |
| AUDIO_VISUAL_MATCH, VISUAL_CLOZE | Thêm bảng `distractors` |
| QUIZ, ODD_ONE_OUT | Không đổi cột. `id` đáp án là `a`, `b`, `c`... suy ra từ vị trí; `correctIndex` giữ nguyên |
| Media | `question_games` có thêm `audio_text`, `audio_url`, `visual_prompt`, `image_url` dùng chung cho mọi loại (ảnh nền/ảnh minh họa của SPOT_THE_TARGET, VISUAL_CLOZE, QUIZ, WORD_SCRAMBLE nằm ở đây); `order_steps` có thêm `visual_prompt`, `image_url` |

| Dữ liệu cũ | V4 chuyển dữ liệu cũ sang chỗ mới trước khi bỏ cột: `ELEMENTARY` thành `GRADE_1`; URL âm thanh/ảnh sang `question_games`; MATCHING, MEMORY_CARD, DRAG_DROP cũ (một cặp hoặc một vật) thành màn chơi có đúng một cặp hoặc một vùng và một vật. Vùng bấm cũ của SPOT_THE_TARGET lưu bằng số nguyên (pixel) nên không đổi được sang tỉ lệ 0–1: các dòng cũ thành bản nháp để giáo viên chọn lại vùng |
| Độ dài cột URL | `audio_url`, `image_url` và các cột URL của lựa chọn dùng `varchar(2048)`, khớp `maxLength` của schema |
| Id trong DSL | Id trong DSL luôn theo vị trí (`q1`, `s1`...) đúng pattern của schema; id lưu trong database (UUID) không đưa vào DSL |

Class diagram phải cập nhật tương ứng.

## 9. Việc để sau (chưa thuộc v1.0.0)

- **Bản dành cho học sinh** và endpoint riêng: bỏ các trường [ĐA], Backend cấp lại id lựa chọn (đã xáo) khi phục vụ để không lộ đáp án qua thứ tự hay `pairId`.
- Chấm điểm từng phần.
- Hình minh họa cho từng đáp án của QUIZ và từng phần tử của ODD_ONE_OUT (hiện chỉ có chữ).
- Công cụ tự sinh type TypeScript từ JSON Schema.
- Bộ chuyển đổi (Adapter) tương thích ngược khi có v1.1.0 trở đi.

## 10. Thay đổi cần cập nhật ở REST API Contract v1.0.0

1. `login` và `refresh`: bỏ `refreshToken` khỏi body (server gửi qua cookie `HttpOnly`); `refresh` không còn body request.
2. `gradeLevel`: dùng các giá trị ở mục 3 thay cho ví dụ hiện tại.
3. `POST /sessions/{sessionId}/interactions`: dùng dạng trả lời theo từng loại ở mục 5.
4. `GameResponse.questions[]` theo đúng tài liệu này.
