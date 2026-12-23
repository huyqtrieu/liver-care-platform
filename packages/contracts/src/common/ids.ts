import { z } from 'zod'

/**
 * Entity ids are UUIDs (RFC 9562), matching the DB keys; every DTO and the event envelope reuse this schema.
 * Nil/max UUIDs, lower-case canonical form and z.uuid() vs z.guid(): open, see OQ-084.
 */
export const idSchema = z.uuid()
export const patientIdSchema = idSchema
export type PatientId = z.infer<typeof patientIdSchema>

/** NFR-060: a client trace id the API keeps and echoes in `X-Request-ID`; anything else is replaced by a server UUID. */
export const requestIdSchema = z.string().regex(/^[A-Za-z0-9._-]{1,64}$/)
