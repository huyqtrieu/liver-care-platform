# Spec: M2-L16 — Tạo hồ sơ người bệnh và nhập CSV — V1

Status: implemented (chủ dự án chốt 2026-12-23: mã hồ sơ nhận nguyên nếu có — không hard code định dạng, không kiểm
định dạng vì mã đến từ AI scan — thiếu thì server sinh; thêm cột mã BV tùy chọn; làm CSV với mẫu tạm)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L16"; SRS FR-109; HZ-57; OQ-022, OQ-057.

## Thiết kế

- `POST /v1/patients` (`patient:create`: nurse, doctor, head). Bắt buộc tạm (OQ-022): họ tên, ngày sinh, giới tính,
  chẩn đoán, nhóm. Tùy chọn: `hospitalCode`, `code`. `code` chỉ được cắt khoảng trắng và kiểm trùng; thiếu thì server
  sinh `PATIENT_CODE_PREFIX` + 6 chữ số từ sequence (mặc định `HS-`, bỏ qua số đã bị nhập tay chiếm).
- Nurse/doctor chỉ tạo cho nhóm của mình (403 khác nhóm); head tạo cho mọi nhóm.
- Chống trùng theo `PATIENT_DUPLICATE_RULES` (mặc định `hospitalCode,nameDob` — giá trị tạm chưa duyệt): nghi trùng →
  400 `VALIDATION_FAILED` với details `patient:duplicateSuspected`, không tạo, **không cho biết hồ sơ trùng là hồ sơ nào**
  (tránh lộ hồ sơ ngoài phạm vi — như OQ-083). Mã trùng → `code:taken`; ngày sinh tương lai → `dob:future`.
- `POST /v1/patients/import` `{csv}`: mẫu tạm `hoTen,ngaySinh,gioiTinh,chanDoan,nhom,maBV,maHoSo` (nhóm theo tên,
  ngày `DD/MM/YYYY` hoặc ISO, giới tính nam/nữ); tối đa 1000 dòng, ~90 KB. Dòng lỗi/nghi trùng không chặn dòng hợp lệ;
  kết quả `{created, failed}` theo số dòng của tệp. Audit `patient.create` mỗi hồ sơ, `patient.import` mỗi lần nhập.
- `GET /v1/care-teams` (`patient:create`): tên nhóm cho ô chọn, `member` cho người gọi.
- Web chế độ thật: `/doctor/patients/new` (nút "Tạo hồ sơ" ở danh sách); chế độ mock không có tạo hồ sơ.

## Out of Scope

Vòng đời hồ sơ (HZ-34); dùng mã hồ sơ ở FR-1501 (task liên kết); chặn tạo trùng đồng thời bằng ràng buộc DB cho quy tắc
họ tên + ngày sinh (chờ khoa chốt quy tắc); tải tệp CSV trực tiếp (dán nội dung).
