import { hasPerm, type Me, type Perm } from '@liver-care/core'
import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AUDIT, type Audit, actorOf } from '../platform/audit'
import { DB, type Db } from '../platform/db'
import { IS_AUTHENTICATED_KEY } from './authenticated.decorator'
import { IS_PUBLIC_KEY } from './public.decorator'
import { REQUIRE_PERM_KEY } from './require-perm.decorator'

/**
 * Role permission check after AuthGuard, fail-closed (SEC-02): a non-public route that names no permission is
 * refused even with a valid token. Patient scope is checked by the service (access.scopeFilter / can()).
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()]
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true
    const perms = this.reflector.getAllAndOverride<Perm[]>(REQUIRE_PERM_KEY, targets)
    const me = context.switchToHttp().getRequest<{ user?: Me }>().user
    if (perms?.some((perm) => hasPerm(me, perm))) return true
    // Only routes marked @Authenticated() and without @RequirePerm pass on a principal alone; anything else stays 403.
    if (!perms && me && this.reflector.getAllAndOverride<boolean>(IS_AUTHENTICATED_KEY, targets)) return true
    await this.audit.record(this.db, {
      actor: me ? actorOf(me) : { kind: 'staff' },
      category: 'access',
      action: 'access.denied',
      outcome: 'denied',
    })
    throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Forbidden' })
  }
}
