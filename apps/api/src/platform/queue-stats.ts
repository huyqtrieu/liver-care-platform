import { existsSync } from 'node:fs'
import { and, count, isNotNull, isNull, min } from 'drizzle-orm'
import { consumers } from '../consumers'
import { createAudit } from './audit'
import { createClamd } from './clamd'
import { createDb, type Db } from './db'
import { type Env, parseEnv } from './env'
import { describeError } from './logging'
import { closeQueueBackend, createQueueBackend, openQueue, type QueueHandle } from './queue'
import { outbox } from './schema'
import { createStorage } from './storage'
import { queueName } from './subscribe'

export type QueueStats = {
  /** Events not yet published and their age — the outbox lag (runbook #5). */
  pending: number
  oldestPendingSeconds: number | null
  /** Rows set aside by the relay (HZ-50, runbook #19). */
  quarantined: number
  /** Failed jobs per consumer queue = the DLQ (runbook #19). */
  dlq: Record<string, number>
}

/** Queue health without an HTTP endpoint or a metrics library (M1-L13); counts only, never payloads (NFR-077). */
export async function queueStats(
  db: Db,
  queues: { name: string; queue: Pick<QueueHandle, 'getJobCounts'> }[],
  now: Date,
): Promise<QueueStats> {
  const [p] = await db
    .select({ n: count(), oldest: min(outbox.createdAt) })
    .from(outbox)
    .where(and(isNull(outbox.publishedAt), isNull(outbox.quarantinedAt)))
  const [qd] = await db.select({ n: count() }).from(outbox).where(isNotNull(outbox.quarantinedAt))
  const dlq: Record<string, number> = {}
  for (const { name, queue } of queues) dlq[name] = (await queue.getJobCounts('failed')).failed ?? 0
  return {
    pending: p.n,
    oldestPendingSeconds: p.oldest ? Math.floor((now.getTime() - p.oldest.getTime()) / 1000) : null,
    quarantined: qd.n,
    dlq,
  }
}

/** One queue per consumer on the configured backend, for the ops commands (`ops:queue-stats`, `ops:replay`). */
export function openConsumerQueues(env: Env, db: Db) {
  const backend = createQueueBackend(env)
  // Only the names are used; clamd connects per scan and the S3 client lazily, so nothing is opened here.
  const storage = createStorage(env)
  const deps = {
    db,
    env,
    audit: createAudit(db),
    storage,
    scanner: createClamd(env),
    scanRetries: env.CLAMAV_SCAN_RETRIES,
  }
  const queues = consumers(deps).map((c) => ({ name: c.name, queue: openQueue(backend, queueName(c.name)) }))
  const close = async () => {
    await Promise.all(queues.map((q) => q.queue.close()))
    await closeQueueBackend(backend)
    storage.destroy()
  }
  return { queues, close }
}

// `pnpm --filter @liver-care/api ops:queue-stats` (after `build`): one JSON line for the runbook or a cron check.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const env = parseEnv(process.env)
  const db = createDb(env.DATABASE_URL)
  const { queues, close } = openConsumerQueues(env, db)
  queueStats(db, queues, new Date())
    .then((stats) => console.log(JSON.stringify(stats)))
    .catch((err: unknown) => {
      console.error(`queue-stats failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(async () => {
      await close()
      await db.$client.end()
    })
}
