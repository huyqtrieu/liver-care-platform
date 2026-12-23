# Spec: M2-L17 — Đồng ý theo từng hồ sơ (GAP-05) — V1

Status: implemented một phần (chủ dự án "làm tiếp cho đến khi hết M2", 2026-12-23). API, hàm consent gate và màn mobile
trên mock xong; app gọi API thật chờ helper của M2-L5.

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L17"; SRS FR-1601, FR-1603; GAP-05; HZ-59;
OQ-026/OQ-019 (tuổi hỏi ý kiến trẻ).

## Thiết kế

- API (`access`): `POST /v1/me/records/:patientId/consents` `{noticeVersion, aiReading, childAgreed?}` → hai dòng
  `consents` (`care` đồng ý, `aiReading` theo lựa chọn), kênh `app`, `byBasis` từ liên kết. Chỉ chủ thể `kind=patient`
  có liên kết `active` mức `full`, căn cứ không phải `authorised` (`can(..., 'consent:manage')`); nhân viên → 403 kể cả
  cùng nhóm; không liên kết → 404; `noticeVersion` khác `CONSENT_NOTICE_VERSION` → 400. `GET /v1/me/records` thêm
  `consentNeeded`.
- Core: `consentGate({pending, selectedId, path})` — không chặn `/patient/record/emergency`, `/patient/symptoms`; hồ sơ
  đã đồng ý mở được dù hồ sơ khác còn chờ; hàng đợi đưa hồ sơ đang chọn lên đầu. `consentPolicy.childOpinionMinMonths`
  = 84 (giá trị prototype, chưa duyệt, chốt trước M8).
- Mobile: `Me.consentPending` thay `needsConsent`; `nextRoute(me, path)` và layout người bệnh dùng `consentGate`; màn
  đồng ý hỏi từng hồ sơ, có nút gọi khoa, hướng dẫn khẩn cấp và "Mở hồ sơ khác" khi lỗi.

## Success Criteria

1. Hai hồ sơ: đồng ý hồ sơ đầu, hồ sơ sau vẫn `consentNeeded`; dòng `consents` đúng trường.
2. Liên kết `view` / căn cứ `authorised` → 403; nurse cùng nhóm → 403; không liên kết → 404; thông báo cũ → 400.
3. Test core: khẩn cấp và gửi triệu chứng mở khi chưa đồng ý; hồ sơ đã đồng ý không bị chặn; vòng lặp bị ngắt tiếp tục.
4. Kiểm tay Expo web: lần đầu đăng nhập vào màn đồng ý; màn khẩn cấp mở được trước khi đồng ý; đồng ý xong vào app.
5. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

App gọi API thật (L5); rút đồng ý và quyền riêng tư (M2–M5 lõi FR-1602…); căn cứ xử lý báo cáo Nguy hiểm của hồ sơ chưa
đồng ý (OQ-026 (a), pháp chế); kiểm đồng ý ở endpoint báo cáo triệu chứng phía server (task FR-201).
