# Spec: M4-L5 — Module `appointments`: bảng, seed và đọc theo phạm vi — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L5"; SRS 4 (`Appointment`), 4.1a, 6.7, FR-601,
FR-602; ADR-017; D-07, D-12, D-38; HZ-54, HZ-64. Contract từ M4-L1 (`packages/contracts/src/appointments/`).

## Thiết kế

- Module `apps/api/src/modules/appointments/` (ADR-017): sở hữu bảng `appointments`, `index.ts` chỉ lộ
  `AppointmentsModule`. Đọc người bệnh/phạm vi chỉ qua facade: `scopeFilter` (`access`), `patientCards` (`patients`,
  thêm `teamId` để xét `can()`; `GET /me/records` chọn trường tường minh nên không lộ `teamId`).
- Bảng `appointments` (migration `0015_appointments.sql` (0012 trước rebase lên M3) sinh bằng `drizzle-kit generate`): `id`, `patient_id` (FK
  `patients`), `at` timestamptz (UTC), `kind`, `mode`, `status` (CHECK theo enum SRS 4/4.1a, mặc định `choXacNhan`),
  `with`, `reason`, `created_by` (id tài khoản người đặt — nhân viên hoặc người chăm sóc, không FK vì hai bảng; L6 dùng
  cho D-22), `cancelled_by`, `cancel_reason`, `version` (≥ 1), `created_at`, `updated_at`; index `(patient_id, at)`,
  `(at)`.
- `GET /v1/appointments` (`appointment:manage`): `scopeFilter` trong `WHERE` nên `totalItems` chỉ đếm lịch trong phạm
  vi (HZ-54); lọc `status`, `from` (gồm), `to` (không gồm), sắp theo `at`, `id`; `patient` đọc theo lô qua
  `patientCards`; `displayName` = tên thẻ (một trong hai lựa chọn của D-12 — đề xuất, chờ review-clinical).
- `GET /v1/patients/:id/appointments` (`record:read`): xét `can('record:read')` trên hồ sơ trước; không có hoặc ngoài
  phạm vi → 404 `NOT_FOUND`.
- `GET /v1/appointments/:id` (`record:read`): xét `can('record:read')` trên `patientId` của lịch; ngoài phạm vi trả 404
  giống id không tồn tại (D-07); kèm `patient: {id, code, fullName, dateOfBirth}` (D-38).
- Audit `view`: `appointment.list` (kèm `count`), `appointment.read`; từ chối ghi `denied` (tx riêng).
- Query `.strict()` từ contract: tham số lạ → 400 `VALIDATION_FAILED`. Admin → 403 ở guard (không có quyền).
- Seed: 8 lịch tổng hợp (id UUID cố định 701–708) cho 4 người bệnh demo, đủ bốn trạng thái × hai hình thức, giờ cố
  định (UTC). Kiểm tay video tạo lịch trong cửa sổ qua API L6, không dựa vào seed (theo BRD).

## Success Criteria

1. `apps/api/test/int/appointments-read.test.mjs`: danh sách nhân viên theo vai trò (nurse/doctor trong và ngoài nhóm,
   break-glass còn hạn/hết hạn/thu hồi, `head`), caregiver và admin → 403; đối chiếu danh sách ↔
   `can('appointment:manage')` (HZ-54); phần `patient` của danh sách; lọc trạng thái, biên `from`/`to`, phân trang;
   query lạ/sai → 400; danh sách theo người bệnh (liên kết `full`/`view` → 200, `revoked`/không liên kết → 404, admin
   → 403); một lịch có họ tên + ngày sinh; IDOR giữa người bệnh → 404 giống id không tồn tại, có audit `denied`.
2. `authz-matrix.test.mjs`: route mới qua bảng vai trò; ca FR-903 bỏ `/v1/appointments/:id` (tham số là id lịch, không
   phải id người bệnh — IDOR của nó ở test trên). `patients-scope.test.mjs`: seed có đủ 8 tổ hợp trạng thái × hình thức.
3. HAZARD-LOG 1.27: HZ-54, HZ-64 ghi biện pháp đã hiện thực; trạng thái giữ nguyên; ký duyệt chờ CSO + khoa.
4. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Tạo lịch và chuyển trạng thái (L6), token video và facade video (L7a, L7c), UI (L8, L9). Lịch hẹn trong cửa sổ gọi
"gần bây giờ" không có trong seed (giờ cố định, seed idempotent) — tạo qua API L6.
