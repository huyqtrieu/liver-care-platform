# Spec: M4-L11 — Phòng gọi mobile bằng `@livekit/react-native` — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L11"; SRS FR-1301 (phần M4); D-04, D-13, D-14,
D-21, D-28, D-29, D-30, D-31, D-38; HZ-02, HZ-63, HZ-64; GAP-36 (phần app người chăm sóc). Token từ M4-L7a, nút vào
phòng từ M4-L9 (`lib/ApptRow.tsx`), thông điệp từ chối/cửa sổ từ M4-L3, danh sách người trong phòng từ M4-L10.

## Kiểm tương thích (D-13)

- `@livekit/react-native` 3.1.0: peer `react-native: *`, `react: *`, `livekit-client ^2.20.0`,
  `@livekit/react-native-webrtc ^150.1.0`; `@livekit/react-native-webrtc` 150.2.0: peer `react-native >=0.60.0`;
  `@config-plugins/react-native-webrtc` 15.0.2: peer `expo >=56`; `expo-dev-client` ~58.0.23 theo SDK 58.
- `@livekit/react-native-expo-plugin` 1.2.0 đòi `@livekit/react-native ^3.2.0` → ghim **1.1.0** (peer `^3.0.0`) để giữ
  3.1.0 như TECH-STACK. `livekit-client` ^2.26.3 (cùng bản web) là peer bắt buộc.
- Kiểm được: `pnpm install` (cảnh báo peer `@react-native/metro-config` có từ trước), `expo config --type prebuild`,
  `expo prebuild --no-install` (Info.plist có mô tả camera/micro, AndroidManifest có CAMERA, RECORD_AUDIO), `expo export
  --platform android` (bundle Hermes có phòng LiveKit). Chưa kiểm: build native (`expo run:*`) và chạy trên máy thật.
- Chủ dự án duyệt thay tech lead 2026-12-24 (D-13); ghi ở TECH-STACK 1.18.

## Thiết kế

- Dev build local (D-14, không EAS, không Expo Go): plugin `expo-dev-client`, `@livekit/react-native-expo-plugin`,
  `@config-plugins/react-native-webrtc` (mô tả micro) trong `app.json` (`app.config.ts` vẫn đọc `app.json`); mô tả
  camera dùng chung với `expo-image-picker` (nói cả khám video). Bundle id/package `dev.livercare.mobile` là id dev tạm;
  id chính thức theo tài khoản store của BV. `ios/`, `android/` sinh bằng prebuild, gitignore, không commit.
- Route `video-call/[id].tsx`: đăng nhập thật (`REAL_API`) và không phải `?ben=staff` → `CaregiverRoom`; bản demo và lối
  vào nhân viên giữ phòng mock (app nhân viên ngoài M4 — FR-1704). Nút "Vào phòng" của M4-L9 không còn hiện câu "phòng
  chưa mở" mà mở route này (`ApptRow` bỏ `onJoin`).
- Tách theo nền tảng: `lib/room/RoomStage.native.tsx` (LiveKit, `registerGlobals()` khi nạp module, `AudioSession`)
  và `lib/room/RoomStage.tsx` (Expo web và `tsc`: `ROOM_SUPPORTED = false`, không nạp LiveKit). `CaregiverRoom.tsx`
  là phần chung; `RoomParts.tsx` (đầu phòng, đường dự phòng, rời phòng) dùng chung, tránh import vòng.
- Client mobile (`lib/api/appointments.ts`): `appointmentDetail(id)` (`GET /v1/appointments/:id`), `videoToken(id,
  {deviceId})` (`POST .../video-token`). `deviceId` = UUID theo lần cài, lưu ở secure store (`lc.videoDevice`,
  `videoDeviceId()` trong `lib/api/tokens.ts`), giữ qua đăng xuất (D-04). Token chỉ ở state React, không lưu, không log.
- Đầu phòng (D-38): họ tên đầy đủ, ngày sinh dd/MM/yyyy, mã người bệnh từ API theo `aid`; giờ hẹn giờ Việt Nam; trạng
  thái; dòng "Khẩn cấp: gọi 115 / gọi khoa <số>" từ `contacts` (`labels.ts`, HZ-02).
- Trước khi vào: `videoWindow` trên giờ server (độ lệch từ header `Date`, D-31; chưa có → bật, server quyết), đọc lại
  mỗi 15 giây. Lỗi (HZ-63, D-29): token bị từ chối → `videoDeniedMessage` theo `ApiError.reason`; không reason → chung;
  lịch không tìm thấy/ngoài phạm vi/id mock (404/400) → màn lỗi; `onError`/`onDisconnected` (trừ khi tự rời) → "Không
  kết nối được"/"Mất kết nối" + "Vào lại phòng". Mọi nhánh lỗi hiện hướng khám trực tiếp/gọi khoa, số khoa, nút "Gọi
  khoa" (`tel:`), câu khoa gọi lại (`VIDEO_CALLBACK_NOTE`).
- Expo web: không có LiveKit native → "Gọi video chỉ có trên app cài trên điện thoại" + đường dự phòng; không xin token.
- Trong phòng: video bên kia lớn, hình mình góc dưới; micro/camera bật tắt; "Rời phòng". "Bác sĩ chưa vào" (D-30):
  `isStaffParticipant` (vai trò ký trong token `doctor`/`nurse`/`head`) và `doctorWait` trong
  `packages/core/src/caregiver-room.ts`: chưa có nhân viên khoa → "Bác sĩ chưa vào phòng" + thời gian chờ; từ đúng
  `fallbackAfterMs` hiện khối "Bác sĩ vẫn chưa vào phòng" + đường dự phòng; đếm lại từ lúc nhân viên cuối cùng rời.
  `DOCTOR_WAIT_UNAPPROVED` là giá trị tạm, **chưa duyệt — chờ khoa** (D-30; không ghi số trong tài liệu).
- Camera/micro bị chặn (`onMediaDeviceFailure`): hướng dẫn mở quyền trong Cài đặt + nút "Mở Cài đặt"
  (`Linking.openSettings`) + đường dự phòng; không ngắt cuộc gọi.
- Người trong phòng (D-21, D-35): `roomParticipant` của M4-L10 (tên, vai trò, căn cứ truy cập).
- Không ghi hình (không egress); không nhãn E2EE (D-28, HZ-65). Câu chữ: đề xuất, chờ PO + khoa. Ký duyệt chờ CSO + khoa
  (gate trước UAT M7).

## Success Criteria

1. `packages/core/src/caregiver-room.test.ts`: dự phòng ẩn ở `fallbackAfterMs − 1 ms`, hiện ở đúng `fallbackAfterMs`
   (mặc định và cấu hình khác); có nhân viên → `withStaff`; giờ máy lùi không ra thời gian âm; vai trò nhân viên từ
   attributes, `caregiver`/`admin`/lạ/thiếu/tên kế thừa (`toString`) không tính.
2. Kiểm tay Expo web (8082) với stack `-p m4test` (API 23200), người chăm sóc tổng hợp `0900000401`: nút "Vào phòng"
   của lịch video `daXacNhan` trong cửa sổ mở route phòng; đầu phòng họ tên + ngày sinh + mã + dòng khẩn cấp; web hiện
   màn dự phòng, không gọi `video-token`; id mock `a1` (400) và lịch của hồ sơ khác (404) → màn lỗi + dự phòng;
   `?ben=staff` vẫn là phòng mock. Ảnh `m4-shots/l11-*.png`.
3. `expo prebuild --no-install` và `expo export --platform android` thành công (thư mục sinh ra đã xóa).
4. HAZARD-LOG 1.35 (HZ-02, HZ-63, HZ-64 cột biện pháp), PROTOTYPE-GAPS 1.21 (GAP-36 phần app, không đóng), TECH-STACK
   1.18; trạng thái hazard giữ nguyên.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Chưa kiểm (cần máy thật — ghi trong PR)

Build native `expo run:android`/`run:ios`; gọi hai chiều web (M4-L10) ↔ app trên một máy Android thật; lặp lại với
client ép relay qua TURN; quyền camera/micro bị từ chối trên máy; "bác sĩ chưa vào" và dự phòng sau độ trễ trên máy.

## Out of Scope (Deferred)

App nhân viên (`?ben=staff`, FR-1704); E2EE (L13); TURN/TLS và kiểm lãnh thổ VN (L15, OQ-028); id ứng dụng chính thức
theo tài khoản store của BV (D-14).
