# Spec: M2-L5 — Client API mobile và đăng nhập thật trên app nhân viên — V1

Status: implemented (chủ dự án duyệt `expo-secure-store` thay Tech lead và yêu cầu làm ngay, 2026-12-23)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L5"; SRS FR-1001, FR-1002, FR-1009; GAP-18, GAP-25;
HZ-55, HZ-60.

## Thiết kế

- `apps/mobile/src/lib/api/`: `client.ts` (Bearer tới API, `X-Activity` theo loại request, refresh single-flight bằng
  `session-tokens.ts`, 401 `idle` → khóa app để reauth, 401 khác → đăng xuất), `tokens.ts` (`expo-secure-store` trên máy
  thật, bộ nhớ trên Expo web), `auth.ts` (đăng nhập nhân viên, `GET /v1/me`, đăng xuất, reauth, OTP người chăm sóc),
  `records.ts` (`/me/records`, đồng ý từng hồ sơ). Không phân biệt vai trò; L8c, L10, L17 dùng lại.
- Chế độ thật bật khi build có `EXPO_PUBLIC_API_BASE_URL`; vai trò lấy từ `GET /v1/me`. Màn vẫn đọc mock: sau đăng nhập
  thật, app chạy bằng tài khoản mock cùng vai trò, tên thật, banner "Dữ liệu mẫu" (cầu nối GAP-28 như web; admin bị từ
  chối trên app).
- Màn đăng nhập nhân viên: một câu chung cho sai mật khẩu / không có tài khoản / bị khóa (GAP-25), kể cả mock.
- `app.config.ts` chặn build production có `EXPO_PUBLIC_DEMO=1` bằng `mobileDemoBuildError` (test ở `packages/core`).
- Nối vào L8c (OTP, thông báo theo trạng thái liên kết), L10 (`StaffLock` reauth qua API, khóa khi API báo idle, ping
  tương tác tối đa mỗi phút thay cho thao tác trên màn mock), L17 (màn đồng ý dùng hồ sơ thật và endpoint đồng ý).

## Success Criteria

1. Test core: `mobileDemoBuildError`; `session-tokens` (L4) cho single-flight.
2. Kiểm tay (Expo web 8082 + stack): sai mật khẩu → câu chung; đăng nhập 2 bước → `/staff` có banner; phiên bị server
   coi là idle → app khóa ở lần chạm kế tiếp; reauth mật khẩu + TOTP mở khóa đúng màn.
3. `expo export` với `EXPO_PUBLIC_DEMO=1` dừng với lỗi GAP-18; không có cờ thì đọc config bình thường.
4. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope (Deferred)

Bản build native để kiểm Keychain/Keystore trên máy thật (cần development build — `expo-secure-store` có native code);
OTP thật end-to-end (chờ vendor SMS, OQ-006); nối từng màn vào API (GAP-28, theo từng slice).
