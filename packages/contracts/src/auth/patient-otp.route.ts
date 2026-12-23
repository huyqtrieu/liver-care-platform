import { errorEnvelopeSchema } from '../common/error'
import { registry } from '../registry'
import { otpSendBodySchema, otpSentSchema, otpVerifyBodySchema, patientSignInSchema } from './patient-otp.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })

registry.registerPath({
  method: 'post',
  path: '/auth/patient/otp',
  summary: 'Người chăm sóc — gửi mã đăng nhập (OTP SMS)',
  description:
    'FR-1005 (M2-L8b): mã 6 số, hiệu lực 300 giây, gửi lại sau 60 giây, tối đa 5 lần gửi/giờ cho mỗi số. Trả cùng một ' +
    'kết quả dù số có tài khoản hay không. SMS qua provider (provider giả cho tới khi chốt vendor — OQ-006). Không có ' +
    'khôi phục/đổi số (OQ-067).',
  tags: ['Auth'],
  security: [],
  request: { body: json(otpSendBodySchema) },
  responses: {
    200: { description: 'Đã nhận yêu cầu.', ...json(otpSentSchema) },
    400: err('Số điện thoại không hợp lệ (VALIDATION_FAILED).'),
    429: err('Gửi lại trước 60 giây hoặc quá 5 lần/giờ (RATE_LIMITED, `retryAfter` giây); như nhau cho mọi số.'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/auth/patient/otp/verify',
  summary: 'Người chăm sóc — xác minh mã, mở phiên',
  description:
    'FR-1005, FR-1002 (M2-L8b): mã đúng → phiên người chăm sóc (refresh 30 ngày) và trạng thái các liên kết. Mã dùng ' +
    'một lần; sai 5 lần thì mã bị hủy. Ghi audit `auth.login` / `auth.otpFailed`.',
  tags: ['Auth'],
  security: [],
  request: { body: json(otpVerifyBodySchema) },
  responses: {
    200: { description: 'Phiên mới.', ...json(patientSignInSchema) },
    400: err('Mã sai (VALIDATION_FAILED, details `code:mismatch`) hoặc đã hết hạn / bị hủy / chưa gửi (OTP_EXPIRED).'),
    403: err('Mã đúng nhưng tài khoản chưa kích hoạt hoặc bị khóa (ACCOUNT_LOCKED, details `status:<trạng thái>`).'),
  },
})
