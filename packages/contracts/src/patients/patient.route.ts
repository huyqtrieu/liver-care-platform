import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { patientDetailSchema, patientListQuerySchema, patientListSchema, patientParamsSchema } from './patient.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.register('PatientDetail', patientDetailSchema)

registry.registerPath({
  method: 'get',
  path: '/patients',
  summary: 'Danh sách người bệnh trong phạm vi',
  description:
    'Phạm vi theo SRS 6.7: nhân viên lâm sàng — người bệnh của nhóm điều trị hoặc có grant còn hiệu lực; head — toàn khoa; ' +
    'caregiver — người bệnh có PatientLink active; admin — 403 (FR-1006).',
  tags: ['Patients'],
  security: bearerAuth,
  request: { query: patientListQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Một trang người bệnh.', content: { 'application/json': { schema: patientListSchema } } },
    400: err('Tham số phân trang không hợp lệ.'),
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Vai trò không được đọc hồ sơ lâm sàng, vd admin (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/patients/{id}',
  summary: 'Hồ sơ một người bệnh',
  description: 'Id ngoài phạm vi trả 403 hay 404 (không lộ tồn tại): chờ OQ-083.',
  tags: ['Patients'],
  security: bearerAuth,
  request: { params: patientParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Hồ sơ.', content: { 'application/json': { schema: patientDetailSchema } } },
    400: err('Id không đúng định dạng UUID (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Ngoài phạm vi (SCOPE_DENIED) — xem OQ-083.'),
    404: err('Không tìm thấy hồ sơ.'),
  },
})
