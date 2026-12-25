import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import { createDb, type Db } from '../../platform/db'
import { parseEnv } from '../../platform/env'
import { describeError } from '../../platform/logging'

export type AlertKpi = {
  alerts: number
  acknowledged: number
  /** Read this before the times: they cover acknowledged alerts only. */
  notAcknowledged: number
  medianMinutesToAck: number | null
  p90MinutesToAck: number | null
  /** Alerts raised while a policy was in force, and how many of those were acknowledged within its T. */
  withPolicy: number
  acknowledgedInTime: number
  /** From receipt to the first hand-over that a provider accepted (NFR-036, OQ-079: no limit set yet). */
  medianSecondsToFirstSend: number | null
  p90SecondsToFirstSend: number | null
  neverSent: number
}

/** FR-1207 KPI over alerts received in [from, to): totals only, no ids and no names. Unclassified
 * reports raise no alert, so they are not in here (HZ-70). T is the one in force at receipt. */
export async function alertKpi(db: Db, from: Date, to: Date): Promise<AlertKpi> {
  const { rows } = await db.execute<AlertKpi>(sql`
    with a as (
      select extract(epoch from d.ack_at - d.received_at) / 60 as minutes,
        (select p.ack_timeout_min from escalation_policies p where p.created_at <= d.received_at
          order by p.version desc limit 1) as t,
        (select extract(epoch from min(e.at) - d.received_at) from alert_escalations e
          where e.alert_id = d.id and e.channel is not null and e.recipient_count > 0) as sent
      from danger_alerts d where d.received_at >= ${from} and d.received_at < ${to}
    )
    select count(*)::int as "alerts",
      count(minutes)::int as "acknowledged",
      (count(*) - count(minutes))::int as "notAcknowledged",
      round((percentile_cont(0.5) within group (order by minutes))::numeric, 1)::float8 as "medianMinutesToAck",
      round((percentile_cont(0.9) within group (order by minutes))::numeric, 1)::float8 as "p90MinutesToAck",
      count(t)::int as "withPolicy",
      (count(*) filter (where minutes <= t))::int as "acknowledgedInTime",
      round((percentile_cont(0.5) within group (order by sent))::numeric, 1)::float8 as "medianSecondsToFirstSend",
      round((percentile_cont(0.9) within group (order by sent))::numeric, 1)::float8 as "p90SecondsToFirstSend",
      (count(*) - count(sent))::int as "neverSent"
    from a`)
  return rows[0]
}

// `pnpm --filter @liver-care/api ops:alert-kpi --from <ISO> --to <ISO>` (after `build`): one JSON line.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' } } })
  const instant = z.iso.datetime({ offset: true })
  const args = z.object({ from: instant, to: instant }).safeParse(values)
  if (!args.success) {
    console.error('usage: ops:alert-kpi --from <ISO 8601> --to <ISO 8601>')
    process.exit(2)
  }
  const { from, to } = args.data
  const db = createDb(parseEnv(process.env).DATABASE_URL)
  alertKpi(db, new Date(from), new Date(to))
    .then((kpi) => console.log(JSON.stringify({ from, to, ...kpi })))
    .catch((err: unknown) => {
      console.error(`alert-kpi failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(() => db.$client.end())
}
