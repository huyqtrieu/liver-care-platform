import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { staffParamsSchema, staffUnlockBodySchema } from './staff-admin.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.registerPath({
  method: 'post',
  path: '/staff/{id}/unlock',
  summary: 'Mở khóa tài khoản nhân viên bị khóa tự động',
  description:
    'Xóa khóa tự động (15 phút) và khóa cứng (lần khóa tự động thứ 3 trong 24 giờ — chỉ admin mở), đặt lại bộ đếm sai ' +
    'mật khẩu, ghi audit admin.staffUnlock kèm lý do (FR-1003, M2-L2). Cần quyền user:manage. Không tự mở khóa cho chính ' +
    'mình (403). Khóa thủ công và deactivate (status) không thuộc endpoint này (M2-L15b).',
  tags: ['Staff'],
  security: bearerAuth,
  request: {
    params: staffParamsSchema,
    headers: activityHeaderSchema,
    body: { content: { 'application/json': { schema: staffUnlockBodySchema } } },
  },
  responses: {
    204: { description: 'Đã mở khóa.' },
    400: err('Thiếu lý do hoặc dữ liệu không hợp lệ (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập (AUTH_REQUIRED).'),
    403: err('Không có quyền user:manage, hoặc tự mở khóa cho chính mình (SCOPE_DENIED).'),
    404: err('Không có nhân viên này (NOT_FOUND).'),
  },
})
