# Spec: M4-L13 — E2EE sau cờ: API và web — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L13"; SRS FR-1303; ADR-018 (ARCHITECTURE mục 10,
đề xuất — chờ OQ-029); D-13, D-15, D-18, D-19, D-28; HZ-65; GAP-34 (SRS deviation, không đóng). Contract `e2ee` từ M4-L1,
cờ + kiểm env từ M4-L4, token từ M4-L7a, phòng web từ M4-L10.

## Thiết kế

- Cờ `VIDEO_E2EE_ENABLED` (L4: mặc định `false`, production từ chối `true` tới khi OQ-029 đóng). Client không có cờ riêng,
  chỉ theo trường `e2ee` của response (D-15).
- Cờ tắt: `POST /v1/appointments/:id/video-token` như L7a — không trường `e2ee`, không sinh/lưu khóa.
- Cờ bật (D-18): sau đủ các kiểm của L7a (`video:join`, phạm vi, cửa sổ, thiết bị thứ hai), `videoRoomKey` trong module
  `appointments` (`video-keys.ts`) upsert một dòng ở bảng `video_e2ee_keys` (migration `0014`): `appointment_id` khóa
  chính, `key_enc` = bản mã `platform/crypto` (`FIELD_CRYPTO`, context `video_e2ee_keys.key_enc:<aid>`) của 32 byte
  `randomBytes` dạng base64url, `expires_at` = hạn token mới nhất. Một câu `INSERT … ON CONFLICT DO UPDATE`: còn hạn → giữ
  khóa cũ, đẩy `expires_at` lên `greatest`; quá hạn → thay khóa mới (khóa cũ không giao lại). Hai người vào cùng lúc vẫn
  nhận một khóa. Response thêm `e2ee: { key }`; khóa không vào JWT (grants/attributes/metadata), log, audit hay outbox.
- Hủy khóa: xóa trong transaction chuyển `huy`/`hoanTat`; worker gọi `purgeVideoRoomKeys` (facade `index.ts`) mỗi giờ cùng
  vòng purge outbox, xóa dòng có `expires_at <= now`. Khóa quá hạn có thể nằm trong DB tới một giờ nhưng không được giao.
- Web (`RealRoom.tsx`): khi response có `e2ee`, tạo `Room` với `encryption: { keyProvider: ExternalE2EEKeyProvider,
  worker: new Worker(new URL('livekit-client/e2ee-worker', import.meta.url)) }`, `setKey(chuỗi base64url)` (passphrase,
  PBKDF2 — dạng `livekit-client` khuyến nghị dùng chung giữa SDK, để mobile L14 khớp), `room.setE2EEEnabled(true)`, rồi mới
  gắn `LiveKitRoom` với `room` đó (không để `LiveKitRoom` tự tạo phòng trước rồi đổi). Lỗi bật mã hóa hoặc
  `onEncryptionError` → màn dự phòng như L10. Rời phòng/đổi token: ngắt phòng và `terminate` worker. Khóa chỉ trong bộ nhớ.
- Nhãn (D-28, HZ-65): `VIDEO_E2EE_LABEL` trong `packages/core/src/video-room.ts` (dùng lại ở L14) — "Mã hóa đầu cuối (thử
  nghiệm)" + "Hình và tiếng được mã hóa bằng khóa do máy chủ của bệnh viện cấp và lưu giữ." Chỉ hiện khi có `e2ee`; không
  nói hay ngụ ý server không đọc được media. Câu chữ đề xuất, chờ PO + khoa + pháp chế.
- Worker E2EE với Next 16 (D-13): Turbopack đóng gói `new Worker(new URL('livekit-client/e2ee-worker', …))` thành worker
  bootstrap + chunk; `next build` thành công và worker chạy trong trình duyệt (kiểm tay dưới). Không thêm dependency.

## Success Criteria

1. `apps/api/test/int/video-e2ee.test.mjs` (Postgres thật, LiveKit stub): cờ tắt → không `e2ee`, không dòng khóa; cờ bật →
   khóa base64url 43 ký tự = 32 byte, bác sĩ và người chăm sóc cùng một lịch nhận cùng khóa, lần vào lại cùng khóa, lịch
   khác khóa khác; `key_enc` không chứa khóa, giải mã đúng với context của lịch đó và lỗi với context lịch khác;
   `expires_at` = hạn token mới nhất; JWT (thô và đã giải mã), mọi dòng audit `appointment.videoToken`, outbox và toàn bộ
   log app (pino + Nest, `LOG_LEVEL=trace`, bắt ở fd 1/2) không chứa khóa; `hoanTat`/`huy` xóa khóa; khóa quá hạn bị thay
   khóa mới; `purgeVideoRoomKeys` giữ khóa ở hạn − 1 ms, xóa ở đúng hạn.
2. Hồi quy cờ tắt: `video-token.test.mjs` (L7a) vẫn khẳng định `e2ee` vắng; toàn bộ `test:int` xanh (36 tệp).
3. Kiểm tay (stack `-p m4test`, LiveKit profile `video`, Chrome headless, camera/micro tổng hợp như L10): cờ bật → bác sĩ +
   điều dưỡng gọi hai chiều (video giải mã 640x360 hai phía), nhãn hiện, cùng khóa, LiveKit server báo mọi track
   `encryption=GCM`, khóa không có trong `localStorage`/`sessionStorage`, log container api/web/LiveKit, audit; cờ tắt →
   không `e2ee`, không nhãn, không worker E2EE, track `encryption=NONE`, gọi hai chiều như L10. Ảnh `m4-shots/l13-*.png`.
4. HAZARD-LOG 1.36 (HZ-65 cột biện pháp; trạng thái giữ nguyên), PROTOTYPE-GAPS 1.22 (GAP-34 không đóng), ARCHITECTURE
   1.34 (ADR-018: tên bảng, cách dọn, dạng passphrase; trạng thái giữ nguyên), TECH-STACK 1.19 (worker build với Next 16);
   OQ-029 vẫn Mở. Ký duyệt chờ CSO + khoa; nhãn chờ pháp chế.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Mobile E2EE (L14); kiểm "server không giải mã được" với client thứ ba không có khóa và kiểm web ↔ mobile cùng khóa
(GAP-34, sau OQ-029); xoay khóa khi gỡ người (OQ-093, HZ-51); bật cờ ngoài dev/test (OQ-029).
