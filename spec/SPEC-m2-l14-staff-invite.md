# Spec: M2-L14 — Lời mời và kích hoạt tài khoản nhân viên — V1

Status: implemented (chủ dự án "làm tiếp cho đến khi hết M2", 2026-12-23; lựa chọn dưới đây là đề xuất, duyệt khi
review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L14"; SRS FR-1004, FR-901; `authPolicy`
(`inviteTtlHours` 72, `pwMinLen` 12).

## Thiết kế

- `identity`: `staff_invites` (token hash có pepper, gửi lúc nào thì hạn 72 giờ từ lúc đó, dùng 1 lần; khóa TOTP sinh khi
  gửi, mã hóa theo ngữ cảnh của dòng `staff_users`) và `staff_approvals` (nơi lưu đề nghị chờ head; L15a thêm loại). CHECK
  ở DB: người quyết định khác người đề nghị.
- `POST /v1/staff/invites` (`user:manage`): tạo tài khoản `invited` (số điện thoại mã hóa + blind index). Vai trò nurse,
  doctor, head → đề nghị `invite` chờ head; admin → gửi liên kết ngay qua SMS (`<WEB_PUBLIC_URL>/activate/<token>`).
- `GET /v1/staff/approvals`, `POST /v1/staff/approvals/:id/{approve,reject}` (`staff:approve`): duyệt → gửi liên kết;
  từ chối → tài khoản `deactivated`; quyết định lần hai → 409; tự duyệt → 403. Audit `admin.staffInvite`,
  `admin.staffApprove`/`admin.staffReject`, `admin.staffActivate`.
- `GET /v1/auth/activation/:token` (công khai): tên, tên đăng nhập, vai trò, khóa TOTP + `otpauth://`, phiên bản cam kết.
  `POST` cùng đường: mật khẩu ≥ 12, mã TOTP đầu tiên, `pledgeVersion` = `STAFF_PLEDGE_VERSION`; sai mã quá 5 lần → 429.
  Liên kết hết hạn, đã dùng, không có: cùng 404. Kích hoạt xong đăng nhập 2 bước như thường.
- Web (đăng nhập thật): `/admin/staff/new` gọi API, không còn chọn nhóm; `/activate/[token]` qua route BFF công khai
  `/api/activation/[token]`, hiện khóa TOTP (chưa có thư viện vẽ QR — thêm dependency cần duyệt); head thấy khung "Chờ
  trưởng khoa duyệt" ở `/admin/staff`.

## Quyết định tạm

- Lời mời vai trò `head` cũng chờ duyệt (head thấy mọi hồ sơ; bỏ duyệt là đường lách dễ nhất) — đề xuất, chờ PO + CSO.
- Gán nhóm không nằm trong lời mời: đề nghị gán nhóm có duyệt ở L15a (cross-module qua sự kiện).

## Success Criteria

1. Liên kết dùng 1 lần; 72 giờ trừ 1 giây còn dùng được, đúng 72 giờ → 404; mật khẩu 11 → 400, 12 → 204.
2. Vai trò lâm sàng: không có liên kết trước khi head duyệt; admin, doctor duyệt → 403; tự duyệt → 403; lần hai → 409.
3. Sai mã TOTP → `code:mismatch`, lần thứ 6 → 429; cam kết cũ → `pledgeVersion:outdated`; tên đăng nhập trùng → 400.
4. Hai route kích hoạt nằm trong danh sách công khai của test (b); kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Gán nhóm và reset MFA có duyệt (L15a); gửi lại lời mời; hạn duyệt và người duyệt thay khi head vắng (chờ khoa + CSO);
mã QR.
