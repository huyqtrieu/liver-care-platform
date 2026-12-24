import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  notificationDetailSchema,
  notificationListQuerySchema,
  notificationListSchema,
  notificationParamsSchema,
} from './notification.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })

registry.registerPath({
  method: 'get',
  path: '/me/notifications',
  summary: 'Hộp thông báo của người chăm sóc',
  description:
    'M5-L16b (FR-1208, D-26): thông báo của chính người gọi, mới nhất trước, kèm số chưa đọc. Không có tên người bệnh hay ' +
    'nội dung. Nhân viên nhận danh sách rỗng: cảnh báo của họ ở `GET /alerts`.',
  tags: ['Notifications'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema, query: notificationListQuerySchema },
  responses: {
    200: { description: 'Danh sách.', ...json(notificationListSchema) },
    400: err('Cursor không hợp lệ (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập (AUTH_REQUIRED).'),
    403: err('Không có `record:read` (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/me/notifications/{id}/open',
  summary: 'Mở một thông báo',
  description:
    'M5-L16b: trả hồ sơ và đối tượng của thông báo, đánh dấu đã đọc, ghi audit. Thông báo của người khác, không tồn tại ' +
    'hoặc hồ sơ không còn trong phạm vi đều trả 404 (FR-1208, HZ-51). Nhân viên gọi khi bấm push (M5-L18).',
  tags: ['Notifications'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema, params: notificationParamsSchema },
  responses: {
    200: { description: 'Thông báo và nơi cần mở.', ...json(notificationDetailSchema) },
    401: err('Chưa đăng nhập (AUTH_REQUIRED).'),
    403: err('Không có `record:read` (SCOPE_DENIED).'),
    404: err('Không mở được (NOT_FOUND).'),
  },
})
