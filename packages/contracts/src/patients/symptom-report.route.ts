import { errorEnvelopeSchema } from '../common/error'
import { pageQuerySchema } from '../common/pagination'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { idempotencyHeaderSchema } from '../labs/document.schema'
import { registry } from '../registry'
import {
  createSymptomReportBodySchema,
  symptomQueueSchema,
  symptomReportDetailSchema,
  symptomReportListSchema,
  symptomReportParamsSchema,
  symptomReportQuerySchema,
  symptomReportSchema,
  symptomReviewBodySchema,
} from './symptom-report.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ 'application/json': { schema } })
const unauth = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).')

registry.register('SymptomReport', symptomReportSchema)
registry.register('ErrorEnvelope', errorEnvelopeSchema)

registry.registerPath({
  method: 'post',
  path: '/patients/{id}/symptoms', // no prefix; servers: [{ url: '/v1' }] in openapi.ts
  summary: 'Gửi báo cáo triệu chứng hằng ngày',
  description:
    'FR-201, FR-209: server phân loại và lưu mức độ; `danger` tạo cảnh báo trong cùng giao dịch (FR-1207). Gửi lại ' +
    'y hệt với cùng `Idempotency-Key` trả báo cáo đã lưu; cùng key nhưng khác nội dung hoặc khác người bệnh là báo ' +
    'cáo mới (M5 D-06). Không kiểm đồng ý (HZ-59).',
  tags: ['Symptoms'],
  security: bearerAuth,
  request: {
    headers: activityHeaderSchema.extend(idempotencyHeaderSchema.shape),
    params: symptomReportParamsSchema,
    query: symptomReportQuerySchema,
    body: { content: json(createSymptomReportBodySchema) },
  },
  responses: {
    200: { description: 'Đã lưu báo cáo.', content: json(symptomReportSchema) },
    400: err('Dữ liệu không hợp lệ hoặc thiếu `Idempotency-Key` (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `symptom:report` trên hồ sơ này (SCOPE_DENIED).'),
    404: err('Không có hồ sơ hoặc ngoài phạm vi (NOT_FOUND).'),
    503: err('Chưa mở đường gửi báo cáo thật (SERVICE_UNAVAILABLE, M5 D-33); báo cáo không được lưu.'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/patients/{id}/symptoms',
  summary: 'Lịch sử báo cáo triệu chứng của một người bệnh',
  description: 'FR-204: `record:read` trên hồ sơ, gồm người chăm sóc đã liên kết. Có cả báo cáo `noSymptoms`.',
  tags: ['Symptoms'],
  security: bearerAuth,
  request: { params: symptomReportParamsSchema, query: pageQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Mới nhất trước, `{data, pagination}`.', content: json(symptomReportListSchema) },
    400: err('Tham số sai hoặc tham số lạ (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `record:read` (SCOPE_DENIED).'),
    404: err('Không có hồ sơ hoặc ngoài phạm vi (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/symptom-reports',
  summary: 'Hàng chờ báo cáo cần xử lý',
  description:
    'FR-205: báo cáo chưa xử lý trong phạm vi, `danger` trước, rồi chưa phân loại, `caution`, `stable`; cùng mức thì ' +
    'chờ lâu nhất trước (đề xuất, chờ khoa — OQ-103). Không có `noSymptoms`.',
  tags: ['Symptoms'],
  security: bearerAuth,
  request: { query: pageQuerySchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Hàng chờ, `{data, pagination}`.', content: json(symptomQueueSchema) },
    400: err('Tham số sai hoặc tham số lạ (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `symptom:review` (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/symptom-reports/{id}',
  summary: 'Chi tiết một báo cáo',
  description:
    'FR-205 (M5 D-17): đủ để xử lý báo cáo ở mọi mức, gồm người gửi và liên hệ khẩn cấp. Mỗi lần mở ghi audit.',
  tags: ['Symptoms'],
  security: bearerAuth,
  request: { params: symptomReportParamsSchema, headers: activityHeaderSchema },
  responses: {
    200: { description: 'Báo cáo.', content: json(symptomReportDetailSchema) },
    401: unauth,
    403: err('Không có `symptom:review` (SCOPE_DENIED).'),
    404: err('Không có báo cáo hoặc ngoài phạm vi (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/symptom-reports/{id}/review',
  summary: 'Đánh dấu đã xử lý báo cáo',
  description:
    'FR-205, FR-1207 (M5 D-04, D-14): đóng báo cáo và cảnh báo trong cùng giao dịch. Báo cáo có cảnh báo thì phải ack ' +
    'trước và phải có `outcome`; `khongLienLacDuoc` được ghi lại nhưng không đóng.',
  tags: ['Symptoms'],
  security: bearerAuth,
  request: {
    params: symptomReportParamsSchema,
    headers: activityHeaderSchema,
    body: { content: json(symptomReviewBodySchema) },
  },
  responses: {
    200: { description: 'Báo cáo sau khi xử lý.', content: json(symptomReportSchema) },
    400: err('Thiếu `outcome` cho báo cáo có cảnh báo hoặc chưa phân loại, hoặc body sai (VALIDATION_FAILED).'),
    401: unauth,
    403: err('Không có `symptom:review` (SCOPE_DENIED).'),
    404: err('Không có báo cáo hoặc ngoài phạm vi (NOT_FOUND).'),
    409: err('Cảnh báo chưa được ack, hoặc người khác đã xử lý với kết quả khác (INVALID_TRANSITION).'),
  },
})
