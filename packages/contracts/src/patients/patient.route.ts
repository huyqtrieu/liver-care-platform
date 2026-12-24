import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  patientCreateBodySchema,
  patientDetailSchema,
  patientImportBodySchema,
  patientImportResultSchema,
  patientListQuerySchema,
  patientListSchema,
  patientParamsSchema,
} from './patient.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })

registry.register('PatientDetail', patientDetailSchema)

registry.registerPath({
  method: 'get',
  path: '/patients',
  summary: 'Danh sách người bệnh trong phạm vi',
  description:
    'Phạm vi theo SRS 6.7: nhân viên lâm sàng — người bệnh của nhóm điều trị hoặc có grant còn hiệu lực; head — toàn khoa; ' +
    'caregiver — người bệnh có PatientLink active; admin — 403 (FR-1006). `q` tìm một phần mã hoặc tên trong phạm vi đó, ' +
    'không phân biệt hoa thường, có dấu hay không dấu.',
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

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })

registry.registerPath({
  method: 'post',
  path: '/patients',
  summary: 'Tạo hồ sơ người bệnh',
  description:
    'FR-109 (M2-L16): nurse, doctor, head (`patient:create`); nurse/doctor chỉ tạo cho nhóm của mình. `code` giữ nguyên ' +
    'như gửi (đọc bằng AI hoặc nhập tay, không kiểm định dạng); không gửi thì server sinh. Nghi trùng (cấu hình ' +
    '`PATIENT_DUPLICATE_RULES`: mã BV; họ tên chuẩn hóa + ngày sinh — giá trị tạm, OQ-022/OQ-057) → 400 VALIDATION_FAILED ' +
    'với details code `duplicateSuspected`, không tạo bản ghi và không cho biết hồ sơ trùng là hồ sơ nào. Ghi audit `patient.create`.',
  tags: ['Patients'],
  security: bearerAuth,
  request: { body: json(patientCreateBodySchema), headers: activityHeaderSchema },
  responses: {
    201: { description: 'Hồ sơ mới.', ...json(patientDetailSchema) },
    400: err('Thiếu/sai trường, nhóm không tồn tại, trùng mã, hoặc nghi trùng (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Không có `patient:create` hoặc nhóm không phải của mình (SCOPE_DENIED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/patients/import',
  summary: 'Nhập danh sách người bệnh (CSV)',
  description:
    'FR-109 (M2-L16): mẫu tạm (chưa duyệt — OQ-022), dòng đầu là tiêu đề `hoTen,ngaySinh,gioiTinh,chanDoan,nhom,maBV,maHoSo`; ' +
    '`nhom` là tên nhóm, `ngaySinh` YYYY-MM-DD hoặc DD/MM/YYYY, `gioiTinh` nam/nữ. Dòng lỗi hoặc nghi trùng không chặn dòng ' +
    'hợp lệ và được liệt kê kèm mã lý do. Mỗi dòng tạo ghi `patient.create`, mỗi lần nhập ghi `patient.import`.',
  tags: ['Patients'],
  security: bearerAuth,
  request: { body: json(patientImportBodySchema), headers: activityHeaderSchema },
  responses: {
    200: { description: 'Kết quả từng dòng.', ...json(patientImportResultSchema) },
    400: err('Tệp không đọc được, thiếu cột tiêu đề, hoặc quá 1000 dòng / 90 KB (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập / phiên hết hạn (AUTH_REQUIRED, details.reason).'),
    403: err('Không có `patient:create` (SCOPE_DENIED).'),
  },
})
