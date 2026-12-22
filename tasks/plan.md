# Kế hoạch triển khai — Sprint 0 + M1 (Nền móng)

Nguồn: BRD 13.2 dòng M1, SRS 2.7+, ARCHITECTURE (ADR-001…016), `docs/decisions/OPEN-QUESTIONS.md`.
Quy ước: mỗi task xong khi đạt **Xong khi** và lệnh **Kiểm tra** chạy xanh (giai đoạn đầu: chạy local `pnpm typecheck && pnpm test && pnpm lint` trước mỗi commit — OQ-060). Task lớn hơn ~5 file → tách.
Ngày: chưa có — chờ kế hoạch dự án (OQ-001, OQ-002).

## Sprint 0 — quyết định chặn M1 (không phải code)

- [~] OQ-060 — quyết định tạm 2026-12-22: repo local, chưa push; kiểm tra chạy local trước mỗi commit; `.github/workflows/ci.yml` giữ sẵn chưa chạy. Còn: chọn remote (GitHub vs Git nội địa) trước khi thêm thành viên thứ hai → push repo, bật CI; backup định kỳ `git bundle` ra ổ BV/nhà thầu (đề xuất). Chủ: pháp chế + CNTT BV.
- [ ] Chốt OQ-061 (bundle ID, tài khoản store, D-U-N-S đứng tên BV). Chủ: BV. (2026-12-22: chưa có thông tin từ BV.)
- [x] OQ-062 — đóng 2026-12-22: **Vitest** cho `apps/api` (`packages/*` giữ `node --test`). Chủ: Tech lead.
- [x] OQ-064 — đóng 2026-12-22: `apps/ai-extractor` độc lập (package, Dockerfile, container riêng; chỉ phụ thuộc `@liver-care/contracts`), port `OcrProvider` + `BvOcrAdapter`/`MockOcrAdapter`, TypeScript (ADR-015). Chủ: Tech lead.
- [ ] Chốt OQ-076 (phân tầng lại MoSCoW) trước khi ký baseline — đang xử lý: đề xuất tại `docs/01-requirements/MOSCOW-PROPOSAL.md` (93 → 75 Must; 18 FR hạ, cần duyệt kỹ FR-502/FR-1203 vì liên quan thuốc chống thải ghép), chờ PO + khoa duyệt. Chủ: PO + khoa.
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
8. [ ] **Scaffold `apps/ai-extractor` rồi spike OCR** (ADR-015, OQ-064): trước tiên tạo app độc lập (package, Dockerfile) với port `OcrProvider` (`extract(file, kind)` → schema `@liver-care/contracts`) + `MockOcrAdapter`; sau đó `BvOcrAdapter` gọi server OCR nội bộ khi CNTT BV cấp spec → kết luận hợp đồng API, đơn vị, mã lỗi.
   - Xong khi: `MockOcrAdapter` qua test của app; không module nào ngoài `@liver-care/contracts` import/được import; kết luận spike ghi vào OQ-009/OQ-023 và ADR-015.
   - Kiểm tra: `pnpm typecheck && pnpm test && pnpm lint`.
9. [ ] **Spike BullMQ backend PostgreSQL** (ADR-008, FR-1205): job enqueue/consume trên Valkey và trên PG; runbook chuyển thủ công.
   - Xong khi: kết luận ghi vào ADR-008 (giữ hay đổi sang pg-boss).
10. [ ] **Outbox** (NFR-035, ADR-012) — bảng `outbox` + relay tối thiểu, `jobId` idempotent.
    - Xong khi: test API crash sau commit DB → job vẫn được phát khi relay chạy lại.

## Ngoài M1 (đã biết, không làm bây giờ)
Auth OTP người bệnh (M2, cần SMS), FR-109 tạo hồ sơ (M2), upload/scan/OCR (M3), push/cảnh báo/leo thang FR-1207 (M5),
video LiveKit (M4). Danh sách đầy đủ: BRD 13.2; khoảng cách prototype: `docs/04-quality/PROTOTYPE-GAPS.md`.
