import { z } from 'zod'
import { isoDateSchema, isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { pageQuerySchema, paginatedSchema } from '../common/pagination'

/** Matches Caregiver in packages/core/src/types.ts. */
export const caregiverSchema = z.object({
  name: z.string().min(1),
  relation: z.string().min(1),
  phone: z.string().min(1),
})

/**
 * List row (SRS 4, `Patient`). Clinical sub-records (labs, transplant, history…) arrive with their own slices.
 * FR-109 minimum = name, dob, sex, diagnosis, team; everything else nullable until OQ-022 fixes required fields.
 */
export const patientSummarySchema = z.object({
  id: patientIdSchema,
  code: z.string().min(1),
  name: z.string().min(1),
  dob: isoDateSchema,
  sex: z.enum(['nam', 'nu']),
  bloodGroup: z.string().nullable(),
  diagnosis: z.string().min(1),
  teamId: idSchema,
  /** The hospital's own patient number, when known (FR-109, M2-L16). */
  hospitalCode: z.string().nullable(),
  doctorId: idSchema.nullable(),
  transplantedAt: isoDateTimeSchema.nullable(),
})
export type PatientSummary = z.infer<typeof patientSummarySchema>

export const patientDetailSchema = patientSummarySchema.extend({
  address: z.string().nullable(),
  insuranceNo: z.string().nullable(),
  kasaiDate: isoDateSchema.nullable(),
  weightKg: z.number().positive().nullable(),
  heightCm: z.number().positive().nullable(),
  /** Children (PELD) only — null for MELD patients. */
  growthZ: z.number().nullable(),
  /** Known only after a family link is verified (FR-1501). */
  caregiver: caregiverSchema.nullable(),
  emergencyContact: caregiverSchema.nullable(),
  /** Optimistic concurrency (SRS 4): stale version on write → 409 VERSION_CONFLICT. */
  version: z.number().int().min(1),
})
export type PatientDetail = z.infer<typeof patientDetailSchema>

export const patientParamsSchema = z.object({ id: patientIdSchema }).strict()
export const patientListQuerySchema = pageQuerySchema.extend({
  /** Part of the record code or name, any case, with or without diacritics. */
  q: z.string().trim().min(1).max(100).optional(),
})
export const patientListSchema = paginatedSchema(patientSummarySchema)
export type PatientList = z.infer<typeof patientListSchema>

/** FR-902 (M2-L11): head (`patient:assign`) moves a patient to another care team; `version` from the last read. */
export const patientTeamBodySchema = z.object({ teamId: idSchema, version: z.number().int().min(1) }).strict()
export type PatientTeamBody = z.infer<typeof patientTeamBodySchema>
export const patientTeamResultSchema = z.object({
  id: patientIdSchema,
  teamId: idSchema,
  version: z.number().int().min(1),
})
export type PatientTeamResult = z.infer<typeof patientTeamResultSchema>

/**
 * FR-109 (M2-L16): new record with the minimum administrative fields (required set pending OQ-022). `code` is kept as
 * given — AI-read or typed, format not checked (owner decision 2026-12-23) — and made by the server when absent.
 */
export const patientCreateBodySchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    dob: isoDateSchema,
    sex: z.enum(['nam', 'nu']),
    diagnosis: z.string().trim().min(1).max(500),
    teamId: idSchema,
    hospitalCode: z.string().trim().min(1).max(64).optional(),
    code: z.string().trim().min(1).max(64).optional(),
  })
  .strict()
export type PatientCreateBody = z.infer<typeof patientCreateBodySchema>

/** CSV import (FR-109): UTF-8 text in the interim template (OQ-022, not approved); up to 1000 rows and ~90 KB (the API body limit is 100 KB). */
export const patientImportBodySchema = z.object({ csv: z.string().min(1).max(90_000) }).strict()
export type PatientImportBody = z.infer<typeof patientImportBodySchema>

/** Per-row result: rows with errors or a suspected duplicate are listed and not created; the others are. */
export const patientImportResultSchema = z.object({
  created: z.array(z.object({ row: z.number().int().min(2), id: patientIdSchema, code: z.string() })),
  failed: z.array(
    z.object({
      row: z.number().int().min(1),
      errors: z.array(z.object({ field: z.string(), code: z.string() })),
    }),
  ),
})
export type PatientImportResult = z.infer<typeof patientImportResultSchema>
