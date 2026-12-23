import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  accessGrantParamsSchema,
  accessGrantSchema,
  breakGlassBodySchema,
  grantReviewBodySchema,
  grantReviewListQuerySchema,
  grantReviewListSchema,
  grantReviewSchema,
} from './access-grant.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ 'application/json': { schema } })
const unauth = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).')

registry.registerPath({
  method: 'post',
  path: '/access-grants',
  summary: 'Truy cập khẩn cấp (break-glass)',
  description:
    'FR-1007 (M2-L13): nurse, doctor (`access:breakGlass`) mở một hồ sơ ngoài nhóm trong 4 giờ, lý do ≥ 15 ký tự. ' +
    'Grant có hiệu lực từ request kế tiếp, không gồm `link:manage`/`consent:manage`. Ghi audit `access` / ' +
    '`access.breakGlass` (không chứa lý do). Giới hạn lượt/24 giờ là cấu hình `BREAK_GLASS_DAILY_LIMIT`, mặc định tắt (OQ-045).',
  tags: ['Access'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema, body: { content: json(breakGlassBodySchema) } },
  responses: {
    201: { description: 'Grant mới.', content: json(accessGrantSchema) },
    400: err('Lý do dưới 15 ký tự hoặc body sai (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `access:breakGlass`, ví dụ head, admin (SCOPE_DENIED).'),
    404: err('Không có hồ sơ (NOT_FOUND).'),
    429: err('Quá giới hạn lượt trong 24 giờ khi giới hạn được bật (RATE_LIMITED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/access-grants/{id}/revoke',
  summary: 'Kết thúc truy cập khẩn cấp',
  description:
    'FR-1007, GAP-22 (M2-L13): người tạo grant kết thúc sớm; ghi `revokedAt`, request kế tiếp mất quyền (HZ-51). ' +
    'Ghi audit `access.breakGlassRevoked`. Người khác thu hồi (ví dụ head): đề xuất, chờ PO + khoa.',
  tags: ['Access'],
  security: bearerAuth,
  request: { params: accessGrantParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Grant đã kết thúc.', content: json(accessGrantSchema) },
    401: unauth,
    403: err('Không có `access:breakGlass` (SCOPE_DENIED).'),
    404: err('Không có grant của người gọi với id này (NOT_FOUND).'),
    409: err('Grant đã hết hạn hoặc đã kết thúc (INVALID_TRANSITION).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/access-grants',
  summary: 'Các lượt truy cập khẩn cấp để rà soát',
  description:
    'FR-1007 (M2-L13): head và admin (`audit:read`) đọc lý do, thời điểm, người tạo, người rà soát và mã hồ sơ; không ' +
    'trả dữ liệu hồ sơ. `overdue` = chưa rà soát quá `BREAK_GLASS_REVIEW_HOURS` (72 giờ — đề xuất, OQ-045). Admin đọc ' +
    'lý do lệch FR-1006 (quyết định chủ dự án 2026-12-22, chờ PO + pháp chế, DPIA OQ-053). Đọc trang đầu ghi audit ' +
    '`access.grantsView`.',
  tags: ['Access'],
  security: bearerAuth,
  request: { query: grantReviewListQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Mới nhất trước, cursor `{data, nextCursor}`.', content: json(grantReviewListSchema) },
    400: err('Tham số sai (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `audit:read` (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/access-grants/{id}/review',
  summary: 'Ghi nhận rà soát truy cập khẩn cấp',
  description:
    'FR-1007 (M2-L13): head (`access:review`) ghi nhận một lần cho mỗi grant, kèm ghi chú tùy chọn; admin → 403. ' +
    'Ghi audit `access.breakGlassReviewed` (không chứa ghi chú).',
  tags: ['Access'],
  security: bearerAuth,
  request: {
    params: accessGrantParamsSchema,
    headers: activityHeaderSchema,
    body: { content: json(grantReviewBodySchema) },
  },
  responses: {
    200: { description: 'Grant sau khi rà soát.', content: json(grantReviewSchema) },
    400: err('Body sai (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `access:review` (SCOPE_DENIED).'),
    404: err('Không có grant (NOT_FOUND).'),
    409: err('Grant đã được rà soát (INVALID_TRANSITION).'),
  },
})
