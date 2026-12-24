# Kế hoạch M5 — nhóm `m5-alerts` (L1…L5)

Nguồn: `spec/SPEC-m5-alerts.md` (duyệt 2026-12-24), M5-BRD 1.2 mục 7. Tiêu chí chấp nhận nằm ở spec; file này chỉ giữ thứ tự
và trạng thái. Mỗi task một nhánh `feat/m5-l<n>-…` xếp chồng, một commit, không push.

- [x] M5-L1 Contract báo cáo, hàng chờ, cảnh báo, sự kiện (`packages/contracts`)
- [x] M5-L2 Máy trạng thái + tính mức/hạn (`packages/core/src/alert-escalation.ts`)
- [x] M5-L3 Module `alerts`: bảng, `raiseAlert`, `resolveAlert`, danh sách, ack
- [x] M5-L4 Policy, script nạp, tìm người nhận
- [x] **Checkpoint:** `test:int` xanh; xem lại bảng trước khi L6b dựa vào
- [x] M5-L5 Bộ quét trong worker

L1 ∥ L2 → L3 → L4 → L5 → review (`feat/m5-alerts-review-fixes`). Tiếp theo `spec/SPEC-m5-triage.md` (duyệt 2026-12-24):

- [x] M5-L6a Bảng triage, phiên bản bộ luật, phân loại
- [x] M5-L6b `POST /v1/patients/:id/symptoms`
- [x] M5-L7a Hàng chờ, lịch sử, chi tiết cảnh báo, summary
- [x] M5-L7b Xử lý báo cáo, KPI

L6a → L6b → L7a → L7b. Tiếp: spec màn nhân viên (L8a…L9b), L11, L12.

Kiểm mỗi task: `pnpm typecheck && pnpm test && pnpm lint`; thêm `pnpm --filter @liver-care/api test:int` từ L3.
