# Spec: M4-L1 — Contract lịch hẹn, token video và sự kiện — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L1"; SRS FR-601, FR-602, FR-1302, mục 4 và 4.1a;
D-04, D-05, D-10, D-12, D-38.

## Thiết kế

- `packages/contracts/src/appointments/appointment.schema.ts`: `Appointment` theo SRS 4 (`cancelledBy` = id tài khoản
  hủy, `with` = tên nhân viên, `version`); dòng danh sách nhân viên kèm `patient: {id, code, displayName}`; một lịch kèm
  `patient: {id, code, fullName, dateOfBirth}` (D-38); query `.strict()` `status?`, `from?`, `to?`, `page`, `pageSize`;
  body tạo; body chuyển trạng thái `{to, reason?, version}` (`to` ∈ `daXacNhan`/`hoanTat`/`huy`); body token
  `{deviceId}` `.strict()`; response token `{token, url, roomName, expiresAt, e2ee?}` (`e2ee.key` theo đề xuất D-18, chỉ
  khi bật cờ — chờ OQ-029); enum `videoDeniedReasonSchema` (`early`/`late`/`notConfirmed`/`notVideo`/`otherDevice`),
  mã hóa ở `details: [{path: 'reason', code, message}]` của envelope lỗi có sẵn (D-05).
- Route OpenAPI: `GET /appointments`, `GET /patients/{id}/appointments`, `GET /appointments/{id}`, `POST /appointments`,
  `POST /appointments/{id}/status`, `POST /appointments/{id}/video-token`. Đường chuyển trạng thái do task này chọn
  (BRD không đặt tên). Webhook LiveKit thuộc L7b.
- Sự kiện `appointment.statusChanged.v1` (`@liver-care/contracts/events`): `{appointmentId, from: status | null, to}`,
  `strictObject`, không lý do, không dữ liệu lâm sàng (D-10).
- Không thêm mã lỗi mới.

## Success Criteria

1. `packages/contracts/test/appointments.test.mjs`: mẫu hợp lệ parse được; sự kiện tạo lịch có `from: null`; từ chối
   `to: null`, trạng thái ngoài enum, payload sự kiện có trường thừa; từ chối body token thiếu/sai `deviceId` hoặc có
   trường thừa; từ chối query có tham số lạ.
2. `openapi.json` sinh lại khớp route; `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Route webhook (L7b); cờ và trường E2EE chốt ở L12/L13; nối API (L5–L7c).
