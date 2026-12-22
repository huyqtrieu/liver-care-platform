import { z } from 'zod'

/**
 * Current repo IDs are prefixed strings ('p1', 'doc…', 'r…').
 * When the real DB lands (UUID), change this schema in one place — every DTO reuses it.
 */
export const idSchema = z.string().min(1).max(64)
export const patientIdSchema = idSchema
export type PatientId = z.infer<typeof patientIdSchema>
