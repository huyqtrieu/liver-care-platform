import { z } from 'zod'
import { isoDateSchema } from '../common/datetime'
import { idSchema } from '../common/ids'

/**
 * `GET /me/records` (M2-L8a): the records the caller reaches through an `active` link, with basis, level and date of
 * birth (M2-L17 reuses it). Links in any other status are left out; what to show for them is open (PO + legal).
 */
export const myRecordsSchema = z.object({
  data: z.array(
    z.object({
      patientId: idSchema,
      code: z.string(),
      name: z.string(),
      dob: isoDateSchema,
      relation: z.string(),
      basis: z.enum(['self', 'guardian', 'authorised', 'legalRep']),
      level: z.enum(['full', 'view']),
      /** M2-L17 (GAP-05): this account decides for the record (full link, not `authorised`) and has no care consent yet. */
      consentNeeded: z.boolean(),
    }),
  ),
})
export type MyRecords = z.infer<typeof myRecordsSchema>

export const myRecordParamsSchema = z.object({ patientId: idSchema })

/**
 * `POST /me/records/{patientId}/consents` (FR-1601, FR-1603, M2-L17): first consent of one record, in the app. Care is
 * the condition of using the app; `aiReading` is optional. `childAgreed` only when the child is old enough to be asked.
 */
export const recordConsentBodySchema = z.strictObject({
  noticeVersion: z.string().min(1).max(32),
  aiReading: z.boolean(),
  childAgreed: z.boolean().optional(),
})
export type RecordConsentBody = z.infer<typeof recordConsentBodySchema>
