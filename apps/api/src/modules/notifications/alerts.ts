import { alertEscalatedEvent, alertRaisedEvent } from '@liver-care/contracts/events'
import { and, eq, isNotNull } from 'drizzle-orm'
import { clock } from '../../platform/clock'
import type { Db, Tx } from '../../platform/db'
import type { Env } from '../../platform/env'
import type { Consumer } from '../../platform/subscribe'
import { alertRecipients, alertTeam, isAlertOpen, openAlerts } from '../alerts'
import { createNotices } from './create'
import { notifications } from './schema'

export type NotifyDeps = { db: Db; env: Pick<Env, 'ONCALL_GRANT_ENABLED'> }
type About = { alertId: string; patientId: string; level: number; source: string }

const raised = (alertId: string) => `raised:${alertId}`
const step = (escalationId: string) => `step:${escalationId}`

/** Recipients are looked up now, not when the event was written: teams, locks and shifts change (HZ-53, HZ-58). */
async function notifyAlert(tx: Db | Tx, onCall: boolean, { alertId, ...about }: About, now: Date): Promise<number> {
  const staff = await alertRecipients(tx, alertId, about.level, now, onCall)
  const notice = { kind: 'dangerAlert', targetId: alertId, ...about } as const
  const created = await createNotices(tx, { ...notice, to: { staff } })
  if (!about.source.startsWith('step:')) return created
  // T ran out without an acknowledgement: SMS as well, whatever push reported, to the care team and to this level
  // (FR-1206, M5-L19). Its own source, because the team has no notification of this step.
  const both = [...new Set([...(await alertTeam(tx, about.patientId, now)), ...staff])]
  const source = about.source.replace('step:', 'sms:')
  return created + (await createNotices(tx, { ...notice, source, to: { staff: both }, channel: 'sms' }))
}

/**
 * M5-L15 (FR-1207, D-24, D-25): one notification per recipient of the level the event names. An alert that somebody
 * took or closed meanwhile is skipped, and that is audited. `aggregateVersion` is not compared on purpose (C-09): an
 * alert that moved up while Valkey was down still owes its first notification.
 */
export function notifyAlerts({ db, env }: NotifyDeps): Consumer[] {
  const onCall = env.ONCALL_GRANT_ENABLED
  return [
    {
      name: 'notifications.alertRaised',
      type: 'alert.raised.v1',
      schema: alertRaisedEvent,
      precheck: (event) => isAlertOpen(db, event.aggregateId),
      async handle(event, tx) {
        const { payload, patientId } = alertRaisedEvent.parse(event)
        if (!patientId) return
        const { alertId, level } = payload
        await notifyAlert(tx, onCall, { alertId, patientId, level, source: raised(alertId) }, clock.now())
      },
    },
    {
      name: 'notifications.alertEscalated',
      type: 'alert.escalated.v1',
      schema: alertEscalatedEvent,
      precheck: (event) => isAlertOpen(db, event.aggregateId),
      async handle(event, tx) {
        const { payload, patientId } = alertEscalatedEvent.parse(event)
        if (!patientId) return
        const { alertId, level, escalationId } = payload
        await notifyAlert(tx, onCall, { alertId, patientId, level, source: step(escalationId) }, clock.now())
      },
    },
  ]
}

/**
 * Open alerts whose first telling or newest step has no notification yet get one now: with Valkey down, after a lost
 * queue, and for alerts older than this module (HZ-48). Runs with every pass of the escalation clock. Same `source` as
 * the consumers, so whoever comes second adds nothing.
 */
export async function notifyMissed(
  { db, env }: NotifyDeps,
  now: Date,
  onError: (alertId: string, err: unknown) => void = () => {},
): Promise<number> {
  let created = 0
  for (const alert of await openAlerts(db)) {
    const about = { alertId: alert.id, patientId: alert.patientId }
    const sources = [
      { ...about, level: 1, source: raised(alert.id) },
      ...(alert.step ? [{ ...about, level: alert.step.level, source: step(alert.step.id) }] : []),
    ]
    for (const source of sources)
      try {
        const [known] = await db
          .select({ id: notifications.id })
          .from(notifications)
          // Both columns, so the partial unique index answers it.
          .where(and(eq(notifications.source, source.source), isNotNull(notifications.staffId)))
          .limit(1)
        if (!known) created += await db.transaction((tx) => notifyAlert(tx, env.ONCALL_GRANT_ENABLED, source, now))
      } catch (err) {
        onError(alert.id, err)
      }
  }
  return created
}
