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
    }),
  ),
})
export type MyRecords = z.infer<typeof myRecordsSchema>
