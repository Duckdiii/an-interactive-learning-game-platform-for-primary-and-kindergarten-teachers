# Các tầng test

```text
Static ─┐
        ├─► Integration ─► E2E
Unit ───┘
```

Đây là phân tầng đích. **CI chưa chạy đúng thứ tự này**: `ci-pr.yml` vẫn chạy toàn bộ test backend trong một job, E2E ở `e2e.yml`.

| Tầng | Trả lời câu hỏi | Gồm gì | Cần gì |
|---|---|---|---|
| Static | Code viết có ổn không? | lint, depcruise, knip, type-check và build frontend, gitleaks, kiểm tài liệu và migration (`scripts/`) | không chạy test |
| Unit | Logic có đúng không? | JUnit không khởi động cả app, ArchUnit, Vitest | không cần Docker |
| Integration | Các phần ghép lại có khớp không? | test gắn `@Tag("integration")` | Docker cho phần Postgres |
| E2E | Người dùng làm được việc không? | `frontend/e2e/*.spec.ts` (Playwright, AI giả) | trình duyệt và Docker |

Đứng ngoài chuỗi: mutation (PIT, chỉ phần kiểm duyệt), CodeQL, test gọi dịch vụ thật (chỉ chạy khi bật cờ riêng: biến môi trường `RUN_*` hoặc `-Dfr11.supabase.live`, `-Dviettel.tts.live`), smoke test sau deploy. Test gọi thật nào không khởi động app thì nằm trong tầng Unit: để cờ bật trong máy là lệnh Unit sẽ gọi dịch vụ thật.

## Xếp một test backend vào tầng nào

Khởi động cả app (`@SpringBootTest`, `@WebMvcTest`, `@DataJpaTest`) hoặc dùng Postgres Testcontainers thì gắn `@Tag("integration")`; còn lại là Unit. Kế thừa `AbstractPostgresTest` là có sẵn tag. Context Spring nhỏ tự ghép vài bean (`@SpringJUnitConfig`) vẫn là Unit.

`TestTierRulesTest` làm build đỏ nếu quên tag.

## Lệnh chạy

Backend, trong `backend/` (Windows dùng `.\mvnw.cmd`):

```powershell
.\mvnw.cmd test "-DexcludedGroups=integration" "-Djacoco.skip=true"   # Unit
.\mvnw.cmd test "-Dgroups=integration" "-Djacoco.skip=true"           # Integration
.\mvnw.cmd test                                                       # tất cả, có ngưỡng coverage 70%
```

Chạy riêng một tầng phải tắt JaCoCo vì ngưỡng 70% tính trên toàn bộ test.

Không có Docker (và không đặt `CI=true`), test Postgres bị **bỏ qua** chứ không đỏ: xem số `Skipped`.

Frontend, trong `frontend/`: `npm run lint`, `npm run depcruise`, `npm run knip`, `npm run build` (Static), `npm run test` (Unit), `npm run e2e` (E2E).
