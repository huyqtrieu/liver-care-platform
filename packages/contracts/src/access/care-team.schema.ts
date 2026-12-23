import { z } from 'zod'
import { idSchema } from '../common/ids'

/** `GET /care-teams` (M2-L16): team names for pickers; `member` = the caller belongs to it. No patient data. */
export const careTeamListSchema = z.object({
  data: z.array(z.object({ id: idSchema, name: z.string().min(1), member: z.boolean() })),
})
export type CareTeamList = z.infer<typeof careTeamListSchema>
