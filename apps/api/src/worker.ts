import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { Queue } from 'bullmq'
import IORedis from 'ioredis'
import { CONSUMERS } from './consumers'
import { AUDIT, type Audit } from './platform/audit'
import { DB, type Db } from './platform/db'
import { ENV, type Env } from './platform/env'
import { purge } from './platform/outbox'
import { PlatformModule } from './platform/platform.module'
import { type Routes, relayOnce } from './platform/relay'
import { queueName, subscribe } from './platform/subscribe'

const RELAY_INTERVAL_MS = 1000
// Error name + driver code only (e.g. 42P01): messages can carry SQL parameters (NFR-077).
const describe = (err: unknown): string => {
  if (!(err instanceof Error)) return 'error'
  // Drizzle wraps the driver error in `cause`.
  const { code, cause } = err as { code?: unknown; cause?: { code?: unknown } }
  const sqlState = code ?? cause?.code
  return sqlState ? `${err.name} ${String(sqlState)}` : err.name
}
const PURGE_INTERVAL_MS = 3_600_000

/** Worker mode of the same apps/api image (ADR-017 §1): outbox relay + consumers, no HTTP. `pnpm start:worker`. */
async function bootstrap(): Promise<void> {
  const logger = new Logger('worker')
  const ctx = await NestFactory.createApplicationContext(PlatformModule, { bufferLogs: false })
  const env = ctx.get<Env>(ENV)
  const db = ctx.get<Db>(DB)
  const audit = ctx.get<Audit>(AUDIT)
  // BullMQ workers need maxRetriesPerRequest: null on their connection.
  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null })
  const queues = new Map(CONSUMERS.map((c) => [c.name, new Queue(queueName(c.name), { connection })]))
  const routes: Routes = (type) =>
    CONSUMERS.filter((c) => c.type === type).flatMap((c) => {
      const sink = queues.get(c.name)
      return sink ? [{ consumer: c.name, sink }] : []
    })
  const workers = subscribe(db, audit, CONSUMERS, connection)

  let relaying = false
  const relay = setInterval(async () => {
    if (relaying) return
    relaying = true
    try {
      await relayOnce(db, routes)
    } catch (err) {
      logger.error(`relay: ${describe(err)}`)
    } finally {
      relaying = false
    }
  }, RELAY_INTERVAL_MS)
  const retention = setInterval(() => {
    const days = { outbox: env.OUTBOX_RETENTION_DAYS, processedEvents: env.PROCESSED_EVENTS_RETENTION_DAYS }
    purge(db, new Date(), days).catch((err: unknown) => logger.error(`purge: ${describe(err)}`))
    // DLQ retention (OQ-080 interim): failed jobs older than DLQ_RETENTION_DAYS.
    for (const queue of queues.values())
      queue
        .clean(env.DLQ_RETENTION_DAYS * 86_400_000, 1000, 'failed')
        .catch((err: unknown) => logger.error(`dlq retention: ${describe(err)}`))
  }, PURGE_INTERVAL_MS)

  const shutdown = async () => {
    clearInterval(relay)
    clearInterval(retention)
    await Promise.all(workers.map((w) => w.close()))
    await Promise.all([...queues.values()].map((q) => q.close()))
    await connection.quit()
    await ctx.close()
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
  logger.log(`worker started: ${CONSUMERS.length} consumers`)
}

void bootstrap()
