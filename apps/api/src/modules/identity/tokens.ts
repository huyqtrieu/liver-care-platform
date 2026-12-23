import { randomBytes } from 'node:crypto'
import type { AuthFailureReason, AuthTokens } from '@liver-care/contracts'
import { authPolicy, type Me } from '@liver-care/core'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { and, eq, isNull } from 'drizzle-orm'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { refreshTokens, staffSessions, staffUsers } from './schema'
import { IDLE_MS, isIdle } from './session'

/** JWT access TTL (SRS 6.8: 15 minutes, FR-1002). */
export const ACCESS_TTL_MS = 15 * 60_000
const SESSION_MAX_MS = authPolicy.staffMaxHours * 3_600_000

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Session = typeof staffSessions.$inferSelect

/** Access JWT claims: nothing but who, what kind, and which session row (M1-L6; Tech lead to confirm). */
export type AccessClaims = { sub: string; kind: 'staff'; jti: string; iat: number; exp: number }

/** 401 AUTH_REQUIRED, with the reason in the standard `details` array when clients must tell cases apart. */
export const authRequired = (reason?: AuthFailureReason) =>
  new UnauthorizedException({
    code: 'AUTH_REQUIRED',
    message: 'Authentication required',
    ...(reason && { details: [{ path: 'reason', code: reason, message: reason }] }),
  })

const iso = (ms: number) => new Date(ms).toISOString()

type RefreshOutcome =
  { ok: true; tokens: AuthTokens } | { ok: false; staffId?: string; reason?: AuthFailureReason; action: string }

@Injectable()
export class TokenService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    private readonly jwt: JwtService,
  ) {}

  /** New session (its id is the refresh family and the JWT `jti`) + first token pair, in the caller's transaction. */
  async startSession(tx: Tx, staffId: string, now: Date): Promise<AuthTokens> {
    const [session] = await tx
      .insert(staffSessions)
      .values({ staffId, startedAt: now, lastActivityAt: now })
      .returning()
    return this.issue(tx, session, now)
  }

  /**
   * Rotation with reuse detection (FR-1002): a token that was already rotated revokes its whole family and session.
   * Refresh never extends the idle window (FR-1009). Revocations commit before the 401 is thrown.
   */
  async refresh(token: string): Promise<AuthTokens> {
    const now = clock.now()
    const outcome = await this.db.transaction(async (tx): Promise<RefreshOutcome> => {
      const [row] = await tx
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, this.crypto.hashToken(token)))
      if (!row) return { ok: false, action: 'auth.refresh' }
      const [session] = await tx.select().from(staffSessions).where(eq(staffSessions.id, row.familyId))
      const [staff] = await tx
        .select({ status: staffUsers.status })
        .from(staffUsers)
        .where(eq(staffUsers.id, row.staffId))
      const deny = async (reason: AuthFailureReason | undefined, action = 'auth.refresh'): Promise<RefreshOutcome> => {
        await this.revokeFamily(tx, session.id, now)
        return { ok: false, staffId: row.staffId, reason, action }
      }

      if (row.revokedAt) return deny('refreshReused', 'auth.refreshReuse')
      if (session.revokedAt) return deny(undefined)
      if (TokenService.pastCap(session.startedAt, now)) return deny('sessionMax')
      // Idle needs reauth (M2), not a new login, so the family stays; refresh never extends the window (FR-1009).
      if (isIdle(session.lastActivityAt, now))
        return { ok: false, staffId: row.staffId, reason: 'idle', action: 'auth.refresh' }
      // FR-1008 / NFR-014: a locked, invited or deactivated account loses its sessions.
      if (staff?.status !== 'active') return deny(undefined)

      // Only one concurrent caller can flip revoked_at; the loser is treated as reuse.
      const rotated = await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)))
        .returning({ id: refreshTokens.id })
      if (!rotated.length) return deny('refreshReused', 'auth.refreshReuse')
      return { ok: true, tokens: await this.issue(tx, session, now) }
    })

    if (outcome.ok) return outcome.tokens
    await this.audit.record(this.db, {
      actor: { kind: 'staff', id: outcome.staffId },
      category: 'auth',
      action: outcome.action,
      outcome: 'denied',
    })
    throw authRequired(outcome.reason)
  }

  /**
   * Logout (M2-L4a, FR-1002): revokes the caller's session and refresh family and audits `auth.logout` in one
   * transaction (FR-1008). A refresh token of that family used afterwards still answers 401 `refreshReused` as
   * SRS FR-1002 has it (owner decision at approve-trd), so the check order in refresh() is unchanged.
   */
  async logout(me: Pick<Me, 'id' | 'name' | 'role'>, sessionId: string): Promise<void> {
    const now = clock.now()
    await this.db.transaction(async (tx) => {
      await this.revokeFamily(tx, sessionId, now)
      await this.audit.record(tx, {
        actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
        category: 'auth',
        action: 'auth.logout',
        outcome: 'ok',
      })
    })
  }

  /**
   * Reauth (M2-L3, FR-1009): the same session goes on with a fresh idle window and a new token pair; refresh tokens
   * issued before it become used ones, as after a rotation (FR-1002).
   */
  async continueSession(tx: Tx, sessionId: string, now: Date): Promise<AuthTokens> {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.familyId, sessionId), isNull(refreshTokens.revokedAt)))
    const [session] = await tx
      .update(staffSessions)
      .set({ lastActivityAt: now })
      .where(eq(staffSessions.id, sessionId))
      .returning()
    return this.issue(tx, session, now)
  }

  /** True once `staffMaxHours` have passed since the session started (SRS 6.8). */
  static pastCap(startedAt: Date, now: Date): boolean {
    return now.getTime() >= startedAt.getTime() + SESSION_MAX_MS
  }

  /** Ends every open session of a staff member and their refresh families (FR-1008; M2-L2 lockout, M2-L15b). */
  async revokeSessions(tx: Tx | Db, staffId: string, now: Date): Promise<void> {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.staffId, staffId), isNull(refreshTokens.revokedAt)))
    await tx
      .update(staffSessions)
      .set({ revokedAt: now })
      .where(and(eq(staffSessions.staffId, staffId), isNull(staffSessions.revokedAt)))
  }

  /** Ends a session: the session row and every refresh token of its family (FR-1002, FR-1008). */
  async revokeFamily(tx: Tx | Db, sessionId: string, now: Date): Promise<void> {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.familyId, sessionId), isNull(refreshTokens.revokedAt)))
    await tx
      .update(staffSessions)
      .set({ revokedAt: now })
      .where(and(eq(staffSessions.id, sessionId), isNull(staffSessions.revokedAt)))
  }

  private async issue(tx: Tx, session: Session, now: Date): Promise<AuthTokens> {
    const refreshToken = randomBytes(32).toString('base64url')
    const sessionExpiresAt = session.startedAt.getTime() + SESSION_MAX_MS
    await tx.insert(refreshTokens).values({
      staffId: session.staffId,
      familyId: session.id,
      tokenHash: this.crypto.hashToken(refreshToken),
      expiresAt: new Date(sessionExpiresAt),
    })
    // iat/exp come from the server clock (platform/clock.ts) so expiry is testable; the guard verifies the same way.
    const iat = Math.floor(now.getTime() / 1000)
    const claims: AccessClaims = {
      sub: session.staffId,
      kind: 'staff',
      jti: session.id,
      iat,
      // Never past the session cap (FR-1002): a token issued near the 12 h mark expires with the session.
      exp: Math.min(iat + ACCESS_TTL_MS / 1000, Math.floor(sessionExpiresAt / 1000)),
    }
    return {
      accessToken: await this.jwt.signAsync(claims),
      accessExpiresAt: iso(claims.exp * 1000),
      refreshToken,
      idleExpiresAt: iso(session.lastActivityAt.getTime() + IDLE_MS),
      sessionExpiresAt: iso(sessionExpiresAt),
    }
  }
}
