import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { myRecordsSchema } from './my-records.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.registerPath({
  method: 'get',
  path: '/me/records',
  summary: 'Hồ sơ của người chăm sóc',
  description:
    'M2-L8a (FR-1006, HZ-55): hồ sơ người gọi được xem qua liên kết `active` (đọc từ DB mỗi request), kèm `basis`, `level`, ' +
    'ngày sinh. Liên kết trạng thái khác không có trong danh sách (trả gì cho chúng: đề xuất, chờ PO + pháp chế). ' +
    'Nhân viên nhận danh sách rỗng. Ghi audit `view` / `record.list`.',
  tags: ['Access'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Các hồ sơ.', content: { 'application/json': { schema: myRecordsSchema } } },
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Không có `record:read`, ví dụ admin (SCOPE_DENIED).'),
  },
})
