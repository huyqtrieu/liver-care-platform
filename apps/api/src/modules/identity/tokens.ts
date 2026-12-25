import { randomBytes } from 'node:crypto'
import type { AuthFailureReason, AuthTokens } from '@liver-care/contracts'
import { authPolicy, type Me } from '@liver-care/core'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { and, eq, isNull } from 'drizzle-orm'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db, type Tx } from '../../platform/db'
import { dropSessionPush } from './push-tokens'
import { patientRefreshTokens, patientSessions, patientUsers, refreshTokens, staffSessions, staffUsers } from './schema'
import { IDLE_MS, isIdle } from './session'

/** JWT access TTL (SRS 6.8: 15 minutes, FR-1002). */
export const ACCESS_TTL_MS = 15 * 60_000
const SESSION_MAX_MS = authPolicy.staffMaxHours * 3_600_000
// Caregiver refresh token lifetime (FR-1002: 30 days); each rotation starts a new 30 days.
const PATIENT_REFRESH_MS = authPolicy.patientRefreshDays * 86_400_000

type Session = typeof staffSessions.$inferSelect
type PatientSession = typeof patientSessions.$inferSelect

/**
 * Access JWT claims: nothing but who, what kind, and which session row (M1-L6; Tech lead to confirm). `patient` =
 * caregiver account, `sub` a `patient_users` id and `jti` a `patient_sessions` id (M2-L8a).
 */
export type AccessClaims = { sub: string; kind: 'staff' | 'patient'; jti: string; iat: number; exp: number }

/** 401 AUTH_REQUIRED, with the reason in the standard `details` array when clients must tell cases apart. */
export const authRequired = (reason?: AuthFailureReason) =>
  new UnauthorizedException({
    code: 'AUTH_REQUIRED',
    message: 'Authentication required',
    ...(reason && { details: [{ path: 'reason', code: reason, message: reason }] }),
  })

const iso = (ms: number) => new Date(ms).toISOString()

type RefreshOutcome =
  | { ok: true; tokens: AuthTokens }
  | {
      ok: false
      actor?: { kind: 'staff' | 'patientUser'; id: string }
      reason?: AuthFailureReason
      action: string
    }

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

  /** New caregiver session + first token pair (M2-L8a); only the OTP sign-in of M2-L8b calls it. */
  async startPatientSession(tx: Tx, userId: string, now: Date): Promise<AuthTokens> {
    const [session] = await tx.insert(patientSessions).values({ userId, startedAt: now }).returning()
    return this.issuePatient(tx, session, now)
  }

  /**
   * Rotation with reuse detection (FR-1002): a token that was already rotated revokes its whole family and session.
   * Refresh never extends the idle window (FR-1009). Revocations commit before the 401 is thrown. A token that is
   * not a staff one is tried as a caregiver one (same endpoint, M2-L8a).
   */
  async refresh(token: string): Promise<AuthTokens> {
    const now = clock.now()
    const outcome = await this.db.transaction(async (tx): Promise<RefreshOutcome> => {
      const hash = this.crypto.hashToken(token)
      const [row] = await tx.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, hash))
      if (!row) return this.refreshPatient(tx, hash, now)
      const [session] = await tx.select().from(staffSessions).where(eq(staffSessions.id, row.familyId))
      const [staff] = await tx
        .select({ status: staffUsers.status })
        .from(staffUsers)
        .where(eq(staffUsers.id, row.staffId))
      const deny = async (reason: AuthFailureReason | undefined, action = 'auth.refresh'): Promise<RefreshOutcome> => {
        await this.revokeFamily(tx, session.id, now)
        // Only on a live session: after a lock or the 12 h cap every refresh token reads as used (HZ-53).
        if (reason === 'refreshReused' && !session.revokedAt) await dropSessionPush(tx, session.id)
        return { ok: false, actor: { kind: 'staff', id: row.staffId }, reason, action }
      }

      if (row.revokedAt) return deny('refreshReused', 'auth.refreshReuse')
      if (session.revokedAt) return deny(undefined)
      if (TokenService.pastCap(session.startedAt, now)) return deny('sessionMax')
      // Idle needs reauth (M2), not a new login, so the family stays; refresh never extends the window (FR-1009).
      if (isIdle(session.lastActivityAt, now))
        return { ok: false, actor: { kind: 'staff', id: row.staffId }, reason: 'idle', action: 'auth.refresh' }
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
      actor: outcome.actor ?? { kind: 'staff' },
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
  async logout(me: Pick<Me, 'id' | 'kind' | 'name' | 'role'>, sessionId: string): Promise<void> {
    const now = clock.now()
    const patient = me.kind === 'patient'
    await this.db.transaction(async (tx) => {
      await (patient ? this.revokePatientFamily(tx, sessionId, now) : this.revokeFamily(tx, sessionId, now))
      await dropSessionPush(tx, sessionId)
      await this.audit.record(tx, {
        actor: { kind: patient ? 'patientUser' : 'staff', id: me.id, name: me.name, role: me.role },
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

  /** Ends a caregiver session and its refresh family (FR-1002). */
  async revokePatientFamily(tx: Tx | Db, sessionId: string, now: Date): Promise<void> {
    await tx
      .update(patientRefreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(patientRefreshTokens.familyId, sessionId), isNull(patientRefreshTokens.revokedAt)))
    await tx
      .update(patientSessions)
      .set({ revokedAt: now })
      .where(and(eq(patientSessions.id, sessionId), isNull(patientSessions.revokedAt)))
  }

  /** Caregiver half of refresh(): same reuse rule; no idle window; expired after `patientRefreshDays`. */
  private async refreshPatient(tx: Tx, hash: string, now: Date): Promise<RefreshOutcome> {
    const [row] = await tx.select().from(patientRefreshTokens).where(eq(patientRefreshTokens.tokenHash, hash))
    if (!row) return { ok: false, action: 'auth.refresh' }
    const [session] = await tx.select().from(patientSessions).where(eq(patientSessions.id, row.familyId))
    const [user] = await tx
      .select({ status: patientUsers.status })
      .from(patientUsers)
      .where(eq(patientUsers.id, row.userId))
    const actor = { kind: 'patientUser' as const, id: row.userId }
    const deny = async (reason: AuthFailureReason | undefined, action = 'auth.refresh'): Promise<RefreshOutcome> => {
      await this.revokePatientFamily(tx, session.id, now)
      if (reason === 'refreshReused' && !session.revokedAt) await dropSessionPush(tx, session.id)
      return { ok: false, actor, reason, action }
    }

    if (row.revokedAt) return deny('refreshReused', 'auth.refreshReuse')
    if (session.revokedAt) return deny(undefined)
    if (row.expiresAt <= now) return deny('sessionMax')
    if (user?.status !== 'active') return deny(undefined)
    const rotated = await tx
      .update(patientRefreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(patientRefreshTokens.id, row.id), isNull(patientRefreshTokens.revokedAt)))
      .returning({ id: patientRefreshTokens.id })
    if (!rotated.length) return deny('refreshReused', 'auth.refreshReuse')
    return { ok: true, tokens: await this.issuePatient(tx, session, now) }
  }

  /** Access 15 min like staff; no idle window or cap for caregivers, so both "expires" fields carry the refresh expiry. */
  private async issuePatient(tx: Tx, session: PatientSession, now: Date): Promise<AuthTokens> {
    const refreshToken = randomBytes(32).toString('base64url')
    const refreshExpiresAt = iso(now.getTime() + PATIENT_REFRESH_MS)
    await tx.insert(patientRefreshTokens).values({
      userId: session.userId,
      familyId: session.id,
      tokenHash: this.crypto.hashToken(refreshToken),
      expiresAt: new Date(refreshExpiresAt),
    })
    const iat = Math.floor(now.getTime() / 1000)
    const claims: AccessClaims = {
      sub: session.userId,
      kind: 'patient',
      jti: session.id,
      iat,
      exp: iat + ACCESS_TTL_MS / 1000,
    }
    return {
      accessToken: await this.jwt.signAsync(claims),
      accessExpiresAt: iso(claims.exp * 1000),
      refreshToken,
      idleExpiresAt: refreshExpiresAt,
      sessionExpiresAt: refreshExpiresAt,
    }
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
