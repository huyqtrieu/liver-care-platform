import type { StaffRoleBody, StaffStatusBody } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { and, count, eq, ne, sql } from 'drizzle-orm'
import { invalid, notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { DB, type Db, type Tx } from '../../platform/db'
import { dropStaffPush } from './push-tokens'
import { staffUsers } from './schema'
import { TokenService } from './tokens'

/**
 * FR-901, FR-1008 (M2-L15b): what the admin changes directly — role and account status. Invites (L14), teams and MFA
 * reset (L15a) go through the head instead. A role change without approval can be used to get around the two-person
 * rule (raise someone to head, who then approves): SRS deviation, proposal pending PO + department (HZ-58).
 */
@Injectable()
export class StaffAdminService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    private readonly tokens: TokenService,
  ) {}

  async changeRole(me: Me, staffId: string, { role }: StaffRoleBody): Promise<void> {
    const now = clock.now()
    await this.db.transaction(async (tx) => {
      const target = await this.lockTarget(tx, me, staffId)
      if (target.role === role) return
      if (target.role === 'admin' && target.status === 'active') await this.keepOneAdmin(tx, staffId, 'role')
      await tx.update(staffUsers).set({ role, updatedAt: now }).where(eq(staffUsers.id, staffId))
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: 'admin.staffRoleChange',
        outcome: 'ok',
        targetId: staffId,
        detail: { fields: ['role'] },
      })
    })
  }

  /** Lock and deactivate end every open session in the same transaction (FR-1008). */
  async setStatus(me: Me, staffId: string, { status, reason }: StaffStatusBody): Promise<void> {
    const now = clock.now()
    await this.db.transaction(async (tx) => {
      const target = await this.lockTarget(tx, me, staffId)
      if (target.status === 'invited') throw invalid('status', 'invited', 'Not activated yet')
      if (target.status === status) return
      if (status !== 'active' && target.role === 'admin' && target.status === 'active')
        await this.keepOneAdmin(tx, staffId, 'status')
      await tx.update(staffUsers).set({ status, updatedAt: now }).where(eq(staffUsers.id, staffId))
      if (status !== 'active') {
        await this.tokens.revokeSessions(tx, staffId, now)
        await dropStaffPush(tx, staffId)
      }
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: 'admin.staffStatus',
        outcome: 'ok',
        targetId: staffId,
        reason,
        detail: { fields: ['status'] },
      })
    })
  }

  /** The row, locked for this change; nobody changes their own account (SRS 6.7 canManageUser). */
  private async lockTarget(tx: Tx, me: Me, staffId: string) {
    if (staffId === me.id) throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Not on yourself' })
    const [target] = await tx
      .select({ role: staffUsers.role, status: staffUsers.status })
      .from(staffUsers)
      .where(eq(staffUsers.id, staffId))
      .for('update')
    if (!target) throw notFound()
    return target
  }

  /** At least one other active admin must remain, or nobody could manage accounts any more. */
  private async keepOneAdmin(tx: Tx, staffId: string, path: string) {
    // One at a time until commit: two parallel demotions would each still count the other admin (AF-09).
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('identity.keepOneAdmin'))`)
    const [{ n }] = await tx
      .select({ n: count() })
      .from(staffUsers)
      .where(and(eq(staffUsers.role, 'admin'), eq(staffUsers.status, 'active'), ne(staffUsers.id, staffId)))
    if (n === 0) throw invalid(path, 'lastAdmin', 'The last active admin stays')
  }
}
