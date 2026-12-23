import { sql } from 'drizzle-orm'
import {
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { careTeams } from '../access/schema'
import { staffUsers } from '../identity/schema'

// Scalar columns of SRS 4 `Patient` that `patientDetailSchema` exposes (M1-L4). Clinical sub-records (labs,
// transplant, history, growth…) come with their own slices; `caregiver` comes from verified PatientLinks (FR-1501).
// FR-109 minimum: name, dob, sex, diagnosis, team (+ generated code); the rest is nullable until OQ-022.
// Numbers for server-made record codes (FR-109, M2-L16); the prefix is config (PATIENT_CODE_PREFIX).
export const patientCodeSeq = pgSequence('patient_code_seq')

export const patients = pgTable(
  'patients',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Unique record code handed to the family (FR-109, FR-1501). Kept as given (AI-read or typed); server-made otherwise.
    code: text().notNull().unique('patients_code_unique'),
    // The hospital's own patient number, when known (FR-109; OQ-022). Unique when present; a duplicate rule (M2-L16).
    hospitalCode: text(),
    name: text().notNull(),
    dob: date().notNull(),
    sex: text().notNull(),
    diagnosis: text().notNull(),
    teamId: uuid()
      .notNull()
      .references(() => careTeams.id),
    // "BS phụ trách", display only; access follows teamId.
    doctorId: uuid().references(() => staffUsers.id),
    bloodGroup: text(),
    // Ciphertexts in the platform/crypto format (NFR-016); emergency contact is JSON {name, relation, phone}.
    addressEnc: text(),
    insuranceNoEnc: text(),
    emergencyContactEnc: text(),
    kasaiDate: date(),
    weightKg: doublePrecision(),
    heightCm: doublePrecision(),
    growthZ: doublePrecision(),
    transplantedAt: timestamp({ withTimezone: true }),
    // Optimistic concurrency: stale version on write → 409 VERSION_CONFLICT (SRS 4).
    version: integer().notNull().default(1),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('patients_team_id_idx').on(t.teamId),
    uniqueIndex('patients_hospital_code_unique').on(t.hospitalCode).where(sql`${t.hospitalCode} is not null`),
    check('patients_sex_check', sql`${t.sex} in ('nam', 'nu')`),
    check('patients_measures_check', sql`coalesce(${t.weightKg}, 1) > 0 and coalesce(${t.heightCm}, 1) > 0`),
  ],
)
