# Spec: M2-L13 — Break-glass có thu hồi sớm và rà soát — V1

Status: implemented (agent làm tiếp theo yêu cầu "làm tiếp" của chủ dự án, 2026-12-23; các lựa chọn dưới đây là đề xuất,
chủ dự án duyệt khi review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L13"; SRS FR-1007, FR-903, FR-1006, SRS 6.7
(`access:breakGlass`: nurse, doctor; `access:review`: head; `audit:read`: head, admin); GAP-22; HZ-51, HZ-44; OQ-045.

## Objective

Nurse và doctor mở một hồ sơ ngoài nhóm bằng grant 4 giờ có lý do; người tạo kết thúc sớm được; head rà soát từng lượt;
lượt chưa rà soát quá hạn hiện nổi bật. Lý do nằm trong grant, không trong audit.

## Thiết kế

- Contract `packages/contracts/src/access/access-grant.{schema,route}.ts`, module `access` (sở hữu `access_grants`):
  - `POST /v1/access-grants` `{patientId, reason}` (`access:breakGlass`): lý do ≥ 15 ký tự sau khi cắt khoảng trắng,
    ≤ 500; grant `authPolicy.breakGlassHours` (4 giờ) tính theo giờ DB; hồ sơ không tồn tại → 404 (nhận ra qua khóa
    ngoại, không đọc bảng `patients`); audit `access` / `access.breakGlass` không chứa lý do.
  - Giới hạn lượt/24 giờ mỗi người: `BREAK_GLASS_DAILY_LIMIT`, mặc định `0` = tắt (OQ-045); vượt → 429 `RATE_LIMITED`.
  - `POST /v1/access-grants/:id/revoke` (`access:breakGlass`): chỉ người tạo; grant của người khác → 404; đã hết hạn
    hoặc đã kết thúc → 409 `INVALID_TRANSITION`; ghi `revokedAt` + audit `access.breakGlassRevoked`.
  - `GET /v1/access-grants?pending=true` (`audit:read` — head và admin đều có): lý do, thời điểm, người tạo, người rà
    soát, ghi chú, mã hồ sơ; không trả dữ liệu hồ sơ; `overdue` = chưa rà soát quá `BREAK_GLASS_REVIEW_HOURS` (72 —
    đề xuất, OQ-045); cursor như nhật ký audit; đọc trang đầu ghi audit `access.grantsView`.
  - `POST /v1/access-grants/:id/review` `{note?}` (`access:review`, chỉ head): một lần; lần hai → 409; audit
    `access.breakGlassReviewed` không chứa ghi chú.
- Hiệu lực: `loadMe` đã đọc grant từ DB mỗi request (M1-L9), nên tạo/kết thúc grant có hiệu lực ở request kế tiếp.
- Web: tab "Truy cập khẩn cấp" ở `/admin/audit-log?xem-xet=1` khi đăng nhập thật (danh sách, đánh dấu quá hạn, head
  ghi nhận kèm ghi chú). Nút "Kết thúc truy cập khẩn cấp" trong thông báo đếm ngược của `BreakGlass.tsx` và câu nhắc
  "không ghi chi tiết bệnh vào lý do" (đề xuất, chờ PO + pháp chế). Màn hồ sơ web vẫn chạy mock khi đăng nhập thật
  (GAP-28), nên nút gọi `api.endBreakGlass` của mock; API thật đã có và có test.

## Quyết định tạm (đề xuất, chờ chủ sở hữu)

- Chỉ người tạo thu hồi (SRS FR-1007 không nói; head thu hồi — chờ PO + khoa).
- Admin đọc lý do bằng `audit:read` — quyết định chủ dự án 2026-12-22, lệch FR-1006 và phạm vi `audit:read` (SRS
  deviation đã ghi trong M2-BRD mục 8, chờ PO + pháp chế; DPIA OQ-053).
- Ghi chú rà soát là văn bản tự do lưu trong grant, chỉ trả qua endpoint rà soát.

## Success Criteria

1. Lý do 14 ký tự → 400; 15 → 201, grant đúng 4 giờ; head, admin → 403; audit không chứa lý do.
2. Grant mở hồ sơ ngoài nhóm ở request kế tiếp; kết thúc sớm → request kế tiếp 404; người khác kết thúc → 404; kết
   thúc lần hai hoặc grant hết hạn → 409.
3. Bật giới hạn → lượt vượt trả 429, tính riêng từng người.
4. head và admin đọc danh sách, `overdue` đúng ở 71/73 giờ, không có tên/chẩn đoán người bệnh; nurse, doctor → 403.
5. head ghi nhận một lần, lần hai 409; admin, nurse → 403; admin vẫn không mở được hồ sơ.
6. Test ma trận L6 tự quét 4 route mới; `pnpm typecheck && pnpm test && pnpm lint` xanh, không thêm warning.

## Out of Scope (Deferred)

Phần mobile (OQ-069); quyền `onCall` (HZ-44, OQ-033); head thu hồi grant của người khác; nối màn hồ sơ web với API
(GAP-28); thông báo nhắc head khi có lượt quá hạn.
