import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { patientUsers, staffUsers } from '../identity/schema'
import { patients } from '../patients/schema'

// SRS 4 `SymptomReport`, `TriageRuleset` (M5-L6a, ADR-013, ADR-017 §7).
const at = () => timestamp({ withTimezone: true })

/** Signed rule sets (FR-209). M5 stores which version the code runs; approving and activating one is M6. */
export const triageRulesets = pgTable(
  'triage_rulesets',
  {
    version: text().primaryKey(),
    status: text().notNull().default('draft'),
    // Description only for now: the thresholds live in packages/core/src/triage.ts under the same version.
    rules: jsonb(),
    approvedBy: uuid().references(() => staffUsers.id),
    approvedAt: at(),
    activatedAt: at(),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [
    check('triage_rulesets_status_check', sql`${t.status} in ('draft', 'active', 'retired')`),
    // FR-209: only an approved version can be in force.
    check(
      'triage_rulesets_approved_check',
      sql`${t.status} <> 'active' or (${t.approvedBy} is not null and ${t.approvedAt} is not null and ${t.activatedAt} is not null)`,
    ),
    uniqueIndex('triage_rulesets_one_active').on(t.status).where(sql`${t.status} = 'active'`),
  ],
)

export const symptomReports = pgTable(
  'symptom_reports',
  {
    id: uuid().primaryKey().defaultRandom(),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    submittedBy: uuid()
      .notNull()
      .references(() => patientUsers.id),
    // Device time, null when the device sent none; `receivedAt` is the DB's and waiting times count from it (D-07).
    at: at(),
    receivedAt: at().notNull(),
    symptoms: text().array().notNull(),
    noSymptoms: boolean().notNull().default(false),
    temperature: doublePrecision(),
    stoolColor: integer(),
    urine: text(),
    appetite: text(),
    note: text(),
    photoCount: integer().notNull(),
    // Triage result at submit (FR-209, HZ-13). Null = no rule set in force, so nobody classified it (HZ-70).
    severity: text(),
    reasons: text().array().notNull(),
    callNow: boolean().notNull(),
    rulesetVersion: text().references(() => triageRulesets.version),
    status: text().notNull().default('new'),
    reviewedBy: uuid().references(() => staffUsers.id),
    reviewedAt: at(),
    idempotencyKey: uuid().notNull(),
    bodyHash: text().notNull(),
  },
  (t) => [
    // D-06: a resend is the same person, patient, key AND content. Anything else is a new report (HZ-71).
    uniqueIndex('symptom_reports_resend_unique').on(t.submittedBy, t.patientId, t.idempotencyKey, t.bodyHash),
    index('symptom_reports_patient_received_idx').on(t.patientId, t.receivedAt),
    // What the polled queue and summary read; check-ins and handled reports pile up outside it.
    index('symptom_reports_waiting_idx').on(t.receivedAt).where(sql`${t.status} = 'new' and not ${t.noSymptoms}`),
    check('symptom_reports_severity_check', sql`${t.severity} in ('danger', 'caution', 'stable')`),
    check('symptom_reports_ruleset_check', sql`(${t.severity} is null) = (${t.rulesetVersion} is null)`),
    check('symptom_reports_status_check', sql`${t.status} in ('new', 'reviewed')`),
    check(
      'symptom_reports_reviewed_check',
      sql`(${t.status} = 'reviewed') = (${t.reviewedAt} is not null) and (${t.reviewedBy} is null) = (${t.reviewedAt} is null)`,
    ),
  ],
)

/** What staff did about a report, one row per attempt: a call nobody answered is one too (D-14). Append-only. */
export const symptomReviews = pgTable(
  'symptom_reviews',
  {
    id: uuid().primaryKey().defaultRandom(),
    reportId: uuid()
      .notNull()
      .references(() => symptomReports.id),
    by: uuid()
      .notNull()
      .references(() => staffUsers.id),
    at: at().notNull(),
    outcome: text(),
  },
  (t) => [
    index('symptom_reviews_report_id_idx').on(t.reportId, t.at),
    check(
      'symptom_reviews_outcome_check',
      sql`${t.outcome} in ('daGoiGiaDinh', 'huongDanDenVien', 'khongLienLacDuoc')`,
    ),
  ],
)
