import { SetMetadata } from '@nestjs/common'

export const IS_AUTHENTICATED_KEY = 'isAuthenticated'
/**
 * Self-service route: needs a valid access token (AuthGuard: signature, expiry, idle, status) but no role
 * permission. Only `/v1/me`, `/v1/auth/logout` (M2-L4a, OQ-085 option (a) chosen at approve-trd) and `/v1/auth/reauth`
 * (M2-L3, via @Reauth()), an exception to the @RequirePerm convention (ARC-03); the route scan in auth-guard.test.mjs
 * pins that list.
 */
export const Authenticated = (): MethodDecorator & ClassDecorator => SetMetadata(IS_AUTHENTICATED_KEY, true)
