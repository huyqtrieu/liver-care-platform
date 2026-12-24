import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { and, gte, isNotNull, isNull, lte } from 'drizzle-orm'
import { z } from 'zod'
import { createDb, type Db } from './db'
import { parseEnv } from './env'
import { describeError } from './logging'
import type { QueueHandle } from './queue'
import { openConsumerQueues } from './queue-stats'
import { jobId } from './relay'
import { outbox } from './schema'

/**
 * Re-publishes outbox events created in [from, to] (RA-03, DEPLOYMENT runbook #5, #19): clears publishedAt so the relay
 * sends them again, and removes their failed jobs from `queues`, because BullMQ ignores an add whose jobId still exists
 * (AF-07). Safe because consumers skip events already in processed_events. Waiting and active jobs, quarantined and
 * still pending rows are left alone. Returns how many rows were re-armed.
 */
export async function replay(
  db: Db,
  from: Date,
  to: Date,
  queues: { name: string; queue: Pick<QueueHandle, 'getJobs'> }[] = [],
): Promise<number> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(outbox)
      .set({ publishedAt: null })
      .where(
        and(
          gte(outbox.createdAt, from),
          lte(outbox.createdAt, to),
          isNotNull(outbox.publishedAt),
          isNull(outbox.quarantinedAt),
        ),
      )
      .returning({ id: outbox.id })
    // Before the commit, so the relay cannot re-add a job while its failed one is still there.
    for (const { name, queue } of queues) {
      const ids = new Set(rows.map((r) => jobId(name, r.id)))
      for (const job of await queue.getJobs(['failed']))
        if (job.id && ids.has(job.id) && (await job.isFailed())) await job.remove()
    }
    return rows.length
  })
}

// `pnpm --filter @liver-care/api ops:replay --from <ISO> --to <ISO>` (after `build`); prints a count, never payloads.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' } } })
  const args = z
    .object({ from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) })
    .safeParse(values)
  if (!args.success) {
    console.error('usage: ops:replay --from <ISO 8601> --to <ISO 8601>')
    process.exit(2)
  }
  const window = args.data
  const env = parseEnv(process.env)
  const db = createDb(env.DATABASE_URL)
  const { queues, close } = openConsumerQueues(env, db)
  replay(db, new Date(window.from), new Date(window.to), queues)
    .then((n) => console.log(JSON.stringify({ replayed: n, from: window.from, to: window.to })))
    .catch((err: unknown) => {
      console.error(`replay failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(async () => {
      await close()
      await db.$client.end()
    })
}
