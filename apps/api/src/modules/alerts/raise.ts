import { randomUUID } from 'node:crypto'
import { alertRaisedEvent } from '@liver-care/contracts/events'
import { type AlertStatusValue, alertTransition, firstDeadline, type Me } from '@liver-care/core'
import { Logger } from '@nestjs/common'
import { eq, sql } from 'drizzle-orm'
import { invalidTransition } from '../../common/errors'
import { type Audit, actorOf } from '../../platform/audit'
import type { Tx } from '../../platform/db'
import { describeError } from '../../platform/logging'
import { publish } from '../../platform/outbox'
import { endOnCall } from '../access'
import { currentPolicy } from './read'
import { recipientsByLevel } from './recipients'
import { dangerAlerts } from './schema'

const log = new Logger('alerts')

/**
 * Deadline of a new alert (D-09, D-12). The savepoint keeps a failed lookup away from the family's report: the alert is
 * stored anyway, without a deadline, and the next sweep gives it one.
 */
async function deadlineOf(tx: Tx, patientId: string, receivedAt: Date, onCall: boolean): Promise<Date | null> {
  try {
    return await tx.transaction(async (savepoint) => {
      const policy = await currentPolicy(savepoint)
      if (!policy) return null
      const first = { chain: policy.chain.slice(0, 1), rota: policy.rota }
      const [recipients] = await recipientsByLevel(savepoint, first, patientId, receivedAt, onCall)
      const ackTimeoutMs = policy.ackTimeoutMin * 60_000
      return new Date(firstDeadline({ receivedAt: receivedAt.getTime(), ackTimeoutMs, reachable: recipients.length }))
    })
  } catch (err) {
    log.error(`alert raised without a deadline: ${describeError(err)}`)
    return null
  }
}

/**
 * FR-1207, ADR-017 §5: the synchronous safety command. Writes the alert, its audit row and `alert.raised.v1` in the
 * transaction that stores the danger report, so neither Valkey nor the worker can lose it (HZ-01). A missing policy
 * never stops it (D-09). A second alert for one report breaks the unique key and the caller's transaction.
 */
export async function raiseAlert(
  tx: Tx,
  audit: Audit,
  input: {
    reportId: string
    patientId: string
    receivedAt: Date
    reportedAt?: Date | null
    reporter: Me
    /** `ONCALL_GRANT_ENABLED`. Matters only for a chain that starts with who is on duty. */
    onCall?: boolean
  },
): Promise<string> {
  const { reportId, patientId, receivedAt, reportedAt, reporter, onCall = false } = input
  const escalateAt = await deadlineOf(tx, patientId, receivedAt, onCall)
  const [alert] = await tx
    .insert(dangerAlerts)
    .values({ reportId, patientId, receivedAt, reportedAt, escalateAt })
    .returning()
  const actor = actorOf(reporter)
  await audit.record(tx, {
    actor,
    category: 'alert',
    action: 'alert.raise',
    outcome: 'ok',
    patientId,
    targetId: alert.id,
  })
  await publish(tx, alertRaisedEvent, {
    id: randomUUID(),
    type: 'alert.raised.v1',
    version: 1,
    occurredAt: receivedAt.toISOString(),
    aggregateId: alert.id,
    aggregateVersion: alert.version,
    patientId,
    actor: { kind: actor.kind, id: actor.id },
    correlationId: reportId,
    payload: { alertId: alert.id, level: alert.level },
  })
  return alert.id
}

/**
 * Closes the alert of a handled report in the caller's transaction (SRS 4.1e). Still `open` → 409: somebody has to
 * acknowledge first (D-04). A report without an alert needs nothing. The caller checked `symptom:review` and scope.
 */
export async function resolveAlert(
  tx: Tx,
  audit: Audit,
  input: { reportId: string; me: Me; now: Date },
): Promise<void> {
  const { reportId, me, now } = input
  const [row] = await tx.select().from(dangerAlerts).where(eq(dangerAlerts.reportId, reportId)).for('update')
  if (!row) return
  if (!alertTransition(row.status as AlertStatusValue, 'resolve').ok) throw invalidTransition()
  await tx
    .update(dangerAlerts)
    .set({ status: 'resolved', resolvedBy: me.id, resolvedAt: now, version: sql`${dangerAlerts.version} + 1` })
    .where(eq(dangerAlerts.id, row.id))
  await endOnCall(tx, audit, { alertId: row.id, actor: actorOf(me), now })
  await audit.record(tx, {
    actor: actorOf(me),
    category: 'alert',
    action: 'alert.resolve',
    outcome: 'ok',
    patientId: row.patientId,
    targetId: row.id,
  })
}
