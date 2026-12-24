# Spec: M4-L7a — Token video theo lịch hẹn (API) — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L7a"; SRS FR-1302, FR-1301, 6.7, 6.8; D-04,
D-05, D-06, D-15, D-18, D-21, D-32, D-35; HZ-63, HZ-64; GAP-36. Contract từ M4-L1, cửa sổ/TTL từ M4-L3, env LiveKit
từ M4-L4, module từ M4-L5/L6.

## Thiết kế

- `POST /v1/appointments/:id/video-token` (200) trong module `appointments`, `@RequirePerm('video:join')`, body
  `{deviceId: uuid}` strict (D-04), response `{token, url, roomName, expiresAt}` theo `videoTokenSchema`, header
  `Cache-Control: no-store`.
- Thứ tự: `livekitConfig(env)` trước (thiếu biến → 503 `SERVICE_UNAVAILABLE`, D-32); rồi lịch + thẻ người bệnh qua
  facade `patients`; `can(me, 'video:join', patient, giờ DB)` sai hoặc lịch không có → 404 `NOT_FOUND` (D-07). Admin bị
  guard chặn → 403. Break-glass còn hạn và `head` nhóm khác → 200 (D-35); grant hết hạn/thu hồi, liên kết `revoked` → 404.
- Căn cứ truy cập (D-35) tính trong `appointments` từ `me` (kết quả `loadMe`/`loadLinks` của guard, đọc lại mỗi
  request), không sửa `packages/core/src/access.ts`: người chăm sóc → `caregiver`; nhân viên trong nhóm của người bệnh →
  `team`; `head` ngoài nhóm → `head`; còn lại (doctor/nurse qua grant) → `breakGlass`. `onCall` thêm ở M5 (OQ-033).
- Cửa sổ (D-05) bằng `videoWindow` của L3 với đồng hồ server `platform/clock` (seam test đã có, dùng chung với hạn
  phiên); từ chối → 403 `VIDEO_WINDOW_CLOSED`, `details = [{path: 'reason', code, message}]`, `code` ∈
  `early`/`late`/`notConfirmed`/`notVideo`.
- TTL (D-06): `videoTokenExpiry` với `VIDEO_TOKEN_MAX_MIN` (120) và `VIDEO_TOKEN_AFTER_WINDOW_MIN` (60) trong `env.ts`
  và `.env.example` — giá trị tạm, chưa duyệt (OQ-090). Biên cửa sổ −10/+60 giữ theo SRS 6.8 (OQ-050 đã đóng). `ttl`
  làm tròn xuống giây vì LiveKit tính `exp` từ giờ của chính nó; `expiresAt` = giờ cấp + `ttl`.
- Token `livekit-server-sdk` (`AccessToken`, chỉ ký cục bộ): identity `{accountId}:{deviceId}`, grant `roomJoin` +
  `room = appt-{id}`, `canUpdateOwnMetadata: false`; attributes `{accountId, role, accessBasis}`; không metadata; tên
  hiển thị = tên nhân viên, hoặc quan hệ của người chăm sóc (`Mẹ`, `Bản thân`) vì tên tài khoản "Bản thân" là tên trẻ.
- E2EE: trường `e2ee` luôn vắng ở L7a; sinh/trả khóa theo D-18 thuộc L13 (sau cờ `VIDEO_E2EE_ENABLED`).
- Audit: action `appointment.videoToken`, category `view`, `targetId` = id lịch, `patientId` khi lịch có; `reason`
  = `basis:<căn cứ>` khi cấp, `basis:<căn cứ>:<reason>` khi từ chối vì cửa sổ; 404 ghi `denied` không có căn cứ.
  `detail` không mở rộng (lựa chọn của L6). Token không bao giờ vào log/audit.
- Gọi lại trong cửa sổ cấp token mới. Không gọi API server LiveKit (thiết bị thứ hai D-20, đóng phòng: L7c).

## Success Criteria

1. `apps/api/test/int/video-token.test.mjs`: nurse/doctor/head cùng nhóm (`team`), `head` nhóm khác (`head`),
   break-glass còn hạn (`breakGlass`), người chăm sóc `full`/`view`/"Bản thân" (`caregiver`) → 200; token giải mã đúng
   identity, room, attributes, không `canUpdateOwnMetadata`, không metadata, không tên/mã/ngày sinh/id người bệnh;
   `Cache-Control: no-store`; admin → 403; ngoài nhóm, grant hết hạn/thu hồi, liên kết `revoked`, người bệnh khác, id
   không có → 404; biên −10:00/+60:00 → 200, −10:01 → `early`, +60:01 → `late`; `choXacNhan`/`huy`/`hoanTat` →
   `notConfirmed`, `trucTiep` → `notVideo`; TTL hai nhánh `min` (7200 s ở −10 phút, 5400 s ở +30 phút); thiếu từng biến
   LiveKit → 503; body sai → 400; audit kiểm nội dung.
2. `apps/api/test/livekit-env.test.mjs`: mặc định và kiểm giá trị env D-06.
3. `authz-matrix` ghim route với `['video:join']`; toàn bộ `test:int` xanh.
4. HAZARD-LOG 1.29 (HZ-63, HZ-64), PROTOTYPE-GAPS 1.17 (GAP-36 phần API, chưa đóng), TECH-STACK 1.16
   (`livekit-server-sdk`); trạng thái giữ nguyên; ký duyệt chờ CSO + khoa.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Thiết bị thứ hai, đóng phòng, gỡ người (L7c); webhook vào/rời phòng (L7b); khóa E2EE (L13); UI phòng (L10, L11);
căn cứ `onCall` (M5, OQ-033); giới hạn số người trong phòng (OQ-092).
