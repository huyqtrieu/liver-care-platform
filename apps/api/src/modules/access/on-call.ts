import { and, eq, gt, isNull } from 'drizzle-orm'
import type { Audit, AuditEntry } from '../../platform/audit'
import type { Tx } from '../../platform/db'
import { accessGrants } from './schema'

type Actor = AuditEntry['actor']

/**
 * Gives on-duty staff outside the care team access to one patient because of one danger alert (M5-L12, D-23, OQ-033:
 * proposal waiting khoa). Same rights as break-glass. Until the end of the shift; whoever already holds one keeps it.
 * The caller decides who is on duty and holds the alert row locked.
 */
export async function grantOnCall(
  tx: Tx,
  audit: Audit,
  input: { alertId: string; patientId: string; people: { staffId: string; until: Date }[]; actor: Actor; now: Date },
): Promise<void> {
  const { alertId, patientId, people, actor, now } = input
  if (!people.length) return
  const live = await tx
    .select({ staffId: accessGrants.staffId })
    .from(accessGrants)
    .where(and(eq(accessGrants.alertId, alertId), isNull(accessGrants.revokedAt), gt(accessGrants.expiresAt, now)))
  for (const { staffId, until } of people) {
    if (live.some((g) => g.staffId === staffId)) continue
    const [g] = await tx
      .insert(accessGrants)
      .values({
        staffId,
        patientId,
        alertId,
        kind: 'onCall',
        reason: 'Trực: cảnh báo Nguy hiểm đã lên mức bác sĩ trực',
        grantedAt: now,
        expiresAt: until,
      })
      .returning({ id: accessGrants.id })
    await audit.record(tx, {
      actor,
      category: 'access',
      action: 'access.onCall',
      outcome: 'ok',
      patientId,
      targetId: g.id,
      reason: `staff:${staffId}`,
    })
  }
}

/** The alert is closed: its on-call access ends in the same transaction, so on the next request (HZ-51). */
export async function endOnCall(
  tx: Tx,
  audit: Audit,
  { alertId, actor, now }: { alertId: string; actor: Actor; now: Date },
): Promise<void> {
  const ended = await tx
    .update(accessGrants)
    .set({ revokedAt: now })
    .where(and(eq(accessGrants.alertId, alertId), isNull(accessGrants.revokedAt), gt(accessGrants.expiresAt, now)))
    .returning()
  for (const g of ended)
    await audit.record(tx, {
      actor,
      category: 'access',
      action: 'access.onCallEnded',
      outcome: 'ok',
      patientId: g.patientId,
      targetId: g.id,
      reason: `staff:${g.staffId}`,
    })
}
