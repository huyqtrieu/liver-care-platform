// Makes a race deterministic: requests that write an audit row stop there until all `n` of them wait on a lock.
import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'
import { inject } from 'vitest'

export async function blockedOnAudit(db, n, start) {
  const owner = new pg.Client({ connectionString: inject('migrationUrl') })
  await owner.connect()
  try {
    await owner.query('BEGIN')
    await owner.query('LOCK TABLE audit_events IN EXCLUSIVE MODE')
    const running = Promise.all(start())
    const waiting = async () =>
      (
        await db.$client.query(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
        )
      ).rows[0].n
    for (let i = 0; i < 100 && (await waiting()) < n; i++) await sleep(50)
    if ((await waiting()) < n) throw new Error(`fewer than ${n} requests wait on a lock`)
    await owner.query('COMMIT')
    return await running
  } finally {
    await owner.end()
  }
}
