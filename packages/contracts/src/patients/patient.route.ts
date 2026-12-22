import { registry } from '../registry'
import { errorEnvelopeSchema } from '../common/error'
import { patientDetailSchema, patientListQuerySchema, patientListSchema, patientParamsSchema } from './patient.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.register('PatientDetail', patientDetailSchema)

registry.registerPath({
  method: 'get',
  path: '/patients',
  summary: 'Danh sách người bệnh trong phạm vi',
  description: 'Chỉ trả người bệnh thuộc nhóm điều trị của nhân viên hoặc có grant còn hiệu lực (SRS 6.7).',
  tags: ['Patients'],
  request: { query: patientListQuerySchema },
  responses: {
    200: { description: 'Một trang người bệnh.', content: { 'application/json': { schema: patientListSchema } } },
    400: err('Tham số phân trang không hợp lệ.'),
    401: err('Chưa đăng nhập / phiên hết hạn.'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/patients/{id}',
  summary: 'Hồ sơ một người bệnh',
  tags: ['Patients'],
  request: { params: patientParamsSchema },
  responses: {
    200: { description: 'Hồ sơ.', content: { 'application/json': { schema: patientDetailSchema } } },
    401: err('Chưa đăng nhập / phiên hết hạn.'),
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
    404: err('Không tìm thấy hồ sơ.'),
  },
})
