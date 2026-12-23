# Spec: M2-L8c — Thông báo màn OTP và đường hỗ trợ (mobile) — V1

Status: implemented một phần (chủ dự án "ok làm tiếp", 2026-12-23). Hàm chọn thông báo và màn mobile xong trên mock; nối
API thật của L8b chờ helper của M2-L5 (Tech lead chưa duyệt `expo-secure-store`).

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L8c"; SRS FR-1005; GAP-24; HZ-55.

## Thiết kế

- `packages/core/src/signInNotice.ts`: `signInNotice(outcome)` → `{title, body, tone}` hoặc `null` (đi tiếp);
  `otpSupport` = nhãn "Không nhận được mã?", câu hướng dẫn, số khoa (`contacts.department`). Lỗi `RateLimitedError`
  (`retryAfterSec`), `AccountStatusError` (`status`) trong `session.ts`.
- Mock `api.requestOtp` áp dụng giới hạn như API L8b (60 giây, 5 lần/giờ, cả số không có tài khoản);
  `api.verifyOtp` trả `{me?, linkStatuses}` như `POST /v1/auth/patient/otp/verify`, chỉ mở phiên khi có liên kết `active`.
- Mobile: `OtpSupport` — gập khi mọi thứ bình thường, hiện cố định ở mọi nhánh lỗi; màn số điện thoại (429, số sai) và
  màn OTP (mã sai/hết hạn, 429 khi gửi lại, không có liên kết `active`, tài khoản bị khóa).

## Bảng ánh xạ (câu chữ đề xuất, chờ PO + khoa; câu đường hỗ trợ chờ khoa duyệt)

| Kết quả                          | Tiêu đề                                 | Ghi chú                                             |
| -------------------------------- | --------------------------------------- | --------------------------------------------------- |
| có liên kết `active`             | — (vào app)                             | trạng thái khác của các liên kết còn lại không chặn |
| `reconfirm`                      | Liên kết cần xác nhận lại               | ưu tiên 1 khi không có `active`                     |
| `pending`                        | Liên kết đang chờ khoa xác minh         | ưu tiên 2                                           |
| `invited`                        | Liên kết chưa được kích hoạt            | ưu tiên 3; tài khoản `invited` cùng câu             |
| `expired`                        | Liên kết đã hết hạn                     | ưu tiên 4                                           |
| `revoked`                        | Liên kết đã bị thu hồi                  | ưu tiên 5                                           |
| không có liên kết                | Số này chưa được liên kết với hồ sơ nào |                                                     |
| 429                              | Bạn đã yêu cầu mã quá nhiều lần         | "Thử lại sau N giây/phút/giờ" từ `retryAfter`       |
| tài khoản `locked`/`deactivated` | Tài khoản đang tạm khóa                 |                                                     |

Thứ tự ưu tiên: trạng thái người dùng xử lý được sớm nhất nói trước.

## Success Criteria

1. Test `packages/core/src/signInNotice.test.ts`: sáu kết quả liên kết có sáu thông báo khác nhau, thứ tự ưu tiên, 429
   theo `retryAfter`, tài khoản bị khóa, đường hỗ trợ có số khoa và 115.
2. Mọi nhánh lỗi trên màn số điện thoại và màn OTP hiện "Không nhận được mã?" kèm nút gọi khoa (kiểm tay trên Expo web).
3. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Gọi API thật qua helper của L5; khôi phục/đổi số (OQ-067); số điện thoại khoa thật (giá trị mẫu trong `contacts`).
