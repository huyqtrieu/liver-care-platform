# Spec: M4-L3 — Cửa sổ vào phòng và TTL token trong `packages/core` — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L3"; SRS FR-1302, 6.8; D-05, D-06, D-17, D-31;
OQ-050, OQ-090; HZ-63, HZ-66.

## Thiết kế

- `packages/core/src/video-window.ts`, reason là literal union trong core (không import contracts).
- `videoWindow({at, status, mode, now, config?})` → `{open: true}` hoặc `{open: false, reason}`. Thứ tự kiểm:
  không phải `video` → `notVideo`; không `daXacNhan` → `notConfirmed`; `now < at − 10 phút` → `early`;
  `now > at + 60 phút` → `late` (đoạn đóng, D-05). Mọi phép tính bằng epoch ms (UTC).
- `videoTokenExpiry(iat, at, config?)` = `min(iat + 2 giờ, at + 60 phút + 60 phút)` (D-06, đọc theo nghĩa đen SRS).
- `VIDEO_WINDOW_UNAPPROVED`: −10/+60 phút (chốt tạm, khoa xác nhận tại UAT M7 — OQ-050), TTL 2 giờ và +60 phút sau
  cửa sổ (chưa duyệt — OQ-090). API đọc cấu hình của mình và truyền vào (L7a).
- `clockOffsetMs(dateHeader, deviceNow)` = giờ server (header `Date`) − giờ máy; thiếu/không đọc được → `null`, khi đó
  client bật nút và để server trả `VIDEO_WINDOW_CLOSED` (D-31). Client truyền `now = giờ máy + độ lệch`.
- `videoDeniedMessage(error, config?)` đọc `details: [{path: 'reason', code}]` (D-05): mỗi reason
  (`early`/`late`/`notConfirmed`/`notVideo`/`otherDevice`) một thông điệp; lỗi không có reason hợp lệ (ví dụ
  `SCOPE_DENIED` do không có quyền) → thông điệp chung. Mọi thông điệp kèm `fallback` "khám trực tiếp hoặc gọi khoa",
  115, và `phone` lấy từ `contacts` trong `labels.ts` (không thêm số mới — HZ-63). Câu chữ: đề xuất, chờ CSO + khoa.
- `appointmentTimeVn(at)` → `HH:mm dd/MM/yyyy` giờ Việt Nam (UTC+7 cố định, không DST; không phụ thuộc múi giờ máy).

## Success Criteria

1. `video-window.test.ts`: −10:01 đóng / −10:00 mở / +60:00 mở / +60:01 đóng; `notConfirmed` với mọi trạng thái khác
   `daXacNhan`, `notVideo`; thiết bị lệch ±15 phút ở cả hai mép, độ lệch tính từ header `Date`; header thiếu/sai →
   `null`; TTL hai nhánh của `min` và điểm bằng nhau; mỗi reason có thông điệp riêng, lỗi không reason ra thông điệp
   chung, mọi thông điệp kèm hướng dẫn gọi khoa; 17:00Z = 00:00 hôm sau giờ VN.
2. HAZARD-LOG 1.25: HZ-63, HZ-66 ghi biện pháp đã hiện thực; ký duyệt chờ CSO + khoa.
3. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Ánh xạ 403 và cấp token ở API (L7a); đọc header `Date` trong client mobile và nút vào phòng (L9); màn lỗi phòng gọi
(L10, L11); số điện thoại thật của khoa (`contacts` vẫn là placeholder); đóng GAP-36 (CSO đóng).
