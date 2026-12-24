# Spec: M4-L9 — App người chăm sóc: đặt, xem và hủy lịch — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L9"; SRS 4.1a, FR-602 (phần M4), FR-601, FR-1302,
FR-1504; D-17, D-22, D-23, D-31, D-34, D-37; GAP-35 (phần app người chăm sóc), GAP-28; HZ-63, HZ-66.

## Thiết kế

- Chỉ khi app build có `EXPO_PUBLIC_API_BASE_URL` (M2-L5, đăng nhập OTP thật — D-34); bản mock giữ nguyên đường mock
  (`packages/core/src/api.ts` không đổi). App nhân viên `/staff/appointments` không đổi (FR-1704 sau M5).
- Client mobile (`apps/mobile/src/lib/api/client.ts`): mỗi response đọc header `Date` → `clockOffsetMs` (L3), giữ độ lệch
  cuối, lộ qua `serverClockOffset()` (D-31). API thêm `exposedHeaders: ['Date']` vào CORS để Expo web đọc được.
- Client domain `apps/mobile/src/lib/api/appointments.ts`: `patientAppointments(id)` (100 đầu, `shortcut`),
  `bookAppointment(body)`, `transitionAppointment(id, {to, reason?, version})`.
- Contract (additive): item của `GET /v1/patients/:id/appointments` thêm `bookedByMe: boolean` (`created_by` = người gọi)
  để app ẩn nút hủy `choXacNhan` khi không phải người đặt (D-22); server vẫn quyết. OpenAPI sinh lại.
- `packages/core/src/caregiver-appointments.ts` (`node --test`):
  - `caregiverJoinButton(a, offsetMs, deviceNow)` → `{show, enabled}`: chỉ `daXacNhan` + `video`; độ lệch chưa biết →
    hiện và bật (server trả `VIDEO_WINDOW_CLOSED`); có độ lệch → `videoWindow` với `now` = giờ máy + độ lệch: mở → bật,
    `early` → hiện nhưng tắt (dòng "mở trước giờ hẹn 10 phút"), `late` → ẩn.
  - `caregiverCanCancel(a, level, offsetMs, deviceNow, rules?)`: `allowedTransitions` với quyền theo mức liên kết
    (`full` → `appointment:request`; `view` không đặt/hủy — FR-1504), `isBooker = bookedByMe`, `now` theo giờ server.
- Màn `patient/record/appointments.tsx` (`RealAppointments`): hồ sơ thật từ `GET /v1/me/records` (chip khi nhiều hồ sơ);
  danh sách sắp tới / đã qua và đã hủy theo giờ server; `ApptRow` thêm prop `vn` (giờ + chip ngày theo giờ Việt Nam,
  nhãn cho mọi trạng thái), `join`, `onJoin`; lịch hủy hiện lý do hủy; đặt lịch (loại, hình thức, ngày + giờ Việt Nam qua
  `vnInstant`; không chặn loại × hình thức — D-37) → `choXacNhan`; "Hủy lịch" hỏi lại, lý do không bắt buộc, gửi
  `version`; lỗi qua `appointmentWriteError` (409 tải lại). Liên kết `view`: không có nút đặt/hủy, có dòng giải thích,
  vẫn thấy "Vào phòng". Bộ chọn ngày của form đặt lịch tính theo ngày Việt Nam ở cả bản mock (trùng hành vi cũ trên máy
  ở múi giờ Việt Nam).
- Màn chính (thẻ lịch sắp tới, dòng tóm tắt) và hồ sơ (dòng Lịch hẹn kèm trạng thái) đọc API cho hồ sơ thật đầu tiên
  (`shortcut` tới khi bộ chọn hồ sơ chuyển sang API — GAP-28).
- "Vào phòng": phòng gọi trên app là L11, nên bấm nút hiện thông báo "phòng chưa mở ở bản này" kèm hướng dẫn khám trực
  tiếp/gọi khoa và 115 (`videoDeniedMessage(null).fallback`); không mở màn P0 (đọc mock theo id).

## Success Criteria

1. `caregiver-appointments.test.ts`: nút ẩn khi không `daXacNhan`/`video`; mép −10:00/−10:01, +60:00/+60:01; lệch ±15
   phút ở hai mép; độ lệch chưa biết → bật; hủy: `view` không, `choXacNhan` chỉ người đặt, `daXacNhan` trước giờ hẹn
   theo giờ server (cả lệch 15 phút) và hạn chót cấu hình 2 giờ hai phía; trạng thái kết thúc không hủy.
2. `appointments-write.test.mjs` (D-22): danh sách theo người bệnh trả `bookedByMe` đúng cho người đặt / người khác.
3. Kiểm tay Expo web (8082) với stack `-p m4test`: người chăm sóc `full` đặt lịch → `choXacNhan`, thấy ở
   `/doctor/appointments`; hủy lịch mình đặt; liên kết `view` không có nút đặt/hủy, thấy "Vào phòng"; lịch `daXacNhan`
   video trong cửa sổ có nút bật; giờ Việt Nam; ảnh `m4-shots/l9-*.png` (dữ liệu tổng hợp).
4. HAZARD-LOG 1.32 (HZ-63, HZ-66 cột biện pháp), PROTOTYPE-GAPS 1.19 (GAP-35 phần app người chăm sóc — đã hiện thực, chờ
   CSO, không đóng vì gắn HZ-66; GAP-28). Ký duyệt chờ CSO + khoa.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh; toàn bộ `test:int` xanh.

## Out of Scope (Deferred)

Phòng gọi trên app và token video (L11); nhắc lịch, thông báo bên còn lại (M5); app nhân viên (FR-1704); bộ chọn hồ sơ
thật dùng chung cho mọi màn (GAP-28); phân trang danh sách lịch của một hồ sơ (100 đầu).
