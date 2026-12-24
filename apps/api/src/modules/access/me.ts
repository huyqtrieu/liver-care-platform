import type { AccessGrant, LinkBasis, Me, PatientLink } from '@liver-care/core'
import { and, eq, gt, isNull, or } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { accessGrants, patientLinks, teamMembers } from './schema'

export type AccessPart = { teamIds: string[]; grants: AccessGrant[] }

/**
 * The access part of `Me` (teams + grants of every kind, unrevoked and unexpired at `now`), read from the DB on every
 * call, never cached, so a revoked grant stops working on the next request (HZ-51). Identity fields come from the
 * identity module (M1-L7).
 */
export async function loadMe(db: Pick<Db, 'select'>, staffId: string, now: Date): Promise<AccessPart> {
  const teams = await db
    .select({ teamId: teamMembers.teamId })
    .from(teamMembers)
    .where(eq(teamMembers.staffId, staffId))
  const grants = await db
    .select()
    .from(accessGrants)
    .where(and(eq(accessGrants.staffId, staffId), isNull(accessGrants.revokedAt), gt(accessGrants.expiresAt, now)))
  return {
    teamIds: teams.map((t) => t.teamId),
    grants: grants.map((g) => ({
      id: g.id,
      kind: g.kind as AccessGrant['kind'],
      userId: g.staffId,
      patientId: g.patientId,
      reason: g.reason,
      at: g.grantedAt.toISOString(),
      expiresAt: g.expiresAt.toISOString(),
      reviewedBy: g.reviewedBy ?? undefined,
      reviewNote: g.reviewNote ?? undefined,
    })),
  }
}

/** Why a staff member who may open this patient may: for audit rows. Call it only after `can()` said yes. */
export function accessBasis(me: Me, patientId: string, teamId: string): 'team' | 'head' | 'breakGlass' | 'onCall' {
  if (me.teamIds.includes(teamId)) return 'team'
  if (me.role === 'head') return 'head'
  return me.grants.find((g) => g.patientId === patientId)?.kind ?? 'breakGlass'
}

/**
 * Links of a caregiver account that give access at `now`: status `active` and not past `validUntil` — the same rule as
 * the caregiver branch of `scopeFilter` (HZ-54). Read from the DB on every request, so a revoked link stops working on
 * the next one (HZ-51, M2-L8a).
 */
export async function loadLinks(db: Pick<Db, 'select'>, userId: string, now: Date): Promise<PatientLink[]> {
  const rows = await db
    .select()
    .from(patientLinks)
    .where(
      and(
        eq(patientLinks.userId, userId),
        eq(patientLinks.status, 'active'),
        or(isNull(patientLinks.validUntil), gt(patientLinks.validUntil, now)),
      ),
    )
  return rows.map((l) => ({
    id: l.id,
    userId: l.userId,
    patientId: l.patientId,
    relation: l.relation,
    basis: l.basis as LinkBasis,
    level: l.level as PatientLink['level'],
    status: 'active',
    createdAt: l.createdAt.toISOString(),
  }))
}
