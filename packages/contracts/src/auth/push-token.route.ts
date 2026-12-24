import { errorEnvelopeSchema } from '../common/error'
import { registry } from '../registry'
import { pushRegistrationSchema, pushTokenBodySchema, pushTokenRemoveBodySchema } from './push-token.schema'

const err = (description: string) => ({ description, content: { 'application/json': { schema: errorEnvelopeSchema } } })
const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } })

registry.registerPath({
  method: 'put',
  path: '/me/push-token',
  summary: 'Đăng ký thiết bị nhận push',
  description:
    'FR-1201 (M5-L17a): token gắn với phiên đang gọi; gọi lại mỗi lần mở app để làm mới. Token đang thuộc tài khoản khác ' +
    'thì chuyển sang tài khoản này. Xóa khi đăng xuất, khóa thủ công, ngừng hoạt động, phát hiện refresh dùng lại; ' +
    '**không** xóa khi phiên chạm trần 12 giờ hoặc khóa tự động (đề xuất, chờ OQ-100). Không ghi token vào log hay audit.',
  tags: ['Auth'],
  security: [{ bearerAuth: [] }],
  request: { body: json(pushTokenBodySchema) },
  responses: {
    200: { description: 'Đã đăng ký; `removeKey` để gỡ khi đăng xuất lúc mất mạng.', ...json(pushRegistrationSchema) },
    400: err('Token không đúng dạng (VALIDATION_FAILED).'),
    401: err('Chưa đăng nhập (AUTH_REQUIRED).'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/push-tokens/remove',
  summary: 'Gỡ đăng ký push khi phiên đã mất',
  description:
    'M5-L17a (D-27): app đăng xuất lúc mất mạng thì gọi lại tới khi được. Chỉ gỡ đúng lần đăng ký đã trả `removeKey`; ' +
    'lần đăng nhập sau trên cùng máy có khóa khác nên không bị ảnh hưởng. Trả 204 dù có tìm thấy hay không.',
  tags: ['Auth'],
  security: [],
  request: { body: json(pushTokenRemoveBodySchema) },
  responses: { 204: { description: 'Xong.' }, 400: err('Dữ liệu không hợp lệ (VALIDATION_FAILED).') },
})
