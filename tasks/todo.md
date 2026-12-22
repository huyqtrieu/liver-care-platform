# Todo — M1 Nền móng

Kế hoạch tổng: `tasks/plan.md`. Kiểm tra mặc định mỗi task: `pnpm typecheck && pnpm test && pnpm lint` xanh trước commit.
Task > ~5 file → tách. Thứ tự: T1→T3 trước; S1, S2 song song từ đầu; T4 sau CP1.

## Task T1: Guard mặc định từ chối + envelope lỗi ✅

**Mô tả:** Khung đã có (`APP_GUARD` + `@Public()`, filter trả envelope `code`; test 401/404 đã có). Còn thiếu test 500.

**Tiêu chí chấp nhận:**
- [x] Route không `@Public()` → 401 `AUTH_REQUIRED`; `/health` public
- [x] 404 → `NOT_FOUND`
- [x] Lỗi không bắt → 500 `INTERNAL_ERROR`, không lộ stack trong `message`

**Kiểm tra:** `pnpm --filter @liver-care/api test`
**Phụ thuộc:** Không
**File:** `apps/api/test/health.test.mjs`, có thể `apps/api/src/common/http-exception.filter.ts`
**Quy mô:** XS

## Task T2: Build `packages/core` bằng tsup ✅

**Mô tả:** `apps/api` (CommonJS, tsc decorator metadata) chưa import được `@liver-care/core` (đang `main: src/index.ts`).
Build tsup → dist ESM+CJS+d.ts, exports map, giữ `main`/`types` top-level như `packages/contracts` (TECH-STACK).

**Tiêu chí chấp nhận:**
- [x] `apps/api` import `can`, `triage`, `peld`, `meld3` từ `@liver-care/core`, `nest build` chạy
- [x] web/mobile vẫn typecheck và chạy (không vỡ import hiện có)
- [x] test core 39/39 vẫn xanh

**Kiểm tra:** `pnpm typecheck && pnpm --filter @liver-care/api build && pnpm test`
**Phụ thuộc:** Không
**File:** `packages/core/package.json`, `packages/core/tsup.config.ts`, `package.json` gốc (script), 1 file api dùng thử
**Quy mô:** S

## Task T3: Contract-first endpoint M1 + OpenAPI ✅

**Mô tả:** Zod schema + route cho `GET /v1/patients`, `GET /v1/patients/:id`, `POST /v1/auth/staff/login`,
`POST /v1/auth/staff/mfa` (FR-1001: chưa cấp JWT trước bước TOTP), `POST /v1/auth/refresh` trong `packages/contracts`; sinh và commit `openapi/openapi.json`.

**Tiêu chí chấp nhận:**
- [x] Response list dùng `{data, pagination}` hoặc `{data, nextCursor}` (ADR-010); lỗi dùng envelope chung
- [x] `pnpm contracts:openapi` chạy lại không đổi file (diff gate thủ công: `git diff --exit-code packages/contracts/openapi`)

**Kiểm tra:** `pnpm contracts:build && pnpm contracts:openapi && git diff --exit-code packages/contracts/openapi && pnpm typecheck`
**Phụ thuộc:** Không
**File:** `packages/contracts/src/patients/*.ts`, `packages/contracts/src/auth/*.ts` (mới), `src/index.ts`, `openapi/openapi.json`
**Quy mô:** M

## Task E1: Khung module + event envelope (ADR-017) ✅

**Mô tả:** Quy ước `apps/api/src/modules/<m>/` (facade `index.ts`, phần còn lại là nội bộ); chuyển `patients` vào
`modules/patients`. Envelope domain event zod ở `packages/contracts/src/events/envelope.ts` (`id`, `type`, `version`,
`occurredAt`, `aggregateId`, `patientId?`, `actor`, `correlationId`, `payload`). Test kiến trúc chặn import chéo.

**Tiêu chí chấp nhận:**
- [x] Test kiến trúc (Vitest, quét import trong `apps/api/src`) đỏ khi module A import file nội bộ của module B, xanh khi chỉ qua `modules/<b>/index.ts`
- [x] Envelope + helper `defineEvent(type, version, payloadSchema)` có test parse; `type` dạng `<module>.<việc>.v<n>`
- [x] `/health`, test hiện có vẫn xanh

**Kiểm tra:** `pnpm contracts:build && pnpm typecheck && pnpm test`
**Phụ thuộc:** T3
**File:** `apps/api/src/modules/patients/*` (di chuyển), `apps/api/src/app.module.ts`, `apps/api/test/architecture.test.mjs`, `packages/contracts/src/events/envelope.ts`, `packages/contracts/src/index.ts`
**Quy mô:** M

## Checkpoint CP1 (sau T1–T3, E1)
- [ ] Kiểm tra mặc định xanh; api import `@liver-care/core`; `openapi.json` ổn định
- [ ] Người duyệt xem lại trước khi làm DB

## Task T4: Drizzle + migration đầu tiên

**Mô tả:** Schema Drizzle 0.45 cho `users`, `staff_sessions`, `teams`, `patients`, `access_grants` (SRS mục 4) — mỗi bảng đặt trong thư mục module sở hữu (`modules/identity`, `modules/patients`, `modules/access`; ADR-017) + migration
+ seed dữ liệu giả (không dữ liệu thật). `audit_events` tách sang T5, `outbox` sang T9.

**Tiêu chí chấp nhận:**
- [ ] `pnpm infra:up` rồi lệnh migrate chạy thành công trên Postgres local; chạy lại lần 2 không lỗi
- [ ] Seed tạo nhân viên 2 nhóm + BN mỗi nhóm (phục vụ test IDOR ở T8)
- [ ] `AccessGrant` có `revokedAt`, `expiresAt` khớp `packages/core/src/types.ts`

**Kiểm tra:** `pnpm infra:up && pnpm --filter @liver-care/api db:migrate && pnpm --filter @liver-care/api db:seed`
**Phụ thuộc:** CP1
**File:** `apps/api/drizzle.config.ts`, `apps/api/src/modules/*/schema.ts`, `apps/api/src/db/{client,seed}.ts`, `apps/api/drizzle/*` (sinh), `apps/api/package.json`
**Quy mô:** M

## Task T5: Audit append-only

**Mô tả:** Bảng `audit_events`; role ứng dụng bị thu hồi UPDATE/DELETE trên bảng này; helper ghi audit dùng chung.
Hash chain là đề xuất — không làm ở M1.

**Tiêu chí chấp nhận:**
- [ ] UPDATE/DELETE `audit_events` bằng role ứng dụng bị DB từ chối (test)
- [ ] Đọc/ghi hồ sơ BN ghi 1 dòng audit (actor, action, patientId, thời điểm)

**Kiểm tra:** `pnpm --filter @liver-care/api test` (test tích hợp, cần `pnpm infra:up`)
**Phụ thuộc:** T4
**File:** `apps/api/src/modules/audit/{schema,audit.service,index}.ts`, migration mới, test
**Quy mô:** S

## Checkpoint CP2 (sau T4–T5)
- [ ] Migration + seed chạy sạch từ DB rỗng; audit không sửa/xóa được

## Task T6: Đăng nhập nhân viên (khung FR-1001/1002/1004)

**Mô tả:** `POST /v1/auth/staff/login` (argon2id) cấp access JWT ngắn hạn + refresh rotation; `POST /v1/auth/refresh`;
`POST /v1/auth/staff/mfa` (TOTP, otplib) cấp JWT — FR-1001 không cho JWT trước bước 2; guard đọc JWT thay chỗ "luôn 401". Đăng ký/reset MFA, khóa tài khoản, reauth để M2. Mọi hằng số lấy SRS 6.8.

**Tiêu chí chấp nhận:**
- [ ] Sai mật khẩu → 401 `AUTH_REQUIRED` (không tiết lộ email tồn tại)
- [ ] Refresh dùng lại token cũ → 401 và thu hồi cả family
- [ ] Request có access hợp lệ qua guard; hết hạn → 401

**Kiểm tra:** `pnpm --filter @liver-care/api test`
**Phụ thuộc:** T3, T4
**File:** `apps/api/src/auth/{auth.controller,auth.service}.ts`, `apps/api/src/common/auth.guard.ts`, test
**Quy mô:** M

## Task T7: Idle 15 phút + `X-Activity: passive` (FR-1009 phần server)

**Mô tả:** `staff_sessions.lastActivityAt` chỉ cập nhật khi request tương tác; header `X-Activity: passive` không gia hạn;
quá `staffIdleMin` → 401 `AUTH_REQUIRED`. Reauth TOTP để M2.

**Tiêu chí chấp nhận:**
- [ ] Phiên idle quá hạn → request mới 401
- [ ] Chỉ gửi request passive suốt 15 phút → vẫn bị khóa
- [ ] Request tương tác trong hạn gia hạn phiên

**Kiểm tra:** `pnpm --filter @liver-care/api test` (đồng hồ giả lập)
**Phụ thuộc:** T6
**File:** `apps/api/src/common/auth.guard.ts`, `apps/api/src/auth/auth.service.ts`, test
**Quy mô:** S

## Task T8: `/v1/patients` từ DB + guard phạm vi BN (IDOR)

**Mô tả:** Thay `/patients` seed in-memory bằng `/v1/patients` đọc DB theo contract T3; dùng `can()` từ `@liver-care/core`
với scope `teamId` + grants (SRS 6.7); resolver tài nguyên → `patientId`; ghi audit (T5).

**Tiêu chí chấp nhận:**
- [ ] Nhân viên nhóm A gọi BN nhóm B → 403 `SCOPE_DENIED`; grant đã thu hồi/hết hạn không có hiệu lực
- [ ] List chỉ trả BN trong phạm vi, phân trang theo contract
- [ ] Route `/patients` cũ + `patient.interface.ts` bị xóa (dùng type contracts); README bảng endpoint cập nhật; sửa dòng "schema drift" ở SRS mục 4 (sau bảng thực thể) và TECH-STACK mục 3 + 11 (bump version)

**Kiểm tra:** `pnpm --filter @liver-care/api test`
**Phụ thuộc:** T2, T5, T6
**File:** `apps/api/src/modules/patients/{patients.controller,patients.service}.ts`, `apps/api/src/common/scope.guard.ts` (mới), test, `README.md`
**Quy mô:** M

## Checkpoint CP3 (sau T6–T8)
- [ ] Luồng đầu–cuối: login → refresh → list BN đúng phạm vi → audit có dòng
- [ ] Cập nhật PROTOTYPE-GAPS (GAP API scaffold không auth đã đóng)

## Task T9: Outbox + event bus (NFR-035, ADR-012, ADR-017)

**Mô tả:** Bảng `outbox` ghi cùng transaction nghiệp vụ (`publish(tx, event)` nhận envelope E1); relay đẩy sang BullMQ, mỗi consumer một queue, `jobId` = `<consumer>:<eventId>`; bảng `processed_events(consumer, eventId)` + helper `subscribe(type, handler)` bỏ qua event đã xử lý; hết lượt retry → DLQ.

**Tiêu chí chấp nhận:**
- [ ] API dừng sau commit DB → relay chạy lại vẫn phát job đúng 1 lần (jobId idempotent)
- [ ] Rollback transaction → không có dòng outbox
- [ ] Cùng event giao 2 lần → handler chạy 1 lần; event mẫu (fixture test) tới đủ 2 consumer

**Kiểm tra:** `pnpm --filter @liver-care/api test` (cần Valkey)
**Phụ thuộc:** E1, T4 (backend hàng đợi theo kết luận S2 nếu đã có)
**File:** `apps/api/src/events/{schema,publish,relay,subscribe}.ts`, migration, test
**Quy mô:** M

## Task S1: Scaffold `apps/ai-extractor` + `MockOcrAdapter` (song song)

**Mô tả:** App độc lập (package, Dockerfile), port `OcrProvider.extract(file, kind)` trả schema `@liver-care/contracts`;
`MockOcrAdapter` cho dev/test. `BvOcrAdapter` chỉ làm khi CNTT BV cấp spec.

**Tiêu chí chấp nhận:**
- [ ] `MockOcrAdapter` qua test của app; output parse được bằng schema contracts (có đơn vị)
- [ ] Chỉ phụ thuộc `@liver-care/contracts`; không package nào import ngược ai-extractor
- [ ] Kết luận (hoặc "chờ spec") ghi OQ-009/OQ-023 và ADR-015

**Kiểm tra:** `pnpm typecheck && pnpm test && pnpm lint`; `docker build apps/ai-extractor`
**Phụ thuộc:** Không (schema lab trong contracts nếu chưa có: thêm ở đây)
**File:** `apps/ai-extractor/{package.json,Dockerfile,src/ocr-provider.ts,src/mock-ocr.adapter.ts,test/*}`, schema lab trong contracts
**Quy mô:** M

## Task S2: Spike BullMQ backend PostgreSQL (song song)

**Mô tả:** Script spike enqueue/consume trên Valkey và trên PG; đo hành vi khi restart; runbook chuyển thủ công.
Code spike không merge vào app — chỉ giữ kết luận.

**Tiêu chí chấp nhận:**
- [ ] Kết luận giữ BullMQ-PG hay đổi pg-boss ghi vào ADR-008 (bump version ARCHITECTURE + dòng lịch sử)

**Kiểm tra:** đọc lại ADR-008; `pnpm typecheck` không đổi
**Phụ thuộc:** Không
**File:** `docs/02-architecture/ARCHITECTURE.md`, script spike trong scratch
**Quy mô:** S

## Checkpoint CP4 — Thoát M1
- [ ] Điều kiện thoát M1 (BRD 13.2) đạt, "CI xanh" thay bằng kiểm tra local (OQ-060)
- [ ] Người duyệt xem lại → tách task chi tiết M2 vào file này
