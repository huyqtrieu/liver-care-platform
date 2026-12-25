import { alertSms } from '@liver-care/core'
import { and, eq } from 'drizzle-orm'
import type { FieldCrypto } from '../../platform/crypto'
import type { Db } from '../../platform/db'
import type { Env } from '../../platform/env'
import type { MessageSender } from '../../platform/messages'
import { staffPhones } from '../identity'
import { notificationDeliveries as deliveries, notifications } from './schema'
import { AlertTally, type Claimed, claim, failed, finish, stillWanted } from './send'

export type SmsDeps = {
  db: Db
  env: Pick<Env, 'SMS_PROVIDER' | 'SMS_MAX_PER_ALERT' | 'NODE_ENV'>
  sms: MessageSender
  crypto: Pick<FieldCrypto, 'decrypt'>
}

/** Who got the SMS this alert already cost, one entry each (D-34). */
async function textedFor(db: Db, alertId: string): Promise<(string | null)[]> {
  const rows = await db
    .select({ staffId: notifications.staffId })
    .from(deliveries)
    .innerJoin(notifications, eq(notifications.id, deliveries.notificationId))
    .where(and(eq(notifications.targetId, alertId), eq(deliveries.channel, 'sms'), eq(deliveries.status, 'accepted')))
  return rows.map((r) => r.staffId)
}

/**
 * One pass over the waiting SMS (FR-1206, M5-L19): danger alerts to staff only. The number lives in memory for the call
 * and nowhere else; whatever kept an SMS from going is written on the alert, where staff see it. Sent side by side, each
 * with the sender's own 5 s limit, so a pass ends long before its lease.
 */
export async function sendAlertSms({ db, env, sms, crypto }: SmsDeps, now: Date): Promise<number> {
  const work = await claim(db, 'sms', 'pending', now)
  if (!work.length) return 0
  const texted = new Map<string, (string | null)[]>()
  for (const { notification: n } of work)
    if (!texted.has(n.targetId)) texted.set(n.targetId, await textedFor(db, n.targetId))
  // Under the limit those nobody texted yet come first, or repeats to the team would use up the head's place.
  const again = ({ notification: n }: Claimed) => Number(texted.get(n.targetId)?.includes(n.staffId) ?? false)
  work.sort((a, b) => again(a) - again(b))
  const phones = await staffPhones(db, crypto, [...new Set(work.flatMap((d) => d.notification.staffId ?? []))])
  const tally = new AlertTally()
  const left = new Map<string, number>()
  const stop = async (d: Claimed, status: string, error: string) => {
    await finish(db, d.id, now, status, error)
    tally.add(d, false)
  }
  try {
    const going: { d: Claimed; phone: string }[] = []
    for (const d of work) {
      const { staffId, targetId } = d.notification
      if (!(await stillWanted(db, d))) {
        await finish(db, d.id, now, 'dropped')
        continue
      }
      // The stand-in sends nothing: outside development that must never look like an SMS that went out.
      if (env.SMS_PROVIDER === 'fake' && env.NODE_ENV === 'production') {
        await stop(d, 'failed', 'notConfigured')
        continue
      }
      const phone = staffId && phones.get(staffId)
      if (phone === null) {
        await stop(d, 'failed', 'phoneUnreadable')
        continue
      }
      if (!phone) {
        await stop(d, 'unreachable', 'noPhone')
        continue
      }
      const room = left.get(targetId) ?? env.SMS_MAX_PER_ALERT - (texted.get(targetId)?.length ?? 0)
      left.set(targetId, room - 1)
      if (room <= 0) await stop(d, 'failed', 'limit')
      else going.push({ d, phone })
    }
    await Promise.all(
      going.map(async ({ d, phone }) => {
        try {
          await sms.send(phone, { kind: 'alert', text: alertSms, params: {} })
        } catch {
          // The provider's text may quote the number.
          if (await failed(db, d, now, 'providerError', true)) tally.add(d, false)
          return
        }
        await finish(db, d.id, now, 'accepted')
        tally.add(d, true)
      }),
    )
  } finally {
    // What already went out stays on the alert, whatever stopped the pass.
    await tally.save(db, 'sms', now)
  }
  return work.length
}
