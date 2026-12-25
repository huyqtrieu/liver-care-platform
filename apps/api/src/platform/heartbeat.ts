import { hostname } from 'node:os'
import { lt, sql } from 'drizzle-orm'
import type { Db } from './db'
import { workerHeartbeats } from './schema'

/** The worker loops watched by `ops:alert-health` (M5-L11). */
export const LOOPS = ['alerts.sweep', 'queues', 'notifications'] as const

/**
 * One row per loop and worker, so one dead worker of two is seen (M5-R3). The host name stays the same when a container
 * restarts: a worker that keeps crashing is not counted twice. DB clock on both sides, so a worker host with a wrong
 * clock cannot look alive or dead.
 */
export async function beat(db: Db, loop: (typeof LOOPS)[number], failedJobs: number | null = null): Promise<void> {
  const set = { at: sql`now()`, failedJobs }
  await db
    .insert(workerHeartbeats)
    .values({ name: `${loop}@${hostname()}`, ...set })
    .onConflictDoUpdate({ target: workerHeartbeats.name, set })
  // Workers that were replaced.
  await db.delete(workerHeartbeats).where(lt(workerHeartbeats.at, sql`now() - interval '1 day'`))
}
