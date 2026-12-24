# Spec: M4-L2 — Máy trạng thái lịch hẹn trong `packages/core` — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L2"; SRS 4.1a, FR-601, FR-602; D-08, D-22, D-23;
GAP-35; HZ-66.

## Thiết kế

- `packages/core/src/appointment-status.ts`: `appointmentTransition({from, to, perms, isBooker, at, now, reason?,
  rules?})` → `{ok: true}` hoặc `{ok: false, denial}`. Thứ tự kiểm: cặp không có trong SRS 4.1a hoặc đi ra từ
  `hoanTat`/`huy` → `notAllowed` (409 với mọi vai trò); quyền (`appointment:manage` = nhân viên,
  `appointment:request` = người chăm sóc) → `noPermission`; điều kiện: nhân viên hủy thiếu lý do → `reasonRequired`,
  `hoanTat` trước giờ hẹn → `beforeAppointment`, người chăm sóc hủy `choXacNhan` không phải người đặt → `notBooker`,
  người chăm sóc hủy `daXacNhan` khi `now ≥ at − D` → `pastCancelDeadline`.
- Ánh xạ HTTP do L6 dùng (ghi ở JSDoc): `notAllowed`, `beforeAppointment` → 409 `INVALID_TRANSITION`;
  `reasonRequired` → 400 `VALIDATION_FAILED`; các lý do còn lại → 403 `SCOPE_DENIED`.
- `APPOINTMENT_RULES_UNAPPROVED` (chưa duyệt, OQ-030): D = 0 ("trước giờ hẹn", D-23), chỉ người đặt hủy `choXacNhan`
  (D-22). API đọc cấu hình của mình và truyền vào (L6).
- `allowedTransitions` cho nút bấm ở client, cùng quy tắc.
- Không làm `vangMat` hay tự đóng lịch (OQ-030).

## Success Criteria

1. `appointment-status.test.ts`: ma trận 5 từ × 4 đến × 6 vai trò × trước/sau giờ hẹn so với bảng kỳ vọng viết từ
   SRS 4.1a; trạng thái kết thúc từ chối mọi chuyển; `hoanTat` 1 giây trước bị từ chối, đúng giờ được; hủy thiếu lý do;
   biên `at − D − 1 s` / `at − D` với D = 0 và 2 giờ; cấu hình người đặt.
2. HAZARD-LOG 1.24: HZ-66 ghi biện pháp đã hiện thực; ký duyệt chờ CSO + khoa.
3. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Ánh xạ HTTP và đọc cấu hình (L6); nút trên web/app (L8, L9); đóng GAP-35 (sau L6, L8, L9).
