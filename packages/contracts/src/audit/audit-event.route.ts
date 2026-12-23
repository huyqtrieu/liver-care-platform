import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { auditEventListQuerySchema, auditEventListSchema } from './audit-event.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.registerPath({
  method: 'get',
  path: '/audit-events',
  summary: 'Nhật ký audit',
  description:
    'FR-904 (M2-L12): head và admin (`audit:read`) đọc nhật ký, mới nhất trước, lọc theo category, outcome, since; ' +
    'cursor `{data, nextCursor}`. Chỉ trả tên trường/số lượng của `detail`, không trả `reason`. Đọc trang đầu ghi audit `audit.view`.',
  tags: ['Audit'],
  security: bearerAuth,
  request: { query: auditEventListQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Một trang nhật ký.', content: { 'application/json': { schema: auditEventListSchema } } },
    400: err('Tham số lọc không hợp lệ (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Vai trò không có `audit:read` (SCOPE_DENIED).'),
  },
})
