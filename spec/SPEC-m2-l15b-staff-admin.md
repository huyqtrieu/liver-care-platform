# Spec: M2-L15b — Đổi vai trò, khóa, mở khóa và ngừng tài khoản — V1

Status: implemented (chủ dự án "làm tiếp cho đến khi hết M2", 2026-12-23; lựa chọn dưới đây là đề xuất, duyệt khi
review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L15b"; SRS FR-901, FR-1008; HZ-58.

## Thiết kế

- `PATCH /v1/staff/:id/role` (`user:manage`): đổi trực tiếp theo FR-901 (chỉ lời mời vai trò lâm sàng, gán nhóm, reset
  MFA cần head duyệt), audit `admin.staffRoleChange`, hiệu lực ở request kế tiếp (guard đọc vai trò từ DB mỗi request).
- `POST /v1/staff/:id/status` (`user:manage`): `locked` / `deactivated` thu hồi mọi phiên trong cùng transaction
  (FR-1008), `active` mở lại; lý do bắt buộc, vào cột `reason` của audit `admin.staffStatus`. Tài khoản `invited` → 400.
- Không ai áp cho chính mình (403); luôn còn ít nhất một admin hoạt động (`role:lastAdmin` / `status:lastAdmin`).
- Mở khóa tự động/khóa cứng dùng endpoint M2-L2 `POST /v1/staff/:id/unlock` (có lý do).
- Web: `/admin/staff` (đăng nhập thật), mở một dòng → đổi vai trò, khóa, ngừng hoạt động, mở lại, mở khóa đăng nhập,
  đề nghị đặt lại 2FA (L15a).

## Rủi ro (SRS deviation cho BA)

Đổi vai trò không cần duyệt có thể dùng để lách phê duyệt hai người hoặc hạ quyền nhân viên đang trực — đề xuất, chờ
PO + CSO + khoa (HZ-58).

## Success Criteria

1. Đổi vai trò: 204, `GET /v1/me` của người đó trả vai trò mới ở request kế tiếp, có audit; tự đổi → 403; head → 403.
2. Khóa/ngừng: phiên đang mở 401 ngay, không còn phiên chưa thu hồi, lý do trong audit; mở lại thì đăng nhập được.
3. Hồi quy L11: ngừng bác sĩ cuối cùng của nhóm → người bệnh của nhóm vào báo cáo nhóm trống.
4. Kiểm tra mặc định xanh, không thêm warning. Nhánh "admin cuối cùng" chưa có test tích hợp (DB test dùng chung).
