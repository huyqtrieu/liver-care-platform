# Todo — M1 Nền móng

Kế hoạch tổng: `tasks/plan.md`. Kiểm tra mặc định mỗi task: `pnpm typecheck && pnpm test && pnpm lint` xanh trước commit.
Task > ~5 file → tách. Thứ tự: T1→T3, E1 → CP1 (cổng quyết định kiến trúc) → F1 → T4a → T4b → T5 → T6a → T6b → T7 → T8 → T9.
S1, S2 song song từ đầu; S2 xong trước T9. Quyết định thiết kế áp dụng: ARCHITECTURE ADR-017 (bản 1.12, review CP1).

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

## Checkpoint CP1 (sau T1–T3, E1) — cổng quyết định kiến trúc

- [x] Kiểm tra mặc định xanh; api import `@liver-care/core`; `openapi.json` ổn định
- [x] Review kiến trúc 5 vai trò (tech lead, solution lead, security, BA, risk) — 2026-12-22
- [x] Người duyệt xác nhận ADR-017 bản 1.12 (DangerAlert đồng bộ, transaction xuyên module, view công bố, sở hữu bảng,
      bảng chế độ nhất quán) và HZ-48…HZ-53 (đề xuất, chờ CSO) trước khi làm F1

## Task F1: Nền `apps/api` (env, DB, Valkey, validation, `/v1`) ✅

**Mô tả:** Hạ tầng chung `src/platform/` (không phải module): env zod fail-fast (ARC-09), `platform/db` (Drizzle client,
role `liver_care_app`), Valkey client (AUTH), `ZodValidationPipe` (nestjs-zod đã cài), prefix `/v1` (trừ `/health`),
khóa JWT/AES từ env. Chưa có bảng.

**Tiêu chí chấp nhận:**

- [x] Thiếu/sai biến env bắt buộc → app không khởi động, log tên biến (không log giá trị)
- [x] Body sai schema → 400 `VALIDATION_FAILED` kèm `details` tên trường, không phản chiếu giá trị (SEC-11)
- [x] `/health` vẫn public ngoài `/v1`; route nghiệp vụ dưới `/v1`
- [x] Test api chạy qua cùng cấu hình bootstrap với `main.ts` (hàm `configureApp(app)` dùng chung — TL-12)

**Kiểm tra:** `pnpm test`
**Phụ thuộc:** CP1
**File:** `apps/api/src/platform/{env,db,redis}.ts`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, test
**Quy mô:** M

## Task T4a: Drizzle + migration — `identity`, `access` ✅

**Mô tả:** Drizzle 0.45 + drizzle-kit; schema trong thư mục module sở hữu (ADR-017 G4): `modules/identity/schema.ts`
(`staff_users`, `staff_sessions`, `refresh_tokens`), `modules/access/schema.ts` (`care_teams`, `team_members`,
`access_grants`). Cột theo **SRS mục 4** (không lấy `packages/core/src/types.ts` làm chuẩn — lệch thì ghi GAP; BA-11).
Migration chạy bằng `MIGRATION_DATABASE_URL` (role owner).

**Tiêu chí chấp nhận:**

- [x] `staff_users` có `status`, `lockedUntil`, `pledgeVersion`, `mfa`; `phone` mã hóa + `phoneHmac`; TOTP secret mã hóa AES-256-GCM (NFR-013, NFR-016)
- [x] `refresh_tokens` chỉ lưu hash + `familyId`; `staff_sessions.lastActivityAt`, `startedAt` (trần phiên)
- [x] `access_grants` có `kind` (`breakGlass`/`onCall`), `expiresAt`, `revokedAt`, `reviewedAt`
- [x] Id dạng UUID; `idSchema`/`patientIdSchema` trong contracts đổi sang `z.uuid()` cùng task; id sai định dạng → 400 (TL-13)
- [x] Migrate chạy 2 lần liên tiếp không lỗi trên DB rỗng

**Kiểm tra:** `pnpm infra:up && pnpm --filter @liver-care/api db:migrate && pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** F1
**File:** `apps/api/drizzle.config.ts`, `apps/api/src/modules/{identity,access}/schema.ts`, `apps/api/drizzle/*` (sinh), `apps/api/package.json`, `packages/contracts/src/common/ids.ts`
**Quy mô:** M

## Task T4b: Migration `patients` + seed + view phạm vi ✅

**Mô tả:** `modules/patients/schema.ts` (`patients`, cột theo SRS mục 4, `version`, `insuranceNo`/`address` mã hóa);
view chỉ đọc `access_patient_scope_v` do module `access` công bố (G3); seed dữ liệu giả 2 nhóm + nhân viên có TOTP secret
mã hóa. Tách test tích hợp DB khỏi `pnpm test` mặc định: script `test:int`, DB riêng mỗi lần chạy (TL-12).

**Tiêu chí chấp nhận:**

- [x] Hồ sơ chỉ có trường tối thiểu FR-109 lưu và parse được bằng `patientDetailSchema` (fixture test)
- [x] Seed không chứa dữ liệu thật; chạy lại idempotent
- [x] `access_patient_scope_v` trả đúng cặp (staffId, patientId) theo team + grant còn hiệu lực

**Kiểm tra:** `pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** T4a
**File:** `apps/api/src/modules/patients/schema.ts`, `apps/api/src/modules/access/views.ts`, `apps/api/src/db/seed.ts`, migration, test
**Quy mô:** M

## Task T5: Audit append-only ✅

**Mô tả:** Module `audit` sở hữu `audit_events`; `platform/audit.record(tx, entry)` dùng chung (G2). Migration REVOKE
UPDATE/DELETE trên `audit_events` cho `liver_care_app`. Hash chain là đề xuất — không làm ở M1.

**Tiêu chí chấp nhận:**

- [x] UPDATE/DELETE `audit_events` bằng `liver_care_app` bị DB từ chối (test tích hợp)
- [x] Cột `category` đủ 8 giá trị SRS mục 4 (gồm `access`), `outcome` ok/denied, `detail` chỉ tên trường/số lượng — test không có giá trị lâm sàng (FR-904, NFR-012)
- [x] Audit `ok` cùng transaction nghiệp vụ (rollback → không có dòng); audit `denied` ghi transaction riêng (không mất khi rollback — FR-1008)

**Kiểm tra:** `pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** T4a
**File:** `apps/api/src/modules/audit/{schema,index}.ts`, `apps/api/src/platform/audit.ts`, migration, test
**Quy mô:** S

## Checkpoint CP2 (sau F1, T4a, T4b, T5) ✅

- [x] Migration + seed sạch từ DB rỗng; audit không sửa/xóa được; test kiến trúc vẫn xanh với layout mới

## Task T6a: Đăng nhập nhân viên bước 1 (FR-1001) ✅

**Mô tả:** `POST /v1/auth/staff/login` (argon2id) → challenge MFA (TTL SRS 6.8). Chưa cấp JWT.

**Tiêu chí chấp nhận:**

- [x] Sai mật khẩu / username không tồn tại / tài khoản khóa → cùng status + `code` + `message`, thời gian phản hồi không phân biệt được (argon2 giả cho user không tồn tại — SEC-09)
- [x] Challenge quá hạn → 401; gọi `/v1/patients` bằng challenge → 401
- [x] Mỗi lượt ok/denied ghi audit `auth` đúng `outcome` (FR-1008)
- [ ] Lockout theo SRS 6.8 (hành vi khóa có chủ đích nhân viên trực: chờ OQ-078) — **dời M2** (đề xuất M1-BRD §4, chờ PO duyệt ở CP3; OQ-078)

**Kiểm tra:** `pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** T4a, T5
**File:** `apps/api/src/modules/identity/{auth.controller,auth.service,index}.ts`, test
**Quy mô:** M

## Task T6b: Bước 2 TOTP + token + refresh + guard (FR-1001, FR-1002) ✅

**Mô tả:** `POST /v1/auth/staff/mfa` (otplib) → access JWT + refresh opaque (lưu hash, family); `POST /v1/auth/refresh`
xoay vòng; guard đọc JWT, dựng `Me` từ DB mỗi request (G3). Guard phân quyền **fail-closed** (`@RequirePerm`, SEC-02).

**Tiêu chí chấp nhận:**

- [x] TOTP sai quá số lần/challenge (OQ-077 — tạm 5, người dùng 2026-12-23, chờ CSO + CNTT BV) → challenge hủy, 429 `RATE_LIMITED`; mã đã dùng không dùng lại được
- [x] Refresh dùng lại → 401 `AUTH_REQUIRED` `details.reason=refreshReused`, thu hồi cả family; quá trần phiên → `sessionMax`
- [x] DB chỉ chứa hash refresh; token response có `idleExpiresAt`, `sessionExpiresAt`
- [x] Route không `@Public()` và không `@RequirePerm` → 403 (test quét mọi route đã đăng ký)
- [x] Audit MFA ok/denied, refresh reuse

**Kiểm tra:** `pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** T6a
**File:** `apps/api/src/modules/identity/{mfa,tokens}.ts`, `apps/api/src/common/{auth.guard,require-perm.decorator}.ts`, test
**Quy mô:** M

## Task T7: Idle 15 phút + `X-Activity: passive` (FR-1009 phần server) ✅

**Mô tả:** `staff_sessions.lastActivityAt` chỉ cập nhật khi request tương tác; header `X-Activity: passive` và
`/auth/refresh` không gia hạn; quá `staffIdleMin` → 401 `AUTH_REQUIRED` `details.reason=idle`. Reauth để M2.

**Tiêu chí chấp nhận:**

- [x] Chỉ request passive + refresh suốt 15 phút → request tương tác kế tiếp 401 `reason=idle` (BA-08)
- [x] Request tương tác trong hạn gia hạn phiên
- [x] Rủi ro chấp nhận "client quên header → phiên không idle" (SEC-10): helper fetch nền web/mobile mặc định gửi header — ghi vào GAP nếu chưa làm

**Kiểm tra:** `pnpm --filter @liver-care/api test:int` (đồng hồ giả lập)
**Phụ thuộc:** T6b
**File:** `apps/api/src/common/auth.guard.ts`, `apps/api/src/modules/identity/session.ts`, test
**Quy mô:** S

## Task T8: `/v1/patients` từ DB + phạm vi BN (IDOR) ✅

**Mô tả:** Thay `/patients` seed in-memory bằng `/v1/patients` theo contract T3. List dùng `access.scopeFilter(me)` qua view
`access_patient_scope_v` (không join bảng module khác — G3); chi tiết dùng `can()` + resolver; audit đọc/denied (T5).

**Tiêu chí chấp nhận:**

- [x] Nhân viên nhóm A gọi BN nhóm B → mã theo OQ-083 (tạm 404, người dùng 2026-12-23, chờ PO + CNTT BV) + audit `denied`; grant thu hồi/hết hạn không có hiệu lực
- [x] List chỉ trả BN trong phạm vi; `totalItems` chỉ đếm trong phạm vi; `admin` → 403 (FR-1006)
- [x] Route `/patients` cũ + `patient.interface.ts` bị xóa (dùng type contracts); README bảng endpoint cập nhật; sửa dòng "schema drift" ở SRS mục 4 (sau bảng thực thể) và TECH-STACK mục 3 + 11 (bump version)

**Kiểm tra:** `pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** T4b, T5, T6b
**File:** `apps/api/src/modules/patients/{patients.controller,patients.service}.ts`, `apps/api/src/modules/access/{scope,index}.ts`, test, `README.md`
**Quy mô:** M

## Checkpoint CP3 (sau T6a–T8) ✅

- [x] Luồng đầu–cuối: login → TOTP → refresh → list BN đúng phạm vi → audit có dòng ok và denied
- [x] Cập nhật PROTOTYPE-GAPS (GAP API scaffold không auth đã đóng) — GAP-19 đã xử lý (PROTOTYPE-GAPS 1.2); test đầu–cuối `apps/api/test/int/auth-mfa.test.mjs` (CP3)

## Task T9: Outbox + event bus tối thiểu (NFR-035, ADR-012, ADR-017) ✅

**Mô tả:** `platform/outbox.publish(tx, event)` ghi `outbox` cùng transaction; relay chọn dòng `FOR UPDATE SKIP LOCKED`,
enqueue BullMQ mỗi consumer một queue, `jobId` = `<consumer>__<eventId>` (BullMQ cấm `:`), đánh dấu `publishedAt` sau khi
enqueue thành công; `processed_events(consumer, eventId)` là nguồn idempotency; consumer bỏ event có `aggregateVersion`
cũ hơn trạng thái hiện tại; kiểm lại đồng ý/grant lúc chạy, audit actor `system`; validate payload khi publish và consume;
hết retry → DLQ + metric. Entry point worker (`apps/api` chế độ worker). Không dựng bus tổng quát hơn mức này (SL-04).

**Tiêu chí chấp nhận:**

- [x] API dừng sau commit → relay chạy lại vẫn phát; rollback → không có dòng outbox
- [x] Cùng event giao 2 lần → handler chạy 1 lần; event `aggregateVersion` cũ bị bỏ qua (vd không leo thang sau ack)
- [x] Valkey xóa sạch sau khi relay đã phát → lệnh replay outbox theo khoảng thời gian phát lại, consumer không chạy trùng (RA-03)
- [x] 2 relay chạy song song không phát trùng một dòng
- [x] Metric outbox lag + độ dài DLQ có endpoint/metric đọc được (runbook DEPLOYMENT)

**Kiểm tra:** `pnpm --filter @liver-care/api test:int` (cần Valkey)
**Phụ thuộc:** E1, T4a, **S2 đã kết luận**
**File:** `apps/api/src/platform/{outbox,relay,subscribe}.ts`, `apps/api/src/worker.ts`, migration, test
**Quy mô:** M (nếu vượt 5 file: tách relay/subscribe)

## Task S1: Scaffold `apps/ai-extractor` + `MockOcrAdapter` (song song) ✅

**Mô tả:** App độc lập (package, Dockerfile), port `OcrProvider.extract(file, kind)` trả schema `@liver-care/contracts`;
`MockOcrAdapter` cho dev/test. `BvOcrAdapter` chỉ làm khi CNTT BV cấp spec.

**Tiêu chí chấp nhận:**

- [x] `MockOcrAdapter` qua test của app; output parse được bằng schema contracts (có đơn vị)
- [x] Chỉ phụ thuộc `@liver-care/contracts`; không package nào import ngược ai-extractor
- [x] Kết luận (hoặc "chờ spec") ghi OQ-009/OQ-023 và ADR-015

**Kiểm tra:** `pnpm typecheck && pnpm test && pnpm lint`; `docker build apps/ai-extractor`
**Phụ thuộc:** Không (schema lab trong contracts nếu chưa có: thêm ở đây)
**File:** `apps/ai-extractor/{package.json,Dockerfile,src/ocr-provider.ts,src/mock-ocr.adapter.ts,test/*}`, schema lab trong contracts
**Quy mô:** M

## Task S2: Spike BullMQ backend PostgreSQL (song song) ✅

**Mô tả:** Script spike enqueue/consume trên Valkey và trên PG; đo hành vi khi restart; runbook chuyển thủ công.
Code spike không merge vào app — chỉ giữ kết luận.

**Tiêu chí chấp nhận:**

- [x] Kết luận giữ BullMQ-PG hay đổi pg-boss ghi vào ADR-008 (bump version ARCHITECTURE + dòng lịch sử)

**Kiểm tra:** đọc lại ADR-008; `pnpm typecheck` không đổi
**Phụ thuộc:** Không — phải xong **trước T9** (RA-14)
**File:** `docs/02-architecture/ARCHITECTURE.md`, script spike trong scratch
**Quy mô:** S

## Checkpoint CP4 — Thoát M1

- [x] Điều kiện thoát M1 (BRD 13.2) đạt, "CI xanh" thay bằng kiểm tra local (OQ-060)
- [x] Một event mẫu đi đủ producer → outbox → relay → consumer idempotent; cổng quyết định: kết luận S1/S2 ghi ADR-008/ADR-015
- [x] Người duyệt xem lại → tách task chi tiết M2 vào file này (xem lại: xong; tách task M2: lượt lập kế hoạch M2 sau)

**Ký CP4:** người dùng (chủ dự án) duyệt thay người duyệt, 2026-12-23, sau PR #5 (Vercel + `check` xanh). M1 đóng. Các mục dưới đây vẫn mở và không được coi là đã duyệt: CSO (OQ-003, HZ-48…HZ-54, SRS 6.7), Tech lead (`@nestjs/jwt` + `@nestjs/passport`), giá trị tạm OQ-077/080/083, PO (FR-1003 lockout → M2).

Trạng thái để người duyệt CP4 xem (M1-L16b, 2026-12-23; agent không tự tick):

- Kiểm tra local xanh: `pnpm typecheck && pnpm test && pnpm lint` (lint thoát 0, 138 warning nợ prototype) và `pnpm --filter @liver-care/api test:int` (92 test tích hợp, consumer/replay chạy trên cả Valkey và PostgreSQL). `openapi.json` commit; migration chạy trên Docker Compose local; `pnpm infra:up` chạy đủ trên Apple Silicon (ClamAV Debian multi-arch); `docker build` api/web/ai-extractor được.
- Event mẫu producer → outbox → relay → consumer idempotent: `apps/api/test/int/relay.test.mjs`, `replay.test.mjs`. S1 → ADR-015 "chờ spec"; S2 → ARCHITECTURE 10.2, gate G-S2 người dùng chấp nhận tạm (OQ-010, Nhóm dự án xác nhận).
- M1 đã merge vào `main` (PR #4, 2026-12-23), gồm L11–L13 (event bus) **trước** khi CSO đánh giá HZ-48…HZ-53: người dùng quyết định, ghi ở OQ-003. CSO vẫn phải đánh giá sau. GitHub Actions `check` chạy trên PR và xanh (OQ-060 chưa cập nhật). Vercel đỏ sau merge vì web build không build `@liver-care/contracts` trước: sửa ở `apps/web/package.json` (PR #5). **HZ-54** (phạm vi SQL ↔ `can()`) chờ CSO; logic phạm vi SRS 6.7 (L4, L9, L10) chờ Trưởng nhóm kỹ thuật + CSO.
- Giá trị tạm do người dùng chọn, vẫn mở: OQ-077 (5), OQ-083 (404), OQ-080 (30/30/14); `@nestjs/jwt` + `@nestjs/passport` chờ Tech lead xác nhận.
- Lockout FR-1003 dời M2 (chờ PO). **OQ-061** (bundle ID/store) — PM xác nhận không chặn thoát M1.
- Việc còn từ spike S2 đã xong (2026-12-23): chọn backend queue qua `QUEUE_BACKEND` + `ops:queue-migrate` (runbook #4 có lệnh thật); nguyên nhân 32 s trên Valkey là `stalledInterval` dùng chung cho cả queue, `WORKER_OPTIONS` chung cho mọi worker (ARCHITECTURE 10.2). Còn: diễn tập runbook trên staging (ADR-008, khi có staging — OQ-012); challenge MFA vẫn cần Valkey (fallback PostgreSQL cho bộ đếm auth — M2, NFR-002).
