import { errorEnvelopeSchema } from '../common/error'
import { registry } from '../registry'
import {
  authTokensSchema,
  mfaChallengeSchema,
  refreshBodySchema,
  staffLoginBodySchema,
  staffMfaBodySchema,
} from './staff-auth.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })

registry.registerPath({
  method: 'post',
  path: '/auth/staff/login',
  summary: 'Đăng nhập nhân viên — bước 1 (mật khẩu)',
  description:
    'Sai mật khẩu, không có tài khoản, tài khoản khóa: cùng một lỗi 401 (FR-1001). Thành công trả challenge MFA, chưa cấp JWT.',
  tags: ['Auth'],
  security: [],
  request: { body: json(staffLoginBodySchema) },
  responses: {
    200: { description: 'Challenge MFA.', ...json(mfaChallengeSchema) },
    400: err('Dữ liệu không hợp lệ.'),
    401: err('Thông tin đăng nhập không đúng.'),
    429: err('Quá nhiều lần thử (RATE_LIMITED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/auth/staff/mfa',
  summary: 'Đăng nhập nhân viên — bước 2 (TOTP)',
  tags: ['Auth'],
  security: [],
  request: { body: json(staffMfaBodySchema) },
  responses: {
    200: { description: 'Access + refresh token.', ...json(authTokensSchema) },
    400: err('Dữ liệu không hợp lệ.'),
    401: err('Mã sai hoặc challenge hết hạn.'),
    429: err('Quá số lần thử mã cho challenge này (RATE_LIMITED, OQ-077) — đăng nhập lại từ bước 1.'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/auth/refresh',
  summary: 'Làm mới token (rotation)',
  description:
    'Dùng lại refresh token đã xoay vòng → thu hồi cả family, trả 401. Không gia hạn cửa sổ idle (FR-1009). ' +
    '401 luôn là AUTH_REQUIRED, lý do nằm ở details: phần tử {path: "reason", code: accessExpired | idle | sessionMax | refreshReused}.',
  tags: ['Auth'],
  security: [],
  request: { body: json(refreshBodySchema) },
  responses: {
    200: { description: 'Cặp token mới.', ...json(authTokensSchema) },
    400: err('Dữ liệu không hợp lệ.'),
    401: err('Refresh token không hợp lệ / đã thu hồi / idle / quá trần phiên (AUTH_REQUIRED, details.reason).'),
  },
})
