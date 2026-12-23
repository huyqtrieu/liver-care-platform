import { ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport'
import { authRequired } from '../modules/identity'
import { IS_PUBLIC_KEY } from './public.decorator'

/** Deny by default: every route needs a valid staff access JWT unless marked @Public() (FR-1006). */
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
    return isPublic || super.canActivate(context)
  }

  // Missing or badly signed token: passport gives no user; errors from JwtStrategy.validate keep their reason.
  handleRequest<T>(err: unknown, user: T | false): T {
    if (err) throw err
    if (!user) throw authRequired()
    return user
  }
}
