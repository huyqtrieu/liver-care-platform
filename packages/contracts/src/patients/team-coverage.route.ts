import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import { patientParamsSchema, patientTeamBodySchema, patientTeamResultSchema } from './patient.schema'
import { teamCoverageSchema, uncoveredPatientsSchema } from './team-coverage.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })
const unauthenticated = err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).')

registry.registerPath({
  method: 'patch',
  path: '/patients/{id}/team',
  summary: 'Đổi nhóm điều trị của người bệnh',
  description:
    'FR-902 (M2-L11): head (`patient:assign`) chuyển người bệnh sang nhóm khác; phạm vi truy cập đổi ngay ở request kế ' +
    'tiếp. `version` lấy từ lần đọc gần nhất; lệch → 409 VERSION_CONFLICT. Ghi audit `edit` / `patient.assignTeam`.',
  tags: ['Patients'],
  security: bearerAuth,
  request: { params: patientParamsSchema, body: json(patientTeamBodySchema), headers: activityHeaderSchema },
  responses: {
    200: { description: 'Nhóm mới và version mới.', ...json(patientTeamResultSchema) },
    400: err('Dữ liệu sai hoặc nhóm không tồn tại (VALIDATION_FAILED).'),
    401: unauthenticated,
    403: err('Không có `patient:assign` (SCOPE_DENIED).'),
    404: err('Không có người bệnh này (NOT_FOUND).'),
    409: err('Hồ sơ đã đổi sau lần đọc (VERSION_CONFLICT).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/reports/team-coverage',
  summary: 'Số nhân viên lâm sàng còn hoạt động theo nhóm',
  description:
    'M2-L11 (biện pháp đề xuất cho HZ-58, ngoài SRS): mỗi nhóm — số nurse/doctor `active` và số người bệnh. Chỉ số đếm; ' +
    'head và admin (`report:view`).',
  tags: ['Reports'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Mọi nhóm.', ...json(teamCoverageSchema) },
    401: unauthenticated,
    403: err('Không có `report:view` (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/reports/uncovered-patients',
  summary: 'Người bệnh thuộc nhóm không còn nhân viên lâm sàng',
  description:
    'M2-L11 (HZ-58): người bệnh của nhóm không còn nurse/doctor `active`, để head chuyển nhóm. Chỉ head ' +
    '(`patient:assign`); admin → 403 (FR-1006). Ghi audit `view` / `report.uncoveredPatients`.',
  tags: ['Reports'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Theo nhóm.', ...json(uncoveredPatientsSchema) },
    401: unauthenticated,
    403: err('Không có `patient:assign` (SCOPE_DENIED).'),
  },
})
