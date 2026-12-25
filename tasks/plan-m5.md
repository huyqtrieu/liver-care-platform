# Kế hoạch M5 — nhóm `m5-alerts` (L1…L5)

Spec đã làm xong được gỡ khỏi repo, xem lại bằng `git show dac9478:spec/SPEC-m5-<alerts|triage|screens>.md`.

Nguồn: SPEC-m5-alerts (duyệt 2026-12-24), M5-BRD 1.2 mục 7. Tiêu chí chấp nhận nằm ở spec; file này chỉ giữ thứ tự
và trạng thái. Mỗi task một nhánh `feat/m5-l<n>-…` xếp chồng, một commit, không push.

- [x] M5-L1 Contract báo cáo, hàng chờ, cảnh báo, sự kiện (`packages/contracts`)
- [x] M5-L2 Máy trạng thái + tính mức/hạn (`packages/core/src/alert-escalation.ts`)
- [x] M5-L3 Module `alerts`: bảng, `raiseAlert`, `resolveAlert`, danh sách, ack
- [x] M5-L4 Policy, script nạp, tìm người nhận
- [x] **Checkpoint:** `test:int` xanh; xem lại bảng trước khi L6b dựa vào
- [x] M5-L5 Bộ quét trong worker

L1 ∥ L2 → L3 → L4 → L5 → review (`feat/m5-alerts-review-fixes`). Tiếp theo SPEC-m5-triage (duyệt 2026-12-24):

- [x] M5-L6a Bảng triage, phiên bản bộ luật, phân loại
- [x] M5-L6b `POST /v1/patients/:id/symptoms`
- [x] M5-L7a Hàng chờ, lịch sử, chi tiết cảnh báo, summary
- [x] M5-L7b Xử lý báo cáo, KPI

L6a → L6b → L7a → L7b. Review một lượt: `feat/m5-triage-review-fixes`.

Màn hình và phần còn lại (SPEC-m5-screens):

- [x] M5-L8a Web: hàng chờ, bộ đếm, ack, xử lý
- [x] M5-L8b Web: chi tiết, banner, âm báo, màn khóa
- [x] M5-L9a, L9b App nhân viên
- [x] M5-L10a, L10b App người chăm sóc
- [x] M5-L11 Giám sát worker, kiểm trước triển khai
- [x] M5-L12 Grant `onCall` sau cờ
- [x] M5-L13 Nhắc lịch hẹn cục bộ
- [x] M5-L14 Kiểm phần không cần G1
- [x] M5-L15…L19 Nhóm B: đã vào `develop` 2026-12-25 theo quyết định chủ dự án
- [x] M5-R0…R7 Giảm rủi ro HZ-48…HZ-53: đã vào `develop`
- [ ] **G1:** khoa đánh giá HZ-48…HZ-53 (chưa có), cần trước khi lên `main`
- [ ] M5-L20 Kiểm thoát (**chờ G1**, không làm trước được)

Nhánh để merge: phần không cần G1 dừng ở `feat/m5-screens-review-fixes`; nhóm B là các commit sau đó tới
`feat/m5-group-b-review-fixes`.

Kiểm mỗi task: `pnpm typecheck && pnpm test && pnpm lint`; thêm `pnpm --filter @liver-care/api test:int` từ L3.
