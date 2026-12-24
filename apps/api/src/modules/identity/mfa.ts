import type { AuthTokens, StaffMfaBody } from '@liver-care/contracts'
import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import { verify } from 'otplib'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { KEY_STORE, type KeyStore } from '../../platform/key-store'
import { AuthService, attemptsKey, challengeKey } from './auth.service'
import { isLocked, LockoutService } from './lockout'
import { staffUsers } from './schema'
import { authRequired, TokenService } from './tokens'

const TOTP_PERIOD_SEC = 30
// One 30 s step either side for clock drift between the phone and the server.
const TOTP_TOLERANCE_SEC = 30
// A used (staff, time step) pair is remembered past the tolerance window, so the same code never works twice.
const USED_CODE_TTL_MS = 120_000

/** TOTP check shared by sign-in step 2 and reauth (M2-L3): valid within ±1 step and never used before. */
export async function totpOk(
  store: KeyStore,
  crypto: FieldCrypto,
  staffId: string,
  secretEnc: string,
  code: string,
  now: Date,
): Promise<boolean> {
  const secret = crypto.decrypt(secretEnc, `staff_users.totp_secret_enc:${staffId}`)
  const epoch = Math.floor(now.getTime() / 1000)
  const result = await verify({ secret, token: code, epoch, epochTolerance: TOTP_TOLERANCE_SEC })
  if (!result.valid) return false
  const step = Math.floor(epoch / TOTP_PERIOD_SEC) + result.delta
  return store.setIfAbsent(`auth:totp-used:${staffId}:${step}`, '1', USED_CODE_TTL_MS)
}

@Injectable()
export class MfaService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(KEY_STORE) private readonly store: KeyStore,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(ENV) private readonly env: Env,
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly lockout: LockoutService,
  ) {}

  /** FR-1001 step 2: TOTP against the challenge from step 1 → access JWT + refresh token (FR-1002). */
  async verify({ challengeToken, code }: StaffMfaBody): Promise<AuthTokens> {
    const now = clock.now()
    const tokenHash = this.crypto.hashToken(challengeToken)
    const state = await this.auth.challenge(challengeToken)
    if (!state) return this.deny(undefined)

    // Counted before the check, so parallel guesses on one challenge cannot exceed the limit (OQ-077).
    const attempts = await this.store.increment(attemptsKey(tokenHash), this.env.MFA_CHALLENGE_TTL_SEC * 1000)
    if (attempts > this.env.MFA_MAX_ATTEMPTS) {
      // The counter stays until its TTL: deleting it would let an in-flight request start again from 1.
      await this.store.remove(challengeKey(tokenHash))
      await this.record(state.staffId, 'denied')
      throw new HttpException(
        { code: 'RATE_LIMITED', message: 'Too many attempts; sign in again', retryAfter: 0 },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    const [staff] = await this.db
      .select({
        status: staffUsers.status,
        totpSecretEnc: staffUsers.totpSecretEnc,
        lockedUntil: staffUsers.lockedUntil,
        lockNeedsAdmin: staffUsers.lockNeedsAdmin,
      })
      .from(staffUsers)
      .where(eq(staffUsers.id, state.staffId))
    // Locked after step 1 (e.g. by failures elsewhere): the open challenge no longer leads to a session.
    if (staff?.status !== 'active' || !staff.totpSecretEnc || isLocked(staff, now)) {
      await this.store.remove(challengeKey(tokenHash), attemptsKey(tokenHash))
      return this.deny(state.staffId)
    }

    if (!(await totpOk(this.store, this.crypto, state.staffId, staff.totpSecretEnc, code, now))) {
      if (this.env.LOCKOUT_COUNT_TOTP) await this.lockout.recordFailure(state.staffId, now, 'totp')
      return this.deny(state.staffId)
    }

    await this.store.remove(challengeKey(tokenHash), attemptsKey(tokenHash))
    await this.lockout.reset(state.staffId, 'totp')
    return this.db.transaction(async (tx) => {
      await tx.update(staffUsers).set({ lastLoginAt: now }).where(eq(staffUsers.id, state.staffId))
      const tokens = await this.tokens.startSession(tx, state.staffId, now)
      await this.audit.record(tx, {
        actor: { kind: 'staff', id: state.staffId },
        category: 'auth',
        action: 'auth.mfa',
        outcome: 'ok',
      })
      return tokens
    })
  }

  private record(staffId: string | undefined, outcome: 'ok' | 'denied') {
    return this.audit.record(this.db, {
      actor: { kind: 'staff', id: staffId },
      category: 'auth',
      action: 'auth.mfa',
      outcome,
    })
  }

  private async deny(staffId: string | undefined): Promise<never> {
    await this.record(staffId, 'denied')
    throw authRequired()
  }
}
