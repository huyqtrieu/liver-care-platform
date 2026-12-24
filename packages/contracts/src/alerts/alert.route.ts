import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  alertDetailSchema,
  alertListQuerySchema,
  alertListSchema,
  alertParamsSchema,
  alertSchema,
  alertSummarySchema,
} from './alert.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ 'application/json': { schema } })
const unauth = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).')
const forbidden = err('Không có `alert:ack` (SCOPE_DENIED).')
const notFound = err('Không có cảnh báo hoặc ngoài phạm vi (NOT_FOUND — OQ-083).')

registry.register('DangerAlert', alertSchema)

registry.registerPath({
  method: 'get',
  path: '/alerts',
  summary: 'Cảnh báo Nguy hiểm trong phạm vi',
  description:
    'FR-1207, FR-1702 (M5 D-03): `open` trước, rồi chờ lâu nhất trước (OQ-103). Mở danh sách ghi audit; request ' +
    '`X-Activity: passive` ghi nhiều nhất một lần mỗi 15 phút (đề xuất, chờ CNTT BV).',
  tags: ['Alerts'],
  security: bearerAuth,
  request: { query: alertListQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: '`{data, pagination}`.', content: json(alertListSchema) },
    400: err('Tham số sai hoặc tham số lạ (VALIDATION_FAILED).'),
    401: unauth,
    403: forbidden,
  },
})

registry.registerPath({
  method: 'get',
  path: '/alerts/summary',
  summary: 'Bộ đếm cảnh báo trong phạm vi',
  description: 'FR-205, FR-1207: đọc thẳng từ bảng. `policyConfigured: false` nghĩa là chưa có gì leo thang (HZ-67).',
  tags: ['Alerts'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: { 200: { description: 'Bộ đếm.', content: json(alertSummarySchema) }, 401: unauth, 403: forbidden },
})

registry.registerPath({
  method: 'get',
  path: '/alerts/{id}',
  summary: 'Chi tiết một cảnh báo',
  description:
    'FR-1207, FR-1702 (M5 D-17): đủ để xử lý, gồm người gửi báo cáo và liên hệ khẩn cấp. Mỗi lần mở ghi audit.',
  tags: ['Alerts'],
  security: bearerAuth,
  request: { params: alertParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Cảnh báo.', content: json(alertDetailSchema) },
    401: unauth,
    403: forbidden,
    404: notFound,
  },
})

registry.registerPath({
  method: 'post',
  path: '/alerts/{id}/ack',
  summary: 'Xác nhận đã nhận cảnh báo',
  description:
    'FR-1207, SRS 4.1e: `open` → `acknowledged`, dừng leo thang. Ack lại một cảnh báo đã có người nhận trả 200 với ' +
    'người nhận đầu tiên. Ghi audit.',
  tags: ['Alerts'],
  security: bearerAuth,
  request: { params: alertParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Cảnh báo sau khi ack.', content: json(alertSchema) },
    401: unauth,
    403: forbidden,
    404: notFound,
    409: err('Cảnh báo đã đóng (INVALID_TRANSITION).'),
  },
})
