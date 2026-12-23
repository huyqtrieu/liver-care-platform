import { randomBytes } from 'node:crypto'
import type { MfaChallenge, StaffLoginBody } from '@liver-care/contracts'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { hash, verify } from '@node-rs/argon2'
import { eq } from 'drizzle-orm'
import type Redis from 'ioredis'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { REDIS } from '../../platform/redis'
import { isLocked, LockoutService } from './lockout'
import { staffUsers } from './schema'

/** What the TOTP step (M1-L6) needs from a challenge. */
export type ChallengeState = { staffId: string; expiresAt: string }

// Keyed by the token's peppered hash, so a Valkey dump does not hand out live challenges.
export const challengeKey = (tokenHash: string) => `auth:mfa-challenge:${tokenHash}`
/** Wrong TOTP codes counted per challenge (FR-1001, OQ-077). */
export const attemptsKey = (tokenHash: string) => `auth:mfa-attempts:${tokenHash}`

// Wrong password, unknown username and non-active account must be indistinguishable (FR-1001, SEC-09).
const loginFailed = () => new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Invalid username or password' })

@Injectable()
export class AuthService {
  // Same default argon2id parameters as real hashes, so a miss costs the same time as a wrong password.
  private readonly dummyHash = hash(randomBytes(16).toString('hex'))

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(ENV) private readonly env: Env,
    private readonly lockout: LockoutService,
  ) {}

  /** FR-1001 step 1: password → short-lived MFA challenge in Valkey. No JWT here. */
  async login({ username, password }: StaffLoginBody): Promise<MfaChallenge> {
    const [user] = await this.db
      .select({
        id: staffUsers.id,
        name: staffUsers.name,
        role: staffUsers.role,
        status: staffUsers.status,
        passwordHash: staffUsers.passwordHash,
        lockedUntil: staffUsers.lockedUntil,
        lockNeedsAdmin: staffUsers.lockNeedsAdmin,
      })
      .from(staffUsers)
      .where(eq(staffUsers.username, username))
    // Always one argon2 verify, also for unknown users and accounts without a password yet.
    const passwordOk = user?.passwordHash
      ? await verify(user.passwordHash, password)
      : await verify(await this.dummyHash, password).then(() => false)
    const actor = user
      ? { kind: 'staff' as const, id: user.id, name: user.name, role: user.role }
      : { kind: 'staff' as const }

    const now = clock.now()
    // A locked account answers like a wrong password (OQ-070 default) and attempts during the lock do not count.
    const locked = !!user && isLocked(user, now)
    if (!user || !passwordOk || user.status !== 'active' || locked) {
      if (user?.status === 'active' && !locked && !passwordOk) await this.lockout.recordFailure(user.id, now)
      await this.audit.record(this.db, { actor, category: 'auth', action: 'auth.login', outcome: 'denied' })
      throw loginFailed()
    }
    await this.lockout.reset(user.id, 'password')

    const token = randomBytes(32).toString('base64url')
    const expiresAt = new Date(now.getTime() + this.env.MFA_CHALLENGE_TTL_SEC * 1000).toISOString()
    const state: ChallengeState = { staffId: user.id, expiresAt }
    await this.redis.set(
      challengeKey(this.crypto.hashToken(token)),
      JSON.stringify(state),
      'EX',
      this.env.MFA_CHALLENGE_TTL_SEC,
    )
    await this.audit.record(this.db, { actor, category: 'auth', action: 'auth.login', outcome: 'ok' })
    return { challengeToken: token, expiresAt }
  }

  /** The challenge behind `token` while it is still valid at `clock.now()`, else null (expired or unknown). */
  async challenge(token: string): Promise<ChallengeState | null> {
    const raw = await this.redis.get(challengeKey(this.crypto.hashToken(token)))
    if (!raw) return null
    const state = JSON.parse(raw) as ChallengeState
    return new Date(state.expiresAt) > clock.now() ? state : null
  }
}
