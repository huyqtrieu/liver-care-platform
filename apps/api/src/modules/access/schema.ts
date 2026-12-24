import { sql } from 'drizzle-orm'
import { bigint, boolean, check, index, pgTable, pgView, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { dangerAlerts } from '../alerts/schema'
import { patientUsers, staffUsers } from '../identity/schema'
import { patients } from '../patients/schema'

// Columns: SRS 4 `CareTeam`, `AccessGrant`, `PatientLink`, `Consent`; FR-902, FR-903, FR-1007 (M1-L1b), M2-L1. Cross-module FKs only (ADR-017 §7).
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
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    kind: text().notNull(),
    // `onCall` only (M5-L12, OQ-033): the danger alert it was given for; it ends with that alert or with the shift.
    alertId: uuid().references(() => dangerAlerts.id),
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
    check('access_grants_kind_check', sql`${t.kind} in ('breakGlass', 'onCall')`),
    check('access_grants_alert_check', sql`(${t.kind} = 'onCall') = (${t.alertId} is not null)`),
    index('access_grants_alert_id_idx').on(t.alertId).where(sql`${t.alertId} is not null`),
    check('access_grants_reason_check', sql`char_length(btrim(${t.reason})) >= 15`),
    index('access_grants_staff_patient_idx').on(t.staffId, t.patientId),
  ],
)

/** Caregiver ↔ patient record (SRS 4 `PatientLink`); `can()` reads `basis`, `level` and `status` (SRS 6.7). Status
 * moves per SRS 4.1; the link flows (FR-1501…FR-1506) are not here yet (M2-L1). */
export const patientLinks = pgTable(
  'patient_links',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => patientUsers.id),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    relation: text().notNull(),
    basis: text().notNull(),
    level: text().notNull().default('full'),
    status: text().notNull().default('invited'),
    evidence: text(),
    verifiedBy: uuid().references(() => staffUsers.id),
    verifiedAt: at(),
    validUntil: at(),
    revokedAt: at(),
    revokeReason: text(),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [
    check('patient_links_basis_check', sql`${t.basis} in ('self', 'guardian', 'authorised', 'legalRep')`),
    check('patient_links_level_check', sql`${t.level} in ('full', 'view')`),
    check(
      'patient_links_status_check',
      sql`${t.status} in ('invited', 'pending', 'active', 'reconfirm', 'revoked', 'expired')`,
    ),
    index('patient_links_user_id_idx').on(t.userId),
    index('patient_links_patient_id_idx').on(t.patientId),
  ],
)

/** Consent per patient record (SRS 4 `Consent`, FR-1601…FR-1604). `research` is after V1 (DEF-05). */
export const consents = pgTable(
  'consents',
  {
    id: uuid().primaryKey().defaultRandom(),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    kind: text().notNull(),
    granted: boolean().notNull(),
    noticeVersion: text().notNull(),
    // The deciding account; null when staff record a paper decision for someone without one.
    byUserId: uuid().references(() => patientUsers.id),
    byBasis: text().notNull(),
    childAgreed: boolean(),
    channel: text().notNull(),
    at: at().notNull().defaultNow(),
    verifiedBy: uuid().references(() => staffUsers.id),
    withdrawnAt: at(),
    withdrawReason: text(),
  },
  (t) => [
    check('consents_kind_check', sql`${t.kind} in ('care', 'aiReading', 'research')`),
    check('consents_by_basis_check', sql`${t.byBasis} in ('self', 'guardian', 'legalRep', 'authorised', 'staff')`),
    check('consents_channel_check', sql`${t.channel} in ('app', 'paper')`),
    // Staff record the subject's decision only after checking papers (NFR-072).
    check('consents_staff_verified_check', sql`${t.byBasis} <> 'staff' or ${t.verifiedBy} is not null`),
    index('consents_patient_id_idx').on(t.patientId),
    index('consents_by_user_id_idx').on(t.byUserId),
  ],
)

/**
 * Published read-only view (ADR-017 §3, G3): which staff may see which patient, by care team or by an unrevoked
 * grant (break-glass or on-call). `validUntil` is null for team rows; callers keep rows where `validUntil` is null or later than
 * their `now`, so list and detail decide with the same instant. Role and account status are not considered here
 * (`access.scopeFilter(me)` checks them, M1-L9). Scope logic SRS 6.7: proposal, pending Tech lead review.
 */
export const accessPatientScopeV = pgView('access_patient_scope_v', {
  staffId: uuid().notNull(),
  patientId: uuid().notNull(),
  validUntil: timestamp({ withTimezone: true }),
}).as(sql`
  select tm.staff_id, p.id as patient_id, null::timestamptz as valid_until
  from team_members tm join patients p on p.team_id = tm.team_id
  union all
  select g.staff_id, g.patient_id, g.expires_at
  from access_grants g
  where g.revoked_at is null
`)

/**
 * Last applied team approval per staff member (M2-L15a): the `aggregateVersion` of `identity.staffTeamsApproved`, so a
 * late or repeated event never overwrites a newer team set.
 */
export const staffTeamVersions = pgTable('staff_team_versions', {
  staffId: uuid()
    .primaryKey()
    .references(() => staffUsers.id),
  version: bigint({ mode: 'number' }).notNull(),
})
