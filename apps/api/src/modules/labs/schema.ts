import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { patients } from '../patients/schema'

const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '))
const SCAN = ['pending', 'clean', 'infected', 'failed'] as const
const AI = ['none', 'reading', 'extracted', 'approved', 'rejected', 'failed'] as const

/**
 * SRS 4 `MedicalDocument` (FR-1102): a row exists only after `complete`; the pending upload lives in Valkey until
 * then. Owned by `labs` (ADR-017 §7, M3-BRD D2). Reading/review columns arrive with their tasks (M3.5b+).
 */
export const medicalDocuments = pgTable(
  'medical_documents',
  {
    // Issued by `upload-url`, so it is the idempotency anchor of `complete` (NFR-032): a second insert cannot happen.
    id: uuid().primaryKey(),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    kind: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    // Server-made, bound to id + patientId at `upload-url`; a client key is never used (HZ-61).
    objectKey: text().notNull().unique('medical_documents_object_key_unique'),
    uploadedBy: text().notNull(),
    // Staff or caregiver account id (two tables), hence no FK.
    uploaderId: uuid().notNull(),
    idempotencyKey: uuid().notNull(),
    scanStatus: text().notNull().default('pending'),
    ai: text().notNull().default('none'),
    version: integer().notNull().default(1),
    uploadedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('medical_documents_patient_idx').on(t.patientId, t.uploadedAt),
    check('medical_documents_scan_status_check', sql`${t.scanStatus} in (${inList(SCAN)})`),
    check('medical_documents_ai_check', sql`${t.ai} in (${inList(AI)})`),
    // SRS 4.1c: `ai` leaves `none` only once the file is clean.
    check('medical_documents_ai_after_clean_check', sql`${t.ai} = 'none' or ${t.scanStatus} = 'clean'`),
    check('medical_documents_uploaded_by_check', sql`${t.uploadedBy} in ('caregiver', 'staff')`),
  ],
)
