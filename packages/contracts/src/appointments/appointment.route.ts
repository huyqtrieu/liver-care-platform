import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { patientParamsSchema } from '../patients/patient.schema'
import { registry } from '../registry'
import {
  appointmentCreateBodySchema,
  appointmentDetailSchema,
  appointmentListQuerySchema,
  appointmentListSchema,
  appointmentParamsSchema,
  appointmentSchema,
  appointmentTransitionBodySchema,
  livekitWebhookEventSchema,
  patientAppointmentListSchema,
  videoTokenBodySchema,
  videoTokenSchema,
} from './appointment.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ 'application/json': { schema } })
const unauth = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).')
const notFound = err('Không có lịch hẹn hoặc ngoài phạm vi (NOT_FOUND — OQ-083, D-07).')

registry.register('Appointment', appointmentSchema)

registry.registerPath({
  method: 'get',
  path: '/appointments',
  summary: 'Danh sách lịch hẹn trong phạm vi',
  description:
    'FR-602 (M4, D-12): nhân viên (`appointment:manage`) đọc lịch hẹn của người bệnh trong phạm vi. `patient.displayName` ' +
    'là tên thẻ hoặc chỉ mã người bệnh (tối thiểu PHI — đề xuất, chờ review-clinical). Lọc `status`, `from`, `to` (UTC).',
  tags: ['Appointments'],
  security: bearerAuth,
  request: { query: appointmentListQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Theo giờ hẹn, `{data, pagination}`.', content: json(appointmentListSchema) },
    400: err('Tham số sai hoặc tham số lạ (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `appointment:manage` (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/patients/{id}/appointments',
  summary: 'Lịch hẹn của một người bệnh',
  description:
    'FR-601 (M4, D-12): ai có `record:read` trên hồ sơ, gồm người chăm sóc đã liên kết. `bookedByMe`: người gọi là ' +
    'người đặt lịch (M4-L9, D-22 — app ẩn nút hủy `choXacNhan` khi không phải người đặt; server vẫn quyết).',
  tags: ['Appointments'],
  security: bearerAuth,
  request: { params: patientParamsSchema, query: appointmentListQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Theo giờ hẹn, `{data, pagination}`.', content: json(patientAppointmentListSchema) },
    400: err('Tham số sai hoặc tham số lạ (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `record:read` (SCOPE_DENIED).'),
    404: err('Không có hồ sơ hoặc ngoài phạm vi (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/appointments/{id}',
  summary: 'Một lịch hẹn',
  description:
    'FR-602, FR-1302 (M4, D-12, D-38): `record:read` trên hồ sơ của lịch. Kèm họ tên đầy đủ + ngày sinh để hiện ở đầu ' +
    'phòng gọi (hai định danh).',
  tags: ['Appointments'],
  security: bearerAuth,
  request: { params: appointmentParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Lịch hẹn.', content: json(appointmentDetailSchema) },
    401: unauth,
    403: err('Không có `record:read` (SCOPE_DENIED).'),
    404: notFound,
  },
})

registry.registerPath({
  method: 'post',
  path: '/appointments',
  summary: 'Tạo lịch hẹn',
  description:
    'FR-601, FR-602 (SRS 4.1a): người chăm sóc (`appointment:request`) hoặc nhân viên (`appointment:manage`) tạo lịch ' +
    '`choXacNhan`. Ghi audit; phát `appointment.statusChanged.v1` với trạng thái cũ `null`. Gửi lại đúng ' +
    'lịch mình đã đặt và còn mở (cùng người bệnh, giờ, loại, hình thức, lý do) thì trả lịch đó, không tạo lịch thứ hai.',
  tags: ['Appointments'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema, body: { content: json(appointmentCreateBodySchema) } },
  responses: {
    201: { description: 'Lịch mới.', content: json(appointmentSchema) },
    400: err('Body sai (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có quyền đặt lịch (SCOPE_DENIED).'),
    404: err('Không có hồ sơ hoặc ngoài phạm vi (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/appointments/{id}/status',
  summary: 'Chuyển trạng thái lịch hẹn',
  description:
    'FR-601 (SRS 4.1a, D-08): xác nhận, hoàn tất, hủy theo ma trận từ × đến × quyền. Nhân viên hủy phải có `reason`. ' +
    'Gửi `version` đọc lần cuối. Ghi audit; phát `appointment.statusChanged.v1`.',
  tags: ['Appointments'],
  security: bearerAuth,
  request: {
    params: appointmentParamsSchema,
    headers: activityHeaderSchema,
    body: { content: json(appointmentTransitionBodySchema) },
  },
  responses: {
    200: { description: 'Lịch sau khi chuyển.', content: json(appointmentSchema) },
    400: err('Body sai hoặc nhân viên hủy thiếu lý do (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có quyền chuyển này (SCOPE_DENIED).'),
    404: notFound,
    409: err(
      'Chuyển không có trong SRS 4.1a hoặc `hoanTat` trước giờ hẹn (INVALID_TRANSITION); lệch `version` (VERSION_CONFLICT).',
    ),
  },
})

registry.registerPath({
  method: 'post',
  path: '/appointments/{id}/video-token',
  summary: 'Token vào phòng video',
  description:
    'FR-1302 (M4, D-04, D-05): `video:join` trên hồ sơ. Chỉ lịch `daXacNhan`, hình thức `video`, trong cửa sổ quanh giờ ' +
    'hẹn theo giờ server (SRS 6.8). Phòng `appt-{id}`; identity LiveKit = `{accountId}:{deviceId}`. Ghi audit.',
  tags: ['Appointments'],
  security: bearerAuth,
  request: {
    params: appointmentParamsSchema,
    headers: activityHeaderSchema,
    body: { content: json(videoTokenBodySchema) },
  },
  responses: {
    200: { description: 'Token LiveKit.', content: json(videoTokenSchema) },
    400: err('Body sai (VALIDATION_FAILED).'),
    401: unauth,
    403: err(
      'Ngoài cửa sổ, chưa `daXacNhan` hoặc không phải `video` (VIDEO_WINDOW_CLOSED, details `[{path: "reason", code}]` ' +
        '`early`/`late`/`notConfirmed`/`notVideo`); không có `video:join` hoặc thiết bị khác của cùng tài khoản đang ' +
        'trong phòng (SCOPE_DENIED, `otherDevice`; cấu hình VIDEO_SECOND_DEVICE, OQ-091).',
    ),
    404: notFound,
    503: err('Chưa cấu hình LiveKit hoặc không hỏi được LiveKit ai đang trong phòng (SERVICE_UNAVAILABLE).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/video/livekit-webhook',
  summary: 'Webhook LiveKit: audit vào/rời phòng',
  description:
    'FR-1302 (M4-L7b, D-36): LiveKit server gọi, không dùng access token. Xác thực bằng chữ ký LiveKit: header ' +
    '`Authorization` là JWT ký bằng LIVEKIT_API_KEY/SECRET, claim `sha256` = SHA-256 base64 của raw body ' +
    '(`WebhookReceiver`). Route công khai là SRS deviation FR-1006 (C-20), chờ BA + PO. `participant_joined`/' +
    '`participant_left` của phòng `appt-{id}` → audit `video.participantJoined`/`video.participantLeft`; sự kiện ' +
    'khác hoặc phòng khác → 200, không ghi. Sự kiện gửi lại (cùng `id`) chỉ ghi một lần.',
  tags: ['Appointments'],
  security: [],
  request: { body: { content: { 'application/webhook+json': { schema: livekitWebhookEventSchema } } } },
  responses: {
    200: { description: 'Đã nhận (đã ghi, bỏ qua hoặc trùng).' },
    401: err(
      'Thiếu hoặc sai chữ ký (AUTH_REQUIRED, details `[{path: "reason", code: "webhookSignature"}]`); không ghi gì.',
    ),
    503: err('Chưa cấu hình LiveKit (SERVICE_UNAVAILABLE).'),
  },
})
