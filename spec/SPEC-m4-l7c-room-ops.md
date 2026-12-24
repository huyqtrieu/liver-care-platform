# Spec: M4-L7c — Thao tác phòng LiveKit: thiết bị thứ hai, đóng phòng, gỡ người (API) — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L7c"; SRS FR-1302; D-11, D-20, D-32, D-33;
OQ-091, OQ-093; HZ-51, HZ-63, HZ-64. Token, identity `{accountId}:{deviceId}` và attributes từ M4-L7a; env LiveKit từ
M4-L4.

## Thiết kế

- Client: `RoomServiceClient` của `livekit-server-sdk` (đã có, không thêm dependency), qua provider token
  `ROOM_SERVICE` (`video-rooms.ts`) — hàm dựng client từ env hiện tại mỗi lần gọi (`livekitConfig`: thiếu biến → 503
  lúc dùng, không lỗi lúc khởi động; `failover: false` vì chỉ dùng cho LiveKit Cloud). Test trỏ `LIVEKIT_URL` về stub
  HTTP (Twirp JSON) trong cùng tiến trình (`apps/api/test/int/livekit-stub.mjs`), không cần LiveKit thật.
- Provider `VideoRooms` (module `appointments`, export qua `index.ts` — facade D-33):
  - `otherDeviceIn(aid, accountId, deviceId)`: `listParticipants("appt-{aid}")`, có participant với attribute
    `accountId` trùng mà identity khác `{accountId}:{deviceId}` → true. Lỗi gọi LiveKit → 503 `SERVICE_UNAVAILABLE`
    (đóng). Phòng chưa có → LiveKit trả danh sách rỗng (đã kiểm với container v1.9).
  - `closeRoom(aid)`: `deleteRoom("appt-{aid}")`; `not_found` (phòng chưa mở hoặc đã đóng) tính là xong.
  - `removeParticipant(patientId, accountId)`: lấy mọi lịch hình thức `video` của người bệnh (kể cả lịch đã
    `huy`/`hoanTat` mà đóng phòng lỗi), `listRooms` theo tên `appt-{aid}` để chỉ lấy phòng đang mở, mỗi phòng
    `listParticipants` rồi `removeParticipant` mọi identity bắt đầu bằng `{accountId}:`; trả số người đã gỡ. Không kiểm
    lại quyền: bên gọi kiểm `can('video:join', patientId)` trước, chỉ gỡ khi không còn căn cứ (đề xuất, chờ OQ-093).
    **M4 không gọi facade** (D-33): đường thu hồi M2 không nối.
- Thiết bị thứ hai (D-20) trong `videoToken`, sau kiểm phạm vi và cửa sổ, trước khi ký token: biến
  `VIDEO_SECOND_DEVICE` (`deny` | `allow`, mặc định `deny`, chưa duyệt — OQ-091). `deny` + thiết bị khác của cùng tài
  khoản còn trong phòng → 403 `SCOPE_DENIED`, `details = [{path: 'reason', code: 'otherDevice'}]`, audit
  `appointment.videoToken` `denied` với `reason = basis:<căn cứ>:otherDevice`. `allow` → không hỏi LiveKit, hai thiết
  bị cùng ở trong phòng (identity khác nhau, không đá nhau). Giới hạn đã biết (D-20): hai thiết bị xin cùng lúc đều
  qua; thiết bị vừa rớt mạng còn tính tới khi LiveKit hết thời gian chờ.
- Đóng phòng (D-11) trong `transition`: sau khi transaction commit, lịch hình thức `video` vừa sang `huy`/`hoanTat` →
  `closeRoom`. Lỗi → vẫn trả 200 (trạng thái đã lưu), log cảnh báo câu cố định (không id, không PHI), audit
  `video.roomCloseFailed` category `edit`, outcome `denied` (thao tác không có hiệu lực), actor = người chuyển trạng
  thái, `targetId` = id lịch, không `patientId`/lý do. Không thử lại (TRD quyết). Thiếu env LiveKit → bỏ qua (API chưa
  cấp token nào nên không có phòng). Lịch `trucTiep` không gọi LiveKit.
- Contract: chỉ sửa mô tả 403/503 của `POST /appointments/{id}/video-token` (OpenAPI sinh lại); reason `otherDevice` đã
  có từ L1.
- Env: `VIDEO_SECOND_DEVICE` thêm vào `env.ts` + `.env.example` (D-32).

## Success Criteria

1. `apps/api/test/int/video-room-ops.test.mjs` (stub LiveKit): mặc định `deny`; thiết bị khác của cùng tài khoản trong
   phòng → 403 `SCOPE_DENIED` + `otherDevice` + audit; cùng thiết bị vào lại → 200; tài khoản khác → 200; thiết bị đầu
   rời → thiết bị khác 200; `allow` → 200, không gỡ ai; `ListParticipants` lỗi → 503; `huy` và `hoanTat` gọi
   `DeleteRoom` đúng phòng, phòng chưa mở không ghi audit lỗi, lịch `trucTiep` không gọi LiveKit; `DeleteRoom` lỗi → 200,
   trạng thái + `version` đã lưu, một audit `video.roomCloseFailed` chỉ có id lịch; `removeParticipant` gỡ ba thiết bị
   của tài khoản trong hai phòng của người bệnh, tài khoản khác và phòng người bệnh khác giữ nguyên, không tra phòng
   người bệnh khác; `closeRoom` hai lần không lỗi.
2. `video-token.test.mjs` (L7a) trỏ `LIVEKIT_URL` về stub; toàn bộ `test:int` xanh.
3. Kiểm thật với container `livekit/livekit-server:v1.9` (127.0.0.1, `--dev`) và `livekit-cli room join`: phòng chưa có
   → `listParticipants` rỗng; thiết bị khác cùng tài khoản → true, cùng thiết bị/tài khoản khác → false; `deleteRoom`
   ngắt người trong phòng (`ROOM_DELETED`), gọi lại trên phòng đã xóa không lỗi; `removeParticipant` gỡ hai thiết bị,
   tài khoản khác ở lại.
4. HAZARD-LOG 1.34 (biện pháp HZ-51, HZ-63, HZ-64); trạng thái giữ nguyên; ký duyệt chờ CSO + khoa.
5. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Gọi `removeParticipant` từ đường thu hồi liên kết/grant/rút khỏi nhóm (OQ-093, D-33); thử lại `deleteRoom` lỗi (TRD);
khóa chống hai thiết bị xin token cùng lúc (giới hạn D-20); chọn giá trị `deny`/`allow` (OQ-091, PO + khoa).
