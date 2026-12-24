import type { createSymptomReportBodySchema } from '@liver-care/contracts'
import { type Severity, TRIAGE_RULES_VERSION, triage } from '@liver-care/core'
import { and, count, eq, isNull } from 'drizzle-orm'
import type { z } from 'zod'
import type { Db } from '../../platform/db'
import type { Env } from '../../platform/env'
import { symptomReports, triageRulesets } from './schema'

export type ReportBody = z.output<typeof createSymptomReportBodySchema>
export type Classification = {
  severity: Severity | null
  reasons: string[]
  callNow: boolean
  rulesetVersion: string | null
}

/** The approved rule set is the one this code runs (FR-209). */
export async function rulesetInForce(db: Pick<Db, 'select'>): Promise<boolean> {
  const rows = await db
    .select({ version: triageRulesets.version })
    .from(triageRulesets)
    .where(and(eq(triageRulesets.version, TRIAGE_RULES_VERSION), eq(triageRulesets.status, 'active')))
  return rows.length > 0
}

/** Who sent a report, to tell that person it was handled (FR-1208). */
export async function reportSender(db: Pick<Db, 'select'>, reportId: string): Promise<string | undefined> {
  const [row] = await db
    .select({ id: symptomReports.submittedBy })
    .from(symptomReports)
    .where(eq(symptomReports.id, reportId))
  return row?.id
}

/** Waiting reports nobody and nothing classified (HZ-70); no alert exists for them. */
export async function unclassifiedWaiting(db: Pick<Db, 'select'>): Promise<number> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(symptomReports)
    .where(and(eq(symptomReports.status, 'new'), eq(symptomReports.noSymptoms, false), isNull(symptomReports.severity)))
  return n
}

/**
 * Severity of a report at submit (FR-202, FR-209; D-19, D-20). Takes the validated body, never a stored row: a column
 * that is null would read as a pale stool card (OQ-089). In production only the approved version that this code runs may
 * classify; otherwise the report stays unclassified and raises no alert (HZ-70), which the deploy check must prevent.
 */
export async function classify(
  db: Pick<Db, 'select'>,
  env: Pick<Env, 'NODE_ENV'>,
  body: ReportBody,
): Promise<Classification> {
  if (env.NODE_ENV === 'production') {
    if (!(await rulesetInForce(db))) return { severity: null, reasons: [], callNow: false, rulesetVersion: null }
  }
  const { severity, reasons, callNow = false } = triage(body)
  return { severity, reasons, callNow, rulesetVersion: TRIAGE_RULES_VERSION }
}
