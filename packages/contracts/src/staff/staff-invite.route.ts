import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { staffParamsSchema } from './staff-admin.schema'
import {
  activationBodySchema,
  activationInfoSchema,
  activationParamsSchema,
  staffApprovalListSchema,
  staffApprovalParamsSchema,
  staffApproveResultSchema,
  staffInviteBodySchema,
  staffInviteResultSchema,
  staffListSchema,
  staffRequestResultSchema,
  staffResendLinkResultSchema,
  staffTeamsBodySchema,
} from './staff-invite.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })
const unauth = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).')

registry.registerPath({
  method: 'post',
  path: '/staff/invites',
  summary: 'Mời nhân viên',
  description:
    'FR-1004, FR-901 (M2-L14): admin (`user:manage`) mời. Vai trò nurse, doctor, head chờ head phê duyệt ' +
    '(`staff:approve`) rồi mới gửi liên kết; admin gửi ngay. Liên kết dùng 1 lần, hạn 72 giờ, gửi qua SMS. Gán nhóm sau ' +
    'khi kích hoạt (M2-L15a). Ghi audit `admin.staffInvite`. SMS lỗi: vẫn 201, `status: sendFailed`, gửi lại bằng ' +
    '`POST /staff/{id}/resend-link`.',
  tags: ['Staff'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema, body: json(staffInviteBodySchema) },
  responses: {
    201: { description: 'Lời mời đã tạo.', ...json(staffInviteResultSchema) },
    400: err('Dữ liệu sai hoặc tên đăng nhập đã dùng (VALIDATION_FAILED, `username:taken`).'),
    401: unauth,
    403: err('Không có `user:manage` (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/staff/approvals',
  summary: 'Đề nghị chờ trưởng khoa duyệt',
  description: 'FR-901 (M2-L14, L15a mở rộng): đề nghị đang chờ, cũ nhất trước (`staff:approve`).',
  tags: ['Staff'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Đề nghị đang chờ.', ...json(staffApprovalListSchema) },
    401: unauth,
    403: err('Không có `staff:approve` (SCOPE_DENIED).'),
  },
})

for (const [verb, summary, effect, ok] of [
  [
    'approve',
    'Duyệt đề nghị',
    'liên kết được gửi qua SMS',
    { 200: { description: 'Đã duyệt, kèm kết quả gửi liên kết.', ...json(staffApproveResultSchema) } },
  ],
  [
    'reject',
    'Từ chối đề nghị',
    'tài khoản được mời chuyển `deactivated`',
    { 204: { description: 'Đã ghi quyết định.' } },
  ],
] as const)
  registry.registerPath({
    method: 'post',
    path: `/staff/approvals/{id}/${verb}`,
    summary,
    description: `FR-901 (M2-L14): head (\`staff:approve\`), không phải người đề nghị; ${effect}. Ghi audit.`,
    tags: ['Staff'],
    security: bearerAuth,
    request: { params: staffApprovalParamsSchema, headers: activityHeaderSchema },
    responses: {
      ...ok,
      401: unauth,
      403: err('Không có `staff:approve`, hoặc tự duyệt đề nghị của mình (SCOPE_DENIED).'),
      404: err('Không có đề nghị (NOT_FOUND).'),
      409: err('Đề nghị đã được quyết định (INVALID_TRANSITION).'),
    },
  })

registry.registerPath({
  method: 'get',
  path: '/auth/activation/{token}',
  summary: 'Thông tin kích hoạt tài khoản',
  description:
    'FR-1004 (M2-L14, công khai): người giữ liên kết xem tên, tên đăng nhập, vai trò và khóa TOTP để cài ứng dụng xác ' +
    'thực. Liên kết hết hạn, đã dùng hoặc không có: cùng 404.',
  tags: ['Auth'],
  security: [],
  request: { params: activationParamsSchema },
  responses: {
    200: { description: 'Lời mời còn hiệu lực.', ...json(activationInfoSchema) },
    404: err('Liên kết không dùng được (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/auth/activation/{token}',
  summary: 'Kích hoạt tài khoản nhân viên',
  description:
    'FR-1004 (M2-L14, công khai): mật khẩu ≥ 12 ký tự, mã TOTP đầu tiên, phiên bản cam kết hiện hành. Liên kết dùng một ' +
    'lần. Sai mã 5 lần → 429. Sau đó đăng nhập 2 bước như thường. Ghi audit `admin.staffActivate`.',
  tags: ['Auth'],
  security: [],
  request: { params: activationParamsSchema, body: json(activationBodySchema) },
  responses: {
    204: { description: 'Đã kích hoạt.' },
    400: err('Mật khẩu ngắn, mã sai (`code:mismatch`) hoặc cam kết không còn hiện hành (`pledgeVersion:outdated`).'),
    404: err('Liên kết không dùng được (NOT_FOUND).'),
    429: err('Sai mã quá 5 lần với liên kết này (RATE_LIMITED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/staff',
  summary: 'Danh sách nhân sự',
  description:
    'M2-L15a (`user:read` — admin, head): mọi tài khoản nhân viên, vai trò, trạng thái, 2FA, nhóm. Không có dữ liệu người bệnh.',
  tags: ['Staff'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Nhân sự.', ...json(staffListSchema) },
    401: unauth,
    403: err('Không có `user:read` (SCOPE_DENIED).'),
  },
})

const request = (
  path: string,
  summary: string,
  description: string,
  body?: ReturnType<typeof json<typeof staffTeamsBodySchema>>,
) =>
  registry.registerPath({
    method: 'post',
    path,
    summary,
    description,
    tags: ['Staff'],
    security: bearerAuth,
    request: { params: staffParamsSchema, headers: activityHeaderSchema, ...(body && { body }) },
    responses: {
      202: { description: 'Đề nghị đã gửi head.', ...json(staffRequestResultSchema) },
      400: err('Dữ liệu sai (VALIDATION_FAILED): nhóm không có, vai trò không gán nhóm được.'),
      401: unauth,
      403: err('Thiếu quyền, hoặc đề nghị cho chính mình (SCOPE_DENIED).'),
      404: err('Không có nhân viên (NOT_FOUND).'),
      409: err('Đã có đề nghị cùng loại đang chờ cho người này (INVALID_TRANSITION).'),
    },
  })
request(
  '/staff/{id}/teams',
  'Đề nghị gán nhóm',
  'FR-901, FR-902 (M2-L15a): admin (`team:manage`) đề nghị bộ nhóm mới cho bác sĩ/điều dưỡng; có hiệu lực khi head duyệt ' +
    '(module `access` áp dụng qua sự kiện `identity.staffTeamsApproved.v1`). Không ai đề nghị cho chính mình.',
  json(staffTeamsBodySchema),
)
request(
  '/staff/{id}/mfa-reset',
  'Đề nghị đặt lại xác thực 2 bước',
  'FR-901 (M2-L15a): admin (`user:manage`) đề nghị; khi head duyệt, mọi phiên của người đó kết thúc, khóa TOTP bị xóa và ' +
    'liên kết đặt lại mật khẩu + TOTP được gửi qua SMS (72 giờ, dùng một lần).',
)

registry.registerPath({
  method: 'post',
  path: '/staff/{id}/resend-link',
  summary: 'Gửi lại liên kết kích hoạt hoặc đặt lại xác thực 2 bước',
  description:
    'FR-1004 (AF-06, đề xuất, chờ PO): admin (`user:manage`) gửi lại liên kết đã từng được gửi và chưa dùng, kể cả đã hết ' +
    'hạn. Liên kết mới có hạn 72 giờ, liên kết cũ hết tác dụng, số lần nhập mã đếm lại. Mỗi người cách nhau 60 giây, ' +
    'tối đa 5 lần/giờ. Ghi audit `admin.staffResendLink`.',
  tags: ['Staff'],
  security: bearerAuth,
  request: { params: staffParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Đã cấp liên kết mới, kèm kết quả gửi SMS.', ...json(staffResendLinkResultSchema) },
    401: unauth,
    403: err('Không có `user:manage`, hoặc gửi cho chính mình (SCOPE_DENIED).'),
    404: err('Không có nhân viên (NOT_FOUND).'),
    409: err('Không có liên kết để gửi lại: chưa duyệt, đã dùng hoặc tài khoản bị khóa, ngừng (INVALID_TRANSITION).'),
    429: err('Gửi lại quá nhanh hoặc quá 5 lần/giờ (RATE_LIMITED, `retryAfter` giây).'),
  },
})
