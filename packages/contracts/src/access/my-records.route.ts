import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { myRecordParamsSchema, myRecordsSchema, recordConsentBodySchema } from './my-records.schema'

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

registry.registerPath({
  method: 'post',
  path: '/me/records/{patientId}/consents',
  summary: 'Đồng ý cho một hồ sơ',
  description:
    'FR-1601, FR-1603, GAP-05 (M2-L17): người chăm sóc đồng ý riêng cho từng hồ sơ (`care` bắt buộc, `aiReading` tùy chọn, ' +
    'kênh `app`, `noticeVersion`, `byBasis` từ liên kết). Chỉ chủ thể `kind=patient` có liên kết `active` mức `full`, căn ' +
    'cứ không phải `authorised`. Nhân viên → 403 kể cả cùng nhóm.',
  tags: ['Access'],
  security: bearerAuth,
  request: {
    params: myRecordParamsSchema,
    headers: activityHeaderSchema,
    body: { content: { 'application/json': { schema: recordConsentBodySchema } } },
  },
  responses: {
    201: { description: 'Đã ghi đồng ý.' },
    400: err('Phiên bản thông báo không còn hiện hành (`noticeVersion:outdated`) hoặc body sai (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED).'),
    403: err('Liên kết mức `view`, căn cứ `authorised`, hoặc nhân viên (SCOPE_DENIED).'),
    404: err('Không có liên kết `active` tới hồ sơ này (NOT_FOUND).'),
  },
})
