# Spec: M2-L10 — Khóa idle, reauth và khóa nền trên app nhân viên — V1

Status: implemented một phần (chủ dự án "làm tiếp cho đến khi hết M2", 2026-12-23). Khóa trên app chạy mock xong; helper
fetch nền gửi `X-Activity` và reauth qua API thật chờ M2-L5 (Tech lead chưa duyệt `expo-secure-store`).

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L10"; SRS FR-1009, 6.8
(`appLockAfterBackgroundMin` 5), NFR-019 (khóa nền app nhân viên); GAP-04 (mobile); HZ-60; OQ-069.

## Thiết kế

- `packages/core/src/app-lock.ts`: `lockOnReturn(backgroundAt, now)` — khóa khi ở nền từ 5 phút (test 4:59/5:00).
- `apps/mobile/src/lib/StaffLock.tsx` bọc tab nhân viên (`app/staff/_layout.tsx`): mọi chạm là hoạt động; `idlePhase`
  (M2-L9) cho cảnh báo phút 13 và khóa phút 15; `AppState` cho khóa nền; lớp khóa phủ màn hình (màn dưới vẫn mount, nháp
  giữ nguyên), mở khóa bằng mật khẩu + TOTP (OQ-069 chưa chốt sinh trắc/PIN).

## Success Criteria

1. Test core: 4:59 ở nền không khóa, 5:00 khóa; idle theo test của L9.
2. Kiểm tay trên Expo web: cảnh báo ở phút 13, khóa ở phút 15, khóa sau 6 phút ở nền, mở khóa giữ đúng màn.
3. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Helper fetch nền mobile + server idle (L5); sinh trắc/PIN, break-glass mobile (OQ-069); khóa nền app người chăm sóc và
các phần khác của NFR-019 (OQ-011).
