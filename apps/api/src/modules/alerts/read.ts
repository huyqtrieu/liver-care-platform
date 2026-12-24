import type { AlertEscalation, AlertResult, AlertSummary } from '@liver-care/contracts'
import { can, type Me } from '@liver-care/core'
import { and, asc, desc, eq, type SQL, sql } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { loadMe, scopeFilter } from '../access'
import { staffAccounts } from '../identity'
import { patientCards } from '../patients'
import { alertEscalations, dangerAlerts, escalationPolicies } from './schema'

export type AlertRow = typeof dangerAlerts.$inferSelect
type Reader = Pick<Db, 'select'>
const MIN = 60_000

/** The policy in force, or undefined when none was ever loaded (OQ-032). */
export async function currentPolicy(db: Reader) {
  const [row] = await db.select().from(escalationPolicies).orderBy(desc(escalationPolicies.version)).limit(1)
  return row
}

/** `open` and waiting for T or longer; never without a policy, which has its own flag. */
const overdueSql = (now: Date, ackTimeoutMin: number): SQL =>
  sql`${dangerAlerts.status} = 'open' and ${dangerAlerts.receivedAt} <= ${new Date(now.getTime() - ackTimeoutMin * MIN)}`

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
      escalateAt: r.escalateAt?.toISOString() ?? null,
      overdue: r.status === 'open' && !!policy && r.receivedAt.getTime() + policy.ackTimeoutMin * MIN <= now.getTime(),
      exhausted: r.status === 'open' && r.exhaustedAt !== null,
      acknowledgement:
        by && r.ackAt
          ? {
              by: by.name,
              at: r.ackAt.toISOString(),
              stillResponsible: !!teamId && can(me, 'alert:ack', { id: r.patientId, teamId }, now),
            }
          : null,
      version: r.version,
    }
  })
}

/** Counts in the caller's scope (FR-205); the `triage` module adds the unclassified reports (`GET /alerts/summary`). */
export async function alertSummary(db: Reader, me: Me, now: Date): Promise<Omit<AlertSummary, 'unclassifiedReports'>> {
  const policy = await currentPolicy(db)
  const { status, escalateAt, exhaustedAt } = dangerAlerts
  const countOf = (where: SQL) => sql<number>`count(*) filter (where ${where})`.mapWith(Number)
  const [counts] = await db
    .select({
      open: countOf(sql`${status} = 'open'`),
      overdue: countOf(policy ? overdueSql(now, policy.ackTimeoutMin) : sql`false`),
      noDeadline: countOf(sql`${status} = 'open' and ${escalateAt} is null`),
      exhausted: countOf(sql`${status} = 'open' and ${exhaustedAt} is not null`),
      acknowledged: countOf(sql`${status} = 'acknowledged'`),
    })
    .from(dangerAlerts)
    .where(scopeFilter(me, now, dangerAlerts.patientId))
  return { policyConfigured: !!policy, ...counts }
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
): Promise<{ alert: AlertResult; escalations: AlertEscalation[] } | undefined> {
  const [row] = await db
    .select()
    .from(dangerAlerts)
    .where(and(eq(dangerAlerts.id, id), scopeFilter(me, now, dangerAlerts.patientId)))
  if (!row) return undefined
  const steps = await db
    .select()
    .from(alertEscalations)
    .where(eq(alertEscalations.alertId, id))
    .orderBy(asc(alertEscalations.at), asc(alertEscalations.level))
  const [alert] = await toAlerts(db, now, [row])
  return {
    alert,
    escalations: steps.map((s) => ({
      level: s.level,
      cause: s.cause as AlertEscalation['cause'],
      recipientCount: s.recipientCount,
      at: s.at.toISOString(),
    })),
  }
}
