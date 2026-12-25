import 'reflect-metadata'
import { existsSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { Logger as NestLogger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { Logger } from 'nestjs-pino'
import { exhaustMap, interval, timer } from 'rxjs'
import { consumers } from './consumers'
import { sweepAlerts } from './modules/alerts'
import { purgeVideoRoomKeys } from './modules/appointments'
import { purgePushTokens } from './modules/identity'
import { failStuckReads } from './modules/labs'
import { notifyMissed, readReceipts, sendAlertSms, sendPushes } from './modules/notifications'
import { AUDIT, type Audit } from './platform/audit'
import { VIRUS_SCANNER, type VirusScanner } from './platform/clamd'
import { FIELD_CRYPTO, type FieldCrypto } from './platform/crypto'
import { DB, type Db } from './platform/db'
import { ENV, type Env } from './platform/env'
import { beat } from './platform/heartbeat'
import { describeError as describe, exitOnFatal } from './platform/logging'
import { MESSAGE_SENDER, type MessageSender } from './platform/messages'
import { purge } from './platform/outbox'
import { PlatformModule } from './platform/platform.module'
import { PUSH_SENDER, type PushSender } from './platform/push'
import { closeQueueBackend, createQueueBackend, openQueue } from './platform/queue'
import { type Routes, relayOnce } from './platform/relay'
import { STORAGE, type Storage } from './platform/storage'
import { queueName, subscribe } from './platform/subscribe'

const RELAY_INTERVAL_MS = 1000
// Under Docker's default 10 s stop grace, so workers still close before SIGKILL.
const SHUTDOWN_WAIT_MS = 8000
const PURGE_INTERVAL_MS = 3_600_000
// Far above what the providers' own time limits add up to in one pass.
const SEND_DEADLINE_MS = 300_000

const exitAfter = (ms: number, last: () => void) =>
  setTimeout(() => {
    last()
    process.exit(1)
  }, ms)

/** Worker mode of the same apps/api image (ADR-017 §1): outbox relay + consumers, no HTTP. `pnpm start:worker`. */
async function bootstrap(): Promise<void> {
  // Same as main.ts: local dev reads apps/api/.env; deployed envs inject real variables.
  if (existsSync('.env')) process.loadEnvFile('.env')
  const logger = new NestLogger('worker')
  const ctx = await NestFactory.createApplicationContext(PlatformModule, { bufferLogs: true })
  ctx.useLogger(ctx.get(Logger))
  ctx.flushLogs()
  exitOnFatal()
  const env = ctx.get<Env>(ENV)
  const db = ctx.get<Db>(DB)
  const audit = ctx.get<Audit>(AUDIT)
  const CONSUMERS = consumers({
    db,
    env,
    audit,
    storage: ctx.get<Storage>(STORAGE),
    scanner: ctx.get<VirusScanner>(VIRUS_SCANNER),
    scanRetries: env.CLAMAV_SCAN_RETRIES,
  })
  const backend = createQueueBackend(env)
  const queues = new Map(CONSUMERS.map((c) => [c.name, openQueue(backend, queueName(c.name))]))
  const routes: Routes = (type) =>
    CONSUMERS.filter((c) => c.type === type).flatMap((c) => {
      const sink = queues.get(c.name)
      return sink ? [{ consumer: c.name, sink, attempts: c.attempts }] : []
    })
  const workers = subscribe(db, audit, CONSUMERS, backend)

  // exhaustMap: ticks that land while a relay pass is still running are dropped, never stacked.
  // In-flight relay/purge work; shutdown waits for it (bounded) before closing queues and the DB pool.
  const running = new Set<Promise<unknown>>()
  const track = (p: Promise<unknown>) => {
    running.add(p)
    p.then(() => running.delete(p))
    return p
  }
  const timers = interval(RELAY_INTERVAL_MS)
    .pipe(
      exhaustMap(() => track(relayOnce(db, routes).catch((err: unknown) => logger.error(`relay: ${describe(err)}`)))),
    )
    .subscribe()
  timers.add(
    interval(PURGE_INTERVAL_MS).subscribe(() => {
      const days = { outbox: env.OUTBOX_RETENTION_DAYS, processedEvents: env.PROCESSED_EVENTS_RETENTION_DAYS }
      track(purge(db, new Date(), days).catch((err: unknown) => logger.error(`purge: ${describe(err)}`)))
      track(
        purgePushTokens(db, new Date(), env.PUSH_TOKEN_MAX_AGE_DAYS).catch((err: unknown) =>
          logger.error(`push tokens: ${describe(err)}`),
        ),
      )
      track(purgeVideoRoomKeys(db, new Date()).catch((err: unknown) => logger.error(`video keys: ${describe(err)}`)))
      track(
        failStuckReads(db, audit, new Date()).catch((err: unknown) => logger.error(`stuck reads: ${describe(err)}`)),
      )
      // DLQ retention (OQ-080 interim): failed jobs older than DLQ_RETENTION_DAYS.
      for (const queue of queues.values())
        track(
          queue
            .clean(env.DLQ_RETENTION_DAYS * 86_400_000, 1000, 'failed')
            .catch((err: unknown) => logger.error(`dlq retention: ${describe(err)}`)),
        )
    }),
  )

  // FR-1207 (M5-L5): its own timer, because a relay pass waits for ever on a dead Valkey and this must not (HZ-43).
  // DB clock, the one `escalate_at` was written with. Ids only in the log.
  const sweep = async () => {
    // The pool has no query timeout, and exhaustMap would drop every later pass: stop loudly, let the restart policy
    // bring a worker with fresh connections.
    const stuck = exitAfter(env.ALERT_SWEEP_DEADLINE_SEC * 1000, () =>
      logger.fatal('alert sweep stuck, exiting for a restart'),
    )
    try {
      const { rows } = await db.$client.query<{ now: Date }>('select now() as now')
      await sweepAlerts(
        db,
        audit,
        rows[0].now,
        (id, err) => logger.error(`alert ${id}: ${describe(err)}`),
        env.ONCALL_GRANT_ENABLED,
      )
      // Same pass, after the escalation: telling people must not depend on Valkey either (M5-L15, HZ-48).
      await notifyMissed({ db, env }, rows[0].now, (_, err) => logger.error(`notify missed: ${describe(err)}`))
      await beat(db, 'alerts.sweep')
    } finally {
      clearTimeout(stuck)
    }
  }
  timers.add(
    // First pass at once: alerts may have waited while the worker was down.
    timer(0, env.ALERT_SWEEP_INTERVAL_SEC * 1000)
      .pipe(exhaustMap(() => track(sweep().catch((err: unknown) => logger.error(`alert sweep: ${describe(err)}`)))))
      .subscribe(),
  )
  // M5-L17b: hands waiting notifications to the providers, from the database, so Valkey has no part in it.
  const sender = { db, env, push: ctx.get<PushSender>(PUSH_SENDER) }
  const texter = { db, env, sms: ctx.get<MessageSender>(MESSAGE_SENDER), crypto: ctx.get<FieldCrypto>(FIELD_CRYPTO) }
  const sendWaiting = async () => {
    const { rows } = await db.$client.query<{ now: Date }>('select now() as now')
    const { now } = rows[0]
    // Side by side: a push provider that hangs must not hold back the SMS meant for exactly that case.
    const done = await Promise.allSettled([
      sendPushes(sender, now),
      readReceipts(sender, now),
      sendAlertSms(texter, now),
    ])
    const errors = done.flatMap((r) => (r.status === 'rejected' ? [r.reason as unknown] : []))
    for (const err of errors) logger.error(`notify: ${describe(err)}`)
    if (!errors.length) await beat(db, 'notifications')
  }
  // As the sweep: a query on a dead connection never ends and would stop every later pass without a word.
  const send = () => {
    const stuck = exitAfter(SEND_DEADLINE_MS, () => logger.fatal('notification sending stuck, exiting for a restart'))
    return sendWaiting().finally(() => clearTimeout(stuck))
  }
  timers.add(
    timer(0, env.NOTIFY_INTERVAL_SEC * 1000)
      .pipe(exhaustMap(() => track(send().catch((err: unknown) => logger.error(`notify: ${describe(err)}`)))))
      .subscribe(),
  )
  // Its own timer again: with Valkey down this waits for ever, and the missing beat is what tells (M5-L11, D-30).
  const countFailed = async () => {
    const counts = await Promise.all([...queues.values()].map((queue) => queue.getJobCounts('failed')))
    await beat(
      db,
      'queues',
      counts.reduce((n, c) => n + (c.failed ?? 0), 0),
    )
  }
  timers.add(
    timer(0, env.ALERT_SWEEP_INTERVAL_SEC * 1000)
      .pipe(exhaustMap(() => countFailed().catch((err: unknown) => logger.error(`queue count: ${describe(err)}`))))
      .subscribe(),
  )

  const shutdown = async () => {
    timers.unsubscribe()
    // Unref'd: the losing timer must not keep the process alive after a clean shutdown.
    await Promise.race([Promise.all(running), sleep(SHUTDOWN_WAIT_MS, undefined, { ref: false })])
    await Promise.all(workers.map((w) => w.close()))
    await Promise.all([...queues.values()].map((q) => q.close()))
    await closeQueueBackend(backend)
    await ctx.close()
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
  logger.log(`worker started: ${CONSUMERS.length} consumers on ${backend.kind}`)
}

void bootstrap()
