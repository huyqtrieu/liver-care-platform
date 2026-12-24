# Spec: M4-L6 — Tạo lịch và chuyển trạng thái (API) — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L6"; SRS 4, 4.1a, FR-601, FR-602; D-08, D-09,
D-10, D-22, D-23, D-32; HZ-37, HZ-66; GAP-35. Contract từ M4-L1, máy trạng thái từ M4-L2, module từ M4-L5.

## Thiết kế

- `POST /v1/appointments` (201) và `POST /v1/appointments/:id/status` (200) trong module `appointments`, cả hai
  `@RequirePerm('appointment:request', 'appointment:manage')` (D-09).
- D-09: `@RequirePerm(...perms)` nhận một hoặc nhiều quyền, lưu metadata dạng mảng; `PermissionGuard` cho qua khi có
  ít nhất một quyền. Test quét route (`authz-matrix`) đọc mảng và ghim hai route mới với cả hai quyền.
- Phạm vi: hồ sơ không có hoặc ngoài `record:read` → 404 `NOT_FOUND` (giống phần đọc, D-07). Quyền truyền cho
  `appointmentTransition` là `appointment:request`/`appointment:manage` mà `can()` cho trên hồ sơ đó, đọc lại mỗi
  request (liên kết `view` → không có quyền → 403).
- Chuyển trạng thái chạy trong một transaction: `SELECT … FOR UPDATE`; lệch `version` → 409 `VERSION_CONFLICT` (kiểm
  trước máy trạng thái); rồi `appointmentTransition` với `isBooker = created_by = người gọi`, `at`, `now` = giờ DB của
  request. Ánh xạ từ chối (D-08): `notAllowed`, `beforeAppointment` → 409 `INVALID_TRANSITION`; `reasonRequired` → 400
  `VALIDATION_FAILED` (`details[0].path = 'reason'`); `noPermission`, `notBooker`, `pastCancelDeadline` → 403
  `SCOPE_DENIED`. Thành công: `version + 1`; khi `huy` ghi `cancelledBy` = người gọi, `cancelReason` = lý do (có thể
  `null` với người chăm sóc).
- Cấu hình D-22/D-23 (D-32, OQ-030, chưa duyệt): `APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN` (mặc định 0 = "trước giờ
  hẹn"), `APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY` (mặc định `true`) trong `env.ts` và `.env.example`.
- Audit (lựa chọn của tech lead, mục 7 BRD): giữ `detail` như cũ, không mở rộng. Category `edit`; action
  `appointment.create` / `appointment.transition`; `reason` là chuỗi enum ngắn `status:<cũ>><mới>` (tạo lịch:
  `status:null>choXacNhan`), từ chối thêm `:<denial>`; `targetId` = id lịch, `patientId`. Không ghi lý do tự do (lý do
  hủy nằm ở bảng `appointments`). `ok` trong transaction; `denied` tx riêng; 404 ghi `denied` như phần đọc.
- Sự kiện `appointment.statusChanged.v1` qua `publish(tx, …)` cùng transaction (D-10): payload chỉ id + trạng thái
  cũ/mới (`from: null` khi tạo), `aggregateVersion` = `version` mới. M4 không thêm consumer. Test "HZ-01 anchor" của
  outbox thêm sự kiện này vào danh sách đã review (không tạo DangerAlert).

## Success Criteria

1. `apps/api/test/int/appointments-write.test.mjs`: tạo lịch theo vai trò (người chăm sóc `full`, nhân viên trong
   nhóm, break-glass, `head` → 201; `view` → 403; ngoài phạm vi/`revoked`/không có hồ sơ → 404; admin → 403; body lạ
   → 400); xác nhận theo vai trò; mọi từ chối (người chăm sóc xác nhận/hoàn tất, chuyển từ trạng thái kết thúc, bỏ
   bước); lệch `version` (cũ và vượt) và hai request đồng thời cùng `version` → một 200, một 409; biên `hoanTat` (giờ
   hẹn sau 3 giây → 409; đúng giờ DB → 200; biên 1 giây chính xác ở test L2); nhân viên hủy thiếu/rỗng lý do → 400;
   chỉ người đặt hủy `choXacNhan`; hủy `daXacNhan` của người chăm sóc trước/sau giờ hẹn; audit và sự kiện kiểm nội
   dung.
2. `apps/api/test/appointment-env.test.mjs`: mặc định và kiểm giá trị env D-22/D-23.
3. `authz-matrix`, `auth-guard`, `patients` (metadata mảng), `outbox` (HZ-01 anchor) xanh.
4. HAZARD-LOG 1.28 (HZ-37, HZ-66), PROTOTYPE-GAPS 1.16 (GAP-35 ghi phần API, chưa đóng); trạng thái giữ nguyên; ký
   duyệt chờ CSO + khoa.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh; toàn bộ `test:int` xanh.

## Out of Scope (Deferred)

UI web/app (L8, L9) và đóng GAP-35; consumer gửi thông báo (M5); `vangMat`/tự đóng lịch (OQ-030); kiểm `at` trong
tương lai khi tạo lịch (SRS không yêu cầu).
