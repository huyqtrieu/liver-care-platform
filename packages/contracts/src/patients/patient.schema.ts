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

/** List row (SRS 4, `Patient`). Clinical sub-records (labs, transplant, history…) arrive with their own slices. */
export const patientSummarySchema = z.object({
  id: patientIdSchema,
  code: z.string().min(1),
  name: z.string().min(1),
  dob: isoDateSchema,
  sex: z.enum(['nam', 'nu']),
  bloodGroup: z.string(),
  diagnosis: z.string(),
  teamId: idSchema,
  doctorId: idSchema,
  transplantedAt: isoDateTimeSchema.nullable(),
})
export type PatientSummary = z.infer<typeof patientSummarySchema>

export const patientDetailSchema = patientSummarySchema.extend({
  address: z.string(),
  insuranceNo: z.string(),
  kasaiDate: isoDateSchema.nullable(),
  weightKg: z.number().positive(),
  heightCm: z.number().positive(),
  growthZ: z.number(),
  caregiver: caregiverSchema,
  emergencyContact: caregiverSchema.nullable(),
})
export type PatientDetail = z.infer<typeof patientDetailSchema>

export const patientParamsSchema = z.object({ id: patientIdSchema }).strict()
export const patientListQuerySchema = pageQuerySchema
export const patientListSchema = paginatedSchema(patientSummarySchema)
export type PatientList = z.infer<typeof patientListSchema>
