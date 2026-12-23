import { z } from 'zod'
import { idSchema } from '../common/ids'

/** `/staff/{id}` path parameter. */
export const staffParamsSchema = z.object({ id: idSchema }).strict()
export type StaffParams = z.infer<typeof staffParamsSchema>

/** FR-1003: an admin unlock always carries a reason, kept in the audit row. */
export const staffUnlockBodySchema = z.object({ reason: z.string().trim().min(1).max(500) }).strict()
export type StaffUnlockBody = z.infer<typeof staffUnlockBodySchema>

/** `PATCH /staff/{id}/role` (FR-901, M2-L15b): direct, audited; never one's own role; the last admin stays admin. */
export const staffRoleBodySchema = z.strictObject({ role: z.enum(['nurse', 'doctor', 'head', 'admin']) })
export type StaffRoleBody = z.infer<typeof staffRoleBodySchema>

/**
 * `POST /staff/{id}/status` (FR-901, FR-1008, M2-L15b): manual lock, deactivate, or back to active, with a reason kept in
 * the audit row. Lock and deactivate end every open session at once.
 */
export const staffStatusBodySchema = z.strictObject({
  status: z.enum(['active', 'locked', 'deactivated']),
  reason: z.string().trim().min(1).max(500),
})
export type StaffStatusBody = z.infer<typeof staffStatusBodySchema>
