# Spec: M2-L8a — Phiên người chăm sóc và phạm vi `caregiver` — V1

Status: implemented (chủ dự án duyệt bắt đầu "ok start", 2026-12-23; các lựa chọn dưới đây là đề xuất, chủ dự án duyệt
khi review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L8a"; SRS FR-1002 (refresh người bệnh 30 ngày),
FR-1006, SRS 6.7 (`can()` nhánh `caregiver`); HZ-55, HZ-51, HZ-54; OQ-083 (ngoài phạm vi trả 404).

## Objective

Người chăm sóc có phiên API riêng; mỗi request dựng `Me` từ các liên kết `active` trong DB, nên chỉ đọc được hồ sơ của
trẻ mình đang được liên kết, và mất quyền ngay khi liên kết bị thu hồi. Phát hành phiên chỉ qua OTP (L8b); L8a chỉ
cung cấp `TokenService.startPatientSession`.

## Thiết kế

- `identity`: bảng `patient_sessions`, `patient_refresh_tokens` (migration `0009`). Refresh lưu hash, xoay vòng, dùng lại
  token đã xoay → thu hồi cả phiên (401 `refreshReused`), sống `authPolicy.patientRefreshDays` (30) kể từ lần xoay gần
  nhất; hết hạn → 401 `sessionMax`. Không khóa idle, không trần 12 giờ (chỉ nhân viên). `idleExpiresAt` và
  `sessionExpiresAt` trong `AuthTokens` mang hạn refresh.
- Access JWT `kind=patient`, `sub` = `patient_users.id`, `jti` = `patient_sessions.id`. Cùng `POST /v1/auth/refresh` và
  `POST /v1/auth/logout`; `POST /v1/auth/reauth` → 403 với token người chăm sóc.
- Guard: tài khoản khác `active` → thu hồi phiên + 401; `Me` = `{kind: 'patient', role: 'caregiver', teamIds: [],
  grants: [], links}` với `links` từ facade `access.loadLinks` (status `active`, chưa quá `validUntil`).
- `scopeFilter` nhánh `caregiver`: cùng quy tắc với `loadLinks`; test đối chiếu với `can()` cho đủ sáu trạng thái liên
  kết, mức `view`, biên `validUntil`, mọi trạng thái tài khoản.
- `GET /v1/me`: thêm `patientCodes` (mã hồ sơ của liên kết `active`; nhân viên: rỗng).
- `GET /v1/me/records` (`record:read`): `patientId`, `code`, `name`, `dob`, `relation`, `basis`, `level` của liên kết
  `active`; liên kết trạng thái khác không có trong danh sách (trả gì cho chúng: đề xuất, chờ PO + pháp chế).
- Audit của người chăm sóc ghi `actor.kind = patientUser` (helper `actorOf`).

## Success Criteria

1. Người chăm sóc có liên kết `active` (cả mức `view`) đọc được hồ sơ của trẻ; hồ sơ không liên kết hoặc liên kết
   `revoked` → 404; thu hồi liên kết giữa phiên → request kế tiếp 404.
2. `GET /v1/me` trả `role = caregiver` và mã hồ sơ liên kết `active`; `GET /v1/me/records` không chứa tên/ngày sinh của
   hồ sơ có liên kết `revoked`.
3. Người chăm sóc gọi endpoint chỉ dành cho nhân viên (gồm tạo hồ sơ L16) → 403 `SCOPE_DENIED`; vai trò `caregiver` có
   trong test ma trận L6.
4. Refresh xoay vòng, hash, 30 ngày; dùng lại → cả phiên bị thu hồi; tài khoản bị khóa → 401; đăng xuất → 204.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh, không thêm warning; `test:int` xanh.

## Out of Scope (Deferred)

Gửi/xác minh OTP và phát hành phiên (L8b); thông báo theo trạng thái liên kết (L8c); app mobile dùng API (L5); thu hồi
mọi phiên của tài khoản người chăm sóc khi admin khóa (chưa có màn quản lý tài khoản người bệnh).
