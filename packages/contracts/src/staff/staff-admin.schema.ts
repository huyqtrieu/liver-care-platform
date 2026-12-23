import { z } from 'zod'
import { idSchema } from '../common/ids'

/** `/staff/{id}` path parameter. */
export const staffParamsSchema = z.object({ id: idSchema }).strict()
export type StaffParams = z.infer<typeof staffParamsSchema>

/** FR-1003: an admin unlock always carries a reason, kept in the audit row. */
export const staffUnlockBodySchema = z.object({ reason: z.string().trim().min(1).max(500) }).strict()
export type StaffUnlockBody = z.infer<typeof staffUnlockBodySchema>
