import { ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport'
import { authRequired } from '../modules/identity'
import { IS_PUBLIC_KEY } from './public.decorator'
import { IS_REAUTH_KEY } from './reauth.decorator'

/** Deny by default: every route needs a valid access JWT (staff, or caregiver since M2-L8a) unless marked @Public() (FR-1006). */
@Injectable()
export class AuthGuard extends PassportAuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super()
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true
    // JwtStrategy reads this to relax expiry and idle on the reauth route only (M2-L3).
    context.switchToHttp().getRequest().reauth =
      this.reflector.get<boolean>(IS_REAUTH_KEY, context.getHandler()) === true
    return super.canActivate(context)
  }

  // Missing or badly signed token: passport gives no user; errors from JwtStrategy.validate keep their reason.
  handleRequest<T>(err: unknown, user: T | false): T {
    if (err) throw err
    if (!user) throw authRequired()
    return user
  }
}
