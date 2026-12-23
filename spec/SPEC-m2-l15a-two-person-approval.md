# Spec: M2-L15a — Phê duyệt hai người cho gán nhóm và reset MFA — V1

Status: implemented (chủ dự án "làm tiếp cho đến khi hết M2", 2026-12-23; lựa chọn dưới đây là đề xuất, duyệt khi
review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L15a"; SRS FR-901, FR-902; HZ-58; ADR-017.

## Thiết kế

- Mở rộng `staff_approvals` (L14) với loại `teams` (payload: toàn bộ bộ nhóm mới) và `mfaReset`.
- `POST /v1/staff/:id/teams` (`team:manage`, chỉ admin): chỉ cho nurse/doctor, nhóm phải tồn tại, không cho chính mình,
  một đề nghị cùng loại đang chờ mỗi người (409). `POST /v1/staff/:id/mfa-reset` (`user:manage`): tài khoản `active`
  hoặc `locked`, không cho chính mình.
- Head duyệt ở `POST /v1/staff/approvals/:id/{approve,reject}`; không duyệt đề nghị mình tạo và đề nghị về chính mình.
  - `teams` → phát `identity.staffTeamsApproved.v1` trong transaction duyệt; worker chạy consumer
    `access.applyStaffTeams` ghi đúng bộ nhóm vào `team_members`; `staff_team_versions` bỏ qua sự kiện cũ hơn.
  - `mfaReset` → thu hồi mọi phiên, xóa TOTP (`mfa=false`), gửi liên kết `staff_invites.purpose=mfaReset` (72 giờ, dùng
    một lần) để đặt lại mật khẩu + TOTP qua trang kích hoạt.
- `GET /v1/staff` (`user:read`): danh sách cho trang admin.
- Web (đăng nhập thật): `/admin/staff` dùng danh sách thật, khung duyệt của head hiện cả ba loại kèm hệ quả khi duyệt,
  nút "Đề nghị đặt lại xác thực 2 bước"; `/admin/teams` có "Gán nhân viên vào nhóm" cho admin.

## Success Criteria

1. Đề nghị gán nhóm / reset MFA không đổi gì trước khi duyệt; audit cả bước đề nghị và bước duyệt.
2. Duyệt nhóm → sự kiện → consumer áp đúng bộ nhóm, phạm vi đổi ở request kế tiếp; sự kiện cũ tới muộn không ghi đè;
   từ chối không đổi gì.
3. Duyệt reset MFA → phiên cũ 401, TOTP bị xóa, liên kết mới đặt lại được.
4. Không tự duyệt, không duyệt về chính mình, không đề nghị cho chính mình; thiếu quyền → 403.
5. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Hạn duyệt và người duyệt thay khi head vắng (đề xuất, chờ khoa + CSO); đổi vai trò, khóa, deactivate (L15b).
