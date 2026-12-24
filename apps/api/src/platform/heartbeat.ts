import { sql } from 'drizzle-orm'
import type { Db } from './db'
import { workerHeartbeats } from './schema'

/** The worker loops watched by `ops:alert-health` (M5-L11). */
export const LOOPS = ['alerts.sweep', 'queues', 'notifications'] as const

/** DB clock on both sides, so a worker host with a wrong clock cannot look alive or dead. */
export async function beat(db: Db, name: (typeof LOOPS)[number], failedJobs: number | null = null): Promise<void> {
  const set = { at: sql`now()`, failedJobs }
  await db
    .insert(workerHeartbeats)
    .values({ name, ...set })
    .onConflictDoUpdate({ target: workerHeartbeats.name, set })
}
