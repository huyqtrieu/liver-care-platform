# Spec: M4-L8 — Web lịch hẹn thật (`/doctor/appointments`, tab Điều trị) — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L8"; SRS 4.1a, FR-601, FR-602; D-08, D-12, D-17;
GAP-35 (phần web), GAP-28 (phần lịch hẹn web); HZ-66.

## Thiết kế

- Chỉ khi đăng nhập thật (`REAL_AUTH`, M2-L4); bản demo giữ mock. Mẫu theo M3.12: màn chuyển sang component `Real*`,
  tab hồ sơ thêm khối "trên hệ thống" với bộ chọn hồ sơ API tường minh (cầu nối GAP-28: hồ sơ xung quanh còn là mock).
- Client domain riêng `apps/web/lib/client/appointments.ts` qua BFF `/api/v1/[...path]`: `staffAppointments(query)`,
  `patientAppointments(id)`, `createAppointment(body)`, `transitionAppointment(id, {to, reason?, version})`.
- `packages/core/src/appointment-view.ts` (logic client, `node --test`): `vnDateKey`, `vnInstant(ngày, HH:mm)`,
  `vnDayRange(now, days)` — ngày Việt Nam UTC+7 cố định (D-17), `from` gồm, `to` không gồm như API;
  `appointmentWriteError({status, code})` → lời tiếng Việt + có cần tải lại: `VERSION_CONFLICT`, `INVALID_TRANSITION`,
  404 → tải lại; 400 (thiếu lý do), 403, mất mạng → không.
- `components/appointments/AppointmentRow.tsx` (dùng chung): giờ `appointmentTimeVn`, trạng thái + lý do hủy, nút từ
  `allowedTransitions` (quyền theo vai trò, server quyết lại), "Từ chối"/"Hủy lịch" mở ô lý do bắt buộc, gửi `version`.
  Lỗi cần tải lại báo ở mức danh sách (dòng có thể biến mất sau khi tải lại).
- `/doctor/appointments` (`RealAppointments`): lọc trạng thái, thời gian (hôm nay / từ hôm nay / tất cả, theo ngày Việt
  Nam), phân trang 20. Nút vào phòng video để L10.
- Tab Điều trị (`RealFollowUp`): danh sách `GET /v1/patients/:id/appointments` (100 đầu, `shortcut` có ghi chú); đặt lịch
  (loại, hình thức, ngày + giờ Việt Nam) → `POST /v1/appointments` → `choXacNhan`; xác nhận bằng nút riêng. Bản mock
  cũng bỏ bước tự `daXacNhan` (`TreatmentTab.tsx`, dòng GAP-35 trích).
- Bảng điều khiển bác sĩ: "Lịch hẹn hôm nay" = `totalItems` của `GET /v1/appointments?status=daXacNhan&from&to` ngày
  Việt Nam (`pageSize=1`).

## Success Criteria

1. `appointment-view.test.ts`: ranh giới ngày 16:59:59.999Z / 17:00Z, giờ đặt lịch 00:00 và 06:59 giờ VN sang UTC, khoảng
   ngày hai phía mốc, ánh xạ lỗi 409/404/400/403/mất mạng/khác.
2. Kiểm tay trên trình duyệt với stack thật (`-p m4test`): đăng nhập bác sĩ seed, xác nhận, hủy có lý do (nút tắt khi
   trống), 409 `VERSION_CONFLICT` báo và tải lại, đặt lịch từ tab Điều trị ra `choXacNhan`; ảnh chụp dữ liệu tổng hợp.
3. HAZARD-LOG 1.30 (HZ-66 cột biện pháp), PROTOTYPE-GAPS 1.18 (GAP-35 phần web, GAP-28); ký duyệt chờ CSO + khoa.
4. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Phòng video web (L10); app người chăm sóc (L9); app nhân viên (FR-1704); bản demo mock "Từ chối" không lý do (mock không
nhận lý do, không sửa `packages/core/src/api.ts`); thông báo bên còn lại (M5).
