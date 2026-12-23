import { sql } from 'drizzle-orm'
import { check, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

// SRS 4 `AuditEvent`, FR-904, FR-1008, NFR-012 (M1-L3). Append-only: liver_care_app has no UPDATE/DELETE (migration).
// Hash chain (prevHash/hash) is a proposal, not in M1. No FKs: audit rows must outlive what they describe.
export const AUDIT_CATEGORIES = ['auth', 'view', 'edit', 'document', 'export', 'admin', 'alert', 'access'] as const
export const AUDIT_OUTCOMES = ['ok', 'denied'] as const
// `system` = worker/consumer, named in actorName (ADR-017 §8).
export const AUDIT_ACTOR_KINDS = ['staff', 'patientUser', 'system'] as const

const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '))

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    actorKind: text().notNull(),
    actorId: uuid(),
    actorName: text(),
    actorRole: text(),
    category: text().notNull(),
    action: text().notNull(),
    outcome: text().notNull(),
    patientId: uuid(),
    targetId: text(),
    reason: text(),
    // Field names and counts only, never values (NFR-012); shape enforced in platform/audit.ts.
    detail: jsonb(),
    device: text(),
    correlationId: text(),
  },
  (t) => [
    check('audit_events_category_check', sql`${t.category} in (${inList(AUDIT_CATEGORIES)})`),
    check('audit_events_outcome_check', sql`${t.outcome} in (${inList(AUDIT_OUTCOMES)})`),
    check('audit_events_actor_kind_check', sql`${t.actorKind} in (${inList(AUDIT_ACTOR_KINDS)})`),
    index('audit_events_patient_at_idx').on(t.patientId, t.at),
    index('audit_events_actor_at_idx').on(t.actorId, t.at),
    index('audit_events_at_idx').on(t.at),
  ],
)
