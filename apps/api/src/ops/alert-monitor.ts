import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common'
import { currentPolicy } from '../modules/alerts'
import { rulesetInForce } from '../modules/triage'
import { createDb, type Db } from '../platform/db'
import { ENV, type Env } from '../platform/env'
import { describeError } from '../platform/logging'
import { alertHealth } from './alert-health'

const KEEP_MS = 10_000
/** Connecting and one query, each: a hung database is answered within 5 s. */
const WAIT_MS = 2000

type Settings = Pick<
  Env,
  | 'NODE_ENV'
  | 'SYMPTOM_REPORTING_ENABLED'
  | 'ALERT_HEALTH_HEARTBEAT_SEC'
  | 'ALERT_HEALTH_LATE_SEC'
  | 'ALERT_HEALTH_OUTBOX_SEC'
  | 'ALERT_HEALTH_WORKERS'
>

/**
 * What keeps danger alerts from moving, and nothing else (M5-R4; NFR-061, HZ-50, HZ-52). Alerts nobody answered are
 * clinical and do not go to IT (FR-1207). Failed jobs and quarantined events stay for days and would hide a worker that
 * dies meanwhile: `ops:alert-health` on a schedule tells those.
 */
export async function alertPathProblems(db: Db, env: Settings, now: Date): Promise<string[]> {
  const heartbeatSec = env.ALERT_HEALTH_HEARTBEAT_SEC
  const lateSec = env.ALERT_HEALTH_LATE_SEC
  const outboxSec = env.ALERT_HEALTH_OUTBOX_SEC
  const workers = env.ALERT_HEALTH_WORKERS
  if (!heartbeatSec || !lateSec || !outboxSec || !workers) return ['limits:missing']
  const health = await alertHealth(db, now, { heartbeatSec, lateSec, outboxSec, workers })
  const production = env.NODE_ENV === 'production'
  // Before the first danger report, not after it: without a policy the sweep runs, beats and moves nothing.
  const open = env.SYMPTOM_REPORTING_ENABLED ?? !production
  return [
    ...health.problems.filter((p) =>
      /^(silent:.*|workers:few|alerts:noDeadline|outbox:late|notifications:failed)$/.test(p),
    ),
    health.stuck > 0 && 'alerts:stuck',
    // Without the other notices: a late reminder of a visit is no broken alert path.
    health.lateAlerts > 0 && 'notifications:late',
    open && !(await currentPolicy(db)) && 'policy:missing',
    // Only production waits for the signed rule set (D-19).
    open && production && !(await rulesetInForce(db)) && 'ruleset:missing',
  ].filter((p): p is string => !!p)
}

/** Its own single connection and one check at a time: however often it is asked, patients' requests keep the pool. */
@Injectable()
export class AlertMonitor implements OnApplicationShutdown {
  private readonly log = new Logger('alert-monitor')
  private readonly db: Db
  private last?: { answer: Promise<boolean>; until: number }

  constructor(@Inject(ENV) private readonly env: Env) {
    this.db = createDb(env.DATABASE_URL, {
      max: 1,
      connectionTimeoutMillis: WAIT_MS,
      query_timeout: WAIT_MS,
      statement_timeout: WAIT_MS,
    })
  }

  ok(): Promise<boolean> {
    if (this.last && Date.now() < this.last.until) return this.last.answer
    const last = { answer: this.check(), until: Number.POSITIVE_INFINITY }
    this.last = last
    void last.answer.then(() => {
      last.until = Date.now() + KEEP_MS
    })
    return last.answer
  }

  private async check(): Promise<boolean> {
    try {
      const { rows } = await this.db.$client.query<{ now: Date }>('select now() as now')
      const problems = await alertPathProblems(this.db, this.env, rows[0].now)
      if (problems.length) this.log.warn(`not ok: ${problems.join(', ')}`)
      return !problems.length
    } catch (err) {
      this.log.error(`check failed: ${describeError(err)}`)
      return false
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.$client.end()
  }
}
