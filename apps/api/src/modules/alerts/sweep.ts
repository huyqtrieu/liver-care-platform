import { randomUUID } from 'node:crypto'
import { alertEscalatedEvent } from '@liver-care/contracts/events'
import { nextEscalation } from '@liver-care/core'
import { and, asc, eq, isNull, lte } from 'drizzle-orm'
import type { Audit } from '../../platform/audit'
import type { Db } from '../../platform/db'
import { publish } from '../../platform/outbox'
import { currentPolicy } from './read'
import { recipientsByLevel } from './recipients'
import { alertEscalations, dangerAlerts } from './schema'

const SWEEP = 'alerts.sweep'

/**
 * One pass of the escalation clock (FR-1207, ADR-012, D-10): the deadline in the table is the source of truth, so
 * escalation goes on without Valkey (HZ-43). Safe to run twice at once: each alert is locked, checked again and moved
 * in its own transaction, and a failing one does not hold up the rest. Returns how many moved and how many failed.
 */
export async function sweepAlerts(
  db: Db,
  audit: Audit,
  now: Date,
  onError: (alertId: string, err: unknown) => void = () => {},
): Promise<{ escalated: number; failed: number }> {
  const policy = await currentPolicy(db)
  if (!policy) return { escalated: 0, failed: 0 }
  const ackTimeoutMs = policy.ackTimeoutMin * 60_000
  // D-09: raised before any policy existed, so their T starts now.
  await db
    .update(dangerAlerts)
    .set({ escalateAt: new Date(now.getTime() + ackTimeoutMs) })
    .where(and(eq(dangerAlerts.status, 'open'), isNull(dangerAlerts.escalateAt)))
  const isDue = and(eq(dangerAlerts.status, 'open'), lte(dangerAlerts.escalateAt, now))
  const due = await db
    .select({ id: dangerAlerts.id })
    .from(dangerAlerts)
    .where(isDue)
    .orderBy(asc(dangerAlerts.escalateAt))
  let escalated = 0
  let failed = 0
  for (const { id } of due) {
    try {
      const moved = await db.transaction(async (tx) => {
        const [alert] = await tx
          .select()
          .from(dangerAlerts)
          .where(and(eq(dangerAlerts.id, id), isDue))
          .for('update', { skipLocked: true })
        if (!alert) return false
        const reachable = (await recipientsByLevel(tx, policy, alert.patientId, now)).map((ids) => ids.length)
        const next = nextEscalation({ level: alert.level, reachable, ackTimeoutMs, now: now.getTime() })
        const rows = await tx
          .insert(alertEscalations)
          .values(next.steps.map((step) => ({ ...step, alertId: id, at: now })))
          .returning()
        // The last step names the level to tell; the ones before it were empty.
        const told = rows[rows.length - 1]
        const version = alert.version + 1
        await tx
          .update(dangerAlerts)
          .set({
            level: next.level,
            escalateAt: new Date(next.escalateAt),
            exhaustedAt: alert.exhaustedAt ?? (next.exhausted ? now : null),
            version,
          })
          .where(eq(dangerAlerts.id, id))
        await audit.record(tx, {
          actor: { kind: 'system', name: SWEEP },
          category: 'alert',
          action: 'alert.escalate',
          outcome: 'ok',
          patientId: alert.patientId,
          targetId: id,
          reason: `level:${told.level}:${told.cause}`,
          detail: { count: told.recipientCount },
        })
        await publish(tx, alertEscalatedEvent, {
          id: randomUUID(),
          type: 'alert.escalated.v1',
          version: 1,
          occurredAt: now.toISOString(),
          aggregateId: id,
          aggregateVersion: version,
          patientId: alert.patientId,
          actor: { kind: 'system' },
          correlationId: alert.reportId,
          payload: { alertId: id, level: told.level, escalationId: told.id },
        })
        return true
      })
      if (moved) escalated++
    } catch (err) {
      failed++
      onError(id, err)
    }
  }
  return { escalated, failed }
}
