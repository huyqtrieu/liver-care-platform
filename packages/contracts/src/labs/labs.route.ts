import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  completeUploadBodySchema,
  documentExtractionSchema,
  documentListQuerySchema,
  documentListSchema,
  documentParamsSchema,
  documentViewSchema,
  idempotencyHeaderSchema,
  medicalDocumentSchema,
  patientDocumentsParamsSchema,
  uploadUrlBodySchema,
  uploadUrlResponseSchema,
} from './document.schema'
import {
  approveLabResultBodySchema,
  labResultListQuerySchema,
  labResultListSchema,
  labResultParamsSchema,
  labResultSchema,
  manualLabEntryBodySchema,
  pendingLabResultListSchema,
  pendingLabResultQuerySchema,
  reviewDecisionBodySchema,
} from './lab-result.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(description: string, schema: T) => ({ description, content: { 'application/json': { schema } } })
const body = <T>(schema: T) => ({ content: { 'application/json': { schema } } })

const E400 = err('Dữ liệu không hợp lệ (VALIDATION_FAILED).')
const E401 = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED).')
const E404 = err('Không tìm thấy (NOT_FOUND).')
const headers = activityHeaderSchema

registry.register('MedicalDocument', medicalDocumentSchema)
registry.register('LabResult', labResultSchema)

/* ---------------- Documents (FR-1101…FR-1104) ---------------- */

registry.registerPath({
  method: 'post',
  path: '/documents/upload-url',
  summary: 'Xin presigned POST để tải tài liệu',
  description:
    'FR-1101 (`document:upload`): MIME jpeg/png/webp/pdf (GIF bị loại), ≤ 20 MB, URL hết hạn sau 60 giây; object key UUID ' +
    'do server cấp, gắn `documentId` + `patientId`. Chưa tạo tài liệu — tạo ở bước `complete`.',
  tags: ['Documents'],
  security: bearerAuth,
  request: { headers, body: body(uploadUrlBodySchema) },
  responses: {
    201: json('Presigned POST.', uploadUrlResponseSchema),
    400: E400,
    401: E401,
    403: err('Không có quyền tải lên hoặc ngoài phạm vi (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/documents/{id}/complete',
  summary: 'Hoàn tất tải lên, tạo tài liệu',
  description:
    'FR-1102, NFR-032: `Idempotency-Key` bắt buộc. Server dùng key đã gắn với `documentId`, bỏ qua key client; kiểm magic ' +
    'bytes (không khớp MIME → 400, object bị xóa). Tạo tài liệu `scanStatus: pending`, `ai: none`; không cần `aiReading`.',
  tags: ['Documents'],
  security: bearerAuth,
  request: {
    headers: headers.extend(idempotencyHeaderSchema.shape),
    params: documentParamsSchema,
    body: body(completeUploadBodySchema),
  },
  responses: {
    201: json('Tài liệu đã tạo (gửi lặp cùng key trả đúng kết quả lần đầu).', medicalDocumentSchema),
    400: err('Thiếu `Idempotency-Key`, chưa có object hoặc magic bytes không khớp MIME (VALIDATION_FAILED).'),
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
    404: err('Không có yêu cầu tải lên với id này hoặc đã hết hạn (NOT_FOUND).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/patients/{id}/documents',
  summary: 'Danh sách tài liệu của người bệnh',
  description: 'FR-401, FR-1104 (`record:read`, lọc theo phạm vi): trả `scanStatus` và `ai` của từng tài liệu.',
  tags: ['Documents'],
  security: bearerAuth,
  request: { headers, params: patientDocumentsParamsSchema, query: documentListQuerySchema },
  responses: {
    200: json('Một trang tài liệu.', documentListSchema),
    400: E400,
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/documents/{id}/view-url',
  summary: 'Xin presigned GET để xem tài liệu',
  description: 'FR-1104 (`record:read`): URL hết hạn sau 60 giây, ghi audit `view`; không có URL công khai.',
  tags: ['Documents'],
  security: bearerAuth,
  request: { headers, params: documentParamsSchema },
  responses: {
    200: json('URL xem tạm.', documentViewSchema),
    400: E400,
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
    404: E404,
    409: err('Tài liệu chưa scan sạch (DOCUMENT_NOT_CLEAN).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/documents/{id}/rescan',
  summary: 'Quét virus lại',
  description: 'FR-1103, SRS 4.1c: chỉ `failed → pending`; `infected` không quét lại được.',
  tags: ['Documents'],
  security: bearerAuth,
  request: { headers, params: documentParamsSchema },
  responses: {
    202: json('Đã đưa vào hàng đợi quét.', medicalDocumentSchema),
    400: E400,
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
    404: E404,
    409: err('Trạng thái không cho quét lại (INVALID_TRANSITION).'),
  },
})

/* ---------------- AI extraction and review (FR-402…FR-407) ---------------- */

registry.registerPath({
  method: 'post',
  path: '/documents/{id}/extract',
  summary: 'Yêu cầu AI đọc tài liệu',
  description:
    'FR-407: cổng theo thứ tự 503 → 401 → 403 phạm vi → 403 đồng ý `aiReading`; đọc lại từ `failed`/`rejected`. ' +
    'Rate limit 30 yêu cầu/người/giờ (đề xuất cần duyệt, SRS 6.8).',
  tags: ['Extraction'],
  security: bearerAuth,
  request: { headers, params: documentParamsSchema },
  responses: {
    202: json('Đã xếp hàng đọc (`ai: reading`).', medicalDocumentSchema),
    400: E400,
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED) hoặc thiếu đồng ý `aiReading` (CONSENT_REQUIRED).'),
    404: E404,
    409: err('Tài liệu chưa sạch (DOCUMENT_NOT_CLEAN) hoặc trạng thái `ai` không cho đọc (INVALID_TRANSITION).'),
    429: err('Vượt hạn mức (RATE_LIMITED, `retryAfter`).'),
    503: err('Dịch vụ đọc tài liệu tạm ngừng (SERVICE_UNAVAILABLE).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/documents/{id}/extraction',
  summary: 'Kết quả AI trích xuất chờ duyệt',
  description: 'FR-402, FR-405: giá trị, cờ đối chiếu nguồn, `identity`, `sheetDate` theo phạm vi.',
  tags: ['Extraction'],
  security: bearerAuth,
  request: { headers, params: documentParamsSchema },
  responses: {
    200: json('Kết quả trích xuất.', documentExtractionSchema),
    400: E400,
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
    404: E404,
  },
})

registry.registerPath({
  method: 'post',
  path: '/documents/{id}/decisions',
  summary: 'Duyệt/hủy từng giá trị AI',
  description:
    'FR-404 (`document:approve`): duyệt cần đơn vị trên phiếu, `sampledAt` do người duyệt xác nhận, `dialysis` cho nhóm ' +
    'MELD, xác nhận giá trị ngoài miền; đối chiếu danh tính phía server (lệch → chặn, không ghi đè).',
  tags: ['Extraction'],
  security: bearerAuth,
  request: { headers, params: documentParamsSchema, body: body(reviewDecisionBodySchema) },
  responses: {
    200: json('Tài liệu sau quyết định.', medicalDocumentSchema),
    400: err('Thiếu đơn vị/`sampledAt`/`dialysis`/xác nhận ngoài miền/xác nhận danh tính (VALIDATION_FAILED).'),
    401: E401,
    403: err('Không có `document:approve` hoặc ngoài phạm vi (SCOPE_DENIED).'),
    404: E404,
    409: err('Đã có người duyệt trước (VERSION_CONFLICT) hoặc danh tính trên phiếu lệch hồ sơ (IDENTITY_MISMATCH).'),
  },
})

/* ---------------- Lab results (FR-408, ADR-014) ---------------- */

registry.registerPath({
  method: 'post',
  path: '/patients/{id}/lab-results',
  summary: 'Nhập xét nghiệm thủ công',
  description:
    'FR-408 (`record:edit`): chuẩn hóa đơn vị + miền hợp lý (FR-409); khi đối soát hai người bật, giá trị ở `pending` chờ ' +
    'người khác duyệt.',
  tags: ['Lab results'],
  security: bearerAuth,
  request: { headers, params: patientDocumentsParamsSchema, body: body(manualLabEntryBodySchema) },
  responses: {
    201: json('Giá trị đã lưu.', labResultSchema),
    400: err('Thiếu đơn vị/ngày lấy mẫu, giá trị ≤ 0, đơn vị lạ hoặc chưa xác nhận ngoài miền (VALIDATION_FAILED).'),
    401: E401,
    403: err('Không có `record:edit` hoặc ngoài phạm vi (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/patients/{id}/lab-results',
  summary: 'Danh sách xét nghiệm của người bệnh',
  description: 'Mặc định chỉ giá trị đã duyệt; giá trị `pending` chỉ trả khi hỏi rõ và không bao giờ là đầu vào điểm.',
  tags: ['Lab results'],
  security: bearerAuth,
  request: { headers, params: patientDocumentsParamsSchema, query: labResultListQuerySchema },
  responses: {
    200: json('Một trang xét nghiệm.', labResultListSchema),
    400: E400,
    401: E401,
    403: err('Ngoài phạm vi (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/lab-results/pending',
  summary: 'Nhập tay chờ duyệt',
  description: 'FR-408, D23: giá trị nhập tay chờ người thứ hai duyệt, theo phạm vi nhóm điều trị.',
  tags: ['Lab results'],
  security: bearerAuth,
  request: { headers, query: pendingLabResultQuerySchema },
  responses: {
    200: json('Một trang giá trị chờ duyệt.', pendingLabResultListSchema),
    400: E400,
    401: E401,
    403: err('Vai trò không được duyệt (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/lab-results/{id}/approve',
  summary: 'Duyệt giá trị nhập tay',
  description: 'FR-408 (`document:approve`): khi đối soát hai người bật, người nhập tự duyệt → 403.',
  tags: ['Lab results'],
  security: bearerAuth,
  request: { headers, params: labResultParamsSchema, body: body(approveLabResultBodySchema) },
  responses: {
    200: json('Giá trị đã duyệt.', labResultSchema),
    400: E400,
    401: E401,
    403: err('Người nhập tự duyệt, thiếu quyền hoặc ngoài phạm vi (SCOPE_DENIED).'),
    404: E404,
    409: err('Đã đổi bởi người khác (VERSION_CONFLICT) hoặc không còn chờ duyệt (INVALID_TRANSITION).'),
  },
})
