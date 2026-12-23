import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { careTeamListSchema } from './care-team.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.registerPath({
  method: 'get',
  path: '/care-teams',
  summary: 'Danh sách nhóm điều trị',
  description: 'M2-L16: tên nhóm cho ô chọn nhóm khi tạo hồ sơ (`patient:create`); `member` = người gọi thuộc nhóm.',
  tags: ['Access'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Mọi nhóm.', content: { 'application/json': { schema: careTeamListSchema } } },
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Không có `patient:create` (SCOPE_DENIED).'),
  },
})
