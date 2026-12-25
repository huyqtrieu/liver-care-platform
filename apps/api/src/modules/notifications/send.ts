import { pushText } from '@liver-care/core'
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, notInArray, or, type SQL, sql } from 'drizzle-orm'
import type { Db, Tx } from '../../platform/db'
import type { Env } from '../../platform/env'
import type { PushFailureCode, PushMessage, PushSender } from '../../platform/push'
import { linkRelations } from '../access'
import { isAlertOpen, recordSend } from '../alerts'
import { dropPushToken, pushTokensOf } from '../identity'
import { notificationDeliveries as deliveries, notifications } from './schema'

export type SendDeps = { db: Db; env: Pick<Env, 'PUSH_TOKEN_MAX_AGE_DAYS'>; push: PushSender }
type Channel = 'push' | 'sms'
export type Claimed = typeof deliveries.$inferSelect & { notification: typeof notifications.$inferSelect }

const BATCH = 100
const MIN = 60_000
/** Longer than the provider call may take (platform/push.ts): a worker that died gives its work back after this. */
const LEASE_MS = 2 * MIN
/** Waits 15 s, 30 s, 1, 2 min… between tries; technical values, not clinical. */
const MAX_ATTEMPTS = 6
const backoff = (attempts: number) => 15_000 * 2 ** (attempts - 1)
const GONE: PushFailureCode = 'gone'
const RETRY = new Set<PushFailureCode>(['busy', 'noAnswer'])

/** Takes due work for this worker alone: locked rows are skipped and `dueAt` becomes the end of the lease. */
export async function claim(db: Db, channel: Channel, status: 'pending' | 'accepted', now: Date): Promise<Claimed[]> {
  const ids = await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: deliveries.id })
      .from(deliveries)
      .where(
        and(
          eq(deliveries.channel, channel),
          eq(deliveries.status, status),
          isNull(deliveries.finishedAt),
          status === 'accepted' ? isNotNull(deliveries.tickets) : undefined,
          lte(deliveries.dueAt, now),
        ),
      )
      .orderBy(asc(deliveries.dueAt))
      .limit(BATCH)
      .for('update', { skipLocked: true })
    if (rows.length)
      await tx
        .update(deliveries)
        .set({
          dueAt: new Date(now.getTime() + LEASE_MS),
          ...(status === 'pending' && { attempts: sql`${deliveries.attempts} + 1` }),
        })
        .where(
          inArray(
            deliveries.id,
            rows.map((r) => r.id),
          ),
        )
    return rows.map((r) => r.id)
  })
  if (!ids.length) return []
  const rows = await db
    .select()
    .from(deliveries)
    .innerJoin(notifications, eq(notifications.id, deliveries.notificationId))
    .where(inArray(deliveries.id, ids))
  return rows.map((r) => ({ ...r.notification_deliveries, notification: r.notifications }))
}

const update = (db: Db | Tx, id: string, set: Partial<typeof deliveries.$inferInsert>) =>
  db.update(deliveries).set(set).where(eq(deliveries.id, id))
export const finish = (db: Db | Tx, id: string, now: Date, status: string, error: string | null = null) =>
  update(db, id, { status, error, tickets: null, finishedAt: now })

/**
 * Push did not reach this person at all, so SMS instead (FR-1206). Only for the first telling of an alert: later steps
 * have their own SMS (`sms:` source, alerts.ts).
 */
async function smsInstead(db: Tx, { notification: n }: Claimed): Promise<void> {
  if (n.kind !== 'dangerAlert' || !n.source.startsWith('raised:')) return
  await db.insert(deliveries).values({ notificationId: n.id, channel: 'sms' }).onConflictDoNothing()
}

/** Ends a push for good and queues the SMS in one step: a crash in between would leave that person with neither. */
const giveUp = (db: Db, d: Claimed, now: Date, status: string, error: string) =>
  db.transaction(async (tx) => {
    await finish(tx, d.id, now, status, error)
    await smsInstead(tx, d)
  })

/** Checked again right before sending: the alert may be taken, the family's link gone (FR-1208, HZ-51). */
export async function stillWanted(db: Db, { notification: n }: Claimed): Promise<boolean> {
  if (n.kind === 'dangerAlert') return isAlertOpen(db, n.targetId)
  if (!n.userId) return true
  return (await linkRelations(db, [n.userId])).get(`${n.userId}:${n.patientId}`)?.active ?? false
}

/** Outcome of one try, for the history of the alert. Tries that will be repeated are not counted yet. */
export class AlertTally {
  private readonly byAlert = new Map<string, { alertId: string; level: number; handed: number; failed: number }>()
  add({ notification: n }: Claimed, handed: boolean) {
    if (n.kind !== 'dangerAlert' || n.level === null) return
    const key = `${n.targetId}:${n.level}`
    const row = this.byAlert.get(key) ?? { alertId: n.targetId, level: n.level, handed: 0, failed: 0 }
    row[handed ? 'handed' : 'failed']++
    this.byAlert.set(key, row)
  }
  async save(db: Db, channel: Channel, at: Date) {
    for (const row of this.byAlert.values()) await recordSend(db, { ...row, channel, at })
  }
}

/** Not taken this time: again later, or for good after the last try. Returns true when it is final. */
export async function failed(db: Db | Tx, d: Claimed, now: Date, code: string, retry: boolean): Promise<boolean> {
  if (retry && d.attempts < MAX_ATTEMPTS) {
    await update(db, d.id, { error: code, dueAt: new Date(now.getTime() + backoff(d.attempts)) })
    return false
  }
  await finish(db, d.id, now, 'failed', code)
  return true
}

/**
 * One pass over the waiting pushes (FR-1201, FR-1205, M5-L17b). The provider is called outside any transaction. A crash
 * between the call and the note about it sends twice: told twice beats not told.
 */
export async function sendPushes({ db, env, push }: SendDeps, now: Date): Promise<number> {
  const work = await claim(db, 'push', 'pending', now)
  if (!work.length) return 0
  const owner = ({ notification: n }: Claimed) => n.staffId ?? n.userId ?? ''
  const phones = await pushTokensOf(db, [...new Set(work.map(owner))], now, env.PUSH_TOKEN_MAX_AGE_DAYS)
  const tally = new AlertTally()
  try {
    const outgoing: { delivery: Claimed; device: string; message: PushMessage }[] = []
    for (const d of work) {
      if (!(await stillWanted(db, d))) {
        await finish(db, d.id, now, 'dropped')
        continue
      }
      const devices = phones.get(owner(d)) ?? []
      if (!devices.length) {
        await giveUp(db, d, now, 'unreachable', 'noDevice')
        tally.add(d, false)
      }
      const urgent = d.notification.kind === 'dangerAlert'
      for (const { id, token } of devices)
        outgoing.push({ delivery: d, device: id, message: { token, id: d.notification.id, urgent, ...pushText } })
    }
    if (outgoing.length) {
      const results = await push.send(outgoing.map((o) => o.message))
      for (const d of new Set(outgoing.map((o) => o.delivery))) {
        const mine = outgoing.flatMap((o, i) => (o.delivery === d ? [{ device: o.device, result: results[i] }] : []))
        for (const { device, result } of mine) if (!result.ok && result.code === GONE) await dropPushToken(db, device)
        const tickets = mine.flatMap(({ device, result }) => (result.ok ? [{ ticket: result.ticket, device }] : []))
        if (tickets.length) {
          if (push.receipts) {
            const dueAt = new Date(now.getTime() + push.receipts.everyMs)
            await update(db, d.id, { status: 'accepted', error: null, tickets, dueAt })
          } else await finish(db, d.id, now, 'accepted')
          tally.add(d, true)
          continue
        }
        const errors = mine.flatMap(({ result }) => (result.ok ? [] : [result]))
        // A phone without the app must not hide a fault somebody can repair.
        const worst = errors.find((e) => RETRY.has(e.code)) ?? errors.find((e) => e.code !== GONE) ?? errors[0]
        const final = await db.transaction(async (tx) => {
          const over = await failed(tx, d, now, worst.code, RETRY.has(worst.code))
          if (over) await smsInstead(tx, d)
          return over
        })
        if (final) tally.add(d, false)
      }
    }
  } finally {
    // What already went out stays on the alert, whatever stopped the pass.
    await tally.save(db, 'push', now)
  }
  return work.length
}

/** Asks what became of accepted pushes: `delivered` means the phone's platform took it, not that anybody saw it. */
export async function readReceipts({ db, push }: SendDeps, now: Date): Promise<number> {
  if (!push.receipts) return 0
  const { everyMs, keptMs, read } = push.receipts
  const work = await claim(db, 'push', 'accepted', now)
  if (!work.length) return 0
  const tally = new AlertTally()
  const receipts = await read(work.flatMap((d) => d.tickets?.map((t) => t.ticket) ?? []))
  try {
    for (const d of work) {
      const tickets = d.tickets ?? []
      const known = tickets.map((t) => ({ ...t, receipt: receipts.get(t.ticket) }))
      for (const { device, receipt } of known)
        if (receipt && !receipt.ok && receipt.code === GONE) await dropPushToken(db, device)
      if (known.some((k) => k.receipt?.ok)) await finish(db, d.id, now, 'delivered')
      else if (known.some((k) => !k.receipt)) {
        if (now.getTime() - d.notification.createdAt.getTime() > keptMs)
          await finish(db, d.id, now, 'accepted', 'noReceipt')
        else await update(db, d.id, { dueAt: new Date(now.getTime() + everyMs) })
      } else {
        const errors = known.flatMap((k) => (k.receipt && !k.receipt.ok ? [k.receipt] : []))
        await giveUp(db, d, now, 'failed', (errors.find((e) => e.code !== GONE) ?? errors[0]).code)
        // The history says "handed over" from the first answer; this line corrects it.
        tally.add(d, false)
      }
    }
  } finally {
    await tally.save(db, 'push', now)
  }
  return work.length
}

/** How long a failed send keeps the monitoring red: long enough to be seen, then gone. Technical value, a proposal. */
const FAILED_FOR_MS = 30 * MIN
/** More tries than this, about two minutes, are an outage and no hiccup. Technical value, a proposal. */
const HICCUP_TRIES = 3

/**
 * Sends in trouble, for `ops:alert-health` and `GET /health/alerts` (M5-L11, M5-R6; HZ-50). `late`: should have gone out
 * long ago, `lateAlerts` those of danger alerts. `failedAlerts`: danger alerts the provider or our settings refused, or
 * that do not get out try after try. Those are never late, because each try moves `dueAt`, and they count too when staff
 * took the alert meanwhile. Not counted: our own SMS limit, and phones or numbers a person does not have; IT cannot
 * repair those.
 */
export async function sendTrouble(db: Db, now: Date, lateAfterSec: number) {
  const n = (where: SQL | undefined) => sql<number>`count(*) filter (where ${where})`.mapWith(Number)
  const late = and(
    eq(deliveries.status, 'pending'),
    lte(deliveries.dueAt, new Date(now.getTime() - lateAfterSec * 1000)),
  )
  const alert = eq(notifications.kind, 'dangerAlert')
  const refused = and(eq(deliveries.status, 'failed'), notInArray(deliveries.error, ['limit', GONE]))
  const triedInVain = and(inArray(deliveries.status, ['pending', 'dropped']), gt(deliveries.attempts, HICCUP_TRIES))
  const [counts] = await db
    .select({ late: n(late), lateAlerts: n(and(late, alert)), failedAlerts: n(and(or(refused, triedInVain), alert)) })
    .from(deliveries)
    .innerJoin(notifications, eq(notifications.id, deliveries.notificationId))
    // Asked every few seconds: only open and recent rows, not the history of years.
    .where(
      or(
        eq(deliveries.status, 'pending'),
        and(
          inArray(deliveries.status, ['failed', 'dropped']),
          gt(deliveries.finishedAt, new Date(now.getTime() - FAILED_FOR_MS)),
        ),
      ),
    )
  return counts
}
