import type { Me, Role } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { and, eq } from 'drizzle-orm'
import type { Request } from 'express'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { loadLinks, loadMe } from '../access'
import { patientSessions, patientUsers, staffSessions, staffUsers } from './schema'
import { isIdle, isInteractive } from './session'
import { type AccessClaims, authRequired, TokenService } from './tokens'

/**
 * Request after AuthGuard: `user` is the principal, `dbNow` the DB instant scope decisions use (M1-L9, L10),
 * `sessionId` the access token's `jti` (its session and refresh family, M2-L4a logout).
 */
export type AuthedRequest = Request & { user: Me; dbNow: Date; sessionId: string; reauth?: boolean }

/**
 * Verifies the access JWT signature (HS256) and builds `Me` from the DB on every request (ADR-017 §3, HZ-51):
 * identity part here, teams + break-glass grants (staff) or `active` links (caregiver, M2-L8a) from the access
 * facade. Expiry is checked against
 * platform/clock (passport's own check is off) so `accessExpired` can be reported.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(ENV) env: Env,
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    private readonly tokens: TokenService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: env.JWT_ACCESS_SECRET,
      algorithms: ['HS256'],
      ignoreExpiration: true,
      passReqToCallback: true,
    })
  }

  async validate(req: AuthedRequest, claims: AccessClaims): Promise<Me> {
    if (!['staff', 'patient'].includes(claims.kind) || typeof claims.sub !== 'string' || typeof claims.jti !== 'string')
      throw authRequired()
    const now = clock.now()
    // Reauth (M2-L3, owner 2026-12-23) may present the session's expired token: password + TOTP follow on that route.
    // It is staff-only: a caregiver gets 403 here, before the body is even read (M2-L8a).
    const reauth = req.reauth === true
    if (claims.kind === 'patient') {
      // No reauth for caregivers: an expired token is just expired (FR-1009 is staff-only).
      if (reauth) throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Staff only' })
      if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now.getTime()) throw authRequired('accessExpired')
      return this.caregiver(req, claims, now)
    }
    if (typeof claims.exp !== 'number' || (!reauth && claims.exp * 1000 <= now.getTime()))
      throw authRequired('accessExpired')

    const [row] = await this.db
      .select({
        name: staffUsers.name,
        role: staffUsers.role,
        title: staffUsers.title,
        status: staffUsers.status,
        revokedAt: staffSessions.revokedAt,
        lastActivityAt: staffSessions.lastActivityAt,
      })
      .from(staffSessions)
      .innerJoin(staffUsers, eq(staffUsers.id, staffSessions.staffId))
      .where(and(eq(staffSessions.id, claims.jti), eq(staffSessions.staffId, claims.sub)))
    if (!row || row.revokedAt) throw authRequired()
    // FR-1008, NFR-014: a locked, invited or deactivated account loses its session on its next request.
    if (row.status !== 'active') {
      await this.tokens.revokeFamily(this.db, claims.jti, now)
      await this.audit.record(this.db, {
        actor: { kind: 'staff', id: claims.sub },
        category: 'auth',
        action: 'auth.sessionEnded',
        outcome: 'denied',
      })
      throw authRequired()
    }

    if (!reauth && isIdle(row.lastActivityAt, now)) throw authRequired('idle')
    if (!reauth && isInteractive(req.headers['x-activity']))
      await this.db.update(staffSessions).set({ lastActivityAt: now }).where(eq(staffSessions.id, claims.jti))

    const { rows } = await this.db.$client.query<{ now: Date }>('select now() as now')
    req.dbNow = rows[0].now
    req.sessionId = claims.jti
    const access = await loadMe(this.db, claims.sub, req.dbNow)
    return {
      id: claims.sub,
      kind: 'staff',
      name: row.name,
      role: row.role as Role,
      title: row.title ?? undefined,
      status: 'active',
      links: [],
      ...access,
    }
  }

  /** Caregiver `Me` (M2-L8a): role `caregiver`, no teams or grants, links `active` at the DB instant of this request. */
  private async caregiver(req: AuthedRequest, claims: AccessClaims, now: Date): Promise<Me> {
    const [row] = await this.db
      .select({ name: patientUsers.name, status: patientUsers.status, revokedAt: patientSessions.revokedAt })
      .from(patientSessions)
      .innerJoin(patientUsers, eq(patientUsers.id, patientSessions.userId))
      .where(and(eq(patientSessions.id, claims.jti), eq(patientSessions.userId, claims.sub)))
    if (!row || row.revokedAt) throw authRequired()
    if (row.status !== 'active') {
      await this.tokens.revokePatientFamily(this.db, claims.jti, now)
      await this.audit.record(this.db, {
        actor: { kind: 'patientUser', id: claims.sub },
        category: 'auth',
        action: 'auth.sessionEnded',
        outcome: 'denied',
      })
      throw authRequired()
    }
    const { rows } = await this.db.$client.query<{ now: Date }>('select now() as now')
    req.dbNow = rows[0].now
    req.sessionId = claims.jti
    return {
      id: claims.sub,
      kind: 'patient',
      name: row.name,
      role: 'caregiver',
      status: 'active',
      teamIds: [],
      grants: [],
      links: await loadLinks(this.db, claims.sub, req.dbNow),
    }
  }
}
