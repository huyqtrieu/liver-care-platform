import { randomUUID } from 'node:crypto'
import { alertEscalatedEvent } from '@liver-care/contracts/events'
import { nextEscalation } from '@liver-care/core'
import { and, asc, eq, gt, isNull, lte, or } from 'drizzle-orm'
import type { Audit } from '../../platform/audit'
import type { Db, Tx } from '../../platform/db'
import { publish } from '../../platform/outbox'
import { currentPolicy } from './read'
import { recipientsByLevel } from './recipients'
import { alertEscalations, dangerAlerts } from './schema'

const SWEEP = 'alerts.sweep'
type Policy = NonNullable<Awaited<ReturnType<typeof currentPolicy>>>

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
  const latest = new Date(now.getTime() + policy.ackTimeoutMin * 60_000)
  // Due; or raised before any policy (D-09); or waiting on a longer T that a new policy replaced.
  const work = and(
    eq(dangerAlerts.status, 'open'),
    or(lte(dangerAlerts.escalateAt, now), isNull(dangerAlerts.escalateAt), gt(dangerAlerts.escalateAt, latest)),
  )
  const found = await db
    .select({ id: dangerAlerts.id })
    .from(dangerAlerts)
    .where(work)
    .orderBy(asc(dangerAlerts.escalateAt))
  let escalated = 0
  let failed = 0
  for (const { id } of found) {
    try {
      const moved = await db.transaction(async (tx) => {
        const [alert] = await tx
          .select()
          .from(dangerAlerts)
          .where(and(eq(dangerAlerts.id, id), work))
          .for('update', { skipLocked: true })
        return alert ? advance(tx, audit, policy, alert, now, latest) : false
      })
      if (moved) escalated++
    } catch (err) {
      failed++
      onError(id, err)
    }
  }
  return { escalated, failed }
}

async function advance(
  tx: Tx,
  audit: Audit,
  policy: Policy,
  alert: typeof dangerAlerts.$inferSelect,
  now: Date,
  latest: Date,
): Promise<boolean> {
  const { id, patientId } = alert
  const reachable = (await recipientsByLevel(tx, policy, patientId, now)).map((ids) => ids.length)
  const due = alert.escalateAt !== null && alert.escalateAt <= now
  // Somebody at this level can still answer, so they get T from now; an empty level goes on at once (D-12).
  if (!due && reachable[alert.level - 1] > 0) {
    await tx.update(dangerAlerts).set({ escalateAt: latest }).where(eq(dangerAlerts.id, id))
    return false
  }
  // Still nobody anywhere: already on record, and still due for the next pass.
  if (alert.exhaustedAt && due && reachable.every((count) => count === 0)) return false
  const ackTimeoutMs = policy.ackTimeoutMin * 60_000
  const next = nextEscalation({ level: alert.level, reachable, ackTimeoutMs, now: now.getTime() })
  const rows = await tx
    .insert(alertEscalations)
    .values(
      next.steps.map((step, seq) => ({ ...step, seq, target: policy.chain[step.level - 1], alertId: id, at: now })),
    )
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
    patientId,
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
    patientId,
    actor: { kind: 'system' },
    correlationId: alert.reportId,
    payload: { alertId: id, level: told.level, escalationId: told.id },
  })
  return true
}
