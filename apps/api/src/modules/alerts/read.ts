import type { AlertEscalation, AlertResult, AlertSend, AlertSummary } from '@liver-care/contracts'
import { can, type Me } from '@liver-care/core'
import { type AnyColumn, and, asc, desc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { loadMe, scopeFilter } from '../access'
import { staffAccounts } from '../identity'
import { patientCards } from '../patients'
import { shiftsAt } from './recipients'
import { alertEscalations, dangerAlerts, escalationPolicies } from './schema'

export type AlertRow = typeof dangerAlerts.$inferSelect
type Reader = Pick<Db, 'select'>
const MIN = 60_000
// Longer than two passes of the sweep at its slowest setting (ALERT_SWEEP_INTERVAL_SEC max 120). Technical, not clinical.
const STALLED_AFTER_MS = 5 * MIN

/** The policy in force, or undefined when none was ever loaded (OQ-032). */
export async function currentPolicy(db: Reader) {
  const [row] = await db.select().from(escalationPolicies).orderBy(desc(escalationPolicies.version)).limit(1)
  return row
}

/**
 * `open` and waiting for T or longer, or already past level 1 (a longer T loaded later must not make it look fine).
 * Never without a policy, which has its own flag.
 */
const overdueSql = (now: Date, ackTimeoutMin: number): SQL =>
  sql`${dangerAlerts.status} = 'open' and (${dangerAlerts.receivedAt} <= ${new Date(now.getTime() - ackTimeoutMin * MIN)} or ${dangerAlerts.level} > 1 or ${dangerAlerts.exhaustedAt} is not null)`

/** The escalation clock over every open alert, for `ops:alert-health` (M5-L11): counts only. */
export async function alertClock(db: Reader, now: Date, lateAfterSec: number) {
  const { status, escalateAt, exhaustedAt } = dangerAlerts
  const countOf = (where: SQL) => sql<number>`count(*) filter (where ${where})`.mapWith(Number)
  const [counts] = await db
    .select({
      late: countOf(sql`${escalateAt} <= ${new Date(now.getTime() - lateAfterSec * 1000)}`),
      noDeadline: countOf(sql`${escalateAt} is null`),
      exhausted: countOf(sql`${exhaustedAt} is not null`),
      // `late` without those past the last level: when nobody can take one, its deadline stays in the past (HZ-67). One
      // there that cannot be moved for another reason is only in `late`, for `ops:alert-health`.
      stuck: countOf(sql`${escalateAt} <= ${new Date(now.getTime() - lateAfterSec * 1000)} and ${exhaustedAt} is null`),
    })
    .from(dangerAlerts)
    .where(eq(status, 'open'))
  return counts
}

/** Rows as the contract shows them, with who acknowledged and whether that person can still act (HZ-68). */
export async function toAlerts(db: Reader, now: Date, rows: AlertRow[]): Promise<AlertResult[]> {
  if (!rows.length) return []
  const policy = await currentPolicy(db)
  const accounts = await staffAccounts(db, { ids: [...new Set(rows.flatMap((r) => r.ackBy ?? []))] }, now)
  const access = new Map(await Promise.all(accounts.map(async (a) => [a.id, await loadMe(db, a.id, now)] as const)))
  const cards = await patientCards(db, [...new Set(rows.map((r) => r.patientId))])
  return rows.map((r) => {
    const by = accounts.find((a) => a.id === r.ackBy)
    const part = by && access.get(by.id)
    const teamId = cards.get(r.patientId)?.teamId
    const me: Me | undefined = by && part && { ...by, kind: 'staff', links: [], ...part }
    return {
      id: r.id,
      reportId: r.reportId,
      patientId: r.patientId,
      status: r.status as AlertResult['status'],
      level: r.level,
      receivedAt: r.receivedAt.toISOString(),
      reportedAt: r.reportedAt?.toISOString() ?? null,
      escalateAt: r.escalateAt?.toISOString() ?? null,
      overdue:
        r.status === 'open' &&
        !!policy &&
        (r.receivedAt.getTime() + policy.ackTimeoutMin * MIN <= now.getTime() || r.level > 1 || r.exhaustedAt !== null),
      exhausted: r.status === 'open' && r.exhaustedAt !== null,
      acknowledgement:
        by && r.ackAt
          ? {
              by: by.name,
              at: r.ackAt.toISOString(),
              stillResponsible: !by.locked && !!teamId && can(me, 'alert:ack', { id: r.patientId, teamId }, now),
            }
          : null,
      version: r.version,
    }
  })
}

export type AlertOfReport = { id: string; status: AlertResult['status']; ackAt: Date | null }

/** Alerts by report id, for the `triage` module; the caller has checked the scope of the reports. */
export async function alertsOfReports(db: Reader, reportIds: string[]): Promise<Map<string, AlertOfReport>> {
  if (!reportIds.length) return new Map()
  const { id, reportId, status, ackAt } = dangerAlerts
  const rows = await db.select({ id, reportId, status, ackAt }).from(dangerAlerts).where(inArray(reportId, reportIds))
  return new Map(rows.map((r) => [r.reportId, { ...r, status: r.status as AlertResult['status'] }]))
}

/** SQL condition: the report in `reportId` has an alert nobody took yet. For the order of the `triage` queue. */
export const hasOpenAlert = (reportId: AnyColumn): SQL =>
  sql`exists (select 1 from ${dangerAlerts} where ${dangerAlerts.reportId} = ${reportId} and ${dangerAlerts.status} = 'open')`

/** Counts in the caller's scope (FR-205); the `triage` module adds the unclassified reports (`GET /alerts/summary`). */
export async function alertSummary(
  db: Reader,
  me: Me,
  now: Date,
): Promise<Omit<AlertSummary, 'unclassifiedReports' | 'cautionReports'>> {
  const policy = await currentPolicy(db)
  const { status, escalateAt, exhaustedAt } = dangerAlerts
  const countOf = (where: SQL) => sql<number>`count(*) filter (where ${where})`.mapWith(Number)
  const [counts] = await db
    .select({
      open: countOf(sql`${status} = 'open'`),
      overdue: countOf(policy ? overdueSql(now, policy.ackTimeoutMin) : sql`false`),
      noDeadline: countOf(sql`${status} = 'open' and ${escalateAt} is null`),
      exhausted: countOf(sql`${status} = 'open' and ${exhaustedAt} is not null`),
      stalled: countOf(sql`${status} = 'open' and ${escalateAt} <= ${new Date(now.getTime() - STALLED_AFTER_MS)}`),
      acknowledged: countOf(sql`${status} = 'acknowledged'`),
    })
    .from(dangerAlerts)
    .where(scopeFilter(me, now, dangerAlerts.patientId))
  const taken = await db
    .select()
    .from(dangerAlerts)
    .where(and(eq(status, 'acknowledged'), scopeFilter(me, now, dangerAlerts.patientId)))
  return {
    policyConfigured: !!policy,
    rotaCoversNow: !!policy && (!policy.chain.includes('onDuty') || shiftsAt(policy.rota, now).length > 0),
    ...counts,
    unattended: (await toAlerts(db, now, taken)).filter((a) => !a.acknowledgement?.stillResponsible).length,
  }
}

/**
 * The alert's own part of `GET /alerts/{id}`, or undefined when missing or out of scope. The `triage` module adds the
 * report and the contacts, because `alerts` never calls back into it.
 */
export async function alertDetail(
  db: Reader,
  me: Me,
  now: Date,
  id: string,
): Promise<{ alert: AlertResult; escalations: AlertEscalation[]; sends: AlertSend[] } | undefined> {
  const [row] = await db
    .select()
    .from(dangerAlerts)
    .where(and(eq(dangerAlerts.id, id), scopeFilter(me, now, dangerAlerts.patientId)))
  if (!row) return undefined
  const history = await db
    .select()
    .from(alertEscalations)
    .where(eq(alertEscalations.alertId, id))
    .orderBy(asc(alertEscalations.at), asc(alertEscalations.seq))
  const steps = history.filter((s) => s.channel === null)
  const [alert] = await toAlerts(db, now, [row])
  return {
    alert,
    escalations: steps.map((s) => ({
      level: s.level,
      target: s.target as AlertEscalation['target'],
      cause: s.cause as AlertEscalation['cause'],
      recipientCount: s.recipientCount,
      at: s.at.toISOString(),
    })),
    sends: history
      .filter((s) => s.channel !== null)
      .map((s) => ({
        channel: s.channel as AlertSend['channel'],
        level: s.level,
        handed: s.recipientCount,
        failed: s.failedCount ?? 0,
        at: s.at.toISOString(),
      })),
  }
}
