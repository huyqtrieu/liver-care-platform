import { sql } from 'drizzle-orm'
import { check, index, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { staffUsers } from '../identity/schema'

// Columns: SRS 4 `CareTeam`, `AccessGrant`; FR-902, FR-903, FR-1007 (M1-L1b). Cross-module FKs only (ADR-017 §7).
const at = () => timestamp({ withTimezone: true })

export const careTeams = pgTable('care_teams', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  createdAt: at().notNull().defaultNow(),
})

/** `StaffUser.teamIds[]` / `CareTeam.memberIds[]` (SRS 4). */
export const teamMembers = pgTable(
  'team_members',
  {
    teamId: uuid()
      .notNull()
      .references(() => careTeams.id),
    staffId: uuid()
      .notNull()
      .references(() => staffUsers.id),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.staffId] }), index('team_members_staff_id_idx').on(t.staffId)],
)

/** Access outside the care team, checked on every request (FR-1007). */
export const accessGrants = pgTable(
  'access_grants',
  {
    id: uuid().primaryKey().defaultRandom(),
    staffId: uuid()
      .notNull()
      .references(() => staffUsers.id),
    // FK to patients(id) is added with the patients table (M1-L4).
    patientId: uuid().notNull(),
    kind: text().notNull(),
    reason: text().notNull(),
    grantedAt: at().notNull().defaultNow(),
    expiresAt: at().notNull(),
    revokedAt: at(),
    // `head` review within 72 h (FR-1007, `access:review`).
    reviewedBy: uuid().references(() => staffUsers.id),
    reviewedAt: at(),
    reviewNote: text(),
  },
  (t) => [
    // `onCall` (OQ-033) arrives in M5 with its `alertId`; until then only break-glass exists.
    check('access_grants_kind_check', sql`${t.kind} in ('breakGlass')`),
    check('access_grants_reason_check', sql`char_length(btrim(${t.reason})) >= 15`),
    index('access_grants_staff_patient_idx').on(t.staffId, t.patientId),
  ],
)
