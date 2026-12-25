import { sql } from 'drizzle-orm'
import { check, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { staffUsers } from '../identity/schema'
import { patients } from '../patients/schema'
import { symptomReports } from '../triage/schema'

// SRS 4 `DangerAlert`, `AlertEscalation`, `EscalationPolicy`; states in SRS 4.1e (M5-L3, ADR-012, ADR-017 §7).
const at = () => timestamp({ withTimezone: true })

export const dangerAlerts = pgTable(
  'danger_alerts',
  {
    id: uuid().primaryKey().defaultRandom(),
    // One alert per danger report (NFR-035).
    reportId: uuid()
      .notNull()
      .unique('danger_alerts_report_id_unique')
      .references(() => symptomReports.id),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    status: text().notNull().default('open'),
    level: integer().notNull().default(1),
    // When the server stored the report; waiting time counts from here (D-07).
    receivedAt: at().notNull(),
    // Device time of the report, when sent: a report may have waited on the phone for hours.
    reportedAt: at(),
    // Next escalation. Null while `open` = no policy loaded, so nothing escalates it (D-09).
    escalateAt: at(),
    // First time the chain ran out with no acknowledgement ("cần gọi điện", D-13); never cleared.
    exhaustedAt: at(),
    ackBy: uuid().references(() => staffUsers.id),
    ackAt: at(),
    resolvedBy: uuid().references(() => staffUsers.id),
    resolvedAt: at(),
    // `aggregateVersion` of the alert's events.
    version: integer().notNull().default(1),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [
    index('danger_alerts_status_escalate_at_idx').on(t.status, t.escalateAt),
    index('danger_alerts_patient_id_idx').on(t.patientId),
    check('danger_alerts_status_check', sql`${t.status} in ('open', 'acknowledged', 'resolved')`),
    check('danger_alerts_level_check', sql`${t.level} >= 1 and ${t.version} >= 1`),
    // SRS 4.1e: nobody can close an alert that nobody acknowledged, whatever the code does.
    check(
      'danger_alerts_ack_check',
      sql`(${t.status} = 'open') = (${t.ackBy} is null) and (${t.ackBy} is null) = (${t.ackAt} is null)`,
    ),
    check(
      'danger_alerts_resolved_check',
      sql`(${t.status} = 'resolved') = (${t.resolvedAt} is not null) and (${t.resolvedBy} is null) = (${t.resolvedAt} is null)`,
    ),
  ],
)

/** One row per level entered or skipped, and one per hand-over to push or SMS (`channel`). Append-only. */
export const alertEscalations = pgTable(
  'alert_escalations',
  {
    id: uuid().primaryKey().defaultRandom(),
    alertId: uuid()
      .notNull()
      .references(() => dangerAlerts.id),
    level: integer().notNull(),
    // SRS 4 `targetRole`: who the level was then; the chain may change later.
    target: text().notNull(),
    cause: text().notNull(),
    recipientCount: integer().notNull(),
    at: at().notNull(),
    // Order inside one pass; its rows share `at`.
    seq: integer().notNull(),
    // Set = not a step but one hand-over to a provider (D-15): `recipientCount` accepted, `failedCount` not. Accepted by
    // the provider is not the same as read by the person.
    channel: text(),
    failedCount: integer(),
  },
  (t) => [
    index('alert_escalations_alert_id_idx').on(t.alertId, t.at),
    check('alert_escalations_target_check', sql`${t.target} in ('team', 'onDuty', 'head')`),
    check('alert_escalations_cause_check', sql`${t.cause} in ('timeout', 'passedOn', 'noRecipient', 'repeat', 'sent')`),
    check('alert_escalations_channel_check', sql`${t.channel} in ('push', 'sms')`),
    check(
      'alert_escalations_sent_check',
      sql`(${t.cause} = 'sent') = (${t.channel} is not null) and (${t.channel} is null) = (${t.failedCount} is null)`,
    ),
  ],
)

/** T and the rota, given by khoa + BGĐ (OQ-032) and loaded by script. No default and no seed. Highest version wins; rows never change. */
export const escalationPolicies = pgTable(
  'escalation_policies',
  {
    version: integer().primaryKey(),
    chain: jsonb().$type<ChainLevel[]>().notNull(),
    ackTimeoutMin: integer().notNull(),
    rota: jsonb().$type<Shift[]>().notNull(),
    loadedBy: uuid()
      .notNull()
      .references(() => staffUsers.id),
    reason: text().notNull(),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [check('escalation_policies_values_check', sql`${t.version} >= 1 and ${t.ackTimeoutMin} >= 1`)],
)

export type ChainLevel = 'team' | 'onDuty' | 'head'
/** `from` inclusive, `to` exclusive, instants with offset. */
export type Shift = { from: string; to: string; staffIds: string[] }
