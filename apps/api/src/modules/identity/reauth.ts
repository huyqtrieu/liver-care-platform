import type { AuthTokens, ReauthBody } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { verify } from '@node-rs/argon2'
import { eq } from 'drizzle-orm'
import type Redis from 'ioredis'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { REDIS } from '../../platform/redis'
import { isLocked, LockoutService } from './lockout'
import { totpOk } from './mfa'
import { staffSessions, staffUsers } from './schema'
import { authRequired, TokenService } from './tokens'

const attemptsKey = (sessionId: string) => `auth:reauth-attempts:${sessionId}`

/**
 * FR-1009 reauth (M2-L3): continues the caller's session after idle with password + TOTP. It is not a new sign-in, so
 * an account under an automatic lock in keep-session mode may still do it (HZ-53); the session cap still holds.
 */
@Injectable()
export class ReauthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(ENV) private readonly env: Env,
    private readonly tokens: TokenService,
    private readonly lockout: LockoutService,
  ) {}

  async reauth(
    me: Pick<Me, 'id' | 'kind' | 'name' | 'role'>,
    sessionId: string,
    body: ReauthBody,
  ): Promise<AuthTokens> {
    // Staff only (FR-1009): a caregiver session has no password, TOTP or idle lock (M2-L8a).
    if (me.kind !== 'staff') throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Staff only' })
    const now = clock.now()
    const actor = { kind: 'staff' as const, id: me.id, name: me.name, role: me.role }
    const [row] = await this.db
      .select({
        startedAt: staffSessions.startedAt,
        passwordHash: staffUsers.passwordHash,
        totpSecretEnc: staffUsers.totpSecretEnc,
        lockedUntil: staffUsers.lockedUntil,
        lockNeedsAdmin: staffUsers.lockNeedsAdmin,
      })
      .from(staffSessions)
      .innerJoin(staffUsers, eq(staffUsers.id, staffSessions.staffId))
      .where(eq(staffSessions.id, sessionId))
    const deny = async (reason?: 'sessionMax'): Promise<never> => {
      await this.audit.record(this.db, { actor, category: 'auth', action: 'auth.reauth', outcome: 'denied' })
      throw authRequired(reason)
    }

    if (TokenService.pastCap(row.startedAt, now)) {
      await this.tokens.revokeFamily(this.db, sessionId, now)
      return deny('sessionMax')
    }

    // Counted before the check, so parallel attempts cannot exceed REAUTH_MAX_ATTEMPTS.
    const [[, attempts]] = (await this.redis
      .multi()
      .incr(attemptsKey(sessionId))
      .expire(attemptsKey(sessionId), 86_400)
      .exec()) as [[null, number]]
    if (attempts > this.env.REAUTH_MAX_ATTEMPTS) {
      await this.tokens.revokeFamily(this.db, sessionId, now)
      return deny()
    }

    const passwordOk = !!row.passwordHash && (await verify(row.passwordHash, body.password))
    const codeOk =
      passwordOk &&
      !!row.totpSecretEnc &&
      (await totpOk(this.redis, this.crypto, me.id, row.totpSecretEnc, body.code, now))
    if (!codeOk) {
      // Wrong passwords count toward the lockout, wrong codes only if configured (OQ-077); never while already
      // locked, as at sign-in (keep-session mode lets a locked account's session reach here).
      if (!isLocked(row, now) && (!passwordOk || this.env.LOCKOUT_COUNT_TOTP))
        await this.lockout.recordFailure(me.id, now, passwordOk ? 'totp' : 'password')
      if (attempts >= this.env.REAUTH_MAX_ATTEMPTS) await this.tokens.revokeFamily(this.db, sessionId, now)
      return deny()
    }

    await this.redis.del(attemptsKey(sessionId))
    await this.lockout.reset(me.id, 'password', 'totp')
    return this.db.transaction(async (tx) => {
      const tokens = await this.tokens.continueSession(tx, sessionId, now)
      await this.audit.record(tx, { actor, category: 'auth', action: 'auth.reauth', outcome: 'ok' })
      return tokens
    })
  }
}
