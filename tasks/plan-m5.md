# Kế hoạch M5 — nhóm `m5-alerts` (L1…L5)

Nguồn: `spec/SPEC-m5-alerts.md` (duyệt 2026-12-24), M5-BRD 1.2 mục 7. Tiêu chí chấp nhận nằm ở spec; file này chỉ giữ thứ tự
và trạng thái. Mỗi task một nhánh `feat/m5-l<n>-…` xếp chồng, một commit, không push.

- [ ] M5-L1 Contract báo cáo, hàng chờ, cảnh báo, sự kiện (`packages/contracts`)
- [ ] M5-L2 Máy trạng thái + tính mức/hạn (`packages/core/src/alert-escalation.ts`)
- [ ] M5-L3 Module `alerts`: bảng, `raiseAlert`, `resolveAlert`, danh sách, ack
- [ ] M5-L4 Policy, script nạp, tìm người nhận
- [ ] **Checkpoint:** `test:int` xanh; xem lại bảng trước khi L6b dựa vào
- [ ] M5-L5 Bộ quét trong worker

L1 ∥ L2 → L3 → L4 → L5. Sau L5: viết `spec/SPEC-m5-triage.md` (L6a…L7b).

Kiểm mỗi task: `pnpm typecheck && pnpm test && pnpm lint`; thêm `pnpm --filter @liver-care/api test:int` từ L3.
