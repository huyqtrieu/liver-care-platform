import { errorEnvelopeSchema } from '../common/error'
import { activityHeaderSchema, bearerAuth } from '../common/security'
import { registry } from '../registry'
import {
  authTokensSchema,
  meSchema,
  mfaChallengeSchema,
  reauthBodySchema,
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
    '401 luôn là AUTH_REQUIRED, lý do nằm ở details: phần tử {path: "reason", code: accessExpired | idle | sessionMax | refreshReused}. ' +
    'Sau POST /auth/logout, mọi refresh token của phiên (hiện tại hay đã xoay) → 401 AUTH_REQUIRED; reason và audit giữ như FR-1002 ' +
    '(refreshReused, auth.refreshReuse). Client coi 401 này là "về màn đăng nhập", không thử lại (single-flight, HZ-60).',
  tags: ['Auth'],
  security: [],
  request: { body: json(refreshBodySchema) },
  responses: {
    200: { description: 'Cặp token mới.', ...json(authTokensSchema) },
    400: err('Dữ liệu không hợp lệ.'),
    401: err('Refresh token không hợp lệ / đã thu hồi / idle / quá trần phiên (AUTH_REQUIRED, details.reason).'),
  },
})

registry.register('Me', meSchema)

registry.registerPath({
  method: 'get',
  path: '/me',
  summary: 'Thông tin người đang đăng nhập',
  description:
    'Vai trò, trạng thái, tên hiển thị, teamIds, dựng từ Me của guard (FR-1006, M2-L4a). Không có dữ liệu lâm sàng, grant hay links. ' +
    'Mọi tài khoản có access token hợp lệ đều gọi được (@Authenticated()), không cần quyền vai trò. Người chăm sóc ' +
    '(M2-L8a): `role = caregiver`, `patientCodes` = mã hồ sơ của các liên kết `active`.',
  tags: ['Auth'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    200: { description: 'Người đang đăng nhập.', ...json(meSchema) },
    401: err('Chưa đăng nhập / phiên hết hạn hoặc đã thu hồi (AUTH_REQUIRED, details.reason accessExpired | idle).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/auth/logout',
  summary: 'Đăng xuất',
  description:
    'Thu hồi refresh family và phiên hiện tại (session = jti của access token), ghi audit auth.logout (FR-1002, FR-1008). ' +
    'Sau đó access token cũ → 401; refresh cũ → 401 AUTH_REQUIRED (xem POST /auth/refresh). ' +
    'Phiên đã idle → 401 idle trước khi tới route, client tự xóa token cục bộ. @Authenticated().',
  tags: ['Auth'],
  security: bearerAuth,
  request: { headers: activityHeaderSchema },
  responses: {
    204: { description: 'Đã đăng xuất.' },
    401: err('Chưa đăng nhập / phiên hết hạn hoặc đã thu hồi (AUTH_REQUIRED, details.reason accessExpired | idle).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/auth/reauth',
  summary: 'Mở khóa phiên sau idle',
  description:
    'FR-1009 (M2-L3): gửi access token của chính phiên đang bị chặn idle — kể cả đã hết hạn 15 phút, riêng route này ' +
    '(chữ ký, phiên chưa thu hồi, tài khoản active vẫn được kiểm) — kèm mật khẩu + TOTP. Trả cặp token mới (refresh ' +
    'xoay vòng, refresh cũ thành đã dùng) và đặt lại idle; không vượt trần staffMaxHours (401 sessionMax). Sai mật khẩu ' +
    'tính vào bộ đếm khóa (FR-1003); sai liên tiếp đủ REAUTH_MAX_ATTEMPTS thì phiên bị thu hồi. Tài khoản đang khóa tự ' +
    'động ở keep-session mode vẫn reauth được phiên đang mở (HZ-53).',
  tags: ['Auth'],
  security: bearerAuth,
  request: {
    headers: activityHeaderSchema,
    body: { content: { 'application/json': { schema: reauthBodySchema } } },
  },
  responses: {
    200: { description: 'Cặp token mới.', ...json(authTokensSchema) },
    400: err('Dữ liệu không hợp lệ.'),
    401: err('Sai mật khẩu/TOTP, phiên đã thu hồi hoặc quá trần phiên (AUTH_REQUIRED, details.reason sessionMax).'),
  },
})
