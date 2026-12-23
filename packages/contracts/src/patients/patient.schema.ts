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
export const patientListQuerySchema = pageQuerySchema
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
