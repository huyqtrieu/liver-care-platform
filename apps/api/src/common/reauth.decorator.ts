import { applyDecorators, SetMetadata } from '@nestjs/common'
import { Authenticated } from './authenticated.decorator'

export const IS_REAUTH_KEY = 'isReauth'
/**
 * FR-1009 reauth route only (M2-L3): the guard accepts the session's access token past its expiry and idle limit,
 * still checking signature, session and account status. The route scan in auth-guard.test.mjs pins it to one route.
 */
export const Reauth = (): MethodDecorator => applyDecorators(SetMetadata(IS_REAUTH_KEY, true), Authenticated())
