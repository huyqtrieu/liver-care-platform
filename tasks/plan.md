# Kế hoạch triển khai — Sprint 0 + M1 (Nền móng)

Nguồn: BRD 13.2 dòng M1, SRS 2.7+, ARCHITECTURE (ADR-001…016), `docs/decisions/OPEN-QUESTIONS.md`.
Quy ước: mỗi task xong khi đạt **Xong khi** và lệnh **Kiểm tra** chạy xanh trên CI. Task lớn hơn ~5 file → tách.
Ngày: chưa có — chờ kế hoạch dự án (OQ-001, OQ-002).

## Sprint 0 — quyết định chặn M1 (không phải code)

- [ ] Chốt OQ-060 (GitHub hay Git nội địa) → push repo, bật CI. Chủ: pháp chế + CNTT BV.
- [ ] Chốt OQ-061 (bundle ID, tài khoản store, D-U-N-S đứng tên BV). Chủ: BV.
- [ ] Chốt OQ-062 (test runner apps/api; đề xuất giữ `node --test`). Chủ: Tech lead.
- [ ] Chốt OQ-064 (vị trí mã `ai-extractor` trong monorepo; đề xuất `apps/ai-extractor`). Chủ: Tech lead.
- [ ] Chốt OQ-076 (phân tầng lại MoSCoW) trước khi ký baseline. Chủ: PO + khoa.
- [ ] Gửi CNTT BV yêu cầu spec API server OCR (OQ-009/OQ-023); đề cử CSO; chọn vendor SMS (cần trước M2).

## M1 — task

1. [ ] **Guard mặc định từ chối + envelope lỗi** — đã có khung (2026-12-22): `APP_GUARD` + `@Public()`, filter trả envelope có `code`.
   - Xong khi: mọi route mới mặc định 401 `AUTH_REQUIRED`; `/health` public; 404/500 có `code`.
   - Kiểm tra: `pnpm test` (apps/api/test).
2. [ ] **Build `packages/core` (tsup → dist)** để `apps/api` import được (ADR-002/TECH-STACK).
   - Xong khi: `apps/api` import `can`, `triage`, `peld`, `meld` từ `@liver-care/core` và build chạy.
   - Kiểm tra: `pnpm typecheck && pnpm --filter @liver-care/api build`.
3. [ ] **Drizzle + migration đầu tiên** cho bảng lõi: `users`, `staff_sessions`, `patients`, `teams`, `access_grants`, `audit_events` (SRS mục 4).
   - Xong khi: `pnpm infra:up` rồi chạy migration trên Postgres local thành công; seed dữ liệu giả.
   - Kiểm tra: lệnh migrate trong CI với service Postgres.
4. [ ] **Audit append-only** (`audit_events`, thu hồi UPDATE/DELETE cho role ứng dụng; hash chain = đề xuất).
   - Xong khi: test ghi audit cho thao tác đọc/ghi hồ sơ; UPDATE bị DB từ chối.
5. [ ] **Khung auth nhân viên** (FR-1001/1002/1004 phần khung): đăng nhập mật khẩu argon2id, phiên có `lastActivityAt`, idle theo SRS 6.8; MFA TOTP để M2.
   - Xong khi: login → access + refresh; idle quá hạn → 401 `AUTH_REQUIRED`; header `X-Activity: passive` không gia hạn.
   - Kiểm tra: test tích hợp apps/api.
6. [ ] **Guard phạm vi BN từ tài nguyên** (ADR, SRS 6.7): resolver `documentId/appointmentId → patientId`; `can()` false khi thiếu patient.
   - Xong khi: test IDOR — nhân viên khác nhóm gọi `/v1/patients/:id` → 403 `SCOPE_DENIED`.
7. [ ] **Contract-first cho endpoint M1**: `GET /v1/patients`, `GET /v1/patients/:id`, `POST /v1/auth/staff/login`, `POST /v1/auth/refresh` trong `packages/contracts`; OpenAPI commit.
   - Xong khi: `pnpm contracts:openapi` không đổi file ngoài ý muốn trên CI (diff gate).
8. [ ] **Spike OCR**: adapter `ai-extractor` gọi server OCR nội bộ (hoặc mock theo spec giả định nếu CNTT BV chưa cấp) → kết luận hợp đồng API, đơn vị, mã lỗi.
   - Xong khi: ghi kết luận vào OQ-009/OQ-023 và ADR-015.
9. [ ] **Spike BullMQ backend PostgreSQL** (ADR-008, FR-1205): job enqueue/consume trên Valkey và trên PG; runbook chuyển thủ công.
   - Xong khi: kết luận ghi vào ADR-008 (giữ hay đổi sang pg-boss).
10. [ ] **Outbox** (NFR-035, ADR-012) — bảng `outbox` + relay tối thiểu, `jobId` idempotent.
    - Xong khi: test API crash sau commit DB → job vẫn được phát khi relay chạy lại.

## Ngoài M1 (đã biết, không làm bây giờ)
Auth OTP người bệnh (M2, cần SMS), FR-109 tạo hồ sơ (M2), upload/scan/OCR (M3), push/cảnh báo/leo thang FR-1207 (M5),
video LiveKit (M4). Danh sách đầy đủ: BRD 13.2; khoảng cách prototype: `docs/04-quality/PROTOTYPE-GAPS.md`.
