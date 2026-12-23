import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  staffParamsSchema,
  staffRoleBodySchema,
  staffStatusBodySchema,
  staffUnlockBodySchema,
} from './staff-admin.schema'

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

registry.registerPath({
  method: 'patch',
  path: '/staff/{id}/role',
  summary: 'Đổi vai trò nhân viên',
  description:
    'FR-901 (M2-L15b): admin (`user:manage`) đổi trực tiếp, có hiệu lực ở request kế tiếp, ghi audit `admin.staffRoleChange`. ' +
    'Không tự đổi vai trò của mình; hệ thống luôn còn ít nhất một admin hoạt động. Rủi ro lách phê duyệt hai người (nâng ' +
    'một tài khoản lên head) — SRS deviation, đề xuất chờ PO + CSO + khoa (HZ-58).',
  tags: ['Staff'],
  security: bearerAuth,
  request: {
    params: staffParamsSchema,
    headers: activityHeaderSchema,
    body: { content: { 'application/json': { schema: staffRoleBodySchema } } },
  },
  responses: {
    204: { description: 'Đã đổi.' },
    400: err('Vai trò sai, hoặc đổi admin cuối cùng (VALIDATION_FAILED, `role:lastAdmin`).'),
    401: err('Chưa đăng nhập (AUTH_REQUIRED).'),
    403: err('Không có `user:manage`, hoặc đổi cho chính mình (SCOPE_DENIED).'),
    404: err('Không có nhân viên này (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/staff/{id}/status',
  summary: 'Khóa, ngừng hoặc mở lại tài khoản nhân viên',
  description:
    'FR-901, FR-1008 (M2-L15b): admin (`user:manage`) khóa thủ công (`locked`) hoặc ngừng (`deactivated`) — mọi phiên kết ' +
    'thúc ngay — hoặc mở lại (`active`), kèm lý do ghi vào audit `admin.staffStatus`. Không áp cho chính mình; không khóa ' +
    'admin hoạt động cuối cùng. Tài khoản chưa kích hoạt (`invited`) không đổi ở đây.',
  tags: ['Staff'],
  security: bearerAuth,
  request: {
    params: staffParamsSchema,
    headers: activityHeaderSchema,
    body: { content: { 'application/json': { schema: staffStatusBodySchema } } },
  },
  responses: {
    204: { description: 'Đã đổi.' },
    400: err('Dữ liệu sai, tài khoản chưa kích hoạt, hoặc admin cuối cùng (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập (AUTH_REQUIRED).'),
    403: err('Không có `user:manage`, hoặc áp cho chính mình (SCOPE_DENIED).'),
    404: err('Không có nhân viên này (NOT_FOUND).'),
  },
})
