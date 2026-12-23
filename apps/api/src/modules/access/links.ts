import type { Consent, LinkBasis, PatientLink } from '@liver-care/core'
import { and, asc, eq } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { consents, patientLinks } from './schema'

/** Every link of a caregiver account, all six statuses (GAP-24 tells them apart); `Me` keeps only `active` (M2-L8a). */
export async function linksOf(db: Pick<Db, 'select'>, userId: string): Promise<PatientLink[]> {
  const rows = await db
    .select()
    .from(patientLinks)
    .where(eq(patientLinks.userId, userId))
    .orderBy(asc(patientLinks.createdAt))
  return rows.map((l) => ({
    id: l.id,
    userId: l.userId,
    patientId: l.patientId,
    relation: l.relation,
    basis: l.basis as LinkBasis,
    level: l.level as PatientLink['level'],
    status: l.status as PatientLink['status'],
    evidence: l.evidence ?? undefined,
    verifiedBy: l.verifiedBy ?? undefined,
    createdAt: l.createdAt.toISOString(),
  }))
}

/** Consents this account gave on one record, oldest first; a withdrawn one reads as not granted. */
export async function consentsOf(db: Pick<Db, 'select'>, userId: string, patientId: string): Promise<Consent[]> {
  const rows = await db
    .select()
    .from(consents)
    .where(and(eq(consents.byUserId, userId), eq(consents.patientId, patientId)))
    .orderBy(asc(consents.at))
  return rows.map((c) => ({
    id: c.id,
    patientId: c.patientId,
    kind: c.kind as Consent['kind'],
    granted: c.granted && c.withdrawnAt === null,
    noticeVersion: c.noticeVersion,
    byUserId: userId,
    byBasis: c.byBasis as Consent['byBasis'],
    childAgreed: c.childAgreed ?? undefined,
    channel: c.channel as Consent['channel'],
    at: c.at.toISOString(),
  }))
}
