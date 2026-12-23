import { existsSync } from 'node:fs'
import { Queue } from 'bullmq'
import { and, count, isNotNull, isNull, min } from 'drizzle-orm'
import IORedis from 'ioredis'
import { CONSUMERS } from '../consumers'
import { createDb, type Db } from './db'
import { parseEnv } from './env'
import { outbox } from './schema'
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
  queues: { name: string; queue: Pick<Queue, 'getJobCounts'> }[],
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

// `pnpm --filter @liver-care/api ops:queue-stats` (after `build`): one JSON line for the runbook or a cron check.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const env = parseEnv(process.env)
  const db = createDb(env.DATABASE_URL)
  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null })
  const queues = CONSUMERS.map((c) => ({ name: c.name, queue: new Queue(queueName(c.name), { connection }) }))
  queueStats(db, queues, new Date())
    .then((stats) => console.log(JSON.stringify(stats)))
    .catch((err: unknown) => {
      console.error(`queue-stats failed: ${err instanceof Error ? err.name : 'error'}`)
      process.exitCode = 1
    })
    .finally(async () => {
      await Promise.all(queues.map((q) => q.queue.close()))
      await connection.quit()
      await db.$client.end()
    })
}
