# Spec: M2-L8b — Đăng nhập OTP SMS cho người chăm sóc — V1

Status: implemented (chủ dự án yêu cầu "tiếp tục task kế tiếp", 2026-12-23; các lựa chọn dưới đây là đề xuất, chủ dự
án duyệt khi review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L8b"; SRS FR-1005, `authPolicy` (otpLength 6,
otpTtlSec 300, otpResendSec 60, otpMaxSendsPerHour 5, otpFailVoid 5); HZ-55; OQ-006 (vendor SMS), OQ-067 (đổi số).

## Thiết kế

- `POST /v1/auth/patient/otp {phone}` (công khai): chuẩn hóa `0xxxxxxxxx` / `84…` / `+84…`; luôn `{resendAfterSec: 60}`.
  Mỗi số được hỏi đều có một mã (có tài khoản mới gửi SMS), nên gửi, xác minh và giới hạn trả lời giống nhau cho số có
  và không có tài khoản. Gửi lại trước 60 giây hoặc lần thứ 6 trong 1 giờ → 429 `RATE_LIMITED` + `retryAfter`.
- `POST /v1/auth/patient/otp/verify {phone, code}` (công khai): mã dùng một lần, hết hạn sau 300 giây; lần thử được đếm
  trước khi so (chống đoán song song); sai lần thứ 5 → mã bị hủy (`OTP_EXPIRED`); sai trước đó → 400 `VALIDATION_FAILED`
  `code:mismatch`; mã đúng trên tài khoản khác `active` → 403 `ACCOUNT_LOCKED` kèm `status:<trạng thái>`; mã đúng →
  phiên M2-L8a + `linkStatuses` (mọi liên kết, không id/tên/mã hồ sơ).
- Lưu trữ: Valkey theo blind index số điện thoại — hash mã có pepper, thời điểm cấp, số lần thử; tập thời điểm gửi trong
  1 giờ. Thời gian theo `platform/clock`.
- SMS: interface `SmsSender` trong `platform`, `SMS_PROVIDER=fake` (không gửi, không log mã) cho tới khi chốt OQ-006.
  Lỗi provider chỉ ghi log (không số, không mã), câu trả lời không đổi.
- Audit: `auth.otpSent`, `auth.otpFailed` (denied), `auth.login` (ok/denied), actor `patientUser`; chỉ khi số có tài khoản.

## Quyết định tạm

- Tài khoản `invited` không đăng nhập được (như prototype); kích hoạt thuộc luồng liên kết (FR-1501, ngoài M2).
- Nội dung SMS không dấu (một đoạn GSM-7); câu chữ và brandname chờ OQ-006.

## Success Criteria

1. Có/không tài khoản: cùng `{resendAfterSec: 60}`, cùng 429 + `retryAfter`; SMS chỉ tới số có tài khoản; mã lưu hash.
2. Biên hai phía: gửi lại 59/60 giây; gửi thứ 5/6 trong giờ, mở lại ở 3599/3600 giây; xác minh ở 299/300 giây; 4 lần sai
   rồi đúng → 200, 5 lần sai → mã bị hủy.
3. Mã đúng → token dùng được với `GET /v1/me` (`caregiver`), đủ sáu trạng thái liên kết; dùng lại mã → `OTP_EXPIRED`.
4. Hai route mới nằm trong danh sách công khai của test (b); kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Provider SMS thật (OQ-006); khôi phục/đổi số (OQ-067); thông báo theo trạng thái liên kết và "Không nhận được mã?"
(L8c); app mobile gọi API (L5).
