import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  createSymptomReportBodySchema,
  symptomReportParamsSchema,
  symptomReportQuerySchema,
  symptomReportSchema,
} from './symptom-report.schema'

registry.register('SymptomReport', symptomReportSchema)
registry.register('ErrorEnvelope', errorEnvelopeSchema)

registry.registerPath({
  method: 'post',
  path: '/patients/{id}/symptoms', // no prefix; servers: [{ url: '/v1' }] in openapi.ts
  summary: 'Gửi báo cáo triệu chứng hằng ngày',
  description: 'Gia đình gửi triệu chứng trong ngày; báo cáo có noSymptoms=false vào hàng chờ phân loại.',
  tags: ['Symptoms'],
  security: bearerAuth,
  request: {
    headers: activityHeaderSchema,
    params: symptomReportParamsSchema,
    query: symptomReportQuerySchema,
    body: { content: { 'application/json': { schema: createSymptomReportBodySchema } } },
  },
  responses: {
    201: { description: 'Đã lưu báo cáo.', content: { 'application/json': { schema: symptomReportSchema } } },
    400: { description: 'Dữ liệu không hợp lệ.', content: { 'application/json': { schema: errorEnvelopeSchema } } },
    401: {
      description: 'Chưa đăng nhập / phiên hết hạn.',
      content: { 'application/json': { schema: errorEnvelopeSchema } },
    },
    403: {
      description: 'Không có quyền trên hồ sơ này.',
      content: { 'application/json': { schema: errorEnvelopeSchema } },
    },
    404: { description: 'Không tìm thấy hồ sơ.', content: { 'application/json': { schema: errorEnvelopeSchema } } },
  },
})
