import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { patients } from '../patients/schema'

// SRS 4 `Appointment` + SRS 4.1a (M4-L5). `at` is an instant (UTC); Vietnam time is display only (D-17).
const at = () => timestamp({ withTimezone: true })

export const appointments = pgTable(
  'appointments',
  {
    id: uuid().primaryKey().defaultRandom(),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    at: at().notNull(),
    kind: text().notNull(),
    mode: text().notNull(),
    status: text().notNull().default('choXacNhan'),
    // Staff display name ("with"), no patient data.
    with: text(),
    reason: text(),
    // Account id (staff or caregiver, two tables, so no FK): the booker decides `choXacNhan → huy` (D-22).
    createdBy: uuid().notNull(),
    cancelledBy: uuid(),
    cancelReason: text(),
    // Optimistic concurrency: stale version on write → 409 VERSION_CONFLICT (SRS 4).
    version: integer().notNull().default(1),
    createdAt: at().notNull().defaultNow(),
    updatedAt: at().notNull().defaultNow(),
  },
  (t) => [
    index('appointments_patient_at_idx').on(t.patientId, t.at),
    index('appointments_at_idx').on(t.at),
    check('appointments_kind_check', sql`${t.kind} in ('taiKham', 'tuVanGhep', 'bilan', 'xetNghiem')`),
    check('appointments_mode_check', sql`${t.mode} in ('trucTiep', 'video')`),
    check('appointments_status_check', sql`${t.status} in ('choXacNhan', 'daXacNhan', 'hoanTat', 'huy')`),
    check('appointments_version_check', sql`${t.version} >= 1`),
  ],
)

// M4-L7b (D-36): video event ids already audited. The platform may send one again; the primary key makes the audit write once.
// shortcut: rows are never purged (a few per call), add retention with the audit retention job (OQ-053).
export const videoWebhookEvents = pgTable('video_webhook_events', {
  eventId: text().primaryKey(),
  receivedAt: at().notNull().defaultNow(),
})

// M4-L13 (ADR-018 proposal, D-18; OQ-029 open): one shared E2EE room key per appointment, only while
// VIDEO_E2EE_ENABLED. `keyEnc` = `platform/crypto` cipher text bound to `video_e2ee_keys.key_enc:<appointmentId>`.
// Deleted when the appointment ends (`huy`/`hoanTat`) and by the worker once `expiresAt` (the latest token expiry) passed.
export const videoE2eeKeys = pgTable('video_e2ee_keys', {
  appointmentId: uuid()
    .primaryKey()
    .references(() => appointments.id),
  keyEnc: text().notNull(),
  expiresAt: at().notNull(),
})
