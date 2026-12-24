import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { alertClock } from '../modules/alerts'
import { lateDeliveries } from '../modules/notifications'
import { unclassifiedWaiting } from '../modules/triage'
import { createDb, type Db } from '../platform/db'
import { parseEnv } from '../platform/env'
import { LOOPS } from '../platform/heartbeat'
import { describeError } from '../platform/logging'
import { queueStats } from '../platform/queue-stats'
import { workerHeartbeats } from '../platform/schema'

export type Limits = { heartbeatSec: number; lateSec: number; outboxSec: number }

/**
 * Is anybody still watching the danger alerts (M5-L11, D-30, HZ-52, HZ-70)? Reads the database only, so it answers with
 * the worker or Valkey down. Counts and loop names, never an id: the line may end up in a mail or a chat.
 */
export async function alertHealth(db: Db, now: Date, limits: Limits) {
  const beats = await db.select().from(workerHeartbeats)
  const silent = LOOPS.filter((name) => {
    const at = beats.find((b) => b.name === name)?.at
    return !at || now.getTime() - at.getTime() > limits.heartbeatSec * 1000
  })
  const alerts = await alertClock(db, now, limits.lateSec)
  const unclassified = await unclassifiedWaiting(db)
  const { oldestPendingSeconds, quarantined } = await queueStats(db, [], now)
  const unsent = await lateDeliveries(db, now, limits.outboxSec)
  const failedJobs = beats.find((b) => b.name === 'queues')?.failedJobs ?? 0
  const problems = [
    ...silent.map((name) => `silent:${name}`),
    alerts.late > 0 && 'alerts:late',
    alerts.noDeadline > 0 && 'alerts:noDeadline',
    alerts.exhausted > 0 && 'alerts:exhausted',
    unclassified > 0 && 'reports:unclassified',
    (oldestPendingSeconds ?? 0) > limits.outboxSec && 'outbox:late',
    quarantined > 0 && 'outbox:quarantined',
    unsent > 0 && 'notifications:late',
    failedJobs > 0 && 'queues:failedJobs',
  ].filter((p): p is string => !!p)
  return {
    ok: !problems.length,
    problems,
    ...alerts,
    unclassified,
    oldestPendingSeconds,
    quarantined,
    unsent,
    failedJobs,
  }
}

// `pnpm --filter @liver-care/api ops:alert-health …` (after `build`): one JSON line; exit 0 = fine, 1 = act, 2 = usage.
// The limits have no default: the hospital's IT sets them (G8, OQ-081).
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const text = { type: 'string' } as const
  const { values } = parseArgs({ options: { 'heartbeat-sec': text, 'late-sec': text, 'outbox-sec': text } })
  const sec = z.coerce.number().int().min(1)
  const limits = z
    .object({ heartbeatSec: sec, lateSec: sec, outboxSec: sec })
    .safeParse({ heartbeatSec: values['heartbeat-sec'], lateSec: values['late-sec'], outboxSec: values['outbox-sec'] })
  if (!limits.success) {
    console.error('usage: ops:alert-health --heartbeat-sec <n> --late-sec <n> --outbox-sec <n>')
    process.exit(2)
  }
  const db = createDb(parseEnv(process.env).DATABASE_URL)
  db.$client
    .query<{ now: Date }>('select now() as now')
    .then(({ rows }) => alertHealth(db, rows[0].now, limits.data))
    .then((health) => {
      console.log(JSON.stringify(health))
      if (!health.ok) process.exitCode = 1
    })
    .catch((err: unknown) => {
      console.error(`alert-health failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(() => db.$client.end())
}
