# Spec: M4-L10 — Phòng gọi web bằng LiveKit — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L10"; SRS FR-1301, FR-1302; D-04, D-21, D-28,
D-29, D-31, D-35, D-38; HZ-02, HZ-63, HZ-64, HZ-65; GAP-36 (phần web). Token từ M4-L7a, audit vào/rời từ M4-L7b,
thông điệp từ chối/cửa sổ từ M4-L3, chuyển `hoanTat` từ M4-L6, client domain lịch hẹn từ M4-L8.

## Thiết kế

- Chỉ khi đăng nhập thật (`REAL_AUTH`); bản demo giữ phòng mock (`MockRoom` trong cùng `page.tsx`, không đổi hành vi).
  `/doctor/appointments/[aid]` → `RealRoom` (`apps/web/components/appointments/RealRoom.tsx`), toàn màn hình như mock,
  tự `restore()` phiên, `IdleGuard` giữ nguyên.
- Dependency (D-13, chủ dự án duyệt thay tech lead 2026-12-24): `livekit-client` ^2.26.3, `@livekit/components-react`
  ^2.9.26 vào `apps/web`. Không thêm `@livekit/components-styles`: dùng `LiveKitRoom`, `useTracks`, `VideoTrack`,
  `useParticipants`, `useLocalParticipant`, `useConnectionState`, `RoomAudioRenderer` trong khung Tamagui.
- Client domain `apps/web/lib/client/appointments.ts`: `appointmentDetail(id)` (`GET /v1/appointments/:id`) và
  `videoToken(id, {deviceId})` (`POST .../video-token`) qua BFF. `deviceId` = UUID theo trình duyệt trong `localStorage`
  (`lc_video_device`, D-04). Token chỉ ở state React của phòng, không lưu storage, không log; BFF trả mọi reply kèm
  `Cache-Control: no-store`.
- Đầu phòng (D-38): họ tên đầy đủ, ngày sinh (dd/MM/yyyy), mã người bệnh từ `GET /v1/appointments/:id`; giờ hẹn giờ Việt
  Nam (`appointmentTimeVn`), trạng thái; dòng "Khẩn cấp: gọi 115 / gọi khoa <số>" từ `contacts` (`labels.ts`, HZ-02).
- Nút "Vào phòng" (D-31, theo yêu cầu task): `bff()` ghi độ lệch đồng hồ từ header `Date` của mỗi response
  (`clockOffsetMs` L3) → `serverNow()`; `videoWindow` trên giờ server quyết bật/tắt, cửa sổ đóng thì hiện thông điệp L3
  theo reason; chưa có độ lệch → bật, server quyết. Đọc lại mỗi 15 giây.
- Lỗi (HZ-63, D-29): token bị từ chối → `videoDeniedMessage` theo `details.reason` (`BffError.reason`), không reason
  (404, 503, mất mạng) → thông điệp chung; `LiveKitRoom` `onError`/`onDisconnected` (trừ khi tự rời) → "Không kết nối
  được"/"Mất kết nối" + nút "Vào lại phòng"; lịch không tìm thấy/ngoài phạm vi → màn lỗi. Mọi nhánh hiện hướng dẫn khám
  trực tiếp/gọi khoa (fallback L3), số khoa, câu "khoa sẽ gọi điện lại cho gia đình" (`VIDEO_CALLBACK_NOTE`).
  Camera/micro bị chặn → thông báo trong phòng, không ngắt.
- Trong phòng: video bên kia lớn, hình mình góc dưới; khi chưa ai khác vào: "Chưa có ai khác trong phòng" + hướng gọi
  điện cho gia đình/hẹn khám trực tiếp (không còn trạng thái chỉ camera bác sĩ + chờ). Bật/tắt micro, camera; "Rời
  phòng"; "Hoàn tất buổi khám" → `hoanTat` (M4-L6) chỉ hiện khi `allowedTransitions` cho phép trên giờ server; lỗi
  ghi qua `appointmentWriteError`, 409/404 tải lại lịch.
- Người trong phòng (D-21, D-35): `roomParticipant(name, attributes)` trong `packages/core/src/video-room.ts` → tên,
  vai trò (`roleLabel`), căn cứ truy cập (`team`/`head`/`breakGlass`/`caregiver`); thiếu/lạ → "Không rõ …" (không
  đọc thuộc tính kế thừa của object).
- E2EE (D-28, HZ-65): không hiện nhãn mã hóa nào; trường `e2ee` của token chưa dùng (L13).
- Câu chữ: đề xuất, chờ PO + khoa (D-28). Ký duyệt chờ CSO + khoa (gate trước UAT M7).

## Success Criteria

1. `packages/core/src/video-room.test.ts`: vai trò/căn cứ từ attributes; thiếu, lạ, và tên thuộc tính kế thừa
   (`toString`) ra "Không rõ".
2. Kiểm tay (stack `-p m4test` + LiveKit profile `video` bind 127.0.0.1, Chrome headless): danh sách có nút "Phòng
   khám video"; lịch chưa tới giờ → nút tắt + thông điệp `early` + dự phòng; id không có → màn lỗi + dự phòng; server từ
   chối (`notConfirmed`) → thông điệp + dự phòng; bác sĩ vào phòng một mình; điều dưỡng vào từ phiên web thứ hai → gọi
   hai chiều, danh sách 2 người kèm vai trò + "Nhóm điều trị"; dừng LiveKit giữa cuộc gọi → màn dự phòng; "Hoàn tất"
   ẩn trước giờ hẹn, sau giờ hẹn chuyển `hoanTat`; audit `appointment.videoToken` + `video.participantJoined/Left` có
   trong DB; `localStorage` chỉ có `lc_video_device`, log container không có token. Ảnh `m4-shots/l10-*.png`.
3. HAZARD-LOG 1.33 (HZ-02, HZ-63, HZ-64, HZ-65 cột biện pháp), PROTOTYPE-GAPS 1.20 (GAP-36 phần web, không đóng),
   TECH-STACK 1.17; trạng thái hazard giữ nguyên.
4. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Phòng mobile (L11); thiết bị thứ hai/đóng phòng/gỡ người (L7c); E2EE (L13); độ trễ cấu hình trước khi hiện dự phòng
"bác sĩ chưa vào" (D-30, phía người chăm sóc — L11); ghi chép buổi khám trong phòng thật (mock giữ, ghi chép thật thuộc
lát bệnh sử); trang web cho người chăm sóc (không có route web).
