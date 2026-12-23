# Spec: M2-L7 — Tách quyền ghi nhận liên kết/đồng ý (GAP-21) — V1

Status: implemented trước khi BA cập nhật SRS 6.7 (quyết định chủ dự án, 2026-12-23). Thay đổi SRS dưới đây là **đề
xuất, chờ BA**; pháp chế xác nhận phạm vi; ký duyệt CSO + khoa chờ (gate trước UAT M7).

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L7"; SRS 6.7, FR-1006, FR-1007, NFR-072; GAP-21.

## Thiết kế

- `packages/core/src/access.ts`: thêm `link:record` và `consent:record`. Nurse, doctor, head (kế thừa) có hai quyền này
  và không còn `link:manage`, `consent:manage`. Người chăm sóc giữ `link:manage`, `consent:manage` (chủ thể quyết định;
  căn cứ `authorised` vẫn bị chặn ở OWNER_ONLY). Grant break-glass không gồm cả bốn quyền (`NOT_BY_GRANT`).
- Mock API: thêm người nhà cần `link:record`; thu hồi liên kết nhận `link:manage` (chủ thể) hoặc `link:record` (nhân
  viên); ghi đồng ý nhận `consent:manage` hoặc `consent:record` (căn cứ `staff`).
- Web: `FamilyAccessCard` dùng `link:record`; trang "Vai trò và quyền" có nhãn và ghi chú cho hai quyền mới.
- API: endpoint đồng ý của người chăm sóc (M2-L17) vẫn cần `consent:manage` — nhân viên bị chặn ngay ở guard.

## Đề xuất sửa SRS 6.7 (chờ BA)

| Quyền                  | caregiver | nurse | doctor | head | admin | Ghi chú                                                                                         |
| ---------------------- | --------- | ----- | ------ | ---- | ----- | ----------------------------------------------------------------------------------------------- |
| `link:manage`          | ✓         | —     | —      | —    | —     | Chủ thể (người bệnh thành niên, giám hộ, đại diện) quyết định                                   |
| `consent:manage`       | ✓         | —     | —      | —    | —     | Như trên                                                                                        |
| `link:record` (mới)    | —         | ✓     | ✓      | ✓    | —     | Nhân viên ghi nhận quyết định, đối chiếu giấy tờ (`verifiedBy`, NFR-072); không qua break-glass |
| `consent:record` (mới) | —         | ✓     | ✓      | ✓    | —     | Ghi nhận đồng ý trên giấy (căn cứ `staff`); không qua break-glass                               |

Hệ quả cần BA sửa cùng: SRS 6.7 / FR-906 và BRD 13.2 nói "33 quyền" → 35; FR-1007 "grant không gồm
`consent:manage`/`link:manage`" → thêm hai quyền ghi nhận.

## Success Criteria

1. Test bảng quyền đủ vai trò × quyền theo bảng trên; không vai trò nhân viên nào có `link:manage`/`consent:manage`.
2. Grant break-glass không mở bốn quyền liên kết/đồng ý (test `can()`); nhóm của chính người bệnh ghi nhận được.
3. Test ma trận route L6 (đọc `grants`) xanh; endpoint đồng ý vẫn 403 với nhân viên.
4. Kiểm tra mặc định xanh, không thêm warning.
