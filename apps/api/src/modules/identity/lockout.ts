import { authPolicy, type Me } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { eq, sql } from 'drizzle-orm'
import { notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { KEY_STORE, type KeyStore } from '../../platform/key-store'
import { staffUsers } from './schema'
import { TokenService } from './tokens'

const DAY_MS = 86_400_000
// Counted per username (OQ-078 interim, owner 2026-12-23); a per-IP scope would change only these keys.
type FailureKind = 'password' | 'totp'
// TOTP failures have their own run: a correct password must not wipe them, or guessing codes never locks (OQ-077).
const failuresKey = (staffId: string, kind: FailureKind) => `auth:login-failures:${kind}:${staffId}`
const lockingKey = (staffId: string) => `auth:locking:${staffId}`
const autoLocksKey = (staffId: string) => `auth:auto-locks:${staffId}`

type LockState = { lockedUntil: Date | null; lockNeedsAdmin: boolean }

/** Locked now: a hard lock until an admin clears it, or an automatic lock until `lockedUntil` (FR-1003). */
export const isLocked = (s: LockState, now: Date): boolean =>
  s.lockNeedsAdmin || (s.lockedUntil !== null && s.lockedUntil > now)

/**
 * FR-1003 lockout (M2-L2). Counters live in the key store (SRS: server-side); the lock itself is in `staff_users`, so
 * losing Valkey forgets failures, never a lock. An automatic lock leaves `status` alone: with LOCKOUT_SESSIONS=revoke
 * (SRS FR-1008 default) it ends the open sessions here; with `keep` they go on and only new sign-ins wait (HZ-53).
 */
@Injectable()
export class LockoutService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(KEY_STORE) private readonly store: KeyStore,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
    private readonly tokens: TokenService,
  ) {}

  /**
   * One more consecutive failure of `kind`; reaching `failLock` locks for `failLockMin`, and the `hardLockPer24h`-th lock
   * in 24 h is hard. A burst of parallel failures locks once: one caller wins a short Valkey mutex and re-reads the row.
   */
  async recordFailure(staffId: string, now: Date, kind: FailureKind = 'password'): Promise<void> {
    const failures = await this.store.increment(failuresKey(staffId, kind), DAY_MS)
    if (failures < authPolicy.failLock) return
    if (!(await this.store.setIfAbsent(lockingKey(staffId), '1', 10_000))) return
    try {
      const at = now.getTime()
      const before = await this.store.timesSince(autoLocksKey(staffId), at - DAY_MS)
      const hard = before.length + 1 >= authPolicy.hardLockPer24h
      const locked = await this.db.transaction(async (tx) => {
        const [row] = await tx
          .select({ lockedUntil: staffUsers.lockedUntil, lockNeedsAdmin: staffUsers.lockNeedsAdmin })
          .from(staffUsers)
          .where(eq(staffUsers.id, staffId))
          .for('update')
        // Late failures of a burst that already locked the account: nothing more to do.
        if (!row || isLocked(row, now)) return false
        await tx
          .update(staffUsers)
          .set({
            lockedUntil: new Date(at + authPolicy.failLockMin * 60_000),
            // A hard lock only ever turns on here; only an admin unlock clears it.
            lockNeedsAdmin: sql`${staffUsers.lockNeedsAdmin} or ${hard}`,
            updatedAt: now,
          })
          .where(eq(staffUsers.id, staffId))
        if (this.env.LOCKOUT_SESSIONS === 'revoke') await this.tokens.revokeSessions(tx, staffId, now)
        await this.audit.record(tx, {
          actor: { kind: 'system', name: 'lockout' },
          category: 'auth',
          action: hard ? 'auth.hardLock' : 'auth.autoLock',
          outcome: 'ok',
          targetId: staffId,
        })
        return true
      })
      // Valkey follows the committed lock, so a failed DB write never leaves a phantom entry in the 24 h history.
      // History first: if the second step is lost, the account locks sooner, never later.
      if (locked) await this.store.addTime(autoLocksKey(staffId), at, at - DAY_MS, DAY_MS)
      await this.store.remove(failuresKey(staffId, 'password'), failuresKey(staffId, 'totp'))
    } finally {
      await this.store.remove(lockingKey(staffId))
    }
  }

  /** A correct password (or code) ends the run of consecutive failures of that kind. */
  async reset(staffId: string, ...kinds: FailureKind[]): Promise<void> {
    await this.store.remove(...kinds.map((kind) => failuresKey(staffId, kind)))
  }

  /** Admin unlock (FR-1003): clears the automatic and hard lock and the 24 h history, audited with the reason. */
  async unlock(me: Pick<Me, 'id' | 'kind' | 'name' | 'role'>, staffId: string, reason: string): Promise<void> {
    // Nobody changes their own account state (canManageUser, SRS 6.7).
    if (me.id === staffId) throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Not allowed on yourself' })
    const now = clock.now()
    await this.db.transaction(async (tx) => {
      const unlocked = await tx
        .update(staffUsers)
        .set({ lockedUntil: null, lockNeedsAdmin: false, updatedAt: now })
        .where(eq(staffUsers.id, staffId))
        .returning({ id: staffUsers.id })
      if (!unlocked.length) throw notFound()
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: 'admin.staffUnlock',
        outcome: 'ok',
        targetId: staffId,
        reason,
      })
    })
    await this.store.remove(failuresKey(staffId, 'password'), failuresKey(staffId, 'totp'), autoLocksKey(staffId))
  }
}
