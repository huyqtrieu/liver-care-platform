# Spec: M4-L7b — Audit vào/rời phòng qua webhook LiveKit (API) — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L7b"; SRS FR-1302, FR-1006; D-32, D-36; C-20
(SRS deviation FR-1006); HZ-64; OQ-053. Token, identity và attributes từ M4-L7a; env LiveKit từ M4-L4.

## Thiết kế

- Contract trước: `authFailureReasonSchema` thêm `webhookSignature`; `livekitWebhookEventSchema` (chỉ để mô tả các
  trường API đọc, `looseObject`); route `POST /video/livekit-webhook` trong OpenAPI với `security: []` và mô tả chữ ký
  (JWT ký bằng LIVEKIT_API_KEY/SECRET, claim `sha256` của raw body). Test OpenAPI thêm route vào danh sách công khai.
- Raw body: `configureApp` (`app.setup.ts`, dùng chung `main.ts` và test HTTP) gọi
  `app.useBodyParser('raw', { type: 'application/webhook+json' })` — content type LiveKit gửi — nên body là `Buffer`
  đúng byte đã ký. Không thêm dependency (parser có sẵn trong `@nestjs/platform-express`). `configureApp` nhận
  `NestExpressApplication`.
- Route `@Public()` trong `AppointmentsController`, `@HttpCode(200)`, không body trả về. Test quét route
  (`auth-guard.test.mjs`) thêm route vào danh sách công khai, lý do "chữ ký LiveKit — SRS deviation FR-1006 (C-20)".
- Thứ tự trong `AppointmentsService.livekitWebhook`: `livekitConfig(env)` (thiếu biến → 503, trước mọi kiểm chữ ký —
  D-32, không thêm biến); body không phải `Buffer` hoặc `WebhookReceiver.receive` lỗi (thiếu header, sai khóa, `sha256`
  không khớp/không có) → 401 `AUTH_REQUIRED`, `details = [{path: 'reason', code: 'webhookSignature'}]` (dùng
  `authRequired` của facade `identity`), không ghi gì.
- Chỉ `participant_joined` → `video.participantJoined` và `participant_left` → `video.participantLeft`. Sự kiện khác →
  200, không ghi. Phòng khác mẫu `appt-{uuid}`, identity khác mẫu `{uuid}:{uuid}` hoặc thiếu `id` sự kiện → 200, không
  ghi, log cảnh báo chỉ có tên sự kiện (không id, không tên, không payload).
- Audit qua `platform/audit.record(tx)`: category `view` (như L7a), outcome `ok`; actor = id tài khoản từ identity,
  `kind` `patientUser` khi attribute `role = caregiver`, còn lại `staff`, `role` từ attributes; `device` = id thiết bị;
  `targetId` = id lịch; `patientId` khi lịch có; `reason = basis:<accessBasis>` (thiếu → `basis:unknown`). Thời điểm
  là lúc API nhận (`at` của `audit_events`); LiveKit gửi gần thời gian thực. Không tên, không token, không PHI.
- Chống ghi trùng (LiveKit gửi lại): bảng `video_webhook_events` (module `appointments` sở hữu, migration
  `0016_video_webhook_events.sql` (0013 trước rebase lên M3) sinh bằng drizzle-kit), khóa chính `event_id`; `INSERT … ON CONFLICT DO NOTHING
  RETURNING` cùng transaction với audit — trùng thì bỏ qua, audit lỗi thì rollback cả hai để lần gửi lại vẫn ghi được.
  Không tra `audit_events` (ADR-017). Bảng chưa có retention (ghi chú `shortcut:` trong `schema.ts`).

## Success Criteria

1. `apps/api/test/int/livekit-webhook.test.mjs` (chữ ký tạo như LiveKit: `AccessToken` + `sha256` base64 của body):
   joined rồi left có chữ ký → hai dòng audit đủ actor/role/device/`targetId`/`patientId`/`basis:team`; identity người
   chăm sóc → `patientUser`; cùng sự kiện gửi hai lần và hai lần đồng thời → một dòng mỗi sự kiện; phòng `lobby`,
   `appt-…-x`, `appt-not-a-uuid`, identity thiếu thiết bị hoặc thiết bị không phải uuid, `room_started`,
   `track_published` → 200, không ghi; thiếu chữ ký, chuỗi rác, sai secret, chữ ký của body khác, token không có
   `sha256`, gửi `application/json` → 401 `webhookSignature`, không ghi audit và không ghi bảng dedupe; thiếu từng biến
   LiveKit → 503 dù có hay không có chữ ký.
2. `packages/contracts`: test `webhookSignature` thuộc enum; OpenAPI sinh lại, route nằm trong danh sách công khai.
3. `auth-guard.test.mjs` danh sách công khai có route; toàn bộ `test:int` xanh.
4. HAZARD-LOG 1.31 (HZ-64 biện pháp L7b); trạng thái giữ nguyên; ký duyệt chờ CSO + khoa; pháp chế (OQ-053).
5. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Log cảnh báo "đã cấp token mà không thấy `participant_joined`" (tồn dư HZ-64, đề xuất, chờ CSO + khoa); xóa dòng cũ
của `video_webhook_events`; cấu hình URL webhook trên LiveKit (L4 đã trỏ); sửa SRS FR-1006 (BA + PO, C-20); thao tác
phòng (L7c).
