import type { Consent, ConsentKind, LinkBasis, PatientLink } from '@liver-care/core'
import { and, asc, desc, eq, gt, inArray, isNull, or } from 'drizzle-orm'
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

/**
 * How caregiver accounts are related to patients, one entry per `userId:patientId` ever linked; the live link wins over
 * an ended one, then the newest. `active` false = that person may no longer read the record.
 */
export async function linkRelations(
  db: Pick<Db, 'select'>,
  userIds: string[],
): Promise<Map<string, { relation: string; active: boolean }>> {
  if (!userIds.length) return new Map()
  const { userId, patientId, relation, status, createdAt } = patientLinks
  const rows = await db
    .select({ userId, patientId, relation, status })
    .from(patientLinks)
    .where(inArray(userId, userIds))
    .orderBy(asc(createdAt))
  const found = new Map<string, { relation: string; active: boolean }>()
  for (const r of rows) {
    const key = `${r.userId}:${r.patientId}`
    if (!found.get(key)?.active || r.status === 'active')
      found.set(key, { relation: r.relation, active: r.status === 'active' })
  }
  return found
}

/**
 * Every caregiver-account ↔ record link hospital-wide, any status (D26 counts siblings conservatively: a revoked or
 * pending link still says the account is that child's caregiver). Ids only.
 */
export async function caregiverLinks(
  db: Pick<Db, 'select'>,
): Promise<{ userId: string; patientId: string; status: PatientLink['status'] }[]> {
  // shortcut: whole table per call, fine at one hospital's patient count; filter in SQL if it grows past ~10k links.
  const rows = await db
    .select({ userId: patientLinks.userId, patientId: patientLinks.patientId, status: patientLinks.status })
    .from(patientLinks)
  return rows.map((r) => ({ ...r, status: r.status as PatientLink['status'] }))
}

/** Caregiver accounts that may read the record at `now`: the rule of `scopeFilter` (FR-1208, M5-L16a). */
export async function activeCaregivers(db: Pick<Db, 'select'>, patientId: string, now: Date): Promise<string[]> {
  const { userId, status, validUntil } = patientLinks
  const rows = await db
    .select({ userId })
    .from(patientLinks)
    .where(
      and(eq(patientLinks.patientId, patientId), eq(status, 'active'), or(isNull(validUntil), gt(validUntil, now))),
    )
  return [...new Set(rows.map((r) => r.userId))]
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

/**
 * FR-407, FR-1604, HZ-51: whether the record holds a live consent of that kind, whoever gave it (staff uploads too).
 * Each deciding party's latest row counts (paper rows, `byUserId` null, form one party); `noticeVersion` is not checked
 * until OQ-027 decides re-consent. `lock` (inside a transaction) holds the rows FOR SHARE until commit, so a
 * withdrawal cannot commit between this check and the caller's write (HZ-51).
 */
export async function hasValidConsent(
  db: Pick<Db, 'select'>,
  patientId: string,
  kind: ConsentKind,
  lock = false,
): Promise<boolean> {
  const query = db
    .select({ by: consents.byUserId, granted: consents.granted, withdrawnAt: consents.withdrawnAt })
    .from(consents)
    .where(and(eq(consents.patientId, patientId), eq(consents.kind, kind)))
    .orderBy(desc(consents.at))
  const rows = await (lock ? query.for('share') : query)
  const latest = new Map<string | null, (typeof rows)[number]>()
  for (const r of rows) if (!latest.has(r.by)) latest.set(r.by, r)
  // Several guardians: any one refusing or withdrawing blocks (conservative; đề xuất, chờ pháp chế — OQ-026d).
  return latest.size > 0 && [...latest.values()].every((r) => r.granted && r.withdrawnAt === null)
}
