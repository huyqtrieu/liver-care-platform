# Spec: M2-L11 — Đổi nhóm người bệnh và báo cáo nhóm trống — V1

Status: implemented (agent làm tiếp theo yêu cầu "làm tiếp" của chủ dự án, 2026-12-23; lựa chọn dưới đây là đề xuất,
chủ dự án duyệt khi review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L11"; SRS FR-902, FR-1006; HZ-58. Báo cáo nhóm
trống là biện pháp **ngoài SRS** (quyết định chủ dự án 2026-12-22 — đề xuất, chờ PO + CSO; SRS deviation ở M2-BRD mục 8).

## Thiết kế

- `PATCH /v1/patients/:id/team` `{teamId, version}` — `patient:assign` (chỉ head). Cập nhật có điều kiện theo `version`
  (lệch → 409 `VERSION_CONFLICT`), nhóm không tồn tại → 400, người bệnh không tồn tại → 404. Audit `edit` /
  `patient.assignTeam` cùng transaction. Phạm vi đi theo `teamId` qua view `access_patient_scope_v` nên đổi ngay.
- `GET /v1/reports/team-coverage` — `report:view` (head, admin): mỗi nhóm có bao nhiêu nurse/doctor `active` và bao
  nhiêu người bệnh; chỉ số đếm.
- `GET /v1/reports/uncovered-patients` — `patient:assign` (chỉ head; admin → 403 theo FR-1006): người bệnh của nhóm
  không còn nurse/doctor `active` (`locked`, `invited`, `deactivated` không tính; head trong nhóm không tính). Audit
  `view` / `report.uncoveredPatients`.
- Dữ liệu của module khác qua facade chỉ đọc: `access.teamRoster`, `access.teamExists`, `identity.activeClinicalStaff`.
- Web chế độ thật: `/admin/teams` là trang báo cáo (head, admin); head chọn nhóm đích còn người phụ trách rồi "Chuyển
  nhóm". Sửa thành viên nhóm vẫn là trang mock cho tới L15a.

## Success Criteria

1. Head đổi nhóm → bác sĩ nhóm cũ 404, bác sĩ nhóm mới 200 ở request kế tiếp; có dòng audit.
2. Version cũ → 409; nhóm lạ → 400; người bệnh lạ → 404; không có gì thay đổi.
3. Doctor, nurse, admin gọi PATCH → 403.
4. Thành viên lâm sàng cuối cùng chuyển `locked` hoặc `deactivated` → nhóm có `activeClinicalStaff = 0` và người bệnh
   xuất hiện trong danh sách của head.
5. Admin chỉ đọc được số đếm; gọi danh sách → 403.

## Out of Scope

Admin gán nhân viên vào nhóm (L15a, cần head duyệt); thông báo chủ động khi nhóm trống; hạn xử lý.
