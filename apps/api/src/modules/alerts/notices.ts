import { and, desc, eq, isNull } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { currentPolicy } from './read'
import { recipientsByLevel } from './recipients'
import { alertEscalations, dangerAlerts } from './schema'

/* What the `notifications` module needs from alerts (M5-L15, D-15, D-25). It never creates, takes or closes one. */

type Reader = Pick<Db, 'select'>

export async function isAlertOpen(db: Reader, alertId: string): Promise<boolean> {
  const [row] = await db.select({ status: dangerAlerts.status }).from(dangerAlerts).where(eq(dangerAlerts.id, alertId))
  return row?.status === 'open'
}

/** Who can be reached at `level` of an open alert now (D-11, D-12). Without a policy: the care team, at level 1. */
export async function alertRecipients(
  db: Reader,
  alertId: string,
  level: number,
  now: Date,
  onCall: boolean,
): Promise<string[]> {
  const [alert] = await db.select().from(dangerAlerts).where(eq(dangerAlerts.id, alertId))
  if (alert?.status !== 'open') return []
  const policy = (await currentPolicy(db)) ?? { chain: ['team' as const], rota: [] }
  return (await recipientsByLevel(db, policy, alert.patientId, now, onCall))[level - 1] ?? []
}

/** The nurses and doctors of the care team, whom SMS always reaches (FR-1206). */
export const alertTeam = async (db: Reader, patientId: string, now: Date): Promise<string[]> =>
  (await recipientsByLevel(db, { chain: ['team'], rota: [] }, patientId, now, false))[0]

export type OpenAlert = { id: string; patientId: string; step?: { id: string; level: number } }

/** Every open alert with its newest step, so that one nobody was told about can be found without its event. */
export async function openAlerts(db: Reader): Promise<OpenAlert[]> {
  const rows = await db
    .select({ id: dangerAlerts.id, patientId: dangerAlerts.patientId, level: dangerAlerts.level })
    .from(dangerAlerts)
    .where(eq(dangerAlerts.status, 'open'))
  const found: OpenAlert[] = []
  for (const { id, patientId } of rows) {
    const [step] = await db
      .select({ id: alertEscalations.id, level: alertEscalations.level })
      .from(alertEscalations)
      .where(and(eq(alertEscalations.alertId, id), isNull(alertEscalations.channel)))
      .orderBy(desc(alertEscalations.at), desc(alertEscalations.seq))
      .limit(1)
    found.push({ id, patientId, step })
  }
  return found
}

/**
 * One hand-over of an alert to push or SMS (D-15): how many the provider took and how many it did not, or could not be
 * reached at all. Kept with the steps of the alert, told apart by `channel`.
 */
export async function recordSend(
  db: Pick<Db, 'select' | 'insert'>,
  sent: { alertId: string; level: number; channel: 'push' | 'sms'; handed: number; failed: number; at: Date },
): Promise<void> {
  const { alertId, level, channel, handed, failed, at } = sent
  const target = (await currentPolicy(db))?.chain[level - 1] ?? 'team'
  await db.insert(alertEscalations).values({
    alertId,
    level,
    target,
    cause: 'sent',
    channel,
    recipientCount: handed,
    failedCount: failed,
    at,
    seq: 0,
  })
}
