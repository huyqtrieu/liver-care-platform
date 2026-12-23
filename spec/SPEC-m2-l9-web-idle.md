# Spec: M2-L9 — Khóa idle và reauth trên web — V1

Status: implemented (chủ dự án "làm tiếp cho đến khi hết M2", 2026-12-23; lựa chọn dưới đây là đề xuất, duyệt khi
review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L9"; SRS FR-1009, 6.8 (`staffIdleMin` 15,
`staffIdleWarnMin` 13); GAP-04 (phần web); HZ-60.

## Thiết kế

- `packages/core/src/idle.ts`: `idlePhase(idleExpiresAt, now)` → `active` / `warning` (từ phút 13) / `locked` (phút 15);
  `activityHeader(kind)` → `X-Activity: passive` cho `polling`, `background`, `refresh`. L10 dùng lại.
- Web `lib/client/fetch.ts`: `bff(..., {kind})`, mặc định `interactive` (lệnh do người dùng bấm); request tương tác thành
  công dời hạn idle phía client (`lib/client/idle.ts`); 401 `idle` khóa màn thay vì đăng xuất.
- BFF: 401 `idle` giữ cookie (reauth cần access token của phiên); refresh gửi `X-Activity: passive`;
  `POST /api/auth/reauth` gọi `POST /v1/auth/reauth` (M2-L3), đặt cookie mới, chỉ trả thời điểm hết hạn; quá trần phiên
  (`sessionMax`) xóa cookie.
- `IdleGuard` chế độ thật: hạn từ phản hồi token + request tương tác; cảnh báo phút 13 có "Tiếp tục làm việc"; khóa phủ
  trang (trang và nháp vẫn mount), ghi rõ dữ liệu không cập nhật; reauth thành công tiếp tục đúng chỗ.
- Cầu nối GAP-28: màn web còn chạy mock, nên thao tác trên màn gửi một `GET /api/me` tương tác tối đa mỗi phút; màn chỉ
  có polling không gửi gì và khóa sau 15 phút.

## Success Criteria

1. Test core: biên 12:59/13:00 (cảnh báo), 14:59/15:00 (khóa); `X-Activity` theo loại request.
2. Hết idle phía server → request kế tiếp khóa màn (không đăng xuất), reauth đúng → tiếp tục trang cũ, cookie mới.
3. Chế độ mock không đổi. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Phần mobile (L10); helper fetch nền mobile (L5/L10); E2E web.
